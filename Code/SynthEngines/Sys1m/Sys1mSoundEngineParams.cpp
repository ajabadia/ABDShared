#include "Sys1mSoundEngine.h"

#include "Sys1mCddBridge.h"
#include "Sys1mPrmLoader.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cmath>
#include <sstream>
#include <string>
#include <string_view>

namespace abd::engines
{

namespace
{
void appendEscaped(std::ostringstream& os, std::string_view s)
{
    for (const char c : s)
    {
        if (c == '\\') os << "\\\\";
        else if (c == '"') os << "\\\"";
        else if (c == '\n') os << "\\n";
        else if (c == '\r') os << "\\r";
        else os << c;
    }
}
} // namespace

bool Sys1mSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value)) return false;

    const int idx = abd::sys1m::dsp::findParamIndexById(key);
    if (idx >= 0)
    {
        abd::sys1m::dsp::setPatchDomainByIndex(basePatch_, static_cast<std::size_t>(idx), value);
        syncModulatedPatch();
        return true;
    }

    if (key == "cutoffHz" || key == "p1.cutoffHz" || key == "tvf.cutoff")
        basePatch_.lpfCutoffHz = std::clamp(value, 21.4375f, 21000.0f);
    else if (key == "resonance" || key == "p1.resonance" || key == "tvf.resonance")
        basePatch_.lpfResPct = std::clamp(value * 100.0f, 0.0f, 100.0f);
    else if (key == "p1.amp.t1Ms" || key == "tva.attack")
        basePatch_.ampAttackSec = std::clamp(value * 0.001f, 0.0005f, 4.45f);
    else if (key == "p1.amp.t2Ms" || key == "tva.decay")
        basePatch_.ampDecaySec = std::clamp(value * 0.001f, 0.005f, 2.205f);
    else if (key == "p1.amp.l2" || key == "p1.amp.l3" || key == "tva.sustain")
        basePatch_.ampSustainPct = std::clamp(value * 100.0f, 0.0f, 100.0f);
    else if (key == "p1.amp.t4Ms" || key == "tva.release")
        basePatch_.ampReleaseSec = std::clamp(value * 0.001f, 0.015f, 2.86f);
    else if (key == "coarse" || key == "p1.coarse")
        basePatch_.transposeSemitones = std::clamp(static_cast<int>(std::lround(value)), -24, 24);
    else if (key == "fine" || key == "p1.fine")
        basePatch_.osc2FineCents = std::clamp(value, -100.0f, 100.0f);
    else if (key == "tuningA4")
    {
        const float cents = 1200.0f * std::log2(std::clamp(value, 400.0f, 480.0f) / 440.0f);
        basePatch_.osc2FineCents = std::clamp(cents, -100.0f, 100.0f);
    }
    else if (key == "porta.enabled" || key == "portaSwitch")
        basePatch_.legato = (value >= 0.5f);
    else if (key == "porta.timeMs" || key == "slide" || key == "glide")
        basePatch_.portamentoSec = std::clamp(value * 0.001f, 0.0f, 1.15f);
    else if (key == "lfo1.rate")
        basePatch_.lfoRateHz = std::clamp(value, 0.0498046875f, 196.0f);
    else if (key == "lfo1.depth")
        basePatch_.lfoFilterDepthPct = std::clamp(value * 100.0f, -100.0f, 100.0f);
    else if (key == "p1.level")
        basePatch_.masterVolumePct = std::clamp(value * 100.0f, 0.0f, 100.0f);
    else if (key == "p1.pan")
        basePatch_.panpotPct = std::clamp(value * 100.0f, -100.0f, 100.0f);
    else
        return false;

    syncModulatedPatch();
    return true;
}

bool Sys1mSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    const int idx = abd::sys1m::dsp::findParamIndexById(key);
    if (idx >= 0)
    {
        outValue = abd::sys1m::dsp::getPatchDomainByIndex(basePatch_, static_cast<std::size_t>(idx));
        return true;
    }

    if (key == "cutoffHz" || key == "p1.cutoffHz" || key == "tvf.cutoff")
        outValue = basePatch_.lpfCutoffHz;
    else if (key == "resonance" || key == "p1.resonance" || key == "tvf.resonance")
        outValue = basePatch_.lpfResPct * 0.01f;
    else if (key == "p1.amp.t1Ms" || key == "tva.attack")
        outValue = basePatch_.ampAttackSec * 1000.0f;
    else if (key == "p1.amp.t2Ms" || key == "tva.decay")
        outValue = basePatch_.ampDecaySec * 1000.0f;
    else if (key == "p1.amp.l2" || key == "p1.amp.l3" || key == "tva.sustain")
        outValue = basePatch_.ampSustainPct * 0.01f;
    else if (key == "p1.amp.t4Ms" || key == "tva.release")
        outValue = basePatch_.ampReleaseSec * 1000.0f;
    else if (key == "coarse" || key == "p1.coarse")
        outValue = static_cast<float>(basePatch_.transposeSemitones);
    else if (key == "fine" || key == "p1.fine")
        outValue = basePatch_.osc2FineCents;
    else if (key == "porta.enabled" || key == "portaSwitch")
        outValue = basePatch_.legato ? 1.0f : 0.0f;
    else if (key == "porta.timeMs" || key == "slide" || key == "glide")
        outValue = basePatch_.portamentoSec * 1000.0f;
    else if (key == "lfo1.rate")
        outValue = basePatch_.lfoRateHz;
    else if (key == "lfo1.depth")
        outValue = basePatch_.lfoFilterDepthPct * 0.01f;
    else if (key == "p1.level")
        outValue = basePatch_.masterVolumePct * 0.01f;
    else if (key == "p1.pan")
        outValue = basePatch_.panpotPct * 0.01f;
    else
        return false;

    return true;
}

std::string Sys1mSoundEngine::serializeStateJson() const
{
    std::ostringstream os;
    os << "{\"version\":2,\"schemaVersion\":2,\"domain\":\"physical\",\"typeId\":\"sys1m_synth\",\"presetName\":\"";
    appendEscaped(os, presetName_.data());
    os << "\",\"params\":{";
    for (std::size_t i = 0; i < ABDRSYS1M::Registry::kParameterCount; ++i)
    {
        if (i > 0u) os << ',';
        os << '"' << ABDRSYS1M::Registry::kParameters[i].id << "\":"
           << abd::sys1m::dsp::getPatchDomainByIndex(basePatch_, i);
    }
    os << "}}";
    return os.str();
}

bool Sys1mSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::synth::json::JsonValue root;
    abd::synth::json::Parser parser(jsonText);
    if (!parser.parse(root) || !root.isObject()) return false;

    const std::string t = root.getString("typeId", "sys1m_synth");
    if (!t.empty() && t != "sys1m_synth") return false;

    const std::string name = root.getString("presetName", "");
    if (!name.empty()) updatePresetNameBuffer(name);

    const auto* params = root.find("params");
    const auto* srcObj = (params && params->isObject()) ? params : &root;
    for (const auto& kv : srcObj->objVal)
    {
        const int idx = abd::sys1m::dsp::findParamIndexById(kv.first);
        if (idx < 0) continue;
        if (kv.second.isNumber())
            abd::sys1m::dsp::setPatchDomainByIndex(basePatch_, static_cast<std::size_t>(idx), static_cast<float>(kv.second.numVal));
        else if (kv.second.isBool())
            abd::sys1m::dsp::setPatchDomainByIndex(basePatch_, static_cast<std::size_t>(idx), kv.second.boolVal ? 1.0f : 0.0f);
    }
    syncModulatedPatch();
    return true;
}

bool Sys1mSoundEngine::loadPrmText(std::string_view prmText) noexcept
{
    abd::sys1m::dsp::Sys1mPatch parsed = abd::sys1m::dsp::Sys1mPatch::initSaw();
    char nm[32] {};
    if (!abd::sys1m::dsp::parseSys1mPrm(prmText, parsed, nm)) return false;
    basePatch_ = parsed;
    if (nm[0] != '\0') updatePresetNameBuffer(nm);
    syncModulatedPatch();
    return true;
}

} // namespace abd::engines
