#include "MikroViusSoundEngine.h"

#include "SynthCore/SemanticRoleHash.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace abd::engines
{

namespace
{
using Id = MikroViusSoundEngine::ControlInputId;

constexpr EngineControlInputDescriptor kControlInputs[] = {
    { static_cast<abd::synth::ModDestinationId>(Id::CutoffOffset),         "cutoff_offset",     "Filter Cutoff",    abd::synth::role::kFilterCutoff,        -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ResonanceOffset),      "resonance_offset",  "Filter Resonance", abd::synth::role::kFilterResonance,     -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::FilterEnvDepthOffset), "fenv_depth_offset", "Filter Env Depth", abd::synth::role::kFilterEnvDepth,      -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpAttackOffset),      "amp_attack_offset", "Amp Attack",       abd::synth::role::kAmpEnvAttack,         -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpDecayOffset),       "amp_decay_offset",  "Amp Decay",        abd::synth::role::kAmpEnvDecay,          -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpSustainOffset),     "amp_sustain_offset","Amp Sustain",      abd::synth::role::kAmpEnvSustain,        -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::AmpReleaseOffset),     "amp_release_offset","Amp Release",      abd::synth::role::kAmpEnvRelease,        -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::LfoDepthOffset),       "lfo1_depth_offset", "LFO Depth",        abd::synth::role::kLfo1Depth,            -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::VolumeOffset),         "volume_offset",     "Part Volume",      abd::synth::role::kPartVolume,           -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::PanOffset),            "pan_offset",        "Part Pan",         abd::synth::role::kPartPan,              -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::GlideOffset),          "glide_offset",      "Portamento Time",  abd::synth::role::kPortamentoGlideTime,  -1.0f, 1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(Id::ModWheelOffset),       "mod_wheel_offset",  "Mod Wheel",        abd::synth::role::kModulationWheel,      -1.0f, 1.0f, 1.0f },
};
} // namespace

MikroViusSoundEngine::MikroViusSoundEngine() noexcept
{
    loadFactoryPreset(0);
}

void MikroViusSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    core_.prepare(sampleRate, maxBlockSize);
    clearControlInputs();
    syncControls();
}

void MikroViusSoundEngine::reset() noexcept
{
    core_.reset();
    midiPitchBendSt_ = 0.0f;
    midiModWheel01_ = 0.0f;
    midiAftertouch01_ = 0.0f;
    clearControlInputs();
    syncControls();
}

const char* MikroViusSoundEngine::getFactoryPresetName(int index) const noexcept
{
    return abd::mikrovius::getFactoryPresetName(index);
}

int MikroViusSoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return abd::mikrovius::getFactoryPresetCategory(index);
}

bool MikroViusSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= abd::mikrovius::kFactoryPresetCount)
        return false;
    core_.loadPatch(abd::mikrovius::getFactoryPreset(index));
    updatePresetNameBuffer(abd::mikrovius::getFactoryPresetName(index));
    return true;
}

bool MikroViusSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (key == "max_voices")
    {
        if (!std::isfinite(value))
            return false;
        setMaxVoices(static_cast<int>(std::lround(value)));
        return true;
    }
    return abd::mikrovius::setParamByKey(core_.patchMutable(), key, value);
}

bool MikroViusSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "max_voices")
    {
        outValue = static_cast<float>(maxVoices());
        return true;
    }
    return abd::mikrovius::getParamByKey(core_.patch(), key, outValue);
}

std::string MikroViusSoundEngine::serializeStateJson() const
{
    return abd::mikrovius::serializePatchJson(core_.patch());
}

bool MikroViusSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::mikrovius::MikroViusPatch parsed {};
    if (!abd::mikrovius::deserializePatchJson(jsonText, parsed))
        return false;
    core_.loadPatch(parsed);
    char nameBuf[32] {};
    const std::size_t nameLen = parsed.getNameInto(nameBuf, sizeof(nameBuf));
    updatePresetNameBuffer(std::string_view(nameBuf, nameLen));
    return true;
}

const EngineControlInputDescriptor* MikroViusSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void MikroViusSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t limit = std::min(arraySize, kControlSlotCount);
    for (std::size_t i = 0; i < limit; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
    syncControls();
}

void MikroViusSoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    syncControls();
}

void MikroViusSoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    syncControls();
}

void MikroViusSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const float boostedVel = std::clamp(velocity01 + accent01 * 0.2f, 0.0f, 1.0f);
    core_.noteOn(midiNote, boostedVel);
}

void MikroViusSoundEngine::noteOff(int midiNote) noexcept
{
    core_.noteOff(midiNote);
}

void MikroViusSoundEngine::allNotesOff() noexcept
{
    core_.allNotesOff();
}

void MikroViusSoundEngine::setPitchBendSemitones(float semitones) noexcept
{
    midiPitchBendSt_ = semitones;
    syncControls();
}

void MikroViusSoundEngine::setModWheel01(float value01) noexcept
{
    midiModWheel01_ = std::clamp(value01, 0.0f, 1.0f);
    syncControls();
}

void MikroViusSoundEngine::setAftertouch01(float value01) noexcept
{
    midiAftertouch01_ = std::clamp(value01, 0.0f, 1.0f);
    syncControls();
}

void MikroViusSoundEngine::setSustainPedal(bool down) noexcept
{
    core_.setSustainPedal(down);
}

bool MikroViusSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    return core_.render(outL, outR, numSamples);
}

bool MikroViusSoundEngine::loadSysExPatch(const std::uint8_t* data, std::size_t len, bool verifyChecksum) noexcept
{
    abd::mikrovius::MikroViusPatch parsed {};
    if (!abd::mikrovius::parseSysExSingle(data, len, parsed, verifyChecksum))
        return false;
    core_.loadPatch(parsed);
    char nameBuf[32] {};
    const std::size_t nameLen = parsed.getNameInto(nameBuf, sizeof(nameBuf));
    updatePresetNameBuffer(std::string_view(nameBuf, nameLen));
    return true;
}

float MikroViusSoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto idx = static_cast<std::size_t>(id);
    return (idx < kControlSlotCount) ? controlInputs_[idx] : 0.0f;
}

void MikroViusSoundEngine::syncControls() noexcept
{
    auto& c = core_.controlOffsets();
    c.cutoff = modOf(Id::CutoffOffset);
    c.resonance = modOf(Id::ResonanceOffset);
    c.filterEnv = modOf(Id::FilterEnvDepthOffset);
    c.ampAttack = modOf(Id::AmpAttackOffset);
    c.ampDecay = modOf(Id::AmpDecayOffset);
    c.ampSustain = modOf(Id::AmpSustainOffset);
    c.ampRelease = modOf(Id::AmpReleaseOffset);
    c.lfoDepth = modOf(Id::LfoDepthOffset);
    c.volume = modOf(Id::VolumeOffset);
    c.pan = modOf(Id::PanOffset);
    c.glide = modOf(Id::GlideOffset);
    c.pitchBend = std::clamp((transport_.pitchBendSemitones + midiPitchBendSt_) / 2.0f, -1.0f, 1.0f);
    c.modWheel = std::clamp(transport_.modWheel01 + midiModWheel01_ + modOf(Id::ModWheelOffset), 0.0f, 1.0f);
    c.aftertouch = std::clamp(transport_.aftertouch01 + midiAftertouch01_, 0.0f, 1.0f);
    c.bpm = (transport_.bpm > 20.0) ? transport_.bpm : 120.0;
}

void MikroViusSoundEngine::updatePresetNameBuffer(std::string_view name) noexcept
{
    presetName_.fill('\0');
    const std::size_t n = std::min<std::size_t>(name.size(), presetName_.size() - 1);
    if (n > 0)
        std::memcpy(presetName_.data(), name.data(), n);
}

} // namespace abd::engines
