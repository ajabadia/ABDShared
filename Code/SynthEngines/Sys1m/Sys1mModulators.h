#pragma once
// Sys1mModulators.h — Envelopes (DualCurveAdsr) & 6-Wave Bipolar LFO with Fade Time & Tempo Sync.
// Pure C++20 header-only (0% JUCE, 0 heap, WASM-safe).

#include "Sys1mCurves.h"

#include <DspCore/DspMath.h>
#include <SynthCore/DualCurveAdsr.h>
#include <SynthCore/EngineTypes.h>

#include <algorithm>
#include <cstdint>

namespace abd::sys1m::dsp
{

class Sys1mLfo
{
public:
    void prepare(abd::synth::PhaseReal sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                          ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
        reset();
    }

    void reset() noexcept
    {
        phase_ = 0.0f;
        fadeElapsedSec_ = 0.0f;
        shVal_ = 0.0f;
        smoothTarget_ = 0.0f;
        smoothCurrent_ = 0.0f;
        rng_ = 0xCAFEBABEu;
    }

    void trigger(bool keyTrig) noexcept
    {
        fadeElapsedSec_ = 0.0f;
        if (keyTrig)
            phase_ = 0.0f;
    }

    [[nodiscard]] float nextSample(int wave0_5, float rateHz, float fadeSec,
                                   bool tempoSync = false, float tempoBpm = 120.0f) noexcept
    {
        const float dt = 1.0f / static_cast<float>(sampleRate_);
        const float hz = tempoSync ? tempoSyncLfoHz(rateHz, tempoBpm) : std::clamp(rateHz, 0.045f, 200.0f);
        phase_ += hz * dt;
        if (phase_ >= 1.0f)
        {
            phase_ -= 1.0f;
            shVal_ = nextRandBipolar();
            smoothCurrent_ = smoothTarget_;
            smoothTarget_ = nextRandBipolar();
        }

        float raw = 0.0f;
        switch (std::clamp(wave0_5, 0, 5))
        {
        case 0: raw = abd::dsp::sin(kTwoPi * phase_); break;
        case 1: raw = (phase_ < 0.5f) ? (4.0f * phase_ - 1.0f) : (3.0f - 4.0f * phase_); break;
        case 2: raw = 2.0f * phase_ - 1.0f; break;
        case 3: raw = (phase_ < 0.5f) ? 1.0f : -1.0f; break;
        case 4: raw = shVal_; break;
        case 5:
        default: raw = smoothCurrent_ + phase_ * (smoothTarget_ - smoothCurrent_); break;
        }

        float fadeGain = 1.0f;
        if (fadeSec > 0.005f)
        {
            fadeElapsedSec_ = std::min(fadeSec, fadeElapsedSec_ + dt);
            fadeGain = fadeElapsedSec_ / fadeSec;
        }
        return raw * fadeGain;
    }

private:
    float nextRandBipolar() noexcept
    {
        rng_ ^= rng_ << 13;
        rng_ ^= rng_ >> 17;
        rng_ ^= rng_ << 5;
        return static_cast<float>(static_cast<int32_t>(rng_)) * (1.0f / 2147483648.0f);
    }

    abd::synth::PhaseReal sampleRate_{48000.0};
    float phase_{0.0f};
    float fadeElapsedSec_{0.0f};
    float shVal_{0.0f};
    float smoothTarget_{0.0f};
    float smoothCurrent_{0.0f};
    uint32_t rng_{0xCAFEBABEu};
};

} // namespace abd::sys1m::dsp
