/*
  AkaiS3KSoundEngine.h — motor ISoundEngine clean-room de la familia S3000XL.

  Reutiliza RomplerWavePool, RomplerWaveHandleSet y RomplerVoicePool. La voz PCM
  se configura por nota con una sola partial PcmZone; los campos todavia sin ley
  validada quedan declarados como `sin medir` en el contrato y no se inventan.
  El rack de FX es el del host: este motor publica `fx1Send`/`fx2Send` y
  `partReverbSend`/`partChorusSend` como sends INTERNOS que COMPLEMENTAN (no
  sustituyen) los sends del host; el motor no procesa FX EB16 por su cuenta.
  El host aplica los efectos derivados de ABDShared en su propio rack.
*/
#pragma once

#include "AkaiS3KCore.h"
#include "AkaiS3KDerivedLaws.h"
#include "AkaiS3KFilter2.h"
#include "../ISoundEngine.h"
#include "../StructuredRompler/RomplerVoice.h"
#include "../StructuredRompler/RomplerVoicePool.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cstddef>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth::akai_s3k
{

class AkaiS3KSoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kPresetCount = 2;

    AkaiS3KSoundEngine() noexcept = default;
    ~AkaiS3KSoundEngine() noexcept override = default;
    AkaiS3KSoundEngine(const AkaiS3KSoundEngine&) = delete;
    AkaiS3KSoundEngine& operator=(const AkaiS3KSoundEngine&) = delete;

    // PCM plumbing, fuera del hilo de audio.
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept;
    void releaseActiveWaves() noexcept;
    bool setKeygroupWaveHandle(int group, int zone,
                               abd::rompler::WaveHandle handle) noexcept;
    void setKeygroupRange(int group, int lowKey, int highKey) noexcept;
    [[nodiscard]] abd::rompler::WaveHandle getKeygroupWaveHandle(int group, int zone) const noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    // ISoundEngine — ciclo de vida e identidad.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "akai_s3k_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override
    {
        return "Akai S3000/S3000XL Sampler";
    }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override;

    // ISoundEngine — presets y estado.
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return kPresetCount; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int) const noexcept override { return 0; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override
    {
        return currentPresetName_.data();
    }
    void setCurrentPresetName(std::string_view name) noexcept;
    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;
    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    // ISoundEngine — modulacion, transporte y eventos.
    [[nodiscard]] const abd::engines::EngineControlInputDescriptor*
        getControlInputDescriptors(std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept override;
    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] int getActiveVoiceCount() const noexcept;
    [[nodiscard]] float param(GlobalParamId id) const noexcept { return globalParam(globalParams_, id); }
    [[nodiscard]] const Keygroup& keygroup(int index) const noexcept
    {
        if (index < 0 || index >= kKeygroupCount) return keygroups_[0];
        return keygroups_[static_cast<std::size_t>(index)];
    }

private:
    bool setKeygroupField(int group, std::string_view field, float value) noexcept;
    bool setZoneField(int group, int zone, std::string_view field, float value) noexcept;
    bool setModField(int slot, std::string_view field, float value) noexcept;
    bool getIndexedParam(std::string_view key, float& outValue) const noexcept;
    void refreshRenderConfig() noexcept;
    void applyFactoryPreset(int index) noexcept;
    void startVoice(int group, int zone, int note, float velocity, float accent) noexcept;
    void applyFilter2(float* outL, float* outR, int numSamples) noexcept;
    void applyFxRouting(int keygroupBus, float keygroupSend) noexcept;

    double sampleRate_ {44100.0};
    int maxBlockSize_ {256};
    int activePresetIndex_ {0};
    bool sustainDown_ {false};
    float fx1Send_ {0.0f};
    float fx2Send_ {0.0f};
    int programFxBus_ {0};
    float programFxSend_ {0.0f};
    std::array<float, kNumControlInputs + 1> controlInputs_ {};
    GlobalParams globalParams_ {};
    KeygroupArray keygroups_ {};
    ModSlotArray modSlots_ {};
    abd::engines::EngineTransportContext transport_ {};
    abd::rompler::VoiceRenderConfig renderConfig_ {};
    abd::rompler::RomplerVoicePool voicePool_ {};
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    AkaiS3KFilter2 filter2L_ {};
    AkaiS3KFilter2 filter2R_ {};
    int lastFilterMode_ {AkaiS3KFilter2::kModeLpLp};
    int lastFilterNote_ {60};
    bool filter2InUse_ {false};
    std::array<char, 48> currentPresetName_ {};
};

} // namespace abd::synth::akai_s3k
