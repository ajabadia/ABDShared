/*
  AkaiZ48SoundEngine.cpp — identidad, ciclo de vida, PCM y presets propios.

  Los nombres de preset son NUESTROS. No se leen presets de disco ni de ROM y no
  se copia ninguna curva del oraculo al repositorio.
*/
#include "AkaiZ48SoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <utility>

namespace abd::synth::akai_z48
{

void AkaiZ48SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
    maxBlockSize_ = std::max(1, maxBlockSize);
    stretch_.prepare(sampleRate_);
    voicePool_.prepare(sampleRate_);
    // 32 voces con samples de 8 bit, 64 con samples de 16/24 bit.
    updatePolyphony();
    voicePool_.setPartialBudget(4);
    refreshRenderConfig();
}

void AkaiZ48SoundEngine::reset() noexcept
{
    allNotesOff();
    voicePool_.reset();
    controlInputs_.fill(0.0f);
    transport_ = {};
    sustainDown_ = false;
    refreshRenderConfig();
}

abd::engines::EngineDescriptor AkaiZ48SoundEngine::getDescriptor() const noexcept
{
    // Hasta 64 voces por instancia segun profundidad de sample.
    return {getEngineTypeId(), getEngineDisplayName(), false, true, kMaxVoices};
}

void AkaiZ48SoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept
{
    waveHandles_.attachPool(pool);
}

bool AkaiZ48SoundEngine::makeStretchedWave(const abd::rompler::WaveAsset& source,
                                           abd::rompler::WaveAsset& destination) const
{
    // Lee los parametros del CDD. El modo 0 desactiva el procesado; el resto
    // usan la misma ventana propia generada en prepare(), sin datos de ROM.
    return stretch_.makeStretchedAsset(
        source, destination,
        static_cast<int>(std::lround(param(GlobalParamId::StretchMode))),
        static_cast<int>(std::lround(param(GlobalParamId::StretchAmount))),
        static_cast<int>(std::lround(param(GlobalParamId::StretchQuality))),
        static_cast<int>(std::lround(param(GlobalParamId::OriginalTempo))),
        static_cast<int>(std::lround(param(GlobalParamId::TargetTempo))));
}

void AkaiZ48SoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

void AkaiZ48SoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    waveHandles_.releaseAll();
    for (auto& group : keygroups_)
    {
        group.configured = false;
        group.highKey = -1;
        for (auto& zone : group.zones)
        {
            zone = Zone {};
        }
    }
}

bool AkaiZ48SoundEngine::setKeygroupWaveHandle(int group, int zone,
                                               abd::rompler::WaveHandle handle) noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return false;
    auto& target = keygroups_[static_cast<std::size_t>(group)]
                       .zones[static_cast<std::size_t>(zone)];
    const auto* pool = waveHandles_.pool();
    if (pool == nullptr)
        return false;
    const auto* asset = handle == abd::rompler::kInvalidWaveHandle ? nullptr : pool->get(handle);
    if (handle != abd::rompler::kInvalidWaveHandle && asset == nullptr)
        return false;
    waveHandles_.replaceHandle(target.handle, handle, true);
    target.handle = handle;
    target.asset = asset;
    target.configured = handle != abd::rompler::kInvalidWaveHandle;
    return true;
}

void AkaiZ48SoundEngine::setKeygroupRange(int group, int lowKey, int highKey) noexcept
{
    if (group < 0 || group >= kKeygroupCount)
        return;
    auto& target = keygroups_[static_cast<std::size_t>(group)];
    target.lowKey = std::clamp(lowKey, 0, 127);
    target.highKey = std::clamp(highKey, target.lowKey, 127);
    target.configured = true;
}

abd::rompler::WaveHandle AkaiZ48SoundEngine::getKeygroupWaveHandle(int group, int zone) const noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return abd::rompler::kInvalidWaveHandle;
    return keygroups_[static_cast<std::size_t>(group)]
        .zones[static_cast<std::size_t>(zone)].handle;
}

const char* AkaiZ48SoundEngine::getFactoryPresetName(int index) const noexcept
{
    static constexpr const char* names[kPresetCount] = {"akai_z48_init", "akai_z48_keys"};
    if (index < 0 || index >= kPresetCount)
        return "";
    return names[index];
}

void AkaiZ48SoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    const std::size_t count = std::min(name.size(), currentPresetName_.size() - 1);
    std::memcpy(currentPresetName_.data(), name.data(), count);
    currentPresetName_[count] = '\0';
}

void AkaiZ48SoundEngine::applyFactoryPreset(int index) noexcept
{
    for (int i = 0; i < kGlobalParamCount; ++i)
        globalParams_[static_cast<std::size_t>(i)] = kGlobalParamInfo[i].def;
    fx1Send_ = fx2Send_ = 0.0f;
    if (index == 1)
    {
        globalParams_[static_cast<std::size_t>(GlobalParamId::Filter1Cutoff)] = 82.0f;
        globalParams_[static_cast<std::size_t>(GlobalParamId::Env1Attack)] = 2.0f;
        globalParams_[static_cast<std::size_t>(GlobalParamId::Env1Release)] = 45.0f;
    }
    activePresetIndex_ = std::clamp(index, 0, kPresetCount - 1);
    setCurrentPresetName(getFactoryPresetName(activePresetIndex_));
    refreshRenderConfig();
}

bool AkaiZ48SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount)
        return false;
    allNotesOff();
    applyFactoryPreset(index);
    return true;
}

void AkaiZ48SoundEngine::refreshRenderConfig() noexcept
{
    renderConfig_ = {};
    renderConfig_.partLevel = std::clamp(param(GlobalParamId::MasterLevel) / 99.0f, 0.0f, 1.0f)
        * std::clamp(param(GlobalParamId::ProgramLoudness) / 99.0f, 0.0f, 1.0f);
    renderConfig_.partPan = ownBipolar(0, 99, static_cast<int>(std::lround(
        param(GlobalParamId::MasterPan))), 1.0f);
    renderConfig_.masterTuneSemitones = transport_.masterTuneSemitones
        + fineCentsFromWire(static_cast<int>(std::lround(param(GlobalParamId::ProgramTune)))) / 100.0f;
    renderConfig_.pitchOffsetSemitones = transport_.pitchBendSemitones;
    renderConfig_.hostBpm = transport_.bpm;
    renderConfig_.maxPartialsAllowed = 1;
    updatePolyphony();
}

void AkaiZ48SoundEngine::updatePolyphony() noexcept
{
    // Dominio del CDD: 0..63; el wire documentado es SysEx BYTE(1..64).
    int voices = param(GlobalParamId::Polyphony) >= 32.0f ? 64 : 32;
    // La documentacion publica indica 32 voces con el reloj del sistema a 96 kHz.
    // Usamos `resampleRate` como proxy declarado del reloj; sin medida propia.
    const int clockHz = static_cast<int>(std::lround(param(GlobalParamId::ResampleRate)));
    if (clockHz >= kClock96kHz)
        voices = 32;
    voicePool_.setMaxPolyphony(voices);
}

const abd::engines::EngineControlInputDescriptor*
AkaiZ48SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    using namespace abd::synth::role;
    static constexpr abd::engines::EngineControlInputDescriptor descriptors[kNumControlInputs] = {
        {1, "cutoff", "Filter 1 Cutoff", kFilterCutoff, -1.0f, 1.0f, 1.0f},
        {2, "resonance", "Filter 1 Resonance", kFilterResonance, -1.0f, 1.0f, 1.0f},
        {3, "attack", "ENV1 Attack", kAmpEnvAttack, -1.0f, 1.0f, 1.0f},
        {4, "release", "ENV1 Release", kAmpEnvRelease, -1.0f, 1.0f, 1.0f},
        {5, "lfoDepth", "LFO 1 Depth", kLfo1Depth, -1.0f, 1.0f, 1.0f},
        {6, "filter2Cutoff", "Filter 2 Cutoff",
         abd::synth::hashSemanticRole("Filter2Cutoff"), -1.0f, 1.0f, 1.0f},
        {7, "pan", "Master Pan", kPartPan, -1.0f, 1.0f, 1.0f},
        {8, "level", "Master Level", kPartVolume, -1.0f, 1.0f, 1.0f},
    };
    outCount = kNumControlInputs;
    return descriptors;
}

void AkaiZ48SoundEngine::setControlInputs(const float* valuesByDestId,
                                          std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t count = std::min(arraySize, controlInputs_.size());
    for (std::size_t i = 0; i < count; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
    refreshRenderConfig();
}

void AkaiZ48SoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    refreshRenderConfig();
}

void AkaiZ48SoundEngine::setTransportContext(
    const abd::engines::EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    refreshRenderConfig();
}

} // namespace abd::synth::akai_z48
