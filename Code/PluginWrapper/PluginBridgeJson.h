#pragma once

#include "IPluginEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <charconv>
#include <cmath>
#include <cstdio>
#include <string>
#include <string_view>

namespace abd::plugin
{

[[nodiscard]] inline std::string jsonEscape(std::string_view s)
{
    std::string out;
    out.reserve(s.size() + 8);
    for (char c : s)
    {
        switch (c)
        {
            case '"':  out += "\\\""; break;
            case '\\': out += "\\\\"; break;
            case '\b': out += "\\b"; break;
            case '\f': out += "\\f"; break;
            case '\n': out += "\\n"; break;
            case '\r': out += "\\r"; break;
            case '\t': out += "\\t"; break;
            default:
                if (static_cast<unsigned char>(c) < 0x20u)
                {
                    char buf[8];
                    std::snprintf(buf, sizeof(buf), "\\u%04x", static_cast<unsigned>(static_cast<unsigned char>(c)));
                    out += buf;
                }
                else
                {
                    out.push_back(c);
                }
                break;
        }
    }
    return out;
}

/**
 * @brief Serializes all ParamDescriptors of an IPluginEngine into State Envelope v2 JSON:
 *        {"schemaVersion":2,"version":2,"engineId":"...","domain":"physical","params":{...}}
 */
[[nodiscard]] inline std::string serializeEngineStateJson(const IPluginEngine& engine)
{
    const std::size_t count = engine.getParamCount();
    const ParamDescriptor* descs = engine.getParamDescriptors();
    const std::uint32_t schemaVer = engine.getStateSchemaVersion();
    const char* domainTag = engine.getStateDomainTag();
    const char* engineId = engine.getEngineTypeId();

    std::string out;
    out.reserve(96 + count * 28);
    out += "{\"schemaVersion\":";
    out += std::to_string(schemaVer);
    out += ",\"version\":";
    out += std::to_string(schemaVer);
    out += ",\"engineId\":\"";
    out += jsonEscape(engineId ? engineId : "");
    out += "\",\"domain\":\"";
    out += jsonEscape(domainTag ? domainTag : "physical");
    out += "\",\"params\":{";

    bool first = true;
    for (std::size_t i = 0; i < count && descs != nullptr; ++i)
    {
        const auto& d = descs[i];
        if (d.key == nullptr || d.key[0] == '\0')
            continue;

        float val = engine.getParamByIndex(static_cast<std::uint32_t>(i));
        if (!std::isfinite(val))
            val = d.defaultValue;

        if (!first) out.push_back(',');
        first = false;

        out.push_back('"');
        out += jsonEscape(d.key);
        out += "\":";

        char numBuf[32];
        const auto [ptr, ec] = std::to_chars(numBuf, numBuf + sizeof(numBuf), val);
        if (ec == std::errc {}) out.append(numBuf, ptr);
        else out += "0";
    }

    out += "}}";
    return out;
}

namespace detail
{
inline float clampDescriptorVal(const ParamDescriptor& d, float v) noexcept
{
    if (!std::isfinite(v)) v = d.defaultValue;
    const float lo = (std::min)(d.minValue, d.maxValue);
    const float hi = (std::max)(d.minValue, d.maxValue);
    float clamped = std::clamp(v, lo, hi);
    if ((d.flags & (kParamStepped | kParamBoolean)) != 0u)
        clamped = std::clamp(std::round(clamped), lo, hi);
    return clamped;
}

inline bool extractJsonFloat(const abd::synth::json::JsonValue& v, float& outVal) noexcept
{
    if (v.isNumber()) { outVal = static_cast<float>(v.numVal); return true; }
    if (v.isBool()) { outVal = v.boolVal ? 1.0f : 0.0f; return true; }
    return false;
}
} // namespace detail

/**
 * @brief Deserializes State Envelope v1/v2 JSON or flat {key: val}, supporting legacyDefault,
 *        declarative aliases, normalized->physical scaling, and migrateLegacyState().
 */
[[nodiscard]] inline bool deserializeEngineStateJson(IPluginEngine& engine, std::string_view jsonText)
{
    abd::synth::json::JsonValue root;
    if (!abd::synth::json::parseJson(jsonText, root) || !root.isObject())
        return false;

    std::uint32_t fromVersion = 1u;
    if (const auto* sv = root.find("schemaVersion"); sv && sv->isNumber() && sv->numVal >= 1.0)
        fromVersion = static_cast<std::uint32_t>(sv->numVal);
    else if (const auto* vv = root.find("version"); vv && vv->isNumber() && vv->numVal >= 1.0)
        fromVersion = static_cast<std::uint32_t>(vv->numVal);

    std::string_view incomingDomain;
    if (const auto* dv = root.find("domain"); dv && dv->isString())
        incomingDomain = dv->strVal;
    const char* targetDomain = engine.getStateDomainTag();
    const bool scaleNormToPhys = (incomingDomain == "normalized")
        && (targetDomain != nullptr && std::string_view(targetDomain) == "physical");

    const abd::synth::json::JsonValue* paramObj = root.find("params");
    if (paramObj == nullptr) paramObj = &root;
    if (!paramObj->isObject()) return false;

    const std::size_t count = engine.getParamCount();
    const ParamDescriptor* descs = engine.getParamDescriptors();
    if (descs == nullptr) return true;

    const bool isLegacy = fromVersion < engine.getStateSchemaVersion();
    for (std::size_t i = 0; i < count; ++i)
    {
        const auto& d = descs[i];
        if (d.key == nullptr || d.key[0] == '\0') continue;

        const auto it = paramObj->objVal.find(d.key);
        if (it == paramObj->objVal.end())
        {
            float legDef = 0.0f;
            if (isLegacy && engine.getParamLegacyDefault(static_cast<std::uint32_t>(i), legDef))
                engine.setParamByIndex(static_cast<std::uint32_t>(i), detail::clampDescriptorVal(d, legDef));
            continue;
        }
        float parsedVal = 0.0f;
        if (!detail::extractJsonFloat(it->second, parsedVal)) continue;
        if (scaleNormToPhys && std::isfinite(parsedVal))
            parsedVal = d.minValue + std::clamp(parsedVal, 0.0f, 1.0f) * (d.maxValue - d.minValue);
        engine.setParamByIndex(static_cast<std::uint32_t>(i), detail::clampDescriptorVal(d, parsedVal));
    }

    for (const auto& [jsonKey, jsonVal] : paramObj->objVal)
    {
        const std::int32_t aliasIdx = engine.resolveParamAliasIndex(jsonKey);
        if (aliasIdx < 0 || static_cast<std::size_t>(aliasIdx) >= count) continue;
        const auto& d = descs[aliasIdx];
        if (d.key != nullptr && paramObj->objVal.find(d.key) != paramObj->objVal.end()) continue;
        float parsedVal = 0.0f;
        if (!detail::extractJsonFloat(jsonVal, parsedVal)) continue;
        if (scaleNormToPhys && std::isfinite(parsedVal))
            parsedVal = d.minValue + std::clamp(parsedVal, 0.0f, 1.0f) * (d.maxValue - d.minValue);
        engine.setParamByIndex(static_cast<std::uint32_t>(aliasIdx), detail::clampDescriptorVal(d, parsedVal));
    }

    if (isLegacy)
        engine.migrateLegacyState(fromVersion);
    return true;
}

} // namespace abd::plugin
