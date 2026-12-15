#pragma once

#include "Mc303Types.h"
#include "Mc303Voice.h"
#include "DspEffects/DspRolandGsDelay.h"
#include "DspEffects/DspRolandJvChorus.h"
#include "DspEffects/DspRolandJvReverb.h"
#include "DspEffects/profiles/RolandGsMc303FxProfile.h"
#include "StructuredRompler/RomplerBankIndex.h"
#include "StructuredRompler/RomplerWavePool.h"
#include "SynthCore/NrpnCodec.h"
#include "SynthCore/VoiceAllocator.h"
#include "SynthEngines/ISoundEngine.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::synth::mc303
{

class Mc303SoundEngine : public abd::engines::ISoundEngine
{
public:
    Mc303SoundEngine();
    ~Mc303SoundEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "mc303_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "ABDRMC-303"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return true; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override
    {
        return { getEngineTypeId(), getEngineDisplayName(), true, true, 16 };
    }

    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return kFactoryVaPresetCount; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool isFactoryPresetDrumMode(int index) const noexcept override;
    [[nodiscard]] bool isActiveStateDrumMode() const noexcept override { return state_.drumMode; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override;

    bool setParamByKey(std::string_view key, float value) noexcept override;
    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override;
    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    [[nodiscard]] const abd::engines::EngineControlInputDescriptor* getControlInputDescriptors(
        std::size_t& outCount) const noexcept override;
    void setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept override;
    void clearControlInputs() noexcept override;
    void setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept override { transport_ = ctx; }

    void noteOn(int midiNote, float velocity01, float accent01 = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    [[nodiscard]] bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] bool renderBlockWithMidi(float* outL, float* outR, int numSamples,
                                           const abd::synth::MidiEvent* events,
                                           std::size_t eventCount) noexcept;
    void processMidiEvent(const abd::synth::MidiEvent& ev) noexcept;
    bool processSysEx(const std::uint8_t* data, std::size_t size) noexcept;
    void processBlockBypassed(float* outL, float* outR, int numSamples) noexcept;

    bool mountBankFromFile(const std::string& filePath);
    bool mountBankFromMemory(const void* data, std::size_t sizeBytes);
    void unmountBank() noexcept;
    [[nodiscard]] bool isBankMounted() const noexcept { return bankIndex_.isValid(); }

    [[nodiscard]] int getActiveVoiceCount() const noexcept;
    [[nodiscard]] std::uint32_t getVoiceActivityMask() const noexcept;
    [[nodiscard]] bool hasCircuitBreakerTripped() const noexcept { return circuitBreakerTripped_; }
    void resetCircuitBreaker() noexcept { circuitBreakerTripped_ = false; }
    [[nodiscard]] const Mc303PatchState& getPatchState() const noexcept { return state_; }

private:
    bool renderSubBlock(float* outL, float* outR, int numSamples) noexcept;
    [[nodiscard]] const abd::rompler::WaveAsset* resolvePartialWave(
        const Mc303PartialParams& pp, int midiNote, int& outRootKey) const noexcept;
    [[nodiscard]] const abd::rompler::WaveAsset* resolveDrumWave(const Mc303DrumPadParams& pad) const noexcept;
    void applyNrpnMessage(const abd::synth::NrpnMessage& msg) noexcept;
    bool setDrumPadParam(int note, std::string_view field, float value) noexcept;
    bool getDrumPadParam(int note, std::string_view field, float& outValue) const noexcept;

    double sampleRate_ { 44100.0 };
    int maxBlockSize_ { 256 };
    Mc303PatchState state_ {};
    int currentPresetIndex_ { 0 };

    std::array<Mc303Voice, kMaxVoices> voices_ {};
    abd::synth::VoiceAllocator<kMaxVoices> allocator_ {};
    abd::synth::NrpnDecoder nrpn_ {};
    int nrpnTimeoutSamples_ { 0 };
    abd::engines::EngineTransportContext transport_ {};
    std::array<float, static_cast<std::size_t>(ControlInputId::Count)> modInputs_ {};

    bool sustainDown_ { false };
    float expression01_ { 1.0f };
    float modWheel01_ { 0.0f };
    int lastNote_ { 60 };
    std::uint32_t triggerCounter_ { 0 };
    bool circuitBreakerTripped_ { false };
    int fxTailSilentSamples_ { 0 };
    bool revWasActive_ { false };
    bool choWasActive_ { false };
    bool dlyWasActive_ { false };

    abd::dsp::DspRolandJvReverb reverb_ {};
    abd::dsp::DspRolandJvChorus chorus_ {};
    abd::dsp::DspRolandGsDelay delay_ {};

    std::array<float, kMaxBlockSamples> dryL_ {}, dryR_ {};
    std::array<float, kMaxBlockSamples> revInL_ {}, revInR_ {}, revOutL_ {}, revOutR_ {};
    std::array<float, kMaxBlockSamples> choInL_ {}, choInR_ {}, choOutL_ {}, choOutR_ {};
    std::array<float, kMaxBlockSamples> dlyInL_ {}, dlyInR_ {}, dlyOutL_ {}, dlyOutR_ {};

    abd::rompler::RomplerBankIndex bankIndex_ {};
    abd::rompler::RomplerWavePool wavePool_ {};
    std::array<abd::rompler::WaveHandle, 141> melodicHandles_ {};
    std::array<abd::rompler::WaveHandle, 298> drumHandles_ {};
};

class StandaloneMc303SoundEngine : public Mc303SoundEngine
{
};

} // namespace abd::synth::mc303
