#pragma once

#include "AbyssMindFxRack.h"
#include "Core/CalibrationSpec.h"
#include "DspEffects/DspChorus.h"
#include "SynthCore/ControlSequencer.h"
#include "SynthEngines/ISoundEngine.h"
#include "SynthVoice.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::engines
{

struct AbyssMindPatchState
{
    float pulseWidth { 0.5f };
    float portaTimeMs { 0.0f };
    float cutoffHz { 8000.0f };
    float resonance { 0.2f };
    float filterEnvOct { 1.5f };
    float drive { 0.1f };
    float attack { 0.01f };
    float decay { 0.3f };
    float sustain { 0.7f };
    float release { 0.35f };
    float lfoRate { 2.0f };
    float lfoDepth { 0.1f };
    float chorusSend { 0.3f };
    float levelDb { -6.0f };
    float pan { 0.0f };

    // Extended SynthVoice parameters shared with ABDEep core
    bool osc1Saw { true };
    bool osc1Pulse { true };
    int osc1Range { 1 };
    float osc2Level { 0.45f };
    float osc2Pitch { 0.0f };
    float subLevel { 0.0f };
    float noiseLevel { 0.0f };
    int vcfModel { 0 };
    int vcfPoleMode { 1 };
    float vcfKeyTrack { 0.25f };
    float hpfCutoffHz { 20.0f };
    float voiceDrift { 0.08f };
    float paramDrift { 0.05f };
    int lfo1Shape { 0 };
    int lfo2Shape { 0 };
    float lfo2Rate { 1.2f };
    bool lfo1Bipolar { true };
    bool lfo2Bipolar { true };
    float lfo1Depth { 1.0f };
    float lfo2Depth { 1.0f };
    float env2Attack { 0.01f };
    float env2Decay { 0.35f };
    float env2Sustain { 0.35f };
    float env2Release { 0.4f };
    float env3Attack { 0.01f };
    float env3Decay { 0.35f };
    float env3Sustain { 0.5f };
    float env3Release { 0.4f };
    int env1TriggerMode { 0 };
    int env2TriggerMode { 0 };
    int env3TriggerMode { 0 };
    int osc2Range { 1 };
    bool oscSync { false };
    bool oscKeyReset { false };
    float osc1PitchMod { 0.0f };
    float osc2ToneMod { 0.0f };
    float osc2PitchMod { 0.0f };
    int vcfVoicingMode { 0 };
    int vcfMoogSubMode { 0 };
    int vcfKorgSubMode { 0 };
    int vcfOversample { 0 };
    float vcfEnvVel { 0.0f };
    float vcfPitchBend { 0.0f };
    int vcfLfoSelect { 0 };
    bool hpfBassBoost { false };
    float vcaVelSens { 0.0f };
    float driftRate { 0.25f };
    int portaMode { 0 };
    float pitchBendUp { 2.0f };
    float pitchBendDown { 2.0f };
    int triggerMode { 0 };
    int osc1PmMode { 0 };
    int osc1PmSource { 0 };
    int osc1PwmSource { 0 };
    int osc2PmSource { 0 };
    int osc2TpmSource { 0 };
    int vcaMode { 0 };
    float vcaEnvDepth { 1.0f };
    bool lfo1ArpSync { false };
    bool lfo2ArpSync { false };
    float portaOscBal { 0.0f };
};

/** Thin ISoundEngine adapter wrapping ABDEep's pure C++20 SynthVoice (Modelo A SSOT). */
class AbyssMindSoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t
    {
        None = 0,
        CutoffOffset,
        ResonanceOffset,
        FilterEnvDepthOffset,
        PulseWidthOffset,
        LfoDepthOffset,
        LevelOffset,
        PanOffset,
        GlideOffset,
        kCount
    };

    struct ModSlotState
    {
        int source { 0 };
        int destination { 0 };
        float depth { 0.0f };
    };

    struct ControlSeqPatchState
    {
        bool enabled { false };
        int length { 16 };
        int clockDiv { 13 };
        float swingPct { 50.0f };
        float slewRaw { 0.0f };
        int keySync { 0 };
        std::array<float, 32> steps {};
    };

    static constexpr int kMaxVoices = 8;
    static constexpr int kPresetCount = 12;
    static constexpr int kSysexModSlotCount = 8;
    static constexpr int kModSlotCount = ABD::ModulationMatrix::kNumSlots;
    static constexpr std::size_t kControlSlotCount = static_cast<std::size_t>(ControlInputId::kCount);
    static constexpr int kSeqBufSize = 2048;
    static constexpr int kMaxFxTailSilentBlocks = 40;

    AbyssMindSoundEngine() noexcept;
    ~AbyssMindSoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "abyssmind_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "AbyssMind Analog Poly"; }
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
    bool loadDeepMindSysEx(const std::uint8_t* data, std::size_t size) noexcept;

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

    [[nodiscard]] const AbyssMindPatchState& patch() const noexcept { return patch_; }
    [[nodiscard]] int activeVoiceCount() const noexcept;

private:
    [[nodiscard]] float modOf(ControlInputId id) const noexcept;
    void syncVoices() noexcept;
    void syncControlSeq() noexcept;
    void setPresetName(const char* name) noexcept;
    int allocateVoiceSlot(int midiNote) noexcept;

    std::array<ABD::SynthVoice, kMaxVoices> voices_ {};
    std::array<std::uint64_t, kMaxVoices> voiceAges_ {};
    ABD::ModulationMatrix modMatrix_ {};
    std::array<ModSlotState, kModSlotCount> modSlots_ {};
    abd::dsp::Chorus chorus_ {};
    AbyssMindFxRack fxRack_ {};
    abd::synth::ControlSequencer controlSeq_ {};
    ControlSeqPatchState seqState_ {};
    std::array<float, kSeqBufSize> controlSeqBuf_ {};
    std::array<std::uint8_t, kSeqBufSize> controlSeqTrigBuf_ {};
    CalibrationSpec calibration_ { CalibrationSpec::factoryDefaults() };
    AbyssMindPatchState patch_ {};
    std::array<float, kControlSlotCount> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 32> presetName_ {};
    std::uint64_t noteCounter_ { 0 };
    double sampleRate_ { 44100.0 };
    int currentPresetIndex_ { 0 };
    int lastSeqStep_ { -1 };
    int fxTailSilentBlocks_ { kMaxFxTailSilentBlocks };
};

} // namespace abd::engines
