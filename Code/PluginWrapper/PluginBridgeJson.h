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

/**
 * @brief Escapes a UTF-8 string into a JSON string body (without outer quotes).
 */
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
 * @brief Serializes all ParamDescriptors of an IPluginEngine into deterministic JSON:
 *        {"version":1,"params":{"<key>":<val>,...}}
 */
[[nodiscard]] inline std::string serializeEngineStateJson(const IPluginEngine& engine)
{
    const std::size_t count = engine.getParamCount();
    const ParamDescriptor* descs = engine.getParamDescriptors();

    std::string out;
    out.reserve(32 + count * 28);
    out += "{\"version\":1,\"params\":{";

    bool first = true;
    for (std::size_t i = 0; i < count && descs != nullptr; ++i)
    {
        const auto& d = descs[i];
        if (d.key == nullptr || d.key[0] == '\0')
            continue;

        float val = engine.getParamByIndex(static_cast<std::uint32_t>(i));
        if (!std::isfinite(val))
            val = d.defaultValue;

        if (!first)
            out.push_back(',');
        first = false;

        out.push_back('"');
        out += jsonEscape(d.key);
        out += "\":";

        char numBuf[32];
        const auto [ptr, ec] = std::to_chars(numBuf, numBuf + sizeof(numBuf), val);
        if (ec == std::errc{})
            out.append(numBuf, ptr);
        else
            out += "0";
    }

    out += "}}";
    return out;
}

/**
 * @brief Deserializes JSON produced by serializeEngineStateJson() or a flat {key: val} map.
 *        Clamps every known parameter to [minValue, maxValue] and ignores unknown keys.
 */
[[nodiscard]] inline bool deserializeEngineStateJson(IPluginEngine& engine, std::string_view jsonText)
{
    abd::synth::json::JsonValue root;
    if (!abd::synth::json::parseJson(jsonText, root) || !root.isObject())
        return false;

    const abd::synth::json::JsonValue* paramObj = root.find("params");
    if (paramObj == nullptr)
        paramObj = &root;
    if (!paramObj->isObject())
        return false;

    const std::size_t count = engine.getParamCount();
    const ParamDescriptor* descs = engine.getParamDescriptors();
    if (descs == nullptr)
        return true;

    for (std::size_t i = 0; i < count; ++i)
    {
        const auto& d = descs[i];
        if (d.key == nullptr || d.key[0] == '\0')
            continue;

        const auto it = paramObj->objVal.find(d.key);
        if (it == paramObj->objVal.end())
            continue;

        float parsedVal = 0.0f;
        if (it->second.isNumber())
            parsedVal = static_cast<float>(it->second.numVal);
        else if (it->second.isBool())
            parsedVal = it->second.boolVal ? 1.0f : 0.0f;
        else
            continue;

        if (!std::isfinite(parsedVal))
            parsedVal = d.defaultValue;

        const float lo = std::min(d.minValue, d.maxValue);
        const float hi = std::max(d.minValue, d.maxValue);
        float clamped = std::clamp(parsedVal, lo, hi);
        if ((d.flags & (kParamStepped | kParamBoolean)) != 0u)
            clamped = std::clamp(std::round(clamped), lo, hi);

        engine.setParamByIndex(static_cast<std::uint32_t>(i), clamped);
    }

    return true;
}

} // namespace abd::plugin
