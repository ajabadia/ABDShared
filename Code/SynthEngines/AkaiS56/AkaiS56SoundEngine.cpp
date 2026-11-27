/*
  AkaiS56SoundEngine.cpp — identidad, ciclo de vida, presets y zonas.

  Todo lo que aqui se fija es diseno propio: nombres de presets nuevos, rangos
  del contrato y mapeo de semantic roles. No se lee la ROM ni se copia un preset.
*/
#include "AkaiS56SoundEngine.h"

#include <algorithm>
#include <cstring>

namespace abd::synth::akai_s56
{
namespace
{
constexpr const char* kPresetNames[AkaiS56SoundEngine::kPresetCount] = {
    "akai_s56_init", "akai_s56_piano", "akai_s56_pad", "akai_s56_bass"
};
} // namespace

void AkaiS56SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    maxBlockSize_ = std::max(1, maxBlockSize);
    for (auto& voice : voices_)
        for (auto& layer : voice.layers)
            layer.filter.prepare(sampleRate_);
}

void AkaiS56SoundEngine::reset() noexcept
{
    allNotesOff();
    voiceCursor_ = 0;
    sustainDown_ = false;
    controlInputs_.fill(0.0f);
    for (auto& voice : voices_)
        for (auto& layer : voice.layers)
            layer.filter.reset();
}

abd::engines::EngineDescriptor AkaiS56SoundEngine::getDescriptor() const noexcept
{
    return { getEngineTypeId(), getEngineDisplayName(), false, true, 64 };
}

void AkaiS56SoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept
{
    waveHandles_.attachPool(pool);
}

void AkaiS56SoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    waveHandles_.releaseAll();
    for (auto& zone : zones_)
    {
        zone.highNote = -1;
        zone.primary = abd::rompler::kInvalidWaveHandle;
        zone.secondary = abd::rompler::kInvalidWaveHandle;
    }
}

void AkaiS56SoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

bool AkaiS56SoundEngine::setZoneWaveHandle(int zoneIndex, bool secondary,
                                           abd::rompler::WaveHandle handle) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return false;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    if (secondary) zone.secondary = handle; else zone.primary = handle;
    return true;
}

void AkaiS56SoundEngine::setZoneRange(int zoneIndex, int lowNote, int highNote, int rootKey) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.lowNote = std::clamp(lowNote, 0, 127);
    zone.highNote = std::clamp(highNote, zone.lowNote, 127);
    zone.rootKey = std::clamp(rootKey, 21, 127);
}

void AkaiS56SoundEngine::setZoneVelocity(int zoneIndex, int lowVel, int highVel) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.lowVel = std::clamp(lowVel, 1, 127);
    zone.highVel = std::clamp(highVel, zone.lowVel, 127);
}

void AkaiS56SoundEngine::setZoneShape(int zoneIndex, float fineCents, int loopStart,
                                      int loopEnd, int mode) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.fineCents = std::clamp(fineCents, -50.0f, 50.0f);
    zone.loopStart = std::clamp(loopStart, 0, 65535);
    zone.loopEnd = std::clamp(loopEnd, zone.loopStart + 1, 65535);
    zone.mode = (mode >= 0 && mode <= 2)
        ? static_cast<PlaybackMode>(mode) : PlaybackMode::ForwardLoop;
}

void AkaiS56SoundEngine::setDefaultZone(abd::rompler::WaveHandle handle) noexcept
{
    for (auto& zone : zones_)
    {
        zone.highNote = -1;
        zone.primary = abd::rompler::kInvalidWaveHandle;
        zone.secondary = abd::rompler::kInvalidWaveHandle;
    }
    auto& zone = zones_[0];
    zone.lowNote = 0;
    zone.highNote = 127;
    zone.rootKey = 60;
    zone.lowVel = 1;
    zone.highVel = 127;
    zone.loopStart = 0;
    zone.loopEnd = 1023;
    zone.mode = PlaybackMode::ForwardLoop;
    zone.primary = handle;
    collectZoneHandles();
}

abd::rompler::WaveHandle AkaiS56SoundEngine::getZoneWaveHandle(int zoneIndex, bool secondary) const noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return abd::rompler::kInvalidWaveHandle;
    const auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    return secondary ? zone.secondary : zone.primary;
}

void AkaiS56SoundEngine::collectZoneHandles() noexcept
{
    std::vector<abd::rompler::WaveHandle> handles;
    handles.reserve(static_cast<std::size_t>(kZoneCount * 2));
    for (const auto& zone : zones_)
    {
        if (zone.primary != abd::rompler::kInvalidWaveHandle) handles.push_back(zone.primary);
        if (zone.secondary != abd::rompler::kInvalidWaveHandle) handles.push_back(zone.secondary);
    }
    std::sort(handles.begin(), handles.end());
    handles.erase(std::unique(handles.begin(), handles.end()), handles.end());
    waveHandles_.adopt(std::move(handles));
}

const char* AkaiS56SoundEngine::getFactoryPresetName(int index) const noexcept
{
    if (index < 0 || index >= kPresetCount) return "";
    return kPresetNames[index];
}

int AkaiS56SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index > 0 && index < kPresetCount) ? 1 : 0;
}

void AkaiS56SoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    const std::size_t limit = std::min(name.size(), currentPresetName_.size() - 1);
    std::memcpy(currentPresetName_.data(), name.data(), limit);
    currentPresetName_[limit] = '\0';
}

bool AkaiS56SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount)
        return false;
    applyFactoryPreset(index);
    return true;
}

void AkaiS56SoundEngine::applyFactoryPreset(int index) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        params_[static_cast<std::size_t>(i)] = kParamInfo[i].def;

    auto set = [&](ParamId id, float value) noexcept
    {
        params_[static_cast<int>(id)] = std::clamp(value,
            kParamInfo[static_cast<int>(id)].lo, kParamInfo[static_cast<int>(id)].hi);
    };
    if (index == 1) // piano: ataque corto, corte alto
    {
        set(ParamId::AmpAttack, 2.0f); set(ParamId::AmpRelease, 20.0f);
        set(ParamId::CutoffFreq, 85.0f); set(ParamId::FilterType, 0.0f);
    }
    else if (index == 2) // pad: envolventes largas y LFO suave
    {
        set(ParamId::AmpAttack, 45.0f); set(ParamId::AmpRelease, 65.0f);
        set(ParamId::FiltAttack, 40.0f); set(ParamId::Lfo1Depth, 20.0f);
        set(ParamId::Lfo1Rate, 18.0f);
    }
    else if (index == 3) // bass: corte bajo y resonancia media
    {
        set(ParamId::CutoffFreq, 30.0f); set(ParamId::Resonance, 45.0f);
        set(ParamId::AmpAttack, 1.0f); set(ParamId::AmpRelease, 12.0f);
    }
    activePresetIndex_ = index;
    setCurrentPresetName(kPresetNames[index]);
}

const abd::engines::EngineControlInputDescriptor* AkaiS56SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    using namespace abd::synth::role;
    static constexpr abd::engines::EngineControlInputDescriptor descriptors[kNumControlInputs] = {
        { 1, "cutoff",    "Filter Cutoff",    kFilterCutoff,     -1.0f, 1.0f, 1.0f },
        { 2, "resonance", "Filter Resonance", kFilterResonance,  -1.0f, 1.0f, 1.0f },
        { 3, "attack",    "Amp Attack",       kAmpEnvAttack,     -1.0f, 1.0f, 1.0f },
        { 4, "release",   "Amp Release",      kAmpEnvRelease,    -1.0f, 1.0f, 1.0f },
        { 5, "lfoDepth",  "LFO 1 Depth",      kLfo1Depth,        -1.0f, 1.0f, 1.0f },
        { 6, "pitchBend", "Pitch Bend",       kPitchBendUpRange, -1.0f, 1.0f, 1.0f },
        { 7, "pan",       "Pan",              kPartPan,          -1.0f, 1.0f, 1.0f },
        { 8, "level",     "Level",            kPartVolume,       -1.0f, 1.0f, 1.0f },
    };
    outCount = kNumControlInputs;
    return descriptors;
}

void AkaiS56SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t count = std::min(arraySize, controlInputs_.size());
    for (std::size_t i = 0; i < count; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
}

void AkaiS56SoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); }
void AkaiS56SoundEngine::setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept { transport_ = ctx; }

} // namespace abd::synth::akai_s56
