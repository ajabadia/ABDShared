/*
  AkaiS950SoundEngineParams.cpp — acceso por clave y estado JSON.

  Las claves son las de `s950_patch_fields.json`: 38 campos y 18 trims, con el
  sufijo `Trim` en los segundos para que `vcfAmount` y su trim no colisionen.
  No hay tablas paralelas: `kParamInfo` es la unica fuente de rangos.
*/
#include "AkaiS950SoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>

namespace abd::synth::akai_s950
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

/** Inversa de la ley derivada 40 * (16000/40)^(panel/99). */
float hzToPanel(float hz) noexcept
{
    if (!(hz > 40.0f)) return 0.0f;
    if (hz >= 16000.0f) return 99.0f;
    return std::clamp(99.0f * std::log(hz / 40.0f) / std::log(400.0f), 0.0f, 99.0f);
}

/** Inversas de la ley VCA S950: t = 5.4 / (n+0.1) s aprox.
    Wire = round(5.4 / ms * 1000 - 0.1). Panel crece = tiempo decrece. */
int msToVcaWire(float ms) noexcept
{
    // Ley: attackS = 5.4 / (panel + 0.1) → panel = 5.4/(ms/1000) - 0.1
    // Clamp: panel 0 → ~54 s; panel 99 → ~54 ms
    if (!(ms > 0.0f)) return 99; // ms→0 → wire máximo (rápido)
    const float secs = ms / 1000.0f;
    const float wire = 5.4f / secs - 0.1f;
    return std::clamp(static_cast<int>(std::lround(wire)), 0, 99);
}
} // namespace

bool AkaiS950SoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (key == "cutoffHz" || key == "p1.cutoffHz")
    {
        params_[static_cast<std::size_t>(ParamId::SoftFilter)] = hzToPanel(value);
        params_[static_cast<std::size_t>(ParamId::LoudFilter)] = hzToPanel(value);
        return true;
    }
    if (key == "p1.amp.t1Ms" || key == "attackMs")
    {
        // Pivot .abdbank ms → wire S950 VCA
        params_[static_cast<std::size_t>(ParamId::VcaAttack)] =
            std::clamp(static_cast<float>(msToVcaWire(value)), 0.0f, 99.0f);
        return true;
    }
    if (key == "p1.amp.t2Ms" || key == "decayMs")
    {
        params_[static_cast<std::size_t>(ParamId::VcaDecay)] =
            std::clamp(static_cast<float>(msToVcaWire(value)), 0.0f, 99.0f);
        return true;
    }
    if (key == "p1.amp.l2" || key == "sustain")
    {
        // Sustain normalizado 0-1 → wire 0-99
        params_[static_cast<std::size_t>(ParamId::VcaSustain)] =
            std::clamp(value * 99.0f, 0.0f, 99.0f);
        return true;
    }
    if (key == "p1.amp.t4Ms" || key == "releaseMs")
    {
        params_[static_cast<std::size_t>(ParamId::VcaRelease)] =
            std::clamp(static_cast<float>(msToVcaWire(value)), 0.0f, 99.0f);
        return true;
    }
    if (key == "p1.resonance" || key == "resonance")
    {
        // S950 no tiene control de resonancia — ignorar silenciosamente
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

bool AkaiS950SoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "level") { outValue = level_; return true; }
    if (key == "pan") { outValue = pan_; return true; }
    if (key == "cutoffHz")
    {
        outValue = filterCutoffHz(static_cast<int>(std::lround(
            param(ParamId::SoftFilter))));
        return true;
    }
    const int index = paramIndex(key);
    if (index < 0)
        return false;
    outValue = params_[static_cast<std::size_t>(index)];
    return true;
}

std::string AkaiS950SoundEngine::serializeStateJson() const
{
    std::string out = "{\"version\":1,\"engine\":\"akai_s950_synth\",\"preset\":\"";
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

bool AkaiS950SoundEngine::deserializeStateJson(std::string_view jsonText)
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

} // namespace abd::synth::akai_s950
