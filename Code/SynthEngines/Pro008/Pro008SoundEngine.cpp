#include "Pro008SoundEngine.h"

#include "Pro008FactoryPresets.h"
#include "Pro008SysExCodec.h"
#include "SynthCore/SemanticRoleHash.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <vector>

namespace abd::engines
{

namespace
{
using Id = Pro008SoundEngine::ControlInputId;

constexpr EngineControlInputDescriptor kControlInputs[] = {
    { static_cast<abd::synth::ModDestinationId>(Id::CutoffOffset),         "cutoff_offset",     "Filter Cutoff",    abd::synth::role::kFilterCutoff,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ResonanceOffset),      "resonance_offset",  "Filter Resonance", abd::synth::role::kFilterResonance,    -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::FilterEnvDepthOffset), "fenv_depth_offset", "Filter Env Depth", abd::synth::role::kFilterEnvDepth,     -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpAttackOffset),      "amp_attack_offset", "Amp Attack",       abd::synth::role::kAmpEnvAttack,        -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpDecayOffset),       "amp_decay_offset",  "Amp Decay",        abd::synth::role::kAmpEnvDecay,         -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpSustainOffset),     "amp_sustain_offset","Amp Sustain",      abd::synth::role::kAmpEnvSustain,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpReleaseOffset),     "amp_release_offset","Amp Release",      abd::synth::role::kAmpEnvRelease,       -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::LfoDepthOffset),       "lfo1_depth_offset", "LFO Depth",        abd::synth::role::kLfo1Depth,           -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::VolumeOffset),         "volume_offset",     "Part Volume",      abd::synth::role::kPartVolume,          -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::PanOffset),            "pan_offset",        "Part Pan",         abd::synth::role::kPartPan,             -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::GlideOffset),          "glide_offset",      "Portamento Time",  abd::synth::role::kPortamentoGlideTime, -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ModWheelOffset),       "mod_wheel_offset",  "Mod Wheel",        abd::synth::role::kModulationWheel,     -1.0f, 1.0f, 1.0f },
};

constexpr int kHartmannCatMap[8] = { 0, 6, 1, 0, 3, 4, 2, 5 };
} // namespace

Pro008SoundEngine::Pro008SoundEngine() noexcept
{
    (void)loadFactoryPreset(0);
}

void Pro008SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    engine_.prepare(sampleRate, maxBlockSize);
    clearControlInputs();
    syncModulatedPatch();
}

void Pro008SoundEngine::reset() noexcept
{
    engine_.reset();
    clearControlInputs();
    hasTriggered_ = false;
    syncModulatedPatch();
}

int Pro008SoundEngine::getFactoryPresetCount() const noexcept
{
    return static_cast<int>(abd::pro008::dsp::getFactoryPresets().size());
}

const char* Pro008SoundEngine::getFactoryPresetName(int index) const noexcept
{
    const auto& list = abd::pro008::dsp::getFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return "Init Saw";
    return list[static_cast<std::size_t>(index)].name;
}

int Pro008SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    const auto& list = abd::pro008::dsp::getFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return 0;
    return kHartmannCatMap[static_cast<std::size_t>(index)];
}

bool Pro008SoundEngine::loadFactoryPreset(int index) noexcept
{
    const auto& list = abd::pro008::dsp::getFactoryPresets();
    if (index < 0 || index >= static_cast<int>(list.size()))
        return false;
    basePatch_ = list[static_cast<std::size_t>(index)].patch;
    updatePresetNameBuffer(list[static_cast<std::size_t>(index)].name);
    (void)engine_.loadFactoryPreset(index);
    syncModulatedPatch();
    return true;
}

const EngineControlInputDescriptor* Pro008SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void Pro008SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t limit = std::min(arraySize, kControlSlotCount);
    for (std::size_t i = 0; i < limit; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
    syncModulatedPatch();
}

void Pro008SoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    syncModulatedPatch();
}

void Pro008SoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    if (ctx.bpm > 10.0)
        engine_.setTempoBpm(ctx.bpm);
    syncModulatedPatch();
}

void Pro008SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const float boostedVel = std::clamp(velocity01 + accent01 * 0.2f, 0.0f, 1.0f);
    hasTriggered_ = true;
    engine_.noteOn(midiNote, boostedVel);
}

void Pro008SoundEngine::noteOff(int midiNote) noexcept
{
    engine_.noteOff(midiNote);
}

void Pro008SoundEngine::allNotesOff() noexcept
{
    engine_.allNotesOff();
}

void Pro008SoundEngine::setSustainPedal(bool down) noexcept
{
    engine_.setSustainPedal(down);
}

bool Pro008SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;

    const bool arpEnabled = basePatch_.arpMode >= 0.5f || engine_.arpConfig().enabled;
    const bool arpOn = arpEnabled && hasTriggered_ && engine_.arpHeldNoteCount() > 0;
    if (engine_.isIdle() && !arpOn)
    {
        hasTriggered_ = false;
        return false;
    }

    syncModulatedPatch();
    engine_.renderBlock(outL, outR, numSamples);

    if (std::fabs(panOffset_) > 1.0e-4f)
    {
        const float pan = std::clamp(panOffset_, -1.0f, 1.0f);
        const float gainL = std::clamp(1.0f - 0.5f * pan, 0.0f, 1.5f);
        const float gainR = std::clamp(1.0f + 0.5f * pan, 0.0f, 1.5f);
        for (int i = 0; i < numSamples; ++i)
        {
            outL[i] *= gainL;
            outR[i] *= gainR;
        }
    }

    const bool active = !engine_.isIdle() || engine_.peakL() > 1.0e-7f || engine_.peakR() > 1.0e-7f;
    if (!active && !arpOn)
        hasTriggered_ = false;
    return active;
}

bool Pro008SoundEngine::loadSysExPatch(const std::uint8_t* data, std::size_t len) noexcept
{
    if (data == nullptr || len == 0)
        return false;
    std::vector<abd::pro008::dsp::SysExPatchEntry> entries;
    abd::pro008::dsp::parseSyxStream(data, len, entries);
    if (entries.empty())
        return false;
    basePatch_ = entries[0].patch;
    const std::string name = entries[0].name.empty() ? "SysEx Patch" : entries[0].name;
    updatePresetNameBuffer(name);
    engine_.setCustomPresetName(name);
    syncModulatedPatch();
    return true;
}

float Pro008SoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto idx = static_cast<std::size_t>(id);
    return (idx < kControlSlotCount) ? controlInputs_[idx] : 0.0f;
}

void Pro008SoundEngine::syncModulatedPatch() noexcept
{
    auto p = basePatch_;
    p.filterCutoff = std::clamp(p.filterCutoff + modOf(Id::CutoffOffset) * 64.0f, 0.0f, 127.0f);
    p.filterResonance = std::clamp(p.filterResonance + modOf(Id::ResonanceOffset) * 64.0f, 0.0f, 127.0f);
    p.filterEnvAmount = std::clamp(p.filterEnvAmount + modOf(Id::FilterEnvDepthOffset) * 64.0f, 0.0f, 127.0f);
    p.ampAttack = std::clamp(p.ampAttack + modOf(Id::AmpAttackOffset) * 64.0f, 0.0f, 127.0f);
    p.ampDecay = std::clamp(p.ampDecay + modOf(Id::AmpDecayOffset) * 64.0f, 0.0f, 127.0f);
    p.ampSustain = std::clamp(p.ampSustain + modOf(Id::AmpSustainOffset) * 64.0f, 0.0f, 127.0f);
    p.ampRelease = std::clamp(p.ampRelease + modOf(Id::AmpReleaseOffset) * 64.0f, 0.0f, 127.0f);
    p.lfoAmount = std::clamp(p.lfoAmount + modOf(Id::LfoDepthOffset) * 64.0f, 0.0f, 127.0f);
    p.mainVolume = std::clamp(p.mainVolume + modOf(Id::VolumeOffset) * 64.0f, 0.0f, 127.0f);
    p.glideAmount = std::clamp(p.glideAmount + modOf(Id::GlideOffset) * 64.0f, 0.0f, 127.0f);
    p.modWheel = std::clamp(p.modWheel + (transport_.modWheel01 + modOf(Id::ModWheelOffset)) * 127.0f, 0.0f, 127.0f);
    p.masterTune = std::clamp(p.masterTune + (transport_.masterTuneSemitones * 100.0f) * (127.0f / 100.0f), 0.0f, 127.0f);

    panOffset_ = modOf(Id::PanOffset);
    engine_.setPatch(p);

    const float pbRange = std::max(1.0f, (basePatch_.pitchbendRange / 127.0f) * 12.0f);
    engine_.setPitchBend(std::clamp(transport_.pitchBendSemitones / pbRange, -1.0f, 1.0f));
    engine_.setAftertouch(std::clamp(transport_.aftertouch01, 0.0f, 1.0f));
    if (transport_.bpm > 10.0)
        engine_.setTempoBpm(transport_.bpm);
}

void Pro008SoundEngine::updatePresetNameBuffer(std::string_view name) noexcept
{
    presetName_.fill('\0');
    const std::size_t n = std::min<std::size_t>(name.size(), presetName_.size() - 1);
    if (n > 0)
        std::memcpy(presetName_.data(), name.data(), n);
}

} // namespace abd::engines
