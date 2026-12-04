#pragma once

#include "MinMgCore.h"
#include "SynthEngines/ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{

/** Clean-room three-VCO analog mono ISoundEngine for ABDMCX0X. */
class MinMgSoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t
    {
        None = 0,
        CutoffOffset,
        ResonanceOffset,
        FilterEnvDepthOffset,
        AmpDecayOffset,
        VolumeOffset,
        PanOffset,
        GlideOffset,
        NoiseOffset,
        ModWheelOffset,
        PulseWidthOffset,
        kCount
    };

    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);
    static constexpr int kPresetCount = 4;

    MinMgSoundEngine() noexcept;
    ~MinMgSoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "minimoog_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "MinMg Analog Mono"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] EngineDescriptor getDescriptor() const noexcept override
    {
        return { getEngineTypeId(), getEngineDisplayName(), false, false, 64 };
    }

    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return kPresetCount; }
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
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] const abd::minmg::MinMgVoiceParams& patch() const noexcept { return patch_; }
    [[nodiscard]] bool hasActiveNote() const noexcept { return core_.hasActiveNote(); }
    [[nodiscard]] int activeNoteCount() const noexcept { return core_.activeNoteCount(); }
    [[nodiscard]] int currentNote() const noexcept { return core_.currentNote(); }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncCoreControls() noexcept;
    void setPresetName(const char* name) noexcept;

    abd::minmg::MinMgCore core_ {};
    abd::minmg::MinMgVoiceParams patch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 32> presetName_ {};
    int currentPresetIndex_ { 0 };
};

} // namespace abd::engines
