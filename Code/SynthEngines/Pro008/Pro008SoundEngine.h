#pragma once

#include "Pro008Engine.h"
#include "SynthEngines/ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{

/**
 * @brief Clean-room Behringer Pro-800 / Prophet-600 ISoundEngine adapter for ABDShared & ABDMCX0X.
 * Directly wraps abd::pro008::dsp::Pro008Engine with RT-safe modulation, auto-sleep, and JSON state.
 */
class Pro008SoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t
    {
        None = 0,
        CutoffOffset,
        ResonanceOffset,
        FilterEnvDepthOffset,
        AmpAttackOffset,
        AmpDecayOffset,
        AmpSustainOffset,
        AmpReleaseOffset,
        LfoDepthOffset,
        VolumeOffset,
        PanOffset,
        GlideOffset,
        ModWheelOffset,
        kCount
    };

    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);

    Pro008SoundEngine() noexcept;
    ~Pro008SoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "pro800_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "Behringer Pro-800"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] EngineDescriptor getDescriptor() const noexcept override
    {
        return { getEngineTypeId(), getEngineDisplayName(), false, true, 64 };
    }

    [[nodiscard]] int getFactoryPresetCount() const noexcept override;
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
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
    void setSustainPedal(bool down) noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    bool loadSysExPatch(const std::uint8_t* data, std::size_t len) noexcept;

    [[nodiscard]] abd::pro008::dsp::Pro008Engine& engine() noexcept { return engine_; }
    [[nodiscard]] const abd::pro008::dsp::Pro008Engine& engine() const noexcept { return engine_; }
    [[nodiscard]] abd::pro008::dsp::Pro008Patch& patch() noexcept { return basePatch_; }
    [[nodiscard]] const abd::pro008::dsp::Pro008Patch& patch() const noexcept { return basePatch_; }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncModulatedPatch() noexcept;
    void updatePresetNameBuffer(std::string_view name) noexcept;

    abd::pro008::dsp::Pro008Engine engine_ {};
    abd::pro008::dsp::Pro008Patch basePatch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    float panOffset_ { 0.0f };
    std::array<char, 32> presetName_ {};
    bool hasTriggered_ { false };
};

} // namespace abd::engines
