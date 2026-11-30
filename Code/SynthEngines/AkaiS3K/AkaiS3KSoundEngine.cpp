/*
  AkaiS3KSoundEngine.cpp — identidad, ciclo de vida, PCM y presets propios.

  Los nombres de preset son NUESTROS. No se leen presets de disco ni de ROM y no
  se copia ninguna curva del oraculo al repositorio.
*/
#include "AkaiS3KSoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <utility>

namespace abd::synth::akai_s3k
{
namespace
{
int rounded(float value) noexcept
{
    return std::isfinite(value) ? static_cast<int>(std::lround(value)) : 0;
}
} // namespace

void AkaiS3KSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
    maxBlockSize_ = std::max(1, maxBlockSize);
    filter2L_.prepare(sampleRate_);
    filter2R_.prepare(sampleRate_);
    voicePool_.prepare(sampleRate_);
    voicePool_.setMaxPolyphony(static_cast<int>(param(GlobalParamId::Polyphony)) + 1);
    voicePool_.setPartialBudget(4);
    refreshRenderConfig();
}

void AkaiS3KSoundEngine::reset() noexcept
{
    allNotesOff();
    voicePool_.reset();
    filter2L_.reset();
    filter2R_.reset();
    controlInputs_.fill(0.0f);
    transport_ = {};
    sustainDown_ = false;
    refreshRenderConfig();
}

abd::engines::EngineDescriptor AkaiS3KSoundEngine::getDescriptor() const noexcept
{
    // 32 voces por instancia; 64 instancias preasignadas, como en S56/S950.
    return {getEngineTypeId(), getEngineDisplayName(), false, true, 64};
}

void AkaiS3KSoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept
{
    waveHandles_.attachPool(pool);
}

void AkaiS3KSoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

void AkaiS3KSoundEngine::releaseActiveWaves() noexcept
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

bool AkaiS3KSoundEngine::setKeygroupWaveHandle(int group, int zone,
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

void AkaiS3KSoundEngine::setKeygroupRange(int group, int lowKey, int highKey) noexcept
{
    if (group < 0 || group >= kKeygroupCount)
        return;
    auto& target = keygroups_[static_cast<std::size_t>(group)];
    target.lowKey = std::clamp(lowKey, 0, 127);
    target.highKey = std::clamp(highKey, target.lowKey, 127);
    target.configured = true;
}

abd::rompler::WaveHandle AkaiS3KSoundEngine::getKeygroupWaveHandle(int group, int zone) const noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return abd::rompler::kInvalidWaveHandle;
    return keygroups_[static_cast<std::size_t>(group)]
        .zones[static_cast<std::size_t>(zone)].handle;
}

const char* AkaiS3KSoundEngine::getFactoryPresetName(int index) const noexcept
{
    static constexpr const char* names[kPresetCount] = {"akai_s3k_init", "akai_s3k_keys"};
    if (index < 0 || index >= kPresetCount)
        return "";
    return names[index];
}

void AkaiS3KSoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    const std::size_t count = std::min(name.size(), currentPresetName_.size() - 1);
    std::memcpy(currentPresetName_.data(), name.data(), count);
    currentPresetName_[count] = '\0';
}

void AkaiS3KSoundEngine::applyFactoryPreset(int index) noexcept
{
    for (int i = 0; i < kGlobalParamCount; ++i)
        globalParams_[static_cast<std::size_t>(i)] = kGlobalParamInfo[i].def;
    fx1Send_ = fx2Send_ = 0.0f;
    programFxBus_ = 0;
    programFxSend_ = 0.0f;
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

bool AkaiS3KSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount)
        return false;
    allNotesOff();
    applyFactoryPreset(index);
    return true;
}

void AkaiS3KSoundEngine::refreshRenderConfig() noexcept
{
    renderConfig_ = {};
    renderConfig_.partLevel = std::clamp((param(GlobalParamId::MasterLevel)
        + controlInputs_[8] * 63.0f) / 127.0f, 0.0f, 1.0f)
        * levelGainFromDb(derived(DerivedId::ProgramLoudnessDb,
                                  rounded(param(GlobalParamId::ProgramLoudness))));
    renderConfig_.partPan = ownBipolar(0, 127, static_cast<int>(std::lround(
        param(GlobalParamId::MasterPan) + controlInputs_[7] * 63.0f)), 1.0f);
    renderConfig_.masterTuneSemitones = transport_.masterTuneSemitones
        + fineCentsFromWire(static_cast<int>(std::lround(param(GlobalParamId::ProgramTune)))) / 100.0f;
    renderConfig_.pitchOffsetSemitones = transport_.pitchBendSemitones;
    renderConfig_.hostBpm = transport_.bpm;
    renderConfig_.maxPartialsAllowed = 1;

    // El inserto del filtro 2 solo se aplica si algun keygroup lo selecciona.
    filter2InUse_ = false;
    for (const auto& g : keygroups_)
        if (g.configured && g.filterSelect == 1) { filter2InUse_ = true; break; }

    // LFO con leyes derivadas: velocidad/retardo propios; la profundidad en cents
    // se pliega al destino que el pool compartido puede representar (1 = 50 cents,
    // 0 = 200 cents por unidad de profundidad; el filtro usa 3 octavas).
    const int lfo1Rate = rounded(param(GlobalParamId::Lfo1Rate));
    const int lfo1Delay = rounded(param(GlobalParamId::Lfo1Delay));
    const int lfo1Depth = rounded(param(GlobalParamId::Lfo1Depth)
                                  + controlInputs_[5] * 99.0f);
    const float cents1 = derivedLfoCents(std::abs(lfo1Depth));
    const std::uint8_t shape1 = static_cast<std::uint8_t>(
        std::clamp(rounded(param(GlobalParamId::Lfo1Shape)), 0, 3));
    if (cents1 <= 50.0f)
        renderConfig_.lfo1 = {shape1, false, 0, derivedLfoHz(lfo1Rate),
                              derivedLfoDelayMs(lfo1Delay), cents1 / 50.0f, 1};
    else
        renderConfig_.lfo1 = {shape1, false, 0, derivedLfoHz(lfo1Rate),
                              derivedLfoDelayMs(lfo1Delay),
                              std::min(1.0f, cents1 / 2000.0f), 0};
    if (lfo1Depth < 0) renderConfig_.lfo1.depth *= -1.0f;

    const int lfo2Rate = rounded(param(GlobalParamId::Lfo2Rate));
    const int lfo2Delay = rounded(param(GlobalParamId::Lfo2Delay));
    const int lfo2Depth = rounded(param(GlobalParamId::Lfo2Depth));
    const std::uint8_t shape2 = static_cast<std::uint8_t>(
        std::clamp(rounded(param(GlobalParamId::Lfo2Shape)), 0, 3));
    renderConfig_.lfo2 = {shape2, false, 0, derivedLfoHz(lfo2Rate),
                          derivedLfoDelayMs(lfo2Delay),
                          std::min(1.0f, derivedLfoCents(std::abs(lfo2Depth)) / 3600.0f), 0};
    if (lfo2Depth < 0) renderConfig_.lfo2.depth *= -1.0f;
}

void AkaiS3KSoundEngine::applyFxRouting(int keygroupBus, float keygroupSend) noexcept
{
    // Cuatro buses observados (FX1, FX2, RV3, RV4) plegados en los dos sends
    // del host. No hay DSP de efecto calibrado: solo se deriva el enrutado.
    int bus = fxBusFromProgramSelector(programFxBus_);
    float level = programFxSend_;
    if (keygroupBus > 0)
    {
        const int keygroupMapped = fxBusFromKeygroupSelector(keygroupBus);
        if (keygroupMapped >= 0) bus = keygroupMapped; // 0 = OFF; -1 = heredar
        level = keygroupSend;
    }
    const float send = std::clamp(level, 0.0f, 1.0f);
    // El host expone dos sends: FX1/RV3/RV4 se pliegan a reverb, FX2 a chorus.
    fx1Send_ = (bus == kFxBusFx1 || bus == kFxBusRv3 || bus == kFxBusRv4)
        ? send : 0.0f;
    fx2Send_ = (bus == kFxBusFx2) ? send : 0.0f;
    globalParams_[static_cast<std::size_t>(GlobalParamId::Fx1Send)] = fx1Send_ * 100.0f;
    globalParams_[static_cast<std::size_t>(GlobalParamId::Fx2Send)] = fx2Send_ * 100.0f;
}

void AkaiS3KSoundEngine::applyFilter2(float* outL, float* outR, int numSamples) noexcept
{
    // Inserto propio de dos secciones de un polo. Sin heap y en el mismo bloque:
    // la lectura de la muestra actual precede a la escritura, luego es in-place.
    const int cutoffPanel = rounded(param(GlobalParamId::Filter2Cutoff)
                                    + controlInputs_[6] * 49.0f);
    const float keyTrack = derivedKeyTrack(rounded(param(GlobalParamId::Filter2KeyTrack))) / 12.0f;
    const float keyFollow = std::pow(2.0f, static_cast<float>(lastFilterNote_ - 60)
                                            / 12.0f * keyTrack);
    const float hz = std::clamp(derivedFilterHz(cutoffPanel) * keyFollow, 20.0f, 18000.0f);
    const float resonance = std::clamp(param(GlobalParamId::Filter2Resonance) / 99.0f * 0.4f,
                                       0.0f, 0.45f);
    filter2L_.set(lastFilterMode_, hz, resonance);
    filter2R_.set(lastFilterMode_, hz, resonance);
    for (int i = 0; i < numSamples; ++i)
    {
        outL[i] = filter2L_.process(outL[i]);
        outR[i] = filter2R_.process(outR[i]);
    }
}

const abd::engines::EngineControlInputDescriptor*
AkaiS3KSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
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

void AkaiS3KSoundEngine::setControlInputs(const float* valuesByDestId,
                                          std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr)
        return;
    const std::size_t count = std::min(arraySize, controlInputs_.size());
    for (std::size_t i = 0; i < count; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
    refreshRenderConfig();
}

void AkaiS3KSoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    refreshRenderConfig();
}

void AkaiS3KSoundEngine::setTransportContext(
    const abd::engines::EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    refreshRenderConfig();
}

} // namespace abd::synth::akai_s3k
