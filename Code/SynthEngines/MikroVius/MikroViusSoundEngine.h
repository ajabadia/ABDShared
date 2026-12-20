#pragma once

#include "MikroViusCore.h"
#include "MikroViusPatch.h"
#include "MikroViusSysEx.h"
#include "SynthEngines/ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{

/**
 * @brief Clean C++20 polyphonic VA / Wavetable ISoundEngine reinterpreted from InfeKt-FM1.
 * Zero global mutable audio state, RT-safe, configurable polyphony (1..32 voices),
 * Access Virus A/B/C SysEx single/bank compatible, standalone-ready.
 */
class MikroViusSoundEngine final : public ISoundEngine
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

    MikroViusSoundEngine() noexcept;
    ~MikroViusSoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "mikrovius_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "ABDMikroVius VA"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] EngineDescriptor getDescriptor() const noexcept override
    {
        return { getEngineTypeId(), getEngineDisplayName(), false, true, 64 };
    }

    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return abd::mikrovius::kFactoryPresetCount; }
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
    // Live MIDI performance controllers kept separate from EngineTransportContext so
    // per-block host transport updates (BPM only) never wipe MIDI bend/MW/aftertouch,
    // while multi-engine hosts (e.g. ABDMCX0X) can still drive transport_ cleanly.
    void setPitchBendSemitones(float semitones) noexcept;
    void setModWheel01(float value01) noexcept;
    void setAftertouch01(float value01) noexcept;
    // MPE: the note keeps its channel, and each member channel carries its own
    // bend and pressure.
    void noteOnChannel(int midiNote, float velocity01, int channel) noexcept { core_.noteOn(midiNote, velocity01, channel); }
    void noteOffChannel(int midiNote, int channel) noexcept { core_.noteOff(midiNote, channel); }
    void setChannelPitchBend(int channel, float normalized) noexcept { core_.setChannelPitchBend(channel, normalized); }
    void setChannelPressure(int channel, float pressure01) noexcept { core_.setChannelPressure(channel, pressure01); }
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    // Standalone / extended helpers
    void setMaxVoices(int maxVoices) noexcept { core_.setMaxVoices(maxVoices); }
    [[nodiscard]] int maxVoices() const noexcept { return core_.maxVoices(); }
    bool loadSysExPatch(const std::uint8_t* data, std::size_t len, bool verifyChecksum = false) noexcept;

    [[nodiscard]] const abd::mikrovius::MikroViusPatch& patch() const noexcept { return core_.patch(); }
    [[nodiscard]] abd::mikrovius::MikroViusCore& core() noexcept { return core_; }
    [[nodiscard]] const abd::mikrovius::MikroViusCore& core() const noexcept { return core_; }

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncControls() noexcept;
    void updatePresetNameBuffer(std::string_view name) noexcept;

    abd::mikrovius::MikroViusCore core_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    float midiPitchBendSt_ { 0.0f };
    float midiModWheel01_ { 0.0f };
    float midiAftertouch01_ { 0.0f };
    std::array<char, 32> presetName_ {};
};

} // namespace abd::engines
