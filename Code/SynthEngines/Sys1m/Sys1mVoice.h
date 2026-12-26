#pragma once
// Sys1mVoice.h — Single ACB Virtual Analog voice for ABDRSYS1M (0% JUCE, 0 heap, WASM-safe).

#include "Sys1mFilter.h"
#include "Sys1mModulators.h"
#include "Sys1mOscillator.h"
#include "Sys1mPatch.h"

#include <SynthCore/EngineTypes.h>
#include <SynthCore/LinearSmoother.h>

#include <cstdint>

namespace abd::sys1m::dsp
{

class Sys1mVoice
{
public:
    void prepare(abd::synth::PhaseReal sampleRate, int voiceIndex) noexcept;
    void reset() noexcept;

    void noteOn(int midiNote, float velocity01, bool legatoRetrigger,
                const Sys1mPatch& patch, uint32_t stamp, float dispersionCents = 0.0f) noexcept;
    void noteOff() noexcept;
    void scheduleSteal(int midiNote, float velocity01, float dispersionCents) noexcept;

    void renderSample(const Sys1mPatch& patch, float pitchBendSt, float lfoShared,
                      float& outL, float& outR) noexcept;

    [[nodiscard]] bool isActive() const noexcept
    {
        return gate_ || !ampEnv_.isIdle() || stealSamplesLeft_ > 0;
    }
    [[nodiscard]] bool isGateOpen() const noexcept { return gate_; }
    [[nodiscard]] int note() const noexcept { return note_; }
    [[nodiscard]] uint32_t stamp() const noexcept { return stamp_; }
    [[nodiscard]] float ampLevel() const noexcept { return ampEnv_.level(); }

private:
    float nextWhiteNoise() noexcept;
    [[nodiscard]] float selectColorMod(int mode0_5, float lfoVal, float pEnv,
                                       float fEnv, float aEnv, float auxSrc) const noexcept;

    int voiceIndex_{0};
    abd::synth::PhaseReal sampleRate_{48000.0};
    int note_{-1};
    float velocity_{1.0f};
    bool gate_{false};
    uint32_t stamp_{0};

    float currentPitchNote_{60.0f};
    float targetPitchNote_{60.0f};
    float dispersionCents_{0.0f};

    int stealSamplesLeft_{0};
    int stealTotalSamples_{96};
    int pendNote_{-1};
    float pendVel_{1.0f};
    float pendDispCents_{0.0f};

    Sys1mOscillator osc1_;
    Sys1mOscillator osc2_;
    Sys1mFilter filter_;
    Sys1mLfo voiceLfo_;
    abd::synth::DualCurveAdsr pitchEnv_;
    abd::synth::DualCurveAdsr filterEnv_;
    abd::synth::DualCurveAdsr ampEnv_;
    abd::synth::LinearSmoother<float> cutoffSmoother_{21000.0f};

    uint32_t noiseRng_{0x9E3779B9u};
    float pinkB0_{0.0f}, pinkB1_{0.0f}, pinkB2_{0.0f};
    float osc1Last_{0.0f};
    float subLast_{0.0f};
    float jackFilterLfoLp_{0.0f};
    float mixLast_{0.0f};
    float outLast_{0.0f};
    float prevOsc1SyncSig_{0.0f};
    float prevLfoSyncSig_{0.0f};
};

} // namespace abd::sys1m::dsp
