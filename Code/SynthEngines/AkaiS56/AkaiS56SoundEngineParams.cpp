/*
  AkaiS56SoundEngineParams.cpp — acceso por clave y estado JSON.

  Las 46 claves son exactamente las del contrato. No hay tablas paralelas: la
  tabla kParamInfo de AkaiS56Core.h es la unica fuente de rangos y valores por
  defecto. Los alias cutoffHz/level/pan son solo para el GenericEnginePanel.
*/
#include "AkaiS56SoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>

namespace abd::synth::akai_s56
{
namespace
{
float readJsonFloat(std::string_view text, std::string_view key, float fallback) noexcept
{
    std::string needle = "\"";
    needle.append(key);
    needle.append("\":");
    const auto at = text.find(needle);
    if (at == std::string_view::npos) return fallback;
    std::size_t pos = at + needle.size();
    while (pos < text.size() && (text[pos] == ' ' || text[pos] == '\t')) ++pos;
    const float value = std::strtof(std::string(text.substr(pos)).c_str(), nullptr);
    return std::isfinite(value) ? value : fallback;
}

void appendParam(std::string& out, const char* key, float value, bool& first)
{
    char buffer[64];
    std::snprintf(buffer, sizeof(buffer), "%.6g", static_cast<double>(value));
    if (!first) out.push_back(',');
    first = false;
    out.push_back('"');
    out.append(key);
    out.append("\":");
    out.append(buffer);
}

/** Inversa de la curva derivada 20*exp(x*ln(1000)). */
float hzToParam(float hz) noexcept
{
    if (!(hz > 20.0f)) return 0.0f;
    if (hz >= 20000.0f) return 100.0f;
    return std::clamp(100.0f * std::log(hz / 20.0f) / 6.907755278982137f, 0.0f, 100.0f);
}

float msToEnvParam(float ms) noexcept
{
    const float sec = std::clamp(ms * 0.001f, 0.001f, 20.0f);
    return std::clamp(100.0f * std::log(sec / 0.001f) / 9.903487552536127f, 0.0f, 100.0f);
}

float qToResoParam(float q) noexcept
{
    if (!(q > 0.7f)) return 0.0f;
    if (q >= 20.0f) return 100.0f;
    return std::clamp(100.0f * std::sqrt((q - 0.7f) / 19.3f), 0.0f, 100.0f);
}
} // namespace

bool AkaiS56SoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (key == "cutoffHz" || key == "p1.cutoffHz")
    {
        params_[static_cast<int>(ParamId::CutoffFreq)] = hzToParam(value);
        return true;
    }
    if (key == "resonance" || key == "p1.resonance")
    {
        params_[static_cast<int>(ParamId::Resonance)] = (value > 1.0f) ? qToResoParam(value) : std::clamp(value * 100.0f, 0.0f, 100.0f);
        return true;
    }
    if (key == "p1.amp.t1Ms" || key == "amp.t1Ms" || key == "attackMs")
    {
        params_[static_cast<int>(ParamId::AmpAttack)] = msToEnvParam(value);
        return true;
    }
    if (key == "p1.amp.t2Ms" || key == "amp.t2Ms" || key == "decayMs")
    {
        params_[static_cast<int>(ParamId::AmpDecay)] = msToEnvParam(value);
        return true;
    }
    if (key == "p1.amp.l2" || key == "amp.l2" || key == "sustain")
    {
        params_[static_cast<int>(ParamId::AmpSustain)] = std::clamp(value * 100.0f, 0.0f, 100.0f);
        return true;
    }
    if (key == "p1.amp.t4Ms" || key == "amp.t4Ms" || key == "releaseMs")
    {
        params_[static_cast<int>(ParamId::AmpRelease)] = msToEnvParam(value);
        return true;
    }
    if (key == "fine" || key == "fineCents" || key == "p1.fine")
    {
        params_[static_cast<int>(ParamId::TuneFine)] = std::clamp(64.0f + (value * 63.0f / 50.0f), 0.0f, 127.0f);
        return true;
    }
    if (key == "level")
    {
        level_ = std::isfinite(value) ? std::clamp(value, 0.0f, 1.0f) : 1.0f;
        return true;
    }
    if (key == "pan")
    {
        pan_ = std::isfinite(value) ? std::clamp(value, -1.0f, 1.0f) : 0.0f;
        return true;
    }

    const int index = paramIndex(key);
    if (index < 0 || !std::isfinite(value))
        return false;
    params_[static_cast<std::size_t>(index)] =
        std::clamp(value, kParamInfo[index].lo, kParamInfo[index].hi);
    return true;
}

bool AkaiS56SoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "level") { outValue = level_; return true; }
    if (key == "pan") { outValue = pan_; return true; }
    if (key == "cutoffHz")
    {
        const auto r = readNormalized(CurveId::CutoffHz,
            params_[static_cast<int>(ParamId::CutoffFreq)] / 100.0f);
        outValue = r.value.value_or(curveInfo(CurveId::CutoffHz).domainLo);
        return true;
    }
    const int index = paramIndex(key);
    if (index < 0)
        return false;
    outValue = params_[static_cast<std::size_t>(index)];
    return true;
}

std::string AkaiS56SoundEngine::serializeStateJson() const
{
    std::string out = "{\"version\":1,\"preset\":\"";
    out.append(currentPresetName_.data());
    out.append("\",");
    bool first = true;
    for (int i = 0; i < kParamCount; ++i)
        appendParam(out, kParamInfo[i].key, params_[static_cast<std::size_t>(i)], first);
    appendParam(out, "level", level_, first);
    appendParam(out, "pan", pan_, first);
    out.push_back('}');
    return out;
}

bool AkaiS56SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty() || static_cast<int>(readJsonFloat(jsonText, "version", 1.0f)) != 1)
        return false;

    const auto at = jsonText.find("\"preset\":\"");
    if (at != std::string_view::npos)
    {
        const std::size_t start = at + 10;
        const std::size_t end = jsonText.find('"', start);
        if (end != std::string_view::npos && end > start)
            setCurrentPresetName(jsonText.substr(start, end - start));
    }

    applyFactoryPreset(0);
    for (int i = 0; i < kParamCount; ++i)
    {
        const float fallback = params_[static_cast<std::size_t>(i)];
        params_[static_cast<std::size_t>(i)] = std::clamp(
            readJsonFloat(jsonText, kParamInfo[i].key, fallback),
            kParamInfo[i].lo, kParamInfo[i].hi);
    }
    level_ = std::clamp(readJsonFloat(jsonText, "level", level_), 0.0f, 1.0f);
    pan_ = std::clamp(readJsonFloat(jsonText, "pan", pan_), -1.0f, 1.0f);
    return true;
}

} // namespace abd::synth::akai_s56
