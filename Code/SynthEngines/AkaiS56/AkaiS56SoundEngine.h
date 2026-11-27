/*
  AkaiS56SoundEngine.h — motor ISoundEngine clean-room del sampler S5000/S6000.

  Topologia funcional: 99 keygroups con dos capas, reproduccion PCM con bucle y
  guarda de 15 frames, tres envolventes (AMP/FILT/AUX), dos LFO, filtro TPT
  LPF/HPF/BPF y modulacion. FX y panel propre quedan para fases posteriores:
  aqui se conservan sus parametros y se publican como controles genericos.
*/
#pragma once

#include "AkaiS56Core.h"
#include "../ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth::akai_s56
{

class AkaiS56SoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kZoneCount = 99;
    static constexpr int kMaxVoices = 64;
    static constexpr int kPresetCount = 4;
    static constexpr std::size_t kNumControlInputs = 8;

    AkaiS56SoundEngine() noexcept = default;
    ~AkaiS56SoundEngine() noexcept override = default;

    AkaiS56SoundEngine(const AkaiS56SoundEngine&) = delete;
    AkaiS56SoundEngine& operator=(const AkaiS56SoundEngine&) = delete;

    // PCM plumbing (non audio-thread).
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void releaseActiveWaves() noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept;
    bool setZoneWaveHandle(int zoneIndex, bool secondary, abd::rompler::WaveHandle handle) noexcept;
    void setZoneRange(int zoneIndex, int lowNote, int highNote, int rootKey) noexcept;
    void setZoneVelocity(int zoneIndex, int lowVel, int highVel) noexcept;
    void setZoneShape(int zoneIndex, float fineCents, int loopStart, int loopEnd, int mode) noexcept;
    void setDefaultZone(abd::rompler::WaveHandle handle) noexcept;
    [[nodiscard]] abd::rompler::WaveHandle getZoneWaveHandle(int zoneIndex, bool secondary) const noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    // ISoundEngine -- lifecycle & identity.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "akai_s56_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "Akai S5000/S6000 Sampler"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override;

    // ISoundEngine -- presets & state.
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

    // ISoundEngine -- modulation, transport and events.
    [[nodiscard]] const abd::engines::EngineControlInputDescriptor* getControlInputDescriptors(std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept override;
    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] int getActiveVoiceCount() const noexcept;
    [[nodiscard]] float param(ParamId id) const noexcept { return params_[static_cast<int>(id)]; }

private:
    [[nodiscard]] int findZone(int note, float velocity01) const noexcept;
    [[nodiscard]] int allocateVoice() noexcept;
    void applyFactoryPreset(int index) noexcept;
    void collectZoneHandles() noexcept;
    void startVoice(Voice& voice, const Zone& zone, int note, float velocity) noexcept;
    void renderLayer(Layer& layer, const Voice& voice, const Zone& zone,
                     float* outL, float* outR, int numSamples, float dt) noexcept;

    double sampleRate_ { 44100.0 };
    int maxBlockSize_ { 256 };
    int voiceCursor_ { 0 };
    int activePresetIndex_ { 0 };
    bool sustainDown_ { false };
    double lfoGlobal1_ { 0.0 };
    double lfoGlobal2_ { 0.0 };
    float level_ { 1.0f }; // mix del host, no parametro del sampler
    float pan_ { 0.0f };   // mix del host, no parametro del sampler
    std::array<float, kNumControlInputs + 1> controlInputs_ {};
    std::array<float, kParamCount> params_ {};
    std::array<Zone, kZoneCount> zones_ {};
    std::array<Voice, kMaxVoices> voices_ {};
    abd::engines::EngineTransportContext transport_ {};
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    std::array<char, 48> currentPresetName_ {};
};

} // namespace abd::synth::akai_s56
