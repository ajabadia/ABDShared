#pragma once
// StandaloneSynthRpc.h — Canonical *Json bridge RPC dispatcher for ABDSynths Standalone/Plugin engines.

#include "DiagnosticProbe/DiagnosticSignalProbe.h"
#include "PluginWrapper/Base64Codec.h"
#include "PluginWrapper/IPluginEngine.h"
#include "PluginWrapper/PluginBridgeJson.h"

#include <choc/text/choc_JSON.h>

#include <algorithm>
#include <array>
#include <cctype>
#include <cstdint>
#include <cstdlib>
#include <functional>
#include <locale>
#include <sstream>
#include <string>
#include <string_view>

namespace abd::plugin
{

struct CanonicalSynthRpcHooks
{
    std::function<bool()> isBankMounted;
    std::function<std::size_t()> mountedWaveCount;
    std::function<bool(const std::string&)> mountBankFromFile;
    std::function<bool(const void*, std::size_t)> mountBankFromMemory;
    std::function<bool()> bootstrapWorkspace;
    std::function<void(float)> setPitchBend;
    std::function<void(float)> setModWheel;
    std::function<void(float)> setAftertouch;
    std::function<std::string(std::string_view, const choc::value::Value&, bool, std::string_view)> customMethod;
};

[[nodiscard]] inline bool isSafeBankOrSysexPath(std::string_view rawPath) noexcept
{
    if (rawPath.empty() || rawPath.find("..") != std::string_view::npos) return false;
    const auto dot = rawPath.rfind('.');
    if (dot == std::string_view::npos) return false;
    std::string ext(rawPath.substr(dot));
    for (char& c : ext) c = static_cast<char>(std::tolower(static_cast<unsigned char>(c)));
    return ext == ".abdbank" || ext == ".syx";
}

[[nodiscard]] inline std::string handleCanonicalSynthRpc(
    IPluginEngine& engine,
    abd::synth::DiagnosticSignalProbe& probe,
    const CanonicalSynthRpcHooks& hooks,
    std::string_view method,
    std::string_view argsJson)
{
    choc::value::Value args;
    bool parsed = false;
    try { if (!argsJson.empty()) { args = choc::json::parse(argsJson); parsed = true; } } catch (...) { parsed = false; }

    if (hooks.customMethod)
    {
        std::string custom = hooks.customMethod(method, args, parsed, argsJson);
        if (!custom.empty()) return custom;
    }

    if (method == "getStateJson" || method == "getSynthState" || method == "getEngineStateJson")
        return engine.serializeStateJson();
    if (method == "loadFactoryPreset")
    {
        const int idx = (parsed && args.isObject()) ? static_cast<int>(args["index"].getWithDefault<double>(0)) : std::atoi(std::string(argsJson).c_str());
        return engine.loadFactoryPreset(idx) ? engine.serializeStateJson() : "{\"ok\":false}";
    }
    if (method == "setStateJson" || method == "setEngineStateJson")
    {
        std::string raw = std::string(argsJson);
        if (parsed && args.isObject() && args.hasObjectMember("stateJson"))
            raw = args["stateJson"].isString() ? args["stateJson"].getWithDefault<std::string>("") : choc::json::toString(args["stateJson"]);
        return engine.deserializeStateJson(raw) ? "{\"ok\":true}" : "{\"ok\":false}";
    }
    if ((method == "setParamByKey" || method == "setEngineParamByKey") && parsed && args.isObject())
        return engine.setParamByKey(args["key"].getWithDefault<std::string>(""), static_cast<float>(args["value"].getWithDefault<double>(0.0)))
            ? "{\"ok\":true}" : "{\"ok\":false}";
    if (method == "getParamByKey" && parsed && args.isObject())
    {
        float v = 0.0f;
        if (!engine.getParamByKey(args["key"].getWithDefault<std::string>(""), v)) return "{\"ok\":false}";
        std::ostringstream os;
        os.imbue(std::locale::classic());
        os << "{\"ok\":true,\"value\":" << v << '}';
        return os.str();
    }
    if (method == "noteOn" && parsed && args.isObject())
    { engine.noteOn(static_cast<int>(args["note"].getWithDefault<double>(60)), static_cast<float>(args["velocity"].getWithDefault<double>(0.85))); return "{\"ok\":true}"; }
    if (method == "noteOff" && parsed && args.isObject())
    { engine.noteOff(static_cast<int>(args["note"].getWithDefault<double>(60))); return "{\"ok\":true}"; }
    if (method == "allNotesOff") { engine.allNotesOff(); return "{\"ok\":true}"; }
    if (method == "setSustainPedal" && parsed && args.isObject())
    { engine.setSustainPedal(args["down"].getWithDefault<bool>(false)); return "{\"ok\":true}"; }
    if (method == "setPitchBend" && parsed && args.isObject())
    { if (hooks.setPitchBend) hooks.setPitchBend(static_cast<float>(args["value"].getWithDefault<double>(0.0))); return "{\"ok\":true}"; }
    if (method == "setModWheel" && parsed && args.isObject())
    { if (hooks.setModWheel) hooks.setModWheel(static_cast<float>(args["value"].getWithDefault<double>(0.0))); return "{\"ok\":true}"; }
    if (method == "setAftertouch" && parsed && args.isObject())
    { if (hooks.setAftertouch) hooks.setAftertouch(static_cast<float>(args["value"].getWithDefault<double>(0.0))); return "{\"ok\":true}"; }
    if (method == "handleRawMidi" && parsed && args.isObject() && args["bytes"].isArray())
    {
        std::array<std::uint8_t, 512> buf {};
        std::size_t len = 0u;
        const auto& arr = args["bytes"];
        for (std::uint32_t i = 0; i < arr.size() && i < buf.size(); ++i)
            buf[len++] = static_cast<std::uint8_t>(arr[i].getWithDefault<int>(0) & 0xFF);
        if (len > 0u) engine.handleRawMidi(buf.data(), len);
        return "{\"ok\":true}";
    }
    if ((method == "setDiagnosticProbe" || method == "setProbe") && parsed && args.isObject())
    {
        int point = args.hasObjectMember("injectionPoint") ? args["injectionPoint"].getWithDefault<int>(0) : (args["enabled"].getWithDefault<int>(0) != 0 ? 1 : 0);
        if (args.hasObjectMember("enabled") && !args.hasObjectMember("injectionPoint")) point = args["enabled"].getWithDefault<int>(0) != 0 ? 1 : 0;
        probe.setInjectionPoint(point);
        if (args.hasObjectMember("waveform"))
            probe.setWaveform(static_cast<abd::synth::ProbeWaveform>(std::clamp(args["waveform"].getWithDefault<int>(0), 0, 3)));
        if (args.hasObjectMember("freqHz")) probe.setFrequencyHz(static_cast<float>(args["freqHz"].getWithDefault<double>(440.0)));
        if (args.hasObjectMember("level")) probe.setLevel(static_cast<float>(args["level"].getWithDefault<double>(0.25)));
        return "{\"ok\":true}";
    }
    if (method == "mountBankFromFile")
    {
        const std::string fp = (parsed && args.isObject()) ? args["filePath"].getWithDefault<std::string>("") : std::string(argsJson);
        if (!isSafeBankOrSysexPath(fp) || !hooks.mountBankFromFile) return "{\"ok\":false}";
        return hooks.mountBankFromFile(fp) ? "{\"ok\":true}" : "{\"ok\":false}";
    }
    if (method == "mountBankFromMemory" && parsed && args.isObject() && hooks.mountBankFromMemory)
    {
        constexpr std::size_t kMaxBankBytes = 16u * 1024u * 1024u;
        constexpr std::size_t kMaxB64Chars = ((kMaxBankBytes + 2u) / 3u) * 4u;
        const std::string encoded = args.hasObjectMember("dataBase64")
            ? args["dataBase64"].getWithDefault<std::string>("")
            : args["base64"].getWithDefault<std::string>("");
        if (encoded.empty()) return "{\"ok\":false,\"error\":\"invalid_base64\"}";
        if (encoded.size() > kMaxB64Chars) return "{\"ok\":false,\"error\":\"bank_too_large\"}";
        const auto bytes = base64Decode(encoded);
        if (bytes.empty()) return "{\"ok\":false,\"error\":\"invalid_base64\"}";
        if (bytes.size() > kMaxBankBytes) return "{\"ok\":false,\"error\":\"bank_too_large\"}";
        return hooks.mountBankFromMemory(bytes.data(), bytes.size()) ? "{\"ok\":true}" : "{\"ok\":false,\"error\":\"mount_failed\"}";
    }
    if (method == "bootstrapWorkspace")
    {
        const bool ok = hooks.bootstrapWorkspace && hooks.bootstrapWorkspace();
        const bool mounted = hooks.isBankMounted ? hooks.isBankMounted() : false;
        return std::string("{\"ok\":") + (ok ? "true" : "false")
            + ",\"bankMounted\":" + (mounted ? "true" : "false") + "}";
    }
    if (method == "getTelemetryJson") return engine.getTelemetryJson();
    if (method == "getBankStatus")
    {
        const bool mounted = hooks.isBankMounted ? hooks.isBankMounted() : false;
        const std::size_t waves = hooks.mountedWaveCount ? hooks.mountedWaveCount() : 0u;
        return std::string("{\"bankMounted\":") + (mounted ? "true" : "false")
            + ",\"waveCount\":" + std::to_string(waves)
            + ",\"presetCount\":" + std::to_string(engine.getFactoryPresetCount()) + "}";
    }
    if (method == "getFactoryPresets")
    {
        const bool mounted = hooks.isBankMounted ? hooks.isBankMounted() : false;
        std::ostringstream os;
        os.imbue(std::locale::classic());
        os << "{\"bankMounted\":" << (mounted ? "true" : "false") << ",\"presets\":[";
        const int n = engine.getFactoryPresetCount();
        for (int i = 0; i < n; ++i)
        {
            if (i > 0) os << ',';
            const char* nm = engine.getFactoryPresetName(i);
            os << "{\"index\":" << i << ",\"name\":\"" << jsonEscape(nm ? nm : "")
               << "\",\"categoryId\":" << engine.getFactoryPresetCategory(i) << '}';
        }
        os << "]}";
        return os.str();
    }
    if (method == "getParamGroups")
    {
        std::array<std::string_view, 512> seen {};
        std::size_t count = 0u;
        const auto* descs = engine.getParamDescriptors();
        for (std::size_t i = 0; descs && i < engine.getParamCount(); ++i)
        {
            const std::string_view g = descs[i].module ? descs[i].module : "";
            if (g.empty()) continue;
            bool dup = false;
            for (std::size_t j = 0; j < count; ++j) if (seen[j] == g) { dup = true; break; }
            if (!dup && count < seen.size()) seen[count++] = g;
        }
        return std::string("{\"groupCount\":") + std::to_string(count) + "}";
    }
    return "{\"ok\":false,\"error\":\"unknown_method\"}";
}

} // namespace abd::plugin
