/*
  AkaiS950SoundEngine.h — motor ISoundEngine clean-room de la familia S900/S950.

  Topologia funcional: 64 keygroups con dos zonas de velocidad (soft/loud), PCM
  monofonico con bucle, dos envolventes escalonadas (VCA/VCF), LFO con retardo,
  WARP de altura en el ataque y filtro resonante cascado de tres etapas.
  La ingesta de disco y el state JSON son data-only; no hay tablas de la ROM.
*/
#pragma once

#include "AkaiS950Core.h"
#include "../ISoundEngine.h"

#include <array>
#include <cstddef>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth::akai_s950
{

class AkaiS950SoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kZoneCount = abd::synth::akai_s950::kZoneCount;
    static constexpr int kMaxVoices = abd::synth::akai_s950::kMaxVoices;
    static constexpr int kPresetCount = 4;
    static constexpr std::size_t kNumControlInputs = 8;

    AkaiS950SoundEngine() noexcept = default;
    ~AkaiS950SoundEngine() noexcept override = default;
    AkaiS950SoundEngine(const AkaiS950SoundEngine&) = delete;
    AkaiS950SoundEngine& operator=(const AkaiS950SoundEngine&) = delete;

    // PCM plumbing (fuera del hilo de audio).
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void releaseActiveWaves() noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept;
    bool setZoneWaveHandle(int zoneIndex, bool loud,
                           abd::rompler::WaveHandle handle) noexcept;
    void setZoneRange(int zoneIndex, int lowKey, int highKey, int velocitySwitch) noexcept;
    /** Copia los 38 campos + trims de un keygroup. Fuera del hilo de audio. */
    void setZoneParams(int zoneIndex, const ParamArray& params) noexcept;
    /** Los cuatro bits conocidos del byte 18, sin tocar el reservado 0xE2. */
    void setZoneFlags(int zoneIndex, int flags) noexcept;
    /** Configura la zona suave y la dura con sus valores PROPIOS del keygroup. */
    void setZoneVoiceShape(int zoneIndex, bool loud, float fineCents, int transpose,
                           int filterPanel, float loudness) noexcept;
    /** Atajo: aplica la misma forma a las dos zonas y fija los flags del byte 18. */
    void setZoneShape(int zoneIndex, float fineCents, int transpose,
                      int filterPanel, float loudness, int flags) noexcept;
    void setDefaultZone(abd::rompler::WaveHandle handle) noexcept;
    [[nodiscard]] abd::rompler::WaveHandle getZoneWaveHandle(int zoneIndex, bool loud) const noexcept;
    /** Zona que responderia a una nota: util para verificar el cargador. */
    [[nodiscard]] int findZoneForNote(int note, int velocity = 64) const noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    // ISoundEngine -- ciclo de vida e identidad.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "akai_s950_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "Akai S900/S950 Sampler"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override;

    // ISoundEngine -- presets y estado.
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return kPresetCount; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool isFactoryPresetDrumMode(int) const noexcept override { return false; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return currentPresetName_.data(); }
    void setCurrentPresetName(std::string_view name) noexcept;
    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;
    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    // ISoundEngine -- modulacion, transporte y eventos.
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
    [[nodiscard]] float param(ParamId id) const noexcept
    {
        return params_[static_cast<std::size_t>(id)];
    }
    /** Parametro de un keygroup ya cargado, para verificar el cargador. */
    [[nodiscard]] float zoneParam(int zoneIndex, ParamId id) const noexcept
    {
        if (zoneIndex < 0 || zoneIndex >= kZoneCount)
            return 0.0f;
        return zones_[static_cast<std::size_t>(zoneIndex)].params[static_cast<std::size_t>(id)];
    }

private:
    [[nodiscard]] int allocateVoice() noexcept;
    void applyFactoryPreset(int index) noexcept;
    void collectZoneHandles() noexcept;
    void startVoice(Voice& voice, int zoneIndex, int note, float velocity) noexcept;
    void renderVoice(Voice& voice, float* outL, float* outR,
                     int numSamples, float dt) noexcept;

    double sampleRate_ {44100.0};
    int maxBlockSize_ {256};
    int voiceCursor_ {0};
    int activePresetIndex_ {0};
    bool sustainDown_ {false};
    float level_ {1.0f};
    float pan_ {0.0f};
    std::array<float, kNumControlInputs + 1> controlInputs_ {};
    ParamArray params_ {};
    ZoneArray zones_ {};
    std::array<Voice, kMaxVoices> voices_ {};
    abd::engines::EngineTransportContext transport_ {};
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    std::array<char, 48> currentPresetName_ {};
};

} // namespace abd::synth::akai_s950
