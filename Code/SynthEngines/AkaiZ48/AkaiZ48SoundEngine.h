/*
  AkaiZ48SoundEngine.h — motor ISoundEngine clean-room de la familia Z4/Z8.

  Reutiliza RomplerWavePool, RomplerWaveHandleSet y RomplerVoicePool. La voz PCM
  se configura por nota con una sola partial PcmZone; los campos todavia sin ley
  validada quedan declarados como `sin medir` en el contrato y no se inventan.
  El rack de FX es el del host: este motor publica `fx1Send` y `fx2Send`.
*/
#pragma once

#include "AkaiZ48Core.h"
#include "AkaiZ48TimeStretch.h"
#include "../ISoundEngine.h"
#include "../StructuredRompler/RomplerVoice.h"
#include "../StructuredRompler/RomplerVoicePool.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cstddef>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth::akai_z48
{

class AkaiZ48SoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kPresetCount = 2;

    AkaiZ48SoundEngine() noexcept = default;
    ~AkaiZ48SoundEngine() noexcept override = default;
    AkaiZ48SoundEngine(const AkaiZ48SoundEngine&) = delete;
    AkaiZ48SoundEngine& operator=(const AkaiZ48SoundEngine&) = delete;

    // PCM plumbing, fuera del hilo de audio.
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept;
    void releaseActiveWaves() noexcept;
    bool setKeygroupWaveHandle(int group, int zone,
                               abd::rompler::WaveHandle handle) noexcept;
    void setKeygroupRange(int group, int lowKey, int highKey) noexcept;
    [[nodiscard]] abd::rompler::WaveHandle getKeygroupWaveHandle(int group, int zone) const noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    /** Estiramiento temporal propio, fuera de RT; la calibracion sigue sin medir. */
    bool makeStretchedWave(const abd::rompler::WaveAsset& source,
                           abd::rompler::WaveAsset& destination) const;

    // ISoundEngine — ciclo de vida e identidad.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "akai_z48_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override
    {
        return "Akai Z4/Z8 / MPC4000 Sampler";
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
    /** Polifonia efectiva tras aplicar `polyphony` y el formato de sample. */
    [[nodiscard]] int getMaxPolyphony() const noexcept;
    [[nodiscard]] float param(GlobalParamId id) const noexcept { return globalParam(globalParams_, id); }
    [[nodiscard]] const Keygroup& keygroup(int index) const noexcept
    {
        if (index < 0 || index >= kKeygroupCount) return keygroups_[0];
        return keygroups_[static_cast<std::size_t>(index)];
    }

private:
    bool setKeygroupField(int group, std::string_view field, float value) noexcept;
    bool setZoneField(int group, int zone, std::string_view field, float value) noexcept;
    bool setKeygroupFieldExtended(int group, std::string_view field, float value) noexcept;
    bool getKeygroupFieldExtended(int group, std::string_view field, float& outValue) const noexcept;
    bool setZoneFieldExtended(int group, int zone, std::string_view field, float value) noexcept;
    bool getZoneFieldExtended(int group, int zone, std::string_view field, float& outValue) const noexcept;
    bool setModField(int slot, std::string_view field, float value) noexcept;
    bool getIndexedParam(std::string_view key, float& outValue) const noexcept;
    void refreshRenderConfig() noexcept;
    void updatePolyphony() noexcept;
    void applyFactoryPreset(int index) noexcept;
    void startVoice(int group, int zone, int note, float velocity, float accent) noexcept;

    double sampleRate_ {44100.0};
    int maxBlockSize_ {256};
    int activePresetIndex_ {0};
    bool sustainDown_ {false};
    float fx1Send_ {0.0f};
    float fx2Send_ {0.0f};
    std::array<float, kNumControlInputs + 1> controlInputs_ {};
    GlobalParams globalParams_ {};
    KeygroupArray keygroups_ {};
    ModSlotArray modSlots_ {};
    abd::engines::EngineTransportContext transport_ {};
    abd::rompler::VoiceRenderConfig renderConfig_ {};
    abd::rompler::RomplerVoicePool voicePool_ {};
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    AkaiZ48TimeStretch stretch_ {};
    std::array<char, 48> currentPresetName_ {};
};

} // namespace abd::synth::akai_z48
