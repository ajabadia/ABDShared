#pragma once

#include "SynthEngines/ISoundEngine.h"
#include "Tr909DspCore.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{
struct Tr909PatchState
{
    // Individual voice levels (11 voices)
    float bdLevel { 1.0f };
    float sdLevel { 0.90f };
    float ltLevel { 0.85f };
    float mtLevel { 0.85f };
    float htLevel { 0.85f };
    float rsLevel { 0.80f };
    float cpLevel { 0.85f };
    float chLevel { 0.80f };
    float ohLevel { 0.85f };
    float ccLevel { 0.80f };
    float rdLevel { 0.80f };

    // Voice synthesis parameters
    float bdTuneSemi { 0.0f };
    float bdDecaySec { 0.34f };
    float bdAttack { 0.75f };

    float sdTuneSemi { 3.0f };
    float sdDecaySec { 0.14f };
    float sdSnappy { 0.80f };
    float sdTone { 0.60f };

    float ltTuneSemi { 0.0f };
    float ltDecaySec { 0.25f };

    float mtTuneSemi { 0.0f };
    float mtDecaySec { 0.22f };

    float htTuneSemi { 0.0f };
    float htDecaySec { 0.18f };

    float rsTuneSemi { 0.0f };
    float cpDecaySec { 0.16f };

    float chDecaySec { 0.06f };
    float ohDecaySec { 0.32f };

    float ccTuneSemi { 0.0f };
    float rdTuneSemi { 0.0f };

    float cutoffHz { 18000.0f };
    float masterLevel { 0.85f };
    float pan { 0.0f };
};

class Tr909SoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t { None = 0, CutoffOffset, DecayOffset, VolumeOffset, PanOffset, kCount };
    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);
    static constexpr int kPresetCount = 3;

    Tr909SoundEngine() noexcept;
    ~Tr909SoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "tr909_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "ABD TR-909 Rhythm Composer"; }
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

    [[nodiscard]] const Tr909PatchState& patch() const noexcept { return patch_; }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncCoreControls() noexcept;
    void setPresetName(const char* name) noexcept;

    abd::trdrums::Tr909DspCore core_ {};
    Tr909PatchState patch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 32> presetName_ {};
    int currentPresetIndex_ { 0 };
};
} // namespace abd::engines
