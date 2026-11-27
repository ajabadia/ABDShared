/*
  AkaiS950SoundEngine.cpp — identidad, ciclo de vida, zonas y presets propios.

  Los nombres de preset son NUESTROS: no se han leido presets del disco ni de la
  ROM. Solo se conservan los rangos del contrato de campos del S950.
*/
#include "AkaiS950SoundEngine.h"

#include <algorithm>
#include <cstring>

namespace abd::synth::akai_s950
{
namespace
{
constexpr const char* kPresetNames[kPresetCount] = {
    "akai_s950_init", "akai_s950_keys", "akai_s950_pad", "akai_s950_bass"
};
} // namespace

void AkaiS950SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
    maxBlockSize_ = std::max(1, maxBlockSize);
    for (auto& voice : voices_)
        for (auto& filter : voice.filters)
            filter.prepare(sampleRate_);
}

void AkaiS950SoundEngine::reset() noexcept
{
    allNotesOff();
    voiceCursor_ = 0;
    sustainDown_ = false;
    controlInputs_.fill(0.0f);
    for (auto& voice : voices_)
        for (auto& filter : voice.filters)
            filter.reset();
}

abd::engines::EngineDescriptor AkaiS950SoundEngine::getDescriptor() const noexcept
{
    // `maxRecommendedInstances` es el numero de parts/host, no la polifonia:
    // 8 voces por instancia y 64 instancias preasignadas como en S56.
    return {getEngineTypeId(), getEngineDisplayName(), false, true, 64};
}

void AkaiS950SoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept
{
    waveHandles_.attachPool(pool);
}

void AkaiS950SoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    waveHandles_.releaseAll();
    for (auto& zone : zones_)
    {
        zone.highKey = -1;
        zone.hasParams = false;
        zone.soft = abd::rompler::kInvalidWaveHandle;
        zone.loud = abd::rompler::kInvalidWaveHandle;
    }
}

void AkaiS950SoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

bool AkaiS950SoundEngine::setZoneWaveHandle(int zoneIndex, bool loud,
                                            abd::rompler::WaveHandle handle) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return false;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    if (loud) zone.loud = handle; else zone.soft = handle;
    return true;
}

void AkaiS950SoundEngine::setZoneRange(int zoneIndex, int lowKey, int highKey,
                                       int velocitySwitch) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.lowKey = std::clamp(lowKey, 0, 127);
    zone.highKey = std::clamp(highKey, zone.lowKey, 127);
    zone.velocitySwitch = std::clamp(velocitySwitch, 1, 128);
}

void AkaiS950SoundEngine::setZoneParams(int zoneIndex, const ParamArray& params) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.params = params;
    zone.hasParams = true;
}

void AkaiS950SoundEngine::setZoneFlags(int zoneIndex, int flags) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.constantPitch = (flags & 0x01) != 0;
    zone.lfoDesync = (flags & 0x04) != 0;
    zone.oneShot = (flags & 0x08) != 0;
    zone.velocityReleaseOn = (flags & 0x10) != 0;
}

void AkaiS950SoundEngine::setZoneVoiceShape(int zoneIndex, bool loud, float fineCents,
                                            int transpose, int filterPanel,
                                            float loudness) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    // 0..255 en 1/16 de semitono: hasta 1593.75 cents. Recortar a +/-50 seria
    // perder tres cuartos de la curva de afinacion del keygroup.
    float& targetFine = loud ? zone.loudFineCents : zone.fineCents;
    int& targetTranspose = loud ? zone.loudTranspose : zone.transpose;
    int& targetFilter = loud ? zone.loudFilterPanel : zone.filterPanel;
    float& targetLoudness = loud ? zone.loudLoudness : zone.loudness;
    targetFine = std::clamp(fineCents, 0.0f, 1600.0f);
    targetTranspose = std::clamp(transpose, -50, 50);
    targetFilter = std::clamp(filterPanel, 0, 99);
    targetLoudness = std::clamp(loudness, -50.0f, 50.0f);
}

void AkaiS950SoundEngine::setZoneShape(int zoneIndex, float fineCents, int transpose,
                                       int filterPanel, float loudness, int flags) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return;
    setZoneVoiceShape(zoneIndex, false, fineCents, transpose, filterPanel, loudness);
    setZoneVoiceShape(zoneIndex, true, fineCents, transpose, filterPanel, loudness);
    setZoneFlags(zoneIndex, flags);
}

void AkaiS950SoundEngine::setDefaultZone(abd::rompler::WaveHandle handle) noexcept
{
    for (auto& zone : zones_)
    {
        zone.highKey = -1;
        zone.soft = abd::rompler::kInvalidWaveHandle;
        zone.loud = abd::rompler::kInvalidWaveHandle;
    }
    auto& zone = zones_[0];
    zone.hasParams = false;
    zone.lowKey = 0;
    zone.highKey = 127;
    zone.velocitySwitch = 128;
    zone.fineCents = 0.0f;
    zone.transpose = 0;
    zone.filterPanel = 70;
    zone.loudness = 0.0f;
    zone.soft = handle;
    collectZoneHandles();
}

abd::rompler::WaveHandle AkaiS950SoundEngine::getZoneWaveHandle(int zoneIndex,
                                                                bool loud) const noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount)
        return abd::rompler::kInvalidWaveHandle;
    const auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    return loud ? zone.loud : zone.soft;
}

int AkaiS950SoundEngine::findZoneForNote(int note, int velocity) const noexcept
{
    return findZone(zones_, note, velocity);
}

void AkaiS950SoundEngine::collectZoneHandles() noexcept
{
    std::vector<abd::rompler::WaveHandle> handles;
    handles.reserve(static_cast<std::size_t>(kZoneCount * 2));
    for (const auto& zone : zones_)
    {
        if (zone.soft != abd::rompler::kInvalidWaveHandle) handles.push_back(zone.soft);
        if (zone.loud != abd::rompler::kInvalidWaveHandle) handles.push_back(zone.loud);
    }
    std::sort(handles.begin(), handles.end());
    handles.erase(std::unique(handles.begin(), handles.end()), handles.end());
    waveHandles_.adopt(std::move(handles));
}

const char* AkaiS950SoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : "";
}

int AkaiS950SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return index > 0 && index < kPresetCount ? 1 : 0;
}

void AkaiS950SoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    const std::size_t limit = std::min(name.size(), currentPresetName_.size() - 1);
    std::memcpy(currentPresetName_.data(), name.data(), limit);
    currentPresetName_[limit] = '\0';
}

bool AkaiS950SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount)
        return false;
    applyFactoryPreset(index);
    return true;
}

void AkaiS950SoundEngine::applyFactoryPreset(int index) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        params_[static_cast<std::size_t>(i)] = kParamInfo[i].def;

    const auto set = [this](ParamId id, float value) noexcept
    {
        const auto i = static_cast<std::size_t>(id);
        params_[i] = std::clamp(value, kParamInfo[i].lo, kParamInfo[i].hi);
    };
    if (index == 1) // teclas: ataque corto, VCF alto
    {
        set(ParamId::VcaAttack, 2.0f); set(ParamId::VcaRelease, 15.0f);
        set(ParamId::SoftFilter, 85.0f); set(ParamId::LoudFilter, 90.0f);
    }
    else if (index == 2) // pad: envolventes largas y LFO
    {
        set(ParamId::VcaAttack, 60.0f); set(ParamId::VcaRelease, 70.0f);
        set(ParamId::VcfAttack, 50.0f); set(ParamId::LfoDepth, 30.0f);
        set(ParamId::LfoRate, 20.0f);
    }
    else if (index == 3) // bajo: corte bajo, WARP corto
    {
        set(ParamId::SoftFilter, 25.0f); set(ParamId::LoudFilter, 35.0f);
        set(ParamId::VcfAmount, 30.0f); set(ParamId::WarpDepth, 20.0f);
        set(ParamId::VcaRelease, 10.0f);
    }
    activePresetIndex_ = index;
    setCurrentPresetName(kPresetNames[index]);
}

const abd::engines::EngineControlInputDescriptor*
AkaiS950SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    using namespace abd::synth::role;
    static constexpr abd::engines::EngineControlInputDescriptor descriptors[kNumControlInputs] = {
        {1, "cutoff", "VCF Filter",      kFilterCutoff,    -1.0f, 1.0f, 1.0f},
        {2, "resonance", "Resonance",    kFilterResonance, -1.0f, 1.0f, 1.0f},
        {3, "attack", "VCA Attack",      kAmpEnvAttack,    -1.0f, 1.0f, 1.0f},
        {4, "release", "VCA Release",    kAmpEnvRelease,   -1.0f, 1.0f, 1.0f},
        {5, "lfoDepth", "LFO Depth",     kLfo1Depth,       -1.0f, 1.0f, 1.0f},
        {6, "warp", "Warp Depth",        abd::synth::hashSemanticRole("WarpDepth"), -1.0f, 1.0f, 1.0f},
        {7, "pan", "Pan",                kPartPan,         -1.0f, 1.0f, 1.0f},
        {8, "level", "Level",            kPartVolume,      -1.0f, 1.0f, 1.0f},
    };
    outCount = kNumControlInputs;
    return descriptors;
}

void AkaiS950SoundEngine::setControlInputs(const float* valuesByDestId,
                                           std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t count = std::min(arraySize, controlInputs_.size());
    for (std::size_t i = 0; i < count; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
}

void AkaiS950SoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); }
void AkaiS950SoundEngine::setTransportContext(
    const abd::engines::EngineTransportContext& ctx) noexcept { transport_ = ctx; }

} // namespace abd::synth::akai_s950
