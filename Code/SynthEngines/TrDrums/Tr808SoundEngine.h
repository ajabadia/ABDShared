#pragma once

#include "SynthEngines/ISoundEngine.h"
#include "Tr808DspCore.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{
struct Tr808PatchState
{
    // Individual voice levels (11 voices)
    float bdLevel { 1.0f };
    float sdLevel { 0.85f };
    float ltLevel { 0.85f };
    float mtLevel { 0.85f };
    float htLevel { 0.85f };
    float rsLevel { 0.80f };
    float cpLevel { 0.85f };
    float cbLevel { 0.80f };
    float cyLevel { 0.80f };
    float chLevel { 0.75f };
    float ohLevel { 0.80f };

    // Voice synthesis parameters
    float bdTuneSemi { 0.0f };
    float bdDecaySec { 0.42f };
    float bdTone { 0.5f };

    float sdTuneSemi { 0.0f };
    float sdDecaySec { 0.18f };
    float sdSnappy { 0.65f };
    float sdTone { 0.5f };

    float ltTuneSemi { 0.0f };
    float ltDecaySec { 0.28f };

    float mtTuneSemi { 0.0f };
    float mtDecaySec { 0.24f };

    float htTuneSemi { 0.0f };
    float htDecaySec { 0.20f };

    float rsTuneSemi { 0.0f };
    float cpDecaySec { 0.18f };
    float cbTuneSemi { 0.0f };

    float cyTone { 0.6f };
    float cyDecaySec { 1.2f };

    float chTone { 0.65f };
    float ohTone { 0.65f };
    float ohDecaySec { 0.35f };

    float cutoffHz { 16000.0f };
    float masterLevel { 0.85f };
    float pan { 0.0f };
};

class Tr808SoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t
    {
        None = 0,
        CutoffOffset,
        DecayOffset,
        VolumeOffset,
        PanOffset,
        kCount
    };

    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);
    static constexpr int kPresetCount = 3;

    Tr808SoundEngine() noexcept;
    ~Tr808SoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "tr808_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "ABD TR-808 Rhythm Composer"; }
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
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] const Tr808PatchState& patch() const noexcept { return patch_; }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncCoreControls() noexcept;
    void setPresetName(const char* name) noexcept;

    abd::trdrums::Tr808DspCore core_ {};
    Tr808PatchState patch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 32> presetName_ {};
    int currentPresetIndex_ { 0 };
};
} // namespace abd::engines
