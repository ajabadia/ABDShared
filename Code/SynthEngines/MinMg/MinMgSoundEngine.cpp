#include "MinMgSoundEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

namespace abd::engines
{
namespace
{
constexpr EngineControlInputDescriptor kControlInputs[] = {
    { 1, "cutoff_offset",     "Filter Cutoff",   abd::synth::role::kFilterCutoff,      -1.0f, 1.0f, 1.0f },
    { 2, "resonance_offset",  "Resonance",       abd::synth::role::kFilterResonance,   -1.0f, 1.0f, 1.0f },
    { 3, "env_depth_offset",  "Filter Env Depth",abd::synth::role::kFilterEnvDepth,    -1.0f, 1.0f, 1.0f },
    { 4, "decay_offset",      "Amp Decay",       abd::synth::role::kAmpEnvDecay,        -1.0f, 1.0f, 1.0f },
    { 5, "level_offset",      "Part Volume",     abd::synth::role::kPartVolume,        -1.0f, 1.0f, 1.0f },
    { 6, "pan_offset",        "Part Pan",        abd::synth::role::kPartPan,           -1.0f, 1.0f, 1.0f },
    { 7, "glide_offset",      "Glide Time",      abd::synth::role::kPortamentoGlideTime,-1.0f, 1.0f, 1.0f },
    { 8, "noise_offset",      "Noise Level",     abd::synth::role::kNoiseLevel,        -1.0f, 1.0f, 1.0f },
    { 9, "mod_wheel_offset",  "Mod Wheel",       abd::synth::role::kModulationWheel,   -1.0f, 1.0f, 1.0f },
    {10, "pulse_width_offset","Pulse Width",     abd::synth::role::kOsc1PulseWidth,    -1.0f, 1.0f, 1.0f },
};

constexpr const char* kPresetNames[MinMgSoundEngine::kPresetCount] = {
    "MinMg Init", "MinMg Bass", "MinMg Lead", "MinMg Noise Brass"
};

void applyPreset(abd::minmg::MinMgVoiceParams& p, int index) noexcept
{
    p = abd::minmg::MinMgVoiceParams {};
    switch (index)
    {
        case 1: // Bass
            p.oscWave = { 0, 0, 2 }; p.oscCoarse = { 0.0f, -12.0f, -24.0f };
            p.pulseWidth = 0.35f; p.cutoffHz = 900.0f; p.resonance = 0.45f;
            p.envDepth = 0.80f; p.keyTrack = 0.35f;
            p.ampAttack = 0.002f; p.ampDecay = 0.22f; p.ampSustain = 0.45f; p.ampRelease = 0.18f;
            p.filterAttack = 0.001f; p.filterDecay = 0.28f; p.filterSustain = 0.20f; p.filterRelease = 0.22f;
            p.glideTime = 0.08f; p.glideEnabled = true; p.masterLevel = 0.90f;
            break;
        case 2: // Lead
            p.oscWave = { 0, 1, 1 }; p.oscCoarse = { 0.0f, 0.0f, 12.0f };
            p.cutoffHz = 3600.0f; p.resonance = 0.18f; p.envDepth = 0.35f;
            p.ampAttack = 0.006f; p.ampDecay = 0.50f; p.ampSustain = 0.85f; p.ampRelease = 0.35f;
            p.filterAttack = 0.004f; p.filterDecay = 0.55f; p.filterSustain = 0.50f; p.filterRelease = 0.40f;
            p.glideTime = 0.12f; p.glideEnabled = true; p.masterLevel = 0.75f;
            break;
        case 3: // Noise Brass
            p.oscWave = { 0, 2, 1 }; p.cutoffHz = 1800.0f; p.resonance = 0.30f;
            p.envDepth = 0.50f; p.noiseLevel = 0.60f; p.modMix = 0.35f;
            p.ampAttack = 0.020f; p.ampDecay = 0.60f; p.ampSustain = 0.70f; p.ampRelease = 0.40f;
            p.filterAttack = 0.010f; p.filterDecay = 0.60f; p.filterSustain = 0.45f; p.filterRelease = 0.45f;
            p.masterLevel = 0.70f;
            break;
        default:
            break;
    }
}
} // namespace

MinMgSoundEngine::MinMgSoundEngine() noexcept { (void)loadFactoryPreset(0); }

void MinMgSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    core_.prepare(sampleRate, maxBlockSize);
    syncCoreControls();
}

void MinMgSoundEngine::reset() noexcept
{
    controlInputs_.fill(0.0f);
    transport_ = {};
    core_.reset();
    syncCoreControls();
}

const char* MinMgSoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : "";
}

int MinMgSoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? 1 : 0;
}

bool MinMgSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    currentPresetIndex_ = index;
    applyPreset(patch_, index);
    setPresetName(kPresetNames[index]);
    syncCoreControls();
    return true;
}

void MinMgSoundEngine::setPresetName(const char* name) noexcept
{
    presetName_.fill('\0');
    if (name == nullptr) return;
    for (std::size_t i = 0; i + 1 < presetName_.size() && name[i] != '\0'; ++i)
        presetName_[i] = name[i];
}

bool MinMgSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    auto& p = patch_;
    if (key == "osc1.wave" || key == "osc1Wave")       p.oscWave[0] = std::clamp(static_cast<int>(value), 0, 2);
    else if (key == "osc2.wave" || key == "osc2Wave")  p.oscWave[1] = std::clamp(static_cast<int>(value), 0, 2);
    else if (key == "osc3.wave" || key == "osc3Wave")  p.oscWave[2] = std::clamp(static_cast<int>(value), 0, 2);
    else if (key == "osc1.coarse" || key == "osc1Coarse") p.oscCoarse[0] = std::clamp(value, -24.0f, 24.0f);
    else if (key == "osc2.coarse" || key == "osc2Coarse") p.oscCoarse[1] = std::clamp(value, -24.0f, 24.0f);
    else if (key == "osc3.coarse" || key == "osc3Coarse") p.oscCoarse[2] = std::clamp(value, -24.0f, 24.0f);
    else if (key == "osc1.fine" || key == "osc1Fine")  p.oscFine[0] = std::clamp(value, -1.0f, 1.0f);
    else if (key == "osc2.fine" || key == "osc2Fine")  p.oscFine[1] = std::clamp(value, -1.0f, 1.0f);
    else if (key == "osc3.fine" || key == "osc3Fine")  p.oscFine[2] = std::clamp(value, -1.0f, 1.0f);
    else if (key == "osc1.level" || key == "osc1Level") p.oscLevel[0] = std::clamp(value, 0.0f, 1.5f);
    else if (key == "osc2.level" || key == "osc2Level") p.oscLevel[1] = std::clamp(value, 0.0f, 1.5f);
    else if (key == "osc3.level" || key == "osc3Level") p.oscLevel[2] = std::clamp(value, 0.0f, 1.5f);
    else if (key == "pulseWidth" || key == "pw")       p.pulseWidth = std::clamp(value, 0.05f, 0.95f);
    else if (key == "cutoff" || key == "cutoffHz")     p.cutoffHz = std::clamp(value, 30.0f, 20000.0f);
    else if (key == "resonance" || key == "res")       p.resonance = std::clamp(value, 0.0f, 1.0f);
    else if (key == "envDepth" || key == "filterEnvDepth") p.envDepth = std::clamp(value, 0.0f, 1.0f);
    else if (key == "keyTrack")                        p.keyTrack = std::clamp(value, 0.0f, 1.0f);
    else if (key == "noise" || key == "noiseLevel")    p.noiseLevel = std::clamp(value, 0.0f, 1.0f);
    else if (key == "modMix")                          p.modMix = std::clamp(value, 0.0f, 1.0f);
    else if (key == "ampAttack")                       p.ampAttack = std::clamp(value, 0.001f, 2.0f);
    else if (key == "ampDecay")                        p.ampDecay = std::clamp(value, 0.001f, 4.0f);
    else if (key == "ampSustain")                      p.ampSustain = std::clamp(value, 0.0f, 1.0f);
    else if (key == "ampRelease")                      p.ampRelease = std::clamp(value, 0.001f, 4.0f);
    else if (key == "filterAttack")                    p.filterAttack = std::clamp(value, 0.001f, 2.0f);
    else if (key == "filterDecay")                     p.filterDecay = std::clamp(value, 0.001f, 4.0f);
    else if (key == "filterSustain")                   p.filterSustain = std::clamp(value, 0.0f, 1.0f);
    else if (key == "filterRelease")                   p.filterRelease = std::clamp(value, 0.001f, 4.0f);
    else if (key == "glide")                           p.glideTime = std::clamp(value, 0.0f, 1.0f);
    else if (key == "glideEnabled")                    p.glideEnabled = value > 0.5f;
    else if (key == "decay")                           p.decayMode = value > 0.5f;
    else if (key == "level" || key == "volume")        p.masterLevel = std::clamp(value, 0.0f, 1.5f);
    else if (key == "pan")                             p.pan = std::clamp(value, -1.0f, 1.0f);
    else if (key == "pitchBendRange")                  p.pitchBendRange = std::clamp(value, 0.0f, 12.0f);
    else if (key == "preset")                          return loadFactoryPreset(static_cast<int>(std::lround(value)));
    else return false;
    syncCoreControls();
    return true;
}

bool MinMgSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    const auto& p = patch_;
    if (key == "osc1.wave" || key == "osc1Wave")       outValue = static_cast<float>(p.oscWave[0]);
    else if (key == "osc2.wave" || key == "osc2Wave")  outValue = static_cast<float>(p.oscWave[1]);
    else if (key == "osc3.wave" || key == "osc3Wave")  outValue = static_cast<float>(p.oscWave[2]);
    else if (key == "osc1.coarse" || key == "osc1Coarse") outValue = p.oscCoarse[0];
    else if (key == "osc2.coarse" || key == "osc2Coarse") outValue = p.oscCoarse[1];
    else if (key == "osc3.coarse" || key == "osc3Coarse") outValue = p.oscCoarse[2];
    else if (key == "osc1.fine" || key == "osc1Fine")  outValue = p.oscFine[0];
    else if (key == "osc2.fine" || key == "osc2Fine")  outValue = p.oscFine[1];
    else if (key == "osc3.fine" || key == "osc3Fine")  outValue = p.oscFine[2];
    else if (key == "osc1.level" || key == "osc1Level") outValue = p.oscLevel[0];
    else if (key == "osc2.level" || key == "osc2Level") outValue = p.oscLevel[1];
    else if (key == "osc3.level" || key == "osc3Level") outValue = p.oscLevel[2];
    else if (key == "pulseWidth" || key == "pw")       outValue = p.pulseWidth;
    else if (key == "cutoff" || key == "cutoffHz")     outValue = p.cutoffHz;
    else if (key == "resonance" || key == "res")       outValue = p.resonance;
    else if (key == "envDepth" || key == "filterEnvDepth") outValue = p.envDepth;
    else if (key == "keyTrack")                        outValue = p.keyTrack;
    else if (key == "noise" || key == "noiseLevel")    outValue = p.noiseLevel;
    else if (key == "modMix")                          outValue = p.modMix;
    else if (key == "ampAttack")                       outValue = p.ampAttack;
    else if (key == "ampDecay")                        outValue = p.ampDecay;
    else if (key == "ampSustain")                      outValue = p.ampSustain;
    else if (key == "ampRelease")                      outValue = p.ampRelease;
    else if (key == "filterAttack")                    outValue = p.filterAttack;
    else if (key == "filterDecay")                     outValue = p.filterDecay;
    else if (key == "filterSustain")                   outValue = p.filterSustain;
    else if (key == "filterRelease")                   outValue = p.filterRelease;
    else if (key == "glide")                           outValue = p.glideTime;
    else if (key == "glideEnabled")                    outValue = p.glideEnabled ? 1.0f : 0.0f;
    else if (key == "decay")                           outValue = p.decayMode ? 1.0f : 0.0f;
    else if (key == "level" || key == "volume")        outValue = p.masterLevel;
    else if (key == "pan")                             outValue = p.pan;
    else if (key == "pitchBendRange")                  outValue = p.pitchBendRange;
    else if (key == "preset")                          outValue = static_cast<float>(currentPresetIndex_);
    else return false;
    return true;
}

std::string MinMgSoundEngine::serializeStateJson() const
{
    char buf[1400];
    const auto& p = patch_;
    std::snprintf(buf, sizeof(buf),
        "{\"version\":1,\"typeId\":\"minimoog_synth\",\"preset\":%d,\"presetName\":\"%s\","
        "\"osc1Wave\":%d,\"osc2Wave\":%d,\"osc3Wave\":%d,\"osc1Coarse\":%.2f,\"osc2Coarse\":%.2f,"
        "\"osc3Coarse\":%.2f,\"osc1Fine\":%.3f,\"osc2Fine\":%.3f,\"osc3Fine\":%.3f,\"osc1Level\":%.3f,"
        "\"osc2Level\":%.3f,\"osc3Level\":%.3f,\"pulseWidth\":%.3f,\"cutoff\":%.1f,\"resonance\":%.3f,"
        "\"envDepth\":%.3f,\"keyTrack\":%.3f,\"noise\":%.3f,\"modMix\":%.3f,\"ampAttack\":%.3f,\"ampDecay\":%.3f,"
        "\"ampSustain\":%.3f,\"ampRelease\":%.3f,\"filterAttack\":%.3f,\"filterDecay\":%.3f,"
        "\"filterSustain\":%.3f,\"filterRelease\":%.3f,\"glide\":%.3f,\"glideEnabled\":%d,"
        "\"decay\":%d,\"level\":%.3f,\"pan\":%.3f,\"pitchBendRange\":%.2f}",
        currentPresetIndex_, presetName_.data(), p.oscWave[0], p.oscWave[1], p.oscWave[2],
        p.oscCoarse[0], p.oscCoarse[1], p.oscCoarse[2], p.oscFine[0], p.oscFine[1], p.oscFine[2],
        p.oscLevel[0], p.oscLevel[1], p.oscLevel[2], p.pulseWidth, p.cutoffHz, p.resonance,
        p.envDepth, p.keyTrack, p.noiseLevel, p.modMix, p.ampAttack, p.ampDecay, p.ampSustain,
        p.ampRelease, p.filterAttack, p.filterDecay, p.filterSustain, p.filterRelease,
        p.glideTime, p.glideEnabled ? 1 : 0, p.decayMode ? 1 : 0, p.masterLevel, p.pan,
        p.pitchBendRange);
    return { buf };
}

bool MinMgSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::synth::json::Parser parser(jsonText);
    abd::synth::json::JsonValue root;
    if (!parser.parse(root) || !root.isObject()) return false;
    if (const auto* v = root.find("version"); v != nullptr && v->isNumber() && static_cast<int>(v->numVal) != 1) return false;
    if (const auto* t = root.find("typeId"); t != nullptr && t->isString() && t->strVal != "minimoog_synth") return false;
    if (const auto* p = root.find("preset"); p != nullptr && p->isNumber()) (void)loadFactoryPreset(static_cast<int>(std::lround(p->numVal)));
    if (const auto* n = root.find("presetName"); n != nullptr && n->isString()) setPresetName(n->strVal.c_str());
    for (const char* k : { "osc1Wave", "osc2Wave", "osc3Wave", "osc1Coarse", "osc2Coarse", "osc3Coarse",
                           "osc1Fine", "osc2Fine", "osc3Fine", "osc1Level", "osc2Level", "osc3Level",
                           "pulseWidth", "cutoff", "resonance", "envDepth", "keyTrack", "noise", "modMix",
                           "ampAttack", "ampDecay", "ampSustain", "ampRelease", "filterAttack", "filterDecay",
                           "filterSustain", "filterRelease", "glide", "glideEnabled", "decay", "level", "pan",
                           "pitchBendRange" })
        if (const auto* v = root.find(k); v != nullptr && v->isNumber()) (void)setParamByKey(k, static_cast<float>(v->numVal));
    syncCoreControls();
    return true;
}

const EngineControlInputDescriptor* MinMgSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void MinMgSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr || arraySize == 0) { clearControlInputs(); return; }
    controlInputs_.fill(0.0f);
    for (const auto& d : kControlInputs)
        if (d.id < arraySize && d.id < kControlSlotCount)
            controlInputs_[d.id] = std::clamp(valuesByDestId[d.id], -1.0f, 1.0f);
    syncCoreControls();
}

void MinMgSoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); syncCoreControls(); }
void MinMgSoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept { transport_ = ctx; }

} // namespace abd::engines
