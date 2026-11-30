#pragma once

#include "RolandS7xxCore.h"
#include "../ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth::roland_s7xx
{

class RolandS7xxSoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kPresetCount = 4;
    static constexpr std::size_t kNumControlInputs = 8;

    RolandS7xxSoundEngine() noexcept;
    ~RolandS7xxSoundEngine() noexcept override = default;

    RolandS7xxSoundEngine(const RolandS7xxSoundEngine&) = delete;
    RolandS7xxSoundEngine& operator=(const RolandS7xxSoundEngine&) = delete;

    // PCM plumbing (non audio-thread).
    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void releaseActiveWaves() noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept;
    void setZoneRange(int zoneIndex, int lowNote, int highNote, int rootKey) noexcept;
    bool setZoneSmtLayer(int zoneIndex, int layerIndex, const SmtLayer& layer) noexcept;
    void setZoneShape(int zoneIndex, float fineCents, int loopStart, int loopEnd, bool loopEnable) noexcept;
    [[nodiscard]] abd::rompler::RomplerWavePool* getWavePool() noexcept { return waveHandles_.pool(); }

    // ISoundEngine -- lifecycle & identity.
    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "roland_s7xx_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "Roland S-7xx / S-5xx Sampler"; }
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
    [[nodiscard]] float param(ParamId id) const noexcept { return params_[static_cast<std::size_t>(id)]; }

private:
    [[nodiscard]] int findZone(int note) const noexcept;
    [[nodiscard]] int allocateVoice() noexcept;
    void applyFactoryPreset(int index) noexcept;
    void collectZoneHandles() noexcept;
    void startVoice(Voice& voice, const Zone& zone, int note, float velocity) noexcept;

    double sampleRate_ { 44100.0 };
    int maxBlockSize_ { 256 };
    std::uint64_t ageCounter_ { 0 };
    int activePresetIndex_ { 0 };
    bool sustainDown_ { false };
    double lfoPhase_ { 0.0 };
    std::array<float, kNumControlInputs + 1> controlInputs_ {};
    std::array<float, kParamCount> params_ {};
    std::array<Zone, kZoneCount> zones_ {};
    std::array<Voice, kMaxVoices> voices_ {};
    abd::engines::EngineTransportContext transport_ {};
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    std::array<char, 48> currentPresetName_ {};
};

} // namespace abd::synth::roland_s7xx
