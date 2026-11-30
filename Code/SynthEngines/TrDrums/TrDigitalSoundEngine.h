#pragma once

#include "SynthEngines/ISoundEngine.h"
#include "TrDigitalP4Policy.h"
#include "TrDigitalPcmBanks.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace abd::engines
{
struct TrDigitalPatchState
{
    int machineModel { 0 };
    std::array<float, 16> padLevels {
        1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f,
        1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f
    };
    std::array<float, 8> groupLevels { 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f, 1.0f };
    std::array<float, 16> padTuneSemi {};
    float cutoffHz { 14000.0f };
    float masterLevel { 0.85f };
    float pan { 0.0f };
};

class TrDigitalSoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t { None = 0, CutoffOffset, DecayOffset, VolumeOffset, PanOffset, kCount };
    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);
    static constexpr int kPadCount = 16;
    static constexpr int kPresetCount = 7;

    TrDigitalSoundEngine() noexcept;
    ~TrDigitalSoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "tr_digital_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "ABD TR Digital (707/727/505/626 + P4)"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return true; }
    [[nodiscard]] EngineDescriptor getDescriptor() const noexcept override
    {
        return { getEngineTypeId(), getEngineDisplayName(), true, false, 64 };
    }
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return kPresetCount; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool isFactoryPresetDrumMode(int) const noexcept override { return true; }
    [[nodiscard]] bool isActiveStateDrumMode() const noexcept override { return true; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return presetName_.data(); }

    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;
    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    [[nodiscard]] const EngineControlInputDescriptor* getControlInputDescriptors(std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const EngineTransportContext& ctx) noexcept override;

    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int) noexcept override {}
    void allNotesOff() noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] const TrDigitalPatchState& patch() const noexcept { return patch_; }
    [[nodiscard]] bool isAccentMachine() const noexcept { return patch_.machineModel <= 1; }
    [[nodiscard]] int activeVoiceCount() const noexcept { return pcm_.activeVoiceCount(); }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncCoreControls() noexcept;
    void setPresetName(const char* name) noexcept;

    abd::trdrums::TrDigitalPcmBanks pcm_ {};
    std::vector<float> scratch_;
    TrDigitalPatchState patch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 32> presetName_ {};
    int currentPresetIndex_ { 0 };
    double sampleRate_ { 48000.0 };
    float lpCoeff_ { 1.0f };
    float lpState_ { 0.0f };
    float panL_ { 0.70710678f };
    float panR_ { 0.70710678f };
};
} // namespace abd::engines
