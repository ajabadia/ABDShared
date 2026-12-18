#pragma once

#include "../ISoundEngine.h"
#include "../StructuredRompler/RomplerWavePool.h"
#include "DspCore/DspMoogLadder.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>
#include <vector>

namespace abd::emulator1
{

/**
 * @brief Clean-room E-mu Emulator I (1981) 8-voice companded sampler engine.
 *
 * Sample state machine (Attack / Loop / Tail), fixed analytic DAC-76 companding,
 * 4-pole ZDF low-pass with 3-bit discrete control, analog HFVCO tuning model
 * (tune per half, pitch bend, global triangular vibrato) and performance params.
 * All DSP laws are own formulations (measured=false / "sin medir").
 */
class Emulator1SoundEngine final : public abd::engines::ISoundEngine
{
public:
    static constexpr int kMaxVoices = 8;
    static constexpr int kZoneCount = 32;
    static constexpr int kFallbackFrames = 256;
    static constexpr std::size_t kNumControlInputs = 7;

    struct PitchWord
    {
        std::uint16_t timer { 0 };
        std::uint8_t vcf { 0 };
    };

    struct ZoneFields
    {
        int half { 0 };
        int lowKey { 0 };
        int highKey { 127 };
        int lowVel { 1 };
        int highVel { 127 };
        int rootKey { 60 };
        int coarseTune { 0 };
        float fineTuneCents { 0.0f };
        float volumeDb { 0.0f };
        float pan50 { 0.0f };
        bool loop { false };
        bool loopRelease { false };
        int loopStart { 0 };
        int loopEnd { 0 };
        int flags1 { 0 };
        int soundType { 0 };
        bool naturalRelease { false };
        int baseMidi { -1 };
        int introFrames { 0 };
        int loopLength { 0 };
        int tailFrames { 0 };
        int endFrame { 0 };
        bool hasPitchTable { false };
        std::array<PitchWord, 25> pitchTable {};
    };

    Emulator1SoundEngine() noexcept;

    void attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept;
    void adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles);
    void releaseActiveWaves() noexcept;
    bool applyZone(int zoneIndex, const ZoneFields& fields, abd::rompler::WaveHandle handle) noexcept;
    void applyBankState(int half, int soundType, bool naturalRelease, int keysPerZone) noexcept;
    [[nodiscard]] bool hasMountedZones() const noexcept;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "emulator1_synth"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "E-mu Emulator I (1981)"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] abd::engines::EngineDescriptor getDescriptor() const noexcept override;

    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return 2; }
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
    [[nodiscard]] float getLastCutoffHz() const noexcept { return lastCutoffHz_; }

private:
    enum class VoiceStage : std::uint8_t { Idle = 0, Attack, Loop, Tail };

    struct BankState
    {
        int soundType { 0 };
        bool naturalRelease { false };
        int keysPerZone { 25 };
    };

    struct Zone
    {
        ZoneFields fields {};
        abd::rompler::WaveHandle handle { abd::rompler::kInvalidWaveHandle };
        bool occupied { false };
    };

    struct Voice
    {
        bool active { false };
        bool gateHeld { false };
        bool sustHeld { false };
        bool fadingOut { false };
        int note { 60 };
        int triggerNote { 60 };
        int zoneIndex { -1 };
        int half { 0 };
        double phase { 0.0 };
        VoiceStage stage { VoiceStage::Idle };
        float cutGain { 1.0f };
        std::uint64_t age { 0 };
        abd::dsp::MoogLadderVCF filter {};
    };

    struct Parameters
    {
        float mixLevelDb { 0.0f };
        int outputRouting { 0 };
        bool dynamicAllocation { false };
        float tuneLowerCents { 0.0f };
        float tuneUpperCents { 0.0f };
        float pitchBendSemitones { 0.0f };
        float vibratoRateHz { 5.0f };
        float vibratoDepth { 0.0f };
        bool vibratoLowerEnable { false };
        bool vibratoUpperEnable { false };
        bool naturalReleaseLower { false };
        bool naturalReleaseUpper { false };
        int releasePedalAssign { 2 };
        bool releasePedalDown { false };
        bool doublingMode { false };
        int channelMask { 0xFF };
        int filterOffsetLower { 0 };
        int filterOffsetUpper { 0 };
        float startPointLower { 0.0f };
        float loopLengthLower { 1.0f };
        float truncateLower { 1.0f };
        float startPointUpper { 0.0f };
        float loopLengthUpper { 1.0f };
        float truncateUpper { 1.0f };
        int soundModeLower { 0 };
        int soundModeUpper { 0 };
        bool backwardsLower { false };
        bool backwardsUpper { false };
        bool swapHalves { false };
    };

    [[nodiscard]] int findZone(int note) const noexcept;
    [[nodiscard]] int findZoneForHalf(int note, int half) const noexcept;
    [[nodiscard]] int allocateVoice(int half) noexcept;
    void startVoice(int note, int triggerNote, int zoneIdx, int half) noexcept;
    void releaseVoice(Voice& v) noexcept;
    [[nodiscard]] bool effectiveNatural(int half) const noexcept;
    [[nodiscard]] bool zoneHasLoop(const ZoneFields& z) const noexcept;
    [[nodiscard]] int localKeyFor(const ZoneFields& z, int note) const noexcept;
    [[nodiscard]] float readSample(const Voice& v, double phase) const noexcept;

    double sampleRate_ { 44100.0 };
    abd::rompler::RomplerWaveHandleSet waveHandles_ {};
    std::array<Zone, kZoneCount> zones_ {};
    std::array<BankState, 2> banks_ {};
    std::array<Voice, kMaxVoices> voices_ {};
    std::array<float, kFallbackFrames> fallbackWave_ {};
    Parameters params_ {};
    std::array<float, kNumControlInputs> controlInputs_ {};
    abd::engines::EngineTransportContext transport_ {};
    std::array<char, 32> currentPresetName_ {};
    double lfoPhase_ { 0.0 };
    std::uint64_t ageCounter_ { 1 };
    bool sustainDown_ { false };
    float lastCutoffHz_ { 12000.0f };
};

} // namespace abd::emulator1
