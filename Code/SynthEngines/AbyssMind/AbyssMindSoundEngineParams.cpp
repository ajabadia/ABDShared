#include "AbyssMindSoundEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

namespace abd::engines
{
namespace
{
constexpr const char* kPresetNames[AbyssMindSoundEngine::kPresetCount] = {
    "AbyssMind Init", "Deep Pad", "Juno Brass", "Analog Bass",
    "Chorus Strings", "Acid Lead", "Warm Poly Keys", "Drift Organ",
    "MS-20 Reso Pluck", "Moog Sub Drone", "Blade Brass", "Glass Arp Pluck"
};
constexpr int kPresetCats[AbyssMindSoundEngine::kPresetCount] = { 0, 4, 6, 3, 1, 0, 5, 5, 3, 3, 6, 2 };

void applyFactoryPatch(AbyssMindPatchState& p, int idx) noexcept
{
    p = AbyssMindPatchState {};
    switch (idx)
    {
        case 1: p.cutoffHz = 2400.0f; p.resonance = 0.25f; p.attack = 0.35f; p.decay = 0.8f; p.sustain = 0.85f; p.release = 1.4f; p.lfoRate = 0.7f; p.lfoDepth = 0.25f; p.chorusSend = 0.65f; break;
        case 2: p.cutoffHz = 1800.0f; p.resonance = 0.35f; p.filterEnvOct = 2.4f; p.attack = 0.04f; p.decay = 0.45f; p.sustain = 0.6f; p.release = 0.4f; p.env2Attack = 0.05f; p.env2Decay = 0.4f; break;
        case 3: p.cutoffHz = 700.0f; p.resonance = 0.48f; p.filterEnvOct = 2.8f; p.osc1Range = 0; p.subLevel = 0.55f; p.drive = 0.35f; p.decay = 0.28f; p.sustain = 0.35f; p.release = 0.16f; break;
        case 4: p.cutoffHz = 4500.0f; p.pulseWidth = 0.32f; p.attack = 0.28f; p.release = 1.1f; p.lfoRate = 3.2f; p.lfoDepth = 0.35f; p.chorusSend = 0.75f; p.osc2Pitch = 0.12f; break;
        case 5: p.cutoffHz = 1100.0f; p.resonance = 0.72f; p.filterEnvOct = 3.2f; p.vcfModel = 2; p.drive = 0.48f; p.decay = 0.22f; p.sustain = 0.2f; p.portaTimeMs = 45.0f; break;
        case 6: p.cutoffHz = 3400.0f; p.resonance = 0.18f; p.attack = 0.006f; p.decay = 0.48f; p.sustain = 0.45f; p.release = 0.55f; p.chorusSend = 0.45f; p.osc2Pitch = 0.07f; break;
        case 7: p.cutoffHz = 5200.0f; p.pulseWidth = 0.2f; p.voiceDrift = 0.22f; p.paramDrift = 0.16f; p.attack = 0.005f; p.sustain = 0.92f; p.release = 0.18f; p.lfoRate = 5.4f; p.lfoDepth = 0.18f; p.chorusSend = 0.55f; break;
        case 8: p.cutoffHz = 950.0f; p.resonance = 0.65f; p.vcfModel = 2; p.filterEnvOct = 3.5f; p.decay = 0.16f; p.sustain = 0.08f; p.release = 0.18f; p.env2Decay = 0.14f; p.env2Sustain = 0.05f; break;
        case 9: p.cutoffHz = 620.0f; p.resonance = 0.42f; p.vcfModel = 1; p.osc1Range = 0; p.subLevel = 0.7f; p.drive = 0.55f; p.attack = 0.18f; p.sustain = 0.95f; p.release = 0.85f; p.hpfCutoffHz = 45.0f; break;
        case 10: p.cutoffHz = 1650.0f; p.resonance = 0.28f; p.vcfModel = 1; p.filterEnvOct = 2.6f; p.attack = 0.08f; p.decay = 0.65f; p.sustain = 0.72f; p.release = 0.95f; p.chorusSend = 0.5f; p.voiceDrift = 0.15f; break;
        case 11: p.cutoffHz = 3900.0f; p.resonance = 0.30f; p.hpfCutoffHz = 180.0f; p.pulseWidth = 0.15f; p.decay = 0.18f; p.sustain = 0.12f; p.release = 0.22f; p.chorusSend = 0.6f; break;
        default: break;
    }
}

bool parseModSlotKey(std::string_view key, int& outSlot, std::string_view& outField) noexcept
{
    if (key.size() < 8 || key.substr(0, 4) != "mod.")
        return false;
    const std::size_t dotPos = key.find('.', 4);
    if (dotPos == std::string_view::npos || dotPos == 4 || dotPos > 6)
        return false;
    int idx = 0;
    for (std::size_t i = 4; i < dotPos; ++i)
    {
        if (key[i] < '0' || key[i] > '9')
            return false;
        idx = idx * 10 + (key[i] - '0');
    }
    if (idx < 0 || idx >= AbyssMindSoundEngine::kModSlotCount)
        return false;
    outSlot = idx;
    outField = key.substr(dotPos + 1);
    return outField == "source" || outField == "destination" || outField == "depth";
}

bool parseSeqStepKey(std::string_view key, int& outStep) noexcept
{
    if (key.size() < 8 || key.size() > 9 || key.substr(0, 7) != "seqStep")
        return false;
    int idx = 0;
    for (std::size_t i = 7; i < key.size(); ++i)
    {
        if (key[i] < '0' || key[i] > '9')
            return false;
        idx = idx * 10 + (key[i] - '0');
    }
    if (idx < 0 || idx >= 32)
        return false;
    outStep = idx;
    return true;
}
} // namespace

const char* AbyssMindSoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : "";
}

int AbyssMindSoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetCats[index] : 2;
}

bool AbyssMindSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    currentPresetIndex_ = index;
    applyFactoryPatch(patch_, index);
    modSlots_ = {};
    modMatrix_.clear();
    fxRack_.resetAll();
    seqState_ = {};
    lastSeqStep_ = -1;
    fxTailSilentBlocks_ = kMaxFxTailSilentBlocks;
    setPresetName(kPresetNames[index]);
    syncControlSeq();
    syncVoices();
    return true;
}

void AbyssMindSoundEngine::syncControlSeq() noexcept
{
    controlSeq_.setEnabled(seqState_.enabled);
    controlSeq_.setLength(std::clamp(seqState_.length, 1, 32));
    controlSeq_.setClockDivider(std::clamp(seqState_.clockDiv, 0, 15));
    controlSeq_.setStraightSwing(true);
    controlSeq_.setSwing(std::clamp((seqState_.swingPct - 50.0f) / 25.0f, 0.0f, 1.0f));
    controlSeq_.setSlewRate(std::clamp(seqState_.slewRaw / 255.0f, 0.0f, 1.0f));
    controlSeq_.setKeyLoopMode(std::clamp(seqState_.keySync, 0, 2));
    for (int i = 0; i < 32; ++i)
        controlSeq_.setStep(i + 1, std::clamp(seqState_.steps[static_cast<std::size_t>(i)] / 128.0f, -1.0f, 1.0f));
}

void AbyssMindSoundEngine::setPresetName(const char* name) noexcept
{
    presetName_.fill('\0');
    if (name == nullptr) return;
    for (std::size_t i = 0; i + 1 < presetName_.size() && name[i] != '\0'; ++i)
        presetName_[i] = name[i];
}

void AbyssMindSoundEngine::syncVoices() noexcept
{
    const float cutHz = std::clamp(patch_.cutoffHz * std::exp2(modOf(ControlInputId::CutoffOffset) * 2.5f), 20.0f, 20000.0f);
    const float cutNorm = std::clamp(std::log(std::max(cutHz, 50.0f) / 50.0f) / std::log(400.0f), 0.0f, 1.0f);
    const float res = std::clamp(patch_.resonance + modOf(ControlInputId::ResonanceOffset) * 0.4f, 0.0f, 1.0f);
    const float envOct = std::clamp(patch_.filterEnvOct + modOf(ControlInputId::FilterEnvDepthOffset) * 2.5f, -4.0f, 4.0f);
    const float pw = std::clamp(patch_.pulseWidth + modOf(ControlInputId::PulseWidthOffset) * 0.35f, 0.05f, 0.95f);
    const float lfoD = std::clamp(patch_.lfoDepth + modOf(ControlInputId::LfoDepthOffset) * 0.5f, 0.0f, 1.0f);
    const float porta = std::clamp((patch_.portaTimeMs / 2000.0f) + modOf(ControlInputId::GlideOffset) * 0.4f, 0.0f, 1.0f);
    const float tuneCents = transport_.masterTuneSemitones * 100.0f;

    for (auto& v : voices_)
    {
        auto& vp = v.mutableParams();
        vp.osc1SawEnable = patch_.osc1Saw;
        vp.osc1PulseEnable = patch_.osc1Pulse;
        vp.osc1PwmAmount = pw;
        vp.osc1Range = patch_.osc1Range;
        vp.osc1PitchMod = patch_.osc1PitchMod;
        vp.osc1PmMode = patch_.osc1PmMode;
        vp.osc1PmSource = patch_.osc1PmSource;
        vp.osc1PwmSource = patch_.osc1PwmSource;
        vp.osc2Level = patch_.osc2Level;
        vp.osc2Pitch = patch_.osc2Pitch;
        vp.osc2Range = patch_.osc2Range;
        vp.osc2ToneMod = patch_.osc2ToneMod;
        vp.osc2PitchMod = patch_.osc2PitchMod;
        vp.osc2PmSource = patch_.osc2PmSource;
        vp.osc2TpmSource = patch_.osc2TpmSource;
        vp.oscSync = patch_.oscSync;
        vp.oscKeyReset = patch_.oscKeyReset;
        vp.subLevel = patch_.subLevel;
        vp.noiseLevel = patch_.noiseLevel;
        vp.vcfCutoff = cutNorm;
        vp.vcfResonance = res;
        vp.vcfModel = patch_.vcfModel;
        vp.vcfMoogSubMode = patch_.vcfMoogSubMode;
        vp.vcfKorgSubMode = patch_.vcfKorgSubMode;
        vp.vcfPoleMode = patch_.vcfPoleMode;
        vp.vcfOversample = 1 << std::clamp(patch_.vcfOversample, 0, 2);
        vp.vcfVoicingMode = patch_.vcfVoicingMode;
        vp.vcfEnvDepth = std::clamp(std::fabs(envOct) / 4.0f, 0.0f, 1.0f);
        vp.vcfEnvVel = patch_.vcfEnvVel;
        vp.vcfEnvPolarity = (envOct >= 0.0f) ? 1 : 0;
        vp.vcfLfoDepth = lfoD * 0.5f;
        vp.vcfLfoSelect = patch_.vcfLfoSelect;
        vp.vcfKeyTrack = patch_.vcfKeyTrack;
        vp.vcfPitchBend = patch_.vcfPitchBend;
        vp.hpfCutoff = patch_.hpfCutoffHz;
        vp.hpfBassBoost = patch_.hpfBassBoost;
        vp.voiceDrift = patch_.voiceDrift;
        vp.paramDrift = patch_.paramDrift;
        vp.driftRate = patch_.driftRate;
        vp.portaTime = porta;
        vp.portaMode = patch_.portaMode;
        vp.portaOscBal = patch_.portaOscBal;
        vp.pitchBendUp = patch_.pitchBendUp;
        vp.pitchBendDown = patch_.pitchBendDown;
        vp.triggerMode = patch_.triggerMode;
        vp.env1TriggerMode = patch_.env1TriggerMode;
        vp.env2TriggerMode = patch_.env2TriggerMode;
        vp.env3TriggerMode = patch_.env3TriggerMode;
        vp.lfo1Shape = patch_.lfo1Shape;
        vp.lfo2Shape = patch_.lfo2Shape;
        vp.lfo1Bipolar = patch_.lfo1Bipolar;
        vp.lfo2Bipolar = patch_.lfo2Bipolar;
        vp.lfo1Depth = patch_.lfo1Depth;
        vp.lfo2Depth = patch_.lfo2Depth;
        vp.lfo1ArpSync = patch_.lfo1ArpSync;
        vp.lfo2ArpSync = patch_.lfo2ArpSync;
        vp.vcaLevel = 0.85f;
        vp.vcaMode = patch_.vcaMode;
        vp.vcaEnvDepth = patch_.vcaEnvDepth;
        vp.vcaVelSens = patch_.vcaVelSens;
        v.globalTuneCents = tuneCents;
        v.setEnvelopeParameters(0, patch_.attack, patch_.decay, patch_.sustain, patch_.release);
        v.setEnvelopeParameters(1, patch_.env2Attack, patch_.env2Decay, patch_.env2Sustain, patch_.env2Release);
        v.setEnvelopeParameters(2, patch_.env3Attack, patch_.env3Decay, patch_.env3Sustain, patch_.env3Release);
        v.setLfoParameters(0, patch_.lfoRate, patch_.lfo1Shape);
        v.setLfoParameters(1, patch_.lfo2Rate, patch_.lfo2Shape);
    }
}

bool AbyssMindSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    int modSlot = 0;
    std::string_view modField;
    if (parseModSlotKey(key, modSlot, modField))
    {
        auto& s = modSlots_[static_cast<std::size_t>(modSlot)];
        if (modField == "source") s.source = std::clamp(static_cast<int>(std::lround(value)), 0, static_cast<int>(ABD::ModSource::kMaxSources) - 1);
        else if (modField == "destination") s.destination = std::clamp(static_cast<int>(std::lround(value)), 0, static_cast<int>(ABD::ModDestination::kMaxDestinations) - 1);
        else s.depth = std::clamp(value, -128.0f, 127.0f);
        modMatrix_.setRoute(modSlot, static_cast<ABD::ModSource>(s.source), static_cast<ABD::ModDestination>(s.destination), std::clamp(s.depth / 127.0f, -1.0f, 1.0f));
        return true;
    }

    if (fxRack_.setParam(key, value))
    {
        if (!fxRack_.hasActiveFx()) fxTailSilentBlocks_ = kMaxFxTailSilentBlocks;
        return true;
    }

    int seqStepIdx = 0;
    if (parseSeqStepKey(key, seqStepIdx))
    {
        const float clamped = std::clamp(value, -128.0f, 127.0f);
        seqState_.steps[static_cast<std::size_t>(seqStepIdx)] = clamped;
        controlSeq_.setStep(seqStepIdx + 1, std::clamp(clamped / 128.0f, -1.0f, 1.0f));
        return true;
    }
    if (key == "seqEnabled")  { seqState_.enabled = (value >= 0.5f); syncControlSeq(); return true; }
    if (key == "seqLength")   { seqState_.length = std::clamp(static_cast<int>(std::lround(value)), 1, 32); syncControlSeq(); return true; }
    if (key == "seqClockDiv") { seqState_.clockDiv = std::clamp(static_cast<int>(std::lround(value)), 0, 15); syncControlSeq(); return true; }
    if (key == "seqSwing")    { seqState_.swingPct = (value <= 25.0f) ? (50.0f + std::max(0.0f, value)) : std::clamp(value, 50.0f, 75.0f); syncControlSeq(); return true; }
    if (key == "seqSlew")     { seqState_.slewRaw = std::clamp(value, 0.0f, 255.0f); syncControlSeq(); return true; }
    if (key == "seqKeySync")  { seqState_.keySync = std::clamp(static_cast<int>(std::lround(value)), 0, 2); syncControlSeq(); return true; }

    auto& p = patch_;
    if (key == "pulseWidth")         p.pulseWidth = std::clamp(value, 0.05f, 0.95f);
    else if (key == "portaTime")     p.portaTimeMs = std::clamp(value, 0.0f, 2000.0f);
    else if (key == "cutoffHz")      p.cutoffHz = std::clamp(value, 20.0f, 20000.0f);
    else if (key == "hpfCutoff")     p.hpfCutoffHz = std::clamp(value, 20.0f, 2400.0f);
    else if (key == "resonance")     p.resonance = std::clamp(value, 0.0f, 1.0f);
    else if (key == "filterEnvOct")  p.filterEnvOct = std::clamp(value, -4.0f, 4.0f);
    else if (key == "drive")         p.drive = std::clamp(value, 0.0f, 1.0f);
    else if (key == "attack")        p.attack = std::clamp(value, 0.001f, 5.0f);
    else if (key == "decay")         p.decay = std::clamp(value, 0.005f, 5.0f);
    else if (key == "sustain")       p.sustain = std::clamp(value, 0.0f, 1.0f);
    else if (key == "release")       p.release = std::clamp(value, 0.01f, 8.0f);
    else if (key == "lfoRate")       p.lfoRate = std::clamp(value, 0.05f, 20.0f);
    else if (key == "lfoDepth")      p.lfoDepth = std::clamp(value, 0.0f, 1.0f);
    else if (key == "lfo1Shape")     p.lfo1Shape = std::clamp(static_cast<int>(value), 0, 6);
    else if (key == "chorusSend")    p.chorusSend = std::clamp(value, 0.0f, 1.0f);
    else if (key == "level")         p.levelDb = std::clamp(value, -60.0f, 0.0f);
    else if (key == "pan")           p.pan = std::clamp(value, -1.0f, 1.0f);
    else if (key == "osc2Level")     p.osc2Level = std::clamp(value, 0.0f, 1.0f);
    else if (key == "osc2Pitch")     p.osc2Pitch = std::clamp(value, -12.0f, 12.0f);
    else if (key == "subLevel")      p.subLevel = std::clamp(value, 0.0f, 1.0f);
    else if (key == "noiseLevel")    p.noiseLevel = std::clamp(value, 0.0f, 1.0f);
    else if (key == "vcfModel")      p.vcfModel = std::clamp(static_cast<int>(value), 0, 2);
    else if (key == "vcfPoleMode")   p.vcfPoleMode = std::clamp(static_cast<int>(value), 0, 1);
    else if (key == "vcfKeyTrack")   p.vcfKeyTrack = std::clamp(value, 0.0f, 1.0f);
    else if (key == "voiceDrift")    p.voiceDrift = std::clamp(value, 0.0f, 1.0f);
    else if (key == "paramDrift")    p.paramDrift = std::clamp(value, 0.0f, 1.0f);
    else if (key == "osc1Saw")       p.osc1Saw = (value >= 0.5f);
    else if (key == "osc1Pulse")     p.osc1Pulse = (value >= 0.5f);
    else if (key == "osc1Range")     p.osc1Range = std::clamp(static_cast<int>(std::lround(value)), 0, 2);
    else if (key == "osc2Range")     p.osc2Range = std::clamp(static_cast<int>(std::lround(value)), 0, 2);
    else if (key == "oscSync")       p.oscSync = (value >= 0.5f);
    else if (key == "oscKeyReset")   p.oscKeyReset = (value >= 0.5f);
    else if (key == "osc1PitchMod")  p.osc1PitchMod = std::clamp(value, 0.0f, 1.0f);
    else if (key == "osc1PmMode")    p.osc1PmMode = std::clamp(static_cast<int>(std::lround(value)), 0, 1);
    else if (key == "osc1PmSource")  p.osc1PmSource = std::clamp(static_cast<int>(std::lround(value)), 0, 6);
    else if (key == "osc1PwmSource") p.osc1PwmSource = std::clamp(static_cast<int>(std::lround(value)), 0, 5);
    else if (key == "osc2ToneMod")   p.osc2ToneMod = std::clamp(value, 0.0f, 1.0f);
    else if (key == "osc2PitchMod")  p.osc2PitchMod = std::clamp(value, 0.0f, 1.0f);
    else if (key == "osc2PmSource")  p.osc2PmSource = std::clamp(static_cast<int>(std::lround(value)), 0, 6);
    else if (key == "osc2TpmSource") p.osc2TpmSource = std::clamp(static_cast<int>(std::lround(value)), 0, 5);
    else if (key == "vcfVoicingMode") p.vcfVoicingMode = std::clamp(static_cast<int>(std::lround(value)), 0, 1);
    else if (key == "vcfMoogSubMode") p.vcfMoogSubMode = std::clamp(static_cast<int>(std::lround(value)), 0, 2);
    else if (key == "vcfKorgSubMode") p.vcfKorgSubMode = std::clamp(static_cast<int>(std::lround(value)), 0, 1);
    else if (key == "vcfOversample") p.vcfOversample = std::clamp(static_cast<int>(std::lround(value)), 0, 2);
    else if (key == "vcfEnvVel")     p.vcfEnvVel = std::clamp(value, 0.0f, 1.0f);
    else if (key == "vcfPitchBend")  p.vcfPitchBend = std::clamp(value, 0.0f, 1.0f);
    else if (key == "vcfLfoSelect")  p.vcfLfoSelect = std::clamp(static_cast<int>(std::lround(value)), 0, 1);
    else if (key == "hpfBassBoost")  p.hpfBassBoost = (value >= 0.5f);
    else if (key == "env1TriggerMode") p.env1TriggerMode = std::clamp(static_cast<int>(std::lround(value)), 0, 4);
    else if (key == "env2TriggerMode") p.env2TriggerMode = std::clamp(static_cast<int>(std::lround(value)), 0, 4);
    else if (key == "env3TriggerMode") p.env3TriggerMode = std::clamp(static_cast<int>(std::lround(value)), 0, 4);
    else if (key == "env2Attack")    p.env2Attack = std::clamp(value, 0.001f, 5.0f);
    else if (key == "env2Decay")     p.env2Decay = std::clamp(value, 0.005f, 5.0f);
    else if (key == "env2Sustain")   p.env2Sustain = std::clamp(value, 0.0f, 1.0f);
    else if (key == "env2Release")   p.env2Release = std::clamp(value, 0.01f, 8.0f);
    else if (key == "env3Attack")    p.env3Attack = std::clamp(value, 0.001f, 5.0f);
    else if (key == "env3Decay")     p.env3Decay = std::clamp(value, 0.005f, 5.0f);
    else if (key == "env3Sustain")   p.env3Sustain = std::clamp(value, 0.0f, 1.0f);
    else if (key == "env3Release")   p.env3Release = std::clamp(value, 0.01f, 8.0f);
    else if (key == "lfo2Shape")     p.lfo2Shape = std::clamp(static_cast<int>(std::lround(value)), 0, 6);
    else if (key == "lfo2Rate")      p.lfo2Rate = std::clamp(value, 0.05f, 20.0f);
    else if (key == "lfo1Bipolar")   p.lfo1Bipolar = (value >= 0.5f);
    else if (key == "lfo2Bipolar")   p.lfo2Bipolar = (value >= 0.5f);
    else if (key == "lfo1Depth")     p.lfo1Depth = std::clamp(value, 0.0f, 1.0f);
    else if (key == "lfo2Depth")     p.lfo2Depth = std::clamp(value, 0.0f, 1.0f);
    else if (key == "lfo1ArpSync")   p.lfo1ArpSync = (value >= 0.5f);
    else if (key == "lfo2ArpSync")   p.lfo2ArpSync = (value >= 0.5f);
    else if (key == "vcaMode")       p.vcaMode = std::clamp(static_cast<int>(std::lround(value)), 0, 1);
    else if (key == "vcaEnvDepth")   p.vcaEnvDepth = std::clamp(value, 0.0f, 1.0f);
    else if (key == "vcaVelSens")    p.vcaVelSens = std::clamp(value, 0.0f, 1.0f);
    else if (key == "driftRate")     p.driftRate = std::clamp(value, 0.0f, 1.0f);
    else if (key == "portaMode")     p.portaMode = std::clamp(static_cast<int>(std::lround(value)), 0, 9);
    else if (key == "portaOscBal")   p.portaOscBal = std::clamp(value, -128.0f, 127.0f);
    else if (key == "pitchBendUp")   p.pitchBendUp = std::clamp(value, 0.0f, 24.0f);
    else if (key == "pitchBendDown") p.pitchBendDown = std::clamp(value, 0.0f, 24.0f);
    else if (key == "triggerMode")   p.triggerMode = std::clamp(static_cast<int>(std::lround(value)), 0, 3);
    else if (key == "preset")        return loadFactoryPreset(static_cast<int>(std::lround(value)));
    else return false;
    syncVoices();
    return true;
}

bool AbyssMindSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    int modSlot = 0;
    std::string_view modField;
    if (parseModSlotKey(key, modSlot, modField))
    {
        const auto& s = modSlots_[static_cast<std::size_t>(modSlot)];
        if (modField == "source") outValue = static_cast<float>(s.source);
        else if (modField == "destination") outValue = static_cast<float>(s.destination);
        else outValue = s.depth;
        return true;
    }

    if (fxRack_.getParam(key, outValue))
        return true;

    int seqStepIdx = 0;
    if (parseSeqStepKey(key, seqStepIdx))
    {
        outValue = seqState_.steps[static_cast<std::size_t>(seqStepIdx)];
        return true;
    }
    if (key == "seqEnabled")  { outValue = seqState_.enabled ? 1.0f : 0.0f; return true; }
    if (key == "seqLength")   { outValue = static_cast<float>(seqState_.length); return true; }
    if (key == "seqClockDiv") { outValue = static_cast<float>(seqState_.clockDiv); return true; }
    if (key == "seqSwing")    { outValue = seqState_.swingPct; return true; }
    if (key == "seqSlew")     { outValue = seqState_.slewRaw; return true; }
    if (key == "seqKeySync")  { outValue = static_cast<float>(seqState_.keySync); return true; }

    const auto& p = patch_;
    if (key == "pulseWidth")         outValue = p.pulseWidth;
    else if (key == "portaTime")     outValue = p.portaTimeMs;
    else if (key == "cutoffHz")      outValue = p.cutoffHz;
    else if (key == "hpfCutoff")     outValue = p.hpfCutoffHz;
    else if (key == "resonance")     outValue = p.resonance;
    else if (key == "filterEnvOct")  outValue = p.filterEnvOct;
    else if (key == "drive")         outValue = p.drive;
    else if (key == "attack")        outValue = p.attack;
    else if (key == "decay")         outValue = p.decay;
    else if (key == "sustain")       outValue = p.sustain;
    else if (key == "release")       outValue = p.release;
    else if (key == "lfoRate")       outValue = p.lfoRate;
    else if (key == "lfoDepth")      outValue = p.lfoDepth;
    else if (key == "lfo1Shape")     outValue = static_cast<float>(p.lfo1Shape);
    else if (key == "chorusSend")    outValue = p.chorusSend;
    else if (key == "level")         outValue = p.levelDb;
    else if (key == "pan")           outValue = p.pan;
    else if (key == "osc2Level")     outValue = p.osc2Level;
    else if (key == "osc2Pitch")     outValue = p.osc2Pitch;
    else if (key == "subLevel")      outValue = p.subLevel;
    else if (key == "noiseLevel")    outValue = p.noiseLevel;
    else if (key == "vcfModel")      outValue = static_cast<float>(p.vcfModel);
    else if (key == "vcfPoleMode")   outValue = static_cast<float>(p.vcfPoleMode);
    else if (key == "vcfKeyTrack")   outValue = p.vcfKeyTrack;
    else if (key == "voiceDrift")    outValue = p.voiceDrift;
    else if (key == "paramDrift")    outValue = p.paramDrift;
    else if (key == "osc1Saw")       outValue = p.osc1Saw ? 1.0f : 0.0f;
    else if (key == "osc1Pulse")     outValue = p.osc1Pulse ? 1.0f : 0.0f;
    else if (key == "osc1Range")     outValue = static_cast<float>(p.osc1Range);
    else if (key == "osc2Range")     outValue = static_cast<float>(p.osc2Range);
    else if (key == "oscSync")       outValue = p.oscSync ? 1.0f : 0.0f;
    else if (key == "oscKeyReset")   outValue = p.oscKeyReset ? 1.0f : 0.0f;
    else if (key == "osc1PitchMod")  outValue = p.osc1PitchMod;
    else if (key == "osc1PmMode")    outValue = static_cast<float>(p.osc1PmMode);
    else if (key == "osc1PmSource")  outValue = static_cast<float>(p.osc1PmSource);
    else if (key == "osc1PwmSource") outValue = static_cast<float>(p.osc1PwmSource);
    else if (key == "osc2ToneMod")   outValue = p.osc2ToneMod;
    else if (key == "osc2PitchMod")  outValue = p.osc2PitchMod;
    else if (key == "osc2PmSource")  outValue = static_cast<float>(p.osc2PmSource);
    else if (key == "osc2TpmSource") outValue = static_cast<float>(p.osc2TpmSource);
    else if (key == "vcfVoicingMode") outValue = static_cast<float>(p.vcfVoicingMode);
    else if (key == "vcfMoogSubMode") outValue = static_cast<float>(p.vcfMoogSubMode);
    else if (key == "vcfKorgSubMode") outValue = static_cast<float>(p.vcfKorgSubMode);
    else if (key == "vcfOversample") outValue = static_cast<float>(p.vcfOversample);
    else if (key == "vcfEnvVel")     outValue = p.vcfEnvVel;
    else if (key == "vcfPitchBend")  outValue = p.vcfPitchBend;
    else if (key == "vcfLfoSelect")  outValue = static_cast<float>(p.vcfLfoSelect);
    else if (key == "hpfBassBoost")  outValue = p.hpfBassBoost ? 1.0f : 0.0f;
    else if (key == "env1TriggerMode") outValue = static_cast<float>(p.env1TriggerMode);
    else if (key == "env2TriggerMode") outValue = static_cast<float>(p.env2TriggerMode);
    else if (key == "env3TriggerMode") outValue = static_cast<float>(p.env3TriggerMode);
    else if (key == "env2Attack")    outValue = p.env2Attack;
    else if (key == "env2Decay")     outValue = p.env2Decay;
    else if (key == "env2Sustain")   outValue = p.env2Sustain;
    else if (key == "env2Release")   outValue = p.env2Release;
    else if (key == "env3Attack")    outValue = p.env3Attack;
    else if (key == "env3Decay")     outValue = p.env3Decay;
    else if (key == "env3Sustain")   outValue = p.env3Sustain;
    else if (key == "env3Release")   outValue = p.env3Release;
    else if (key == "lfo2Shape")     outValue = static_cast<float>(p.lfo2Shape);
    else if (key == "lfo2Rate")      outValue = p.lfo2Rate;
    else if (key == "lfo1Bipolar")   outValue = p.lfo1Bipolar ? 1.0f : 0.0f;
    else if (key == "lfo2Bipolar")   outValue = p.lfo2Bipolar ? 1.0f : 0.0f;
    else if (key == "lfo1Depth")     outValue = p.lfo1Depth;
    else if (key == "lfo2Depth")     outValue = p.lfo2Depth;
    else if (key == "lfo1ArpSync")   outValue = p.lfo1ArpSync ? 1.0f : 0.0f;
    else if (key == "lfo2ArpSync")   outValue = p.lfo2ArpSync ? 1.0f : 0.0f;
    else if (key == "vcaMode")       outValue = static_cast<float>(p.vcaMode);
    else if (key == "vcaEnvDepth")   outValue = p.vcaEnvDepth;
    else if (key == "vcaVelSens")    outValue = p.vcaVelSens;
    else if (key == "driftRate")     outValue = p.driftRate;
    else if (key == "portaMode")     outValue = static_cast<float>(p.portaMode);
    else if (key == "portaOscBal")   outValue = p.portaOscBal;
    else if (key == "pitchBendUp")   outValue = p.pitchBendUp;
    else if (key == "pitchBendDown") outValue = p.pitchBendDown;
    else if (key == "triggerMode")   outValue = static_cast<float>(p.triggerMode);
    else if (key == "preset")        outValue = static_cast<float>(currentPresetIndex_);
    else return false;
    return true;
}

std::string AbyssMindSoundEngine::serializeStateJson() const
{
    char buf[2048];
    const auto& p = patch_;
    std::snprintf(buf, sizeof(buf),
        "{\"version\":1,\"typeId\":\"abyssmind_synth\",\"preset\":%d,\"presetName\":\"%s\","
        "\"pulseWidth\":%.3f,\"portaTime\":%.1f,\"cutoffHz\":%.1f,\"hpfCutoff\":%.1f,\"resonance\":%.3f,"
        "\"filterEnvOct\":%.3f,\"drive\":%.3f,\"attack\":%.4f,\"decay\":%.4f,"
        "\"sustain\":%.3f,\"release\":%.4f,\"lfoRate\":%.3f,\"lfoDepth\":%.3f,"
        "\"chorusSend\":%.3f,\"level\":%.2f,\"pan\":%.3f,\"osc2Level\":%.3f,"
        "\"osc2Pitch\":%.2f,\"subLevel\":%.3f,\"noiseLevel\":%.3f,\"vcfModel\":%d,"
        "\"voiceDrift\":%.3f,\"paramDrift\":%.3f,"
        "\"fx.routing\":%d,\"fx.mode\":%d,\"fx.sendLevel\":%.3f,"
        "\"seqEnabled\":%d,\"seqLength\":%d,\"seqClockDiv\":%d,\"seqSwing\":%.1f,\"seqSlew\":%.1f,\"seqKeySync\":%d",
        currentPresetIndex_, presetName_.data(), p.pulseWidth, p.portaTimeMs, p.cutoffHz, p.hpfCutoffHz,
        p.resonance, p.filterEnvOct, p.drive, p.attack, p.decay, p.sustain, p.release,
        p.lfoRate, p.lfoDepth, p.chorusSend, p.levelDb, p.pan, p.osc2Level,
        p.osc2Pitch, p.subLevel, p.noiseLevel, p.vcfModel, p.voiceDrift, p.paramDrift,
        fxRack_.getRouting(), fxRack_.getMode(), fxRack_.getSendLevel(),
        seqState_.enabled ? 1 : 0, seqState_.length, seqState_.clockDiv, seqState_.swingPct, seqState_.slewRaw, seqState_.keySync);
    std::string out(buf);
    for (int i = 0; i < AbyssMindFxRack::kNumSlots; ++i)
    {
        const auto& s = fxRack_.getSlotConfig(i);
        std::snprintf(buf, sizeof(buf),
            ",\"fx.%d.type\":%d,\"fx.%d.bypass\":%d,\"fx.%d.p1\":%.3f,\"fx.%d.p2\":%.3f,\"fx.%d.mix\":%.3f,\"fx.%d.gain\":%.3f",
            i, s.dmFxId, i, s.bypass ? 1 : 0, i, s.p1, i, s.p2, i, s.mix, i, s.gain);
        out += buf;
    }
    for (int i = 0; i < 32; ++i)
    {
        std::snprintf(buf, sizeof(buf), ",\"seqStep%d\":%.1f", i, seqState_.steps[static_cast<std::size_t>(i)]);
        out += buf;
    }
    out += '}';
    return out;
}

bool AbyssMindSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::synth::json::Parser parser(jsonText);
    abd::synth::json::JsonValue root;
    if (!parser.parse(root) || !root.isObject()) return false;
    if (const auto* t = root.find("typeId"); t != nullptr && t->isString() && t->strVal != "abyssmind_synth") return false;
    if (const auto* p = root.find("preset"); p != nullptr && p->isNumber()) (void)loadFactoryPreset(static_cast<int>(std::lround(p->numVal)));
    if (const auto* syx = root.find("dm12SyxHex"); syx != nullptr && syx->isString() && syx->strVal.size() >= 484)
    {
        auto hexNib = [](char c) noexcept -> int {
            if (c >= '0' && c <= '9') return c - '0';
            if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
            if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
            return -1;
        };
        std::array<std::uint8_t, 242> raw {};
        bool hexOk = true;
        for (std::size_t i = 0; i < 242u && hexOk; ++i)
        {
            const int hi = hexNib(syx->strVal[i * 2u]), lo = hexNib(syx->strVal[i * 2u + 1u]);
            if (hi < 0 || lo < 0) hexOk = false;
            else raw[i] = static_cast<std::uint8_t>((hi << 4) | lo);
        }
        if (hexOk) (void)loadDeepMindSysEx(raw.data(), raw.size());
    }
    if (const auto* n = root.find("presetName"); n != nullptr && n->isString()) setPresetName(n->strVal.c_str());
    for (const char* k : { "pulseWidth", "portaTime", "cutoffHz", "hpfCutoff", "resonance", "filterEnvOct",
                           "drive", "attack", "decay", "sustain", "release", "lfoRate",
                           "lfoDepth", "lfo1Shape", "lfo2Shape", "lfo2Rate", "lfo1Bipolar", "lfo2Bipolar",
                           "lfo1Depth", "lfo2Depth", "lfo1ArpSync", "lfo2ArpSync", "chorusSend", "level", "pan",
                           "osc1Saw", "osc1Pulse", "osc1Range", "osc2Range", "oscSync", "oscKeyReset",
                           "osc1PitchMod", "osc1PmMode", "osc1PmSource", "osc1PwmSource", "osc2ToneMod",
                           "osc2PitchMod", "osc2PmSource", "osc2TpmSource", "osc2Level", "osc2Pitch", "subLevel",
                           "noiseLevel", "vcfModel", "vcfVoicingMode", "vcfMoogSubMode", "vcfKorgSubMode",
                           "vcfPoleMode", "vcfOversample", "vcfKeyTrack", "vcfEnvVel", "vcfPitchBend",
                           "vcfLfoSelect", "hpfBassBoost", "vcaMode", "vcaEnvDepth", "vcaVelSens", "voiceDrift",
                           "paramDrift", "driftRate", "portaMode", "portaOscBal", "pitchBendUp",
                           "pitchBendDown", "triggerMode", "env1TriggerMode", "env2TriggerMode", "env3TriggerMode",
                           "env2Attack", "env2Decay", "env2Sustain", "env2Release",
                           "env3Attack", "env3Decay", "env3Sustain", "env3Release",
                           "fx.routing", "fx.mode", "fx.sendLevel",
                           "fx.0.type", "fx.0.bypass", "fx.0.p1", "fx.0.p2", "fx.0.mix", "fx.0.gain",
                           "fx.1.type", "fx.1.bypass", "fx.1.p1", "fx.1.p2", "fx.1.mix", "fx.1.gain",
                           "fx.2.type", "fx.2.bypass", "fx.2.p1", "fx.2.p2", "fx.2.mix", "fx.2.gain",
                           "fx.3.type", "fx.3.bypass", "fx.3.p1", "fx.3.p2", "fx.3.mix", "fx.3.gain",
                           "seqEnabled", "seqLength", "seqClockDiv", "seqSwing", "seqSlew", "seqKeySync" })
        if (const auto* v = root.find(k); v != nullptr && v->isNumber()) (void)setParamByKey(k, static_cast<float>(v->numVal));
    for (int i = 0; i < 32; ++i)
    {
        char sk[16];
        std::snprintf(sk, sizeof(sk), "seqStep%d", i);
        if (const auto* v = root.find(sk); v != nullptr && v->isNumber())
            (void)setParamByKey(sk, static_cast<float>(v->numVal));
    }
    syncControlSeq();
    syncVoices();
    return true;
}

bool AbyssMindSoundEngine::loadDeepMindSysEx(const std::uint8_t* data, std::size_t size) noexcept
{
    if (data == nullptr)
        return false;

    std::array<std::uint8_t, 242> raw {};
    if (size == 242)
    {
        std::copy_n(data, 242, raw.begin());
    }
    else if (size >= 288 && data[0] == 0xF0 && data[1] == 0x00 && data[2] == 0x20
             && data[3] == 0x32 && data[4] == 0x20 && data[size - 1] == 0xF7)
    {
        const std::size_t offset = (data[6] == 0x02 && size >= 291) ? 10u : ((data[6] == 0x04) ? 8u : 0u);
        if (offset == 0u || offset + 278u > size - 1u)
            return false;
        std::size_t writeIdx = 0;
        for (std::size_t i = 0; i < 278u && writeIdx < 242u; i += 8u)
        {
            const std::uint8_t msbFlags = data[offset + i];
            for (std::size_t k = 1u; k < 8u && (i + k) < 278u && writeIdx < 242u; ++k)
            {
                std::uint8_t val = data[offset + i + k];
                if ((msbFlags & (1u << (k - 1u))) != 0u)
                    val |= 0x80u;
                raw[writeIdx++] = val;
            }
        }
    }
    else
    {
        return false;
    }

    auto norm = [&](std::size_t idx) noexcept { return static_cast<float>(raw[idx]) / 255.0f; };
    auto expTime = [](float n, float minS, float maxS) noexcept { return minS * std::pow(maxS / minS, std::clamp(n, 0.0f, 1.0f)); };

    patch_ = AbyssMindPatchState {};
    patch_.lfoRate = 0.05f + norm(0) * 19.95f;
    patch_.lfo1Shape = std::clamp<int>(raw[2], 0, 6);
    patch_.lfo1ArpSync = (raw[4] != 0u);
    patch_.lfo2Rate = 0.05f + norm(7) * 19.95f;
    patch_.lfo2Shape = std::clamp<int>(raw[9], 0, 6);
    patch_.lfo2ArpSync = (raw[11] != 0u);
    patch_.osc1Range = std::clamp<int>(raw[14], 0, 2);
    patch_.osc2Range = std::clamp<int>(raw[15], 0, 2);
    patch_.osc1PwmSource = std::clamp<int>(raw[16], 0, 5);
    patch_.osc2TpmSource = std::clamp<int>(raw[17], 0, 5);
    patch_.osc1Pulse = (raw[18] != 0u);
    patch_.osc1Saw = (raw[19] != 0u);
    patch_.oscSync = (raw[20] != 0u);
    patch_.osc1PitchMod = norm(21);
    patch_.osc1PmSource = std::clamp<int>(raw[22], 0, 6);
    patch_.pulseWidth = 0.05f + norm(25) * 0.90f;
    patch_.osc2Level = norm(26);
    patch_.osc2Pitch = norm(27) * 24.0f - 12.0f;
    patch_.osc2ToneMod = norm(28);
    patch_.osc2PitchMod = norm(29);
    patch_.osc2PmSource = std::clamp<int>(raw[32], 0, 6);
    patch_.noiseLevel = norm(33);
    patch_.portaTimeMs = norm(34) * 2000.0f;
    patch_.portaMode = std::clamp<int>(raw[35], 0, 9);
    patch_.pitchBendUp = norm(36) * 24.0f;
    patch_.pitchBendDown = norm(37) * 24.0f;
    patch_.osc1PmMode = std::clamp<int>(raw[38], 0, 1);
    patch_.cutoffHz = std::clamp(20.0f * std::exp2(norm(39) * 10.0f), 20.0f, 20000.0f);
    patch_.hpfCutoffHz = expTime(norm(40), 38.6f, 2383.1f);
    patch_.resonance = norm(41);
    patch_.filterEnvOct = norm(42) * 4.0f * (raw[50] == 0u ? -1.0f : 1.0f);
    patch_.vcfEnvVel = norm(43);
    patch_.vcfPitchBend = norm(44);
    patch_.lfoDepth = norm(45);
    patch_.vcfLfoSelect = std::clamp<int>(raw[46], 0, 1);
    patch_.vcfKeyTrack = norm(49);
    patch_.vcfPoleMode = (raw[51] != 0u) ? 1 : 0;
    patch_.hpfBassBoost = (raw[52] != 0u);
    patch_.attack = expTime(norm(53), 0.001f, 5.0f);
    patch_.decay = expTime(norm(54), 0.005f, 5.0f);
    patch_.sustain = norm(55);
    patch_.release = expTime(norm(56), 0.01f, 8.0f);
    patch_.env1TriggerMode = std::clamp<int>(raw[57], 0, 4);
    patch_.env2Attack = expTime(norm(62), 0.001f, 5.0f);
    patch_.env2Decay = expTime(norm(63), 0.005f, 5.0f);
    patch_.env2Sustain = norm(64);
    patch_.env2Release = expTime(norm(65), 0.01f, 8.0f);
    patch_.env2TriggerMode = std::clamp<int>(raw[66], 0, 4);
    patch_.env3Attack = expTime(norm(71), 0.001f, 5.0f);
    patch_.env3Decay = expTime(norm(72), 0.005f, 5.0f);
    patch_.env3Sustain = norm(73);
    patch_.env3Release = expTime(norm(74), 0.01f, 8.0f);
    patch_.env3TriggerMode = std::clamp<int>(raw[75], 0, 4);
    patch_.levelDb = (raw[80] <= 1u) ? -60.0f : std::clamp(20.0f * std::log10(norm(80)), -60.0f, 0.0f);
    patch_.vcaEnvDepth = norm(81);
    patch_.vcaVelSens = norm(82);
    patch_.pan = norm(83) * 2.0f - 1.0f;
    patch_.triggerMode = std::clamp<int>(raw[86], 0, 3);
    patch_.voiceDrift = norm(88);
    patch_.paramDrift = norm(89);
    patch_.driftRate = norm(90);
    patch_.portaOscBal = std::clamp(static_cast<float>(static_cast<int>(raw[91]) - 128), -128.0f, 127.0f);
    patch_.oscKeyReset = (raw[92] != 0u);

    const int syxSlots = std::min(kModSlotCount, kSysexModSlotCount);
    for (int i = 0; i < syxSlots; ++i)
    {
        const std::size_t b = 93u + static_cast<std::size_t>(i) * 3u;
        auto& s = modSlots_[static_cast<std::size_t>(i)];
        s.source = std::clamp<int>(raw[b], 0, static_cast<int>(ABD::ModSource::kMaxSources) - 1);
        s.destination = std::clamp<int>(raw[b + 1u], 0, static_cast<int>(ABD::ModDestination::kMaxDestinations) - 1);
        s.depth = std::clamp(static_cast<float>(static_cast<int>(raw[b + 2u]) - 128), -128.0f, 127.0f);
        modMatrix_.setRoute(i, static_cast<ABD::ModSource>(s.source), static_cast<ABD::ModDestination>(s.destination), std::clamp(s.depth / 127.0f, -1.0f, 1.0f));
    }
    for (int i = syxSlots; i < kModSlotCount; ++i)
    {
        modSlots_[static_cast<std::size_t>(i)] = {};
        modMatrix_.setRoute(i, ABD::ModSource::kNone, ABD::ModDestination::kNone, 0.0f);
    }

    seqState_.enabled = (raw[117] != 0u);
    seqState_.clockDiv = std::clamp<int>(raw[118], 0, 15);
    seqState_.length = std::clamp<int>(static_cast<int>(raw[119]) + 1, 1, 32);
    seqState_.swingPct = 50.0f + static_cast<float>(std::clamp<int>(raw[120], 0, 25));
    seqState_.keySync = std::clamp<int>(raw[121], 0, 2);
    seqState_.slewRaw = static_cast<float>(raw[122]);
    for (int i = 0; i < 32; ++i)
        seqState_.steps[static_cast<std::size_t>(i)] = std::clamp(static_cast<float>(static_cast<int>(raw[123u + static_cast<std::size_t>(i)]) - 128), -128.0f, 127.0f);
    syncControlSeq();
    controlSeq_.reset();
    lastSeqStep_ = -1;

    fxRack_.loadFromDeepMindRaw242(raw.data());
    fxTailSilentBlocks_ = kMaxFxTailSilentBlocks;

    char nameBuf[17] {};
    for (int i = 0; i < 16; ++i)
    {
        const std::uint8_t c = raw[223u + static_cast<std::size_t>(i)];
        nameBuf[i] = (c >= 32u && c <= 126u) ? static_cast<char>(c) : ' ';
    }
    int end = 15;
    while (end >= 0 && nameBuf[end] == ' ') nameBuf[end--] = '\0';
    setPresetName(nameBuf[0] != '\0' ? nameBuf : "SysEx Patch");
    syncVoices();
    return true;
}

} // namespace abd::engines
