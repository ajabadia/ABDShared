#include "Sys1mSoundEngine.h"

#include "Sys1mFactoryPresets.h"
#include "SynthCore/SemanticRoleHash.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace abd::engines
{

namespace
{
using Id = Sys1mSoundEngine::ControlInputId;

constexpr EngineControlInputDescriptor kControlInputs[] = {
    { static_cast<abd::synth::ModDestinationId>(Id::CutoffOffset),         "cutoff_offset",     "Filter Cutoff",    abd::synth::role::kFilterCutoff,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ResonanceOffset),      "resonance_offset",  "Filter Resonance", abd::synth::role::kFilterResonance,    -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::FilterEnvDepthOffset), "fenv_depth_offset", "Filter Env Depth", abd::synth::role::kFilterEnvDepth,     -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpAttackOffset),      "amp_attack_offset", "Amp Attack",       abd::synth::role::kAmpEnvAttack,        -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpDecayOffset),       "amp_decay_offset",  "Amp Decay",        abd::synth::role::kAmpEnvDecay,         -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpSustainOffset),     "amp_sustain_offset","Amp Sustain",      abd::synth::role::kAmpEnvSustain,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpReleaseOffset),     "amp_release_offset","Amp Release",      abd::synth::role::kAmpEnvRelease,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::LfoRateOffset),        "lfo1_rate_offset",  "LFO Rate",         abd::synth::role::kLfo1Rate,            -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::LfoDepthOffset),       "lfo1_depth_offset", "LFO Depth",        abd::synth::role::kLfo1Depth,           -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::VolumeOffset),         "volume_offset",     "Part Volume",      abd::synth::role::kPartVolume,          -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::PanOffset),            "pan_offset",        "Part Pan",         abd::synth::role::kPartPan,             -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::GlideOffset),          "glide_offset",      "Portamento Time",  abd::synth::role::kPortamentoGlideTime, -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ModWheelOffset),       "mod_wheel_offset",  "Mod Wheel",        abd::synth::role::kModulationWheel,     -1.0f, 1.0f, 1.0f },
};
} // namespace

Sys1mSoundEngine::Sys1mSoundEngine() noexcept
{
    (void)loadFactoryPreset(0);
}

void Sys1mSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    engine_.prepare(static_cast<abd::synth::PhaseReal>(sampleRate), maxBlockSize);
    clearControlInputs();
    silentSamples_ = 0;
    syncModulatedPatch();
}

void Sys1mSoundEngine::reset() noexcept
{
    engine_.reset();
    clearControlInputs();
    hasTriggered_ = false;
    silentSamples_ = 0;
    syncModulatedPatch();
}

int Sys1mSoundEngine::getFactoryPresetCount() const noexcept
{
    return static_cast<int>(abd::sys1m::dsp::getSys1mFactoryPresets().size());
}

const char* Sys1mSoundEngine::getFactoryPresetName(int index) const noexcept
{
    const auto& list = abd::sys1m::dsp::getSys1mFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return "Init ACB Saw";
    return list[static_cast<std::size_t>(index)].name;
}

int Sys1mSoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    const auto& list = abd::sys1m::dsp::getSys1mFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return 0;
    return list[static_cast<std::size_t>(index)].categoryId;
}

bool Sys1mSoundEngine::loadFactoryPreset(int index) noexcept
{
    const auto& list = abd::sys1m::dsp::getSys1mFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return false;
    basePatch_ = list[static_cast<std::size_t>(index)].patch;
    updatePresetNameBuffer(list[static_cast<std::size_t>(index)].name);
    syncModulatedPatch();
    return true;
}

const EngineControlInputDescriptor* Sys1mSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void Sys1mSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr) return;
    const std::size_t limit = std::min(arraySize, kControlSlotCount);
    for (std::size_t i = 0; i < limit; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
    syncModulatedPatch();
}

void Sys1mSoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    syncModulatedPatch();
}

void Sys1mSoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    if (std::isfinite(ctx.bpm) && ctx.bpm >= 20.0 && ctx.bpm <= 300.0)
        basePatch_.tempoBpm = static_cast<float>(ctx.bpm);
    syncModulatedPatch();
}

void Sys1mSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const float vel = std::clamp(velocity01 + accent01 * 0.2f, 0.0f, 1.0f);
    hasTriggered_ = true;
    silentSamples_ = 0;
    engine_.noteOn(midiNote, vel);
}

void Sys1mSoundEngine::noteOff(int midiNote) noexcept
{
    engine_.noteOff(midiNote);
}

void Sys1mSoundEngine::allNotesOff() noexcept
{
    engine_.allNotesOff();
}

void Sys1mSoundEngine::setSustainPedal(bool down) noexcept
{
    engine_.setSustainPedal(down);
}

bool Sys1mSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || numSamples <= 0) return false;
    float* right = outR ? outR : outL;

    if (!hasTriggered_ || (engine_.activeVoiceCount() == 0 && silentSamples_ >= 2048))
    {
        std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        if (right != outL)
            std::memset(right, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        return false;
    }

    engine_.setPitchBend(std::clamp(transport_.pitchBendSemitones / std::max(1, modulatedPatch_.bendRangeSt), -1.0f, 1.0f));
    engine_.renderBlock(outL, right, numSamples);

    float peak = 0.0f;
    for (int i = 0; i < numSamples; ++i)
        peak = std::max(peak, std::max(std::abs(outL[i]), std::abs(right[i])));

    if (engine_.activeVoiceCount() == 0 && peak < 1.0e-6f)
        silentSamples_ += numSamples;
    else
        silentSamples_ = 0;
    return true;
}

float Sys1mSoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto idx = static_cast<std::size_t>(id);
    return (idx < kControlSlotCount) ? controlInputs_[idx] : 0.0f;
}

void Sys1mSoundEngine::syncModulatedPatch() noexcept
{
    modulatedPatch_ = basePatch_;
    const float cutMod = modOf(ControlInputId::CutoffOffset);
    if (cutMod != 0.0f)
        modulatedPatch_.lpfCutoffHz = std::clamp(basePatch_.lpfCutoffHz * std::exp2(cutMod * 3.0f), 21.4375f, 21000.0f);
    modulatedPatch_.lpfResPct = std::clamp(basePatch_.lpfResPct + modOf(ControlInputId::ResonanceOffset) * 50.0f, 0.0f, 100.0f);
    modulatedPatch_.filterEnvDepthPct = std::clamp(basePatch_.filterEnvDepthPct + modOf(ControlInputId::FilterEnvDepthOffset) * 100.0f, -100.0f, 100.0f);
    modulatedPatch_.ampAttackSec = std::clamp(basePatch_.ampAttackSec * std::exp2(modOf(ControlInputId::AmpAttackOffset) * 2.0f), 0.0005f, 4.45f);
    modulatedPatch_.ampDecaySec = std::clamp(basePatch_.ampDecaySec * std::exp2(modOf(ControlInputId::AmpDecayOffset) * 2.0f), 0.005f, 2.205f);
    modulatedPatch_.ampSustainPct = std::clamp(basePatch_.ampSustainPct + modOf(ControlInputId::AmpSustainOffset) * 100.0f, 0.0f, 100.0f);
    modulatedPatch_.ampReleaseSec = std::clamp(basePatch_.ampReleaseSec * std::exp2(modOf(ControlInputId::AmpReleaseOffset) * 2.0f), 0.015f, 2.86f);
    modulatedPatch_.lfoRateHz = std::clamp(basePatch_.lfoRateHz * std::exp2(modOf(ControlInputId::LfoRateOffset) * 2.0f), 0.0498046875f, 196.0f);
    modulatedPatch_.lfoFilterDepthPct = std::clamp(basePatch_.lfoFilterDepthPct + modOf(ControlInputId::LfoDepthOffset) * 100.0f, -100.0f, 100.0f);
    modulatedPatch_.masterVolumePct = std::clamp(basePatch_.masterVolumePct + modOf(ControlInputId::VolumeOffset) * 50.0f, 0.0f, 100.0f);
    modulatedPatch_.panpotPct = std::clamp(basePatch_.panpotPct + modOf(ControlInputId::PanOffset) * 100.0f, -100.0f, 100.0f);
    modulatedPatch_.portamentoSec = std::clamp(basePatch_.portamentoSec + modOf(ControlInputId::GlideOffset) * 0.5f, 0.0f, 1.15f);
    modulatedPatch_.modWheel = std::clamp(basePatch_.modWheel + transport_.modWheel01 + modOf(ControlInputId::ModWheelOffset), 0.0f, 1.0f);
    modulatedPatch_.transposeSemitones = std::clamp(
        basePatch_.transposeSemitones + static_cast<int>(std::lround(transport_.masterTuneSemitones)), -24, 24);
    engine_.setPatch(modulatedPatch_);
}

void Sys1mSoundEngine::updatePresetNameBuffer(std::string_view name) noexcept
{
    presetName_.fill('\0');
    const std::size_t n = std::min(name.size(), presetName_.size() - 1u);
    if (n > 0u) std::memcpy(presetName_.data(), name.data(), n);
}

} // namespace abd::engines
