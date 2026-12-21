#pragma once

#include "DspCore/DspMath.h"
#include "DspEffects/DspRolandBossReverb.h"
#include "SynthCore/MidiEffects/MidiChaseDelay.h"
#include "SynthEngines/ISoundEngine.h"
#include "SynthEngines/StructuredRompler/RomplerWavePool.h"
#include "La50Types.h"
#include "La50Voice.h"
#include <algorithm>
#include <array>
#include <memory>
#include <string>
#include <string_view>
#include <vector>

namespace abd::engines::la50 {

/** Deterministic 4th-order Butterworth DAC reconstruction LPF (fc=15.5 kHz, bypassed <= 34 kHz). */
class La50DacLpf4
{
public:
    void prepare(double sampleRate) noexcept
    {
        const float sr = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? static_cast<float>(sampleRate) : 44100.0f;
        bypass_ = (sr <= 34000.0f);
        if (!bypass_)
        {
            const float fc = std::min(15500.0f, 0.45f * sr);
            const float w0 = 6.2831853071795864769f * fc / sr;
            const float s = abd::dsp::sin(w0), c = abd::dsp::cos(w0);
            s0_.setLpf(s, c, 0.5411961f);
            s1_.setLpf(s, c, 1.3065630f);
        }
        reset();
    }
    void reset() noexcept { s0_.reset(); s1_.reset(); }
    void processFrame(float& l, float& r) noexcept { if (!bypass_) { s0_.process(l, r); s1_.process(l, r); } }

private:
    struct Biquad
    {
        float b0 { 1.0f }, b1 { 0.0f }, b2 { 0.0f }, a1 { 0.0f }, a2 { 0.0f };
        float z1L { 0.0f }, z2L { 0.0f }, z1R { 0.0f }, z2R { 0.0f };
        void setLpf(float s, float c, float q) noexcept
        {
            const float alpha = s / (2.0f * q), invA0 = 1.0f / (1.0f + alpha), omc = 1.0f - c;
            b0 = b2 = 0.5f * omc * invA0; b1 = omc * invA0;
            a1 = -2.0f * c * invA0; a2 = (1.0f - alpha) * invA0;
        }
        void reset() noexcept { z1L = z2L = z1R = z2R = 0.0f; }
        static float flush(float v) noexcept { return (v > -1.0e-30f && v < 1.0e-30f) ? 0.0f : v; }
        void process(float& l, float& r) noexcept
        {
            const float yL = b0 * l + z1L; z1L = flush(b1 * l - a1 * yL + z2L); z2L = flush(b2 * l - a2 * yL); l = yL;
            const float yR = b0 * r + z1R; z1R = flush(b1 * r - a1 * yR + z2R); z2R = flush(b2 * r - a2 * yR); r = yR;
        }
    };
    bool bypass_ { true };
    Biquad s0_ {}, s1_ {};
};

} // namespace abd::engines::la50

namespace abd::engines {

class La50SoundEngine final : public ISoundEngine
{
public:
    enum class ControlInputId : std::uint16_t
    {
        None = 0,
        TvfCutoff,
        TvfResonance,
        TvaAttack,
        TvaRelease,
        ChorusMix,
        ReverbSend,
        PitchOffset,
        AmpLevel,
        TvaDecay,
        VibratoDepth,
        kCount
    };

    static constexpr std::size_t kNumControlInputs = static_cast<std::size_t>(ControlInputId::kCount);

    La50SoundEngine() noexcept;
    ~La50SoundEngine() override = default;

    void setDeferKernelUntilActive(bool defer) noexcept { deferKernelUntilActive_ = defer; }
    void ensureKernel() noexcept;

    void attachWavePool(const abd::rompler::RomplerWavePool* sharedWavePool) noexcept;
    void setPreferredBankId(std::string_view bankId) noexcept;
    void setModelProfile(la50::LaModelProfile profile) noexcept;
    void configureAsCm32() noexcept
    {
        defaultProfile_ = la50::LaModelProfile::kMt32D110;
        preferredBankId_ = "roland_cm32l_v102";
        patch_ = la50::La50Patch {};
        patch_.profile = defaultProfile_; patch_.keyMode = la50::KeyMode::kDual;
        setCurrentPresetName("CM-32L Init");
    }
    void configureAsD110() noexcept
    {
        defaultProfile_ = la50::LaModelProfile::kD110;
        preferredBankId_ = "roland_d110_v110";
        patch_ = la50::La50Patch {};
        patch_.profile = defaultProfile_; patch_.keyMode = la50::KeyMode::kDual;
        setCurrentPresetName("D-110 Init");
    }

    bool loadSysexBytes(const std::uint8_t* data, std::size_t size, int patchIndex = 0) noexcept;
    bool loadRawPatch448(const std::uint8_t* bytes448) noexcept;
    bool loadMt32Timbre246(const std::uint8_t* bytes246) noexcept;
    // RT-safe: copies an already-decoded patch and applies it to the kernel (no heap allocation).
    void applyPatch(const la50::La50Patch& patch, const char* presetName = nullptr) noexcept;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;

    [[nodiscard]] const char* getEngineTypeId() const noexcept override
    {
        if (defaultProfile_ == la50::LaModelProfile::kD110) return "d110_synth";
        return defaultProfile_ == la50::LaModelProfile::kMt32D110 ? "cm32_synth" : "la50_synth";
    }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override
    {
        if (defaultProfile_ == la50::LaModelProfile::kD110) return "ABDRD110 (Roland D-110 / D-10 / D-20)";
        return defaultProfile_ == la50::LaModelProfile::kMt32D110 ? "Linear CM-32L" : "ABDRD50 (Roland D-50)";
    }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] EngineDescriptor getDescriptor() const noexcept override;

    [[nodiscard]] int getFactoryPresetCount() const noexcept override;
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int index) const noexcept override;
    [[nodiscard]] bool isFactoryPresetDrumMode(int) const noexcept override { return false; }
    [[nodiscard]] bool isActiveStateDrumMode() const noexcept override { return false; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return currentPresetName_.data(); }

    bool setParamByKey(std::string_view key, float value) noexcept override;
    bool getParamByKey(std::string_view key, float& outValue) const noexcept override;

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
    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;

    [[nodiscard]] const la50::La50Patch& patch() const noexcept { return patch_; }
    [[nodiscard]] int activeVoiceCount() const noexcept
    {
        if (!kernel_) return 0;
        const int lo = (patch_.keyMode != la50::KeyMode::kWhole) ? kernel_->lowerTone.activeVoiceCount() : 0;
        return kernel_->upperTone.activeVoiceCount() + lo;
    }

private:
    struct Kernel
    {
        la50::La50Tone upperTone {};
        la50::La50Tone lowerTone {};
        abd::dsp::DspRolandBossReverb reverb {};
        abd::midi_fx::MidiChaseDelay chase {};
        la50::La50DacLpf4 dacLpf {};
        std::vector<float> lagL {};
        std::vector<float> lagR {};
        std::size_t lagWritePos { 0 };
        float lpfPrevL { 0.0f }, lpfPrevR { 0.0f };
        std::array<float, 512> upperL {}, upperR {}, lowerL {}, lowerR {};
    };

    static la50::La50PcmSampleView lookupWaveCallback(void* ctx, int pcmIndex) noexcept;
    [[nodiscard]] la50::La50PcmSampleView resolveWave(int pcmIndex) const noexcept;
    void applyPatchToKernel() noexcept;
    void setCurrentPresetName(const char* name) noexcept;
    [[nodiscard]] float controlOffset(ControlInputId id) const noexcept;
    [[nodiscard]] float effectiveBendSemis() const noexcept;

    la50::LaModelProfile defaultProfile_ { la50::LaModelProfile::kD50 };
    la50::La50Patch patch_ {};
    const abd::rompler::RomplerWavePool* wavePool_ { nullptr };
    std::string preferredBankId_ { "roland_d50" };
    std::unique_ptr<Kernel> kernel_ {};
    std::array<float, kNumControlInputs> controlInputs_ {};
    EngineTransportContext transport_ {};
    std::array<char, 64> currentPresetName_ {};
    double sampleRate_ { 44100.0 };
    int maxBlockSize_ { 512 };
    bool deferKernelUntilActive_ { false };
    bool prepared_ { false };
    bool sustainDown_ { false };
    int reverbTailCounter_ { 0 };
};

/** Standalone plugin wrapper owning an embedded RomplerWavePool (zero-dependency VST3/AU ready). */
class StandaloneLa50SoundEngine
{
public:
    StandaloneLa50SoundEngine() noexcept
    {
        engine_.attachWavePool(&ownedPool_);
    }

    [[nodiscard]] La50SoundEngine& engine() noexcept { return engine_; }
    [[nodiscard]] const La50SoundEngine& engine() const noexcept { return engine_; }
    [[nodiscard]] abd::rompler::RomplerWavePool& wavePool() noexcept { return ownedPool_; }

private:
    abd::rompler::RomplerWavePool ownedPool_ {};
    La50SoundEngine engine_ {};
};

} // namespace abd::engines
