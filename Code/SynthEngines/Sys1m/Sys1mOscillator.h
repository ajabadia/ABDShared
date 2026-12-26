#pragma once
// Sys1mOscillator.h — 12-waveform ACB-style oscillator (6 Standard + 6 Extended + Sub divider).
// Reuses abd::synth::MultiWavePolyBlepOsc and abd::dsp::DspMath (0% JUCE, 0 heap, WASM-safe).

#include "Sys1mCurves.h"

#include <DspCore/DspMath.h>
#include <SynthCore/EngineTypes.h>
#include <SynthCore/MultiWavePolyBlepOsc.h>

#include <array>
#include <cstdint>

namespace abd::sys1m::dsp
{

class Sys1mOscillator
{
public:
    static constexpr int kNumSuperVoices = 7;

    void prepare(abd::synth::PhaseReal sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                          ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
        reset();
    }

    void reset(uint32_t seed = 0x13579BDFu) noexcept
    {
        phase_ = 0.0f;
        subPhase_ = 0.0f;
        syncSlavePhase_ = 0.0f;
        bellPhase_ = 0.0f;
        hpState_ = 0.0f;
        cbEnv_ = 1.0f;
        rngState_ = (seed != 0u) ? seed : 0x13579BDFu;
        heldNoise_ = 0.0f;
        for (std::size_t i = 0; i < superPhases_.size(); ++i)
            superPhases_[i] = static_cast<float>(i) * 0.142857f;
    }

    void triggerNote() noexcept { cbEnv_ = 1.0f; }

    void forceSyncReset(float frac01) noexcept
    {
        phase_ = abd::synth::wrapPhase01(std::clamp(frac01, 0.0f, 1.0f));
        for (auto& sp : superPhases_)
            sp = phase_;
    }

    [[nodiscard]] float processSample(float baseFreqHz, int wave0_5, bool extendedBank,
                                      float color01, float phaseModRad,
                                      bool& wrapOccurred, float& wrapFrac,
                                      float& outSubMinus1, float& outSubMinus2) noexcept
    {
        const float sr = static_cast<float>(sampleRate_);
        const float freq = std::clamp(baseFreqHz, 8.0f, 0.45f * sr);
        const float inc = freq / sr;
        const float color = std::clamp(color01, 0.0f, 1.0f);

        const float prevPhase = phase_;
        const float modNorm = phaseModRad / kTwoPi;
        const float pEval = abd::synth::wrapPhase01(prevPhase + modNorm);

        float mainOut = 0.0f;
        if (!extendedBank)
            mainOut = renderStandard(pEval, inc, freq, wave0_5, color);
        else
            mainOut = renderExtended(pEval, inc, freq, wave0_5, color);

        // Advance primary phase & sub-sample wrap fraction for Hard Sync
        phase_ += inc;
        wrapOccurred = false;
        wrapFrac = 0.0f;
        if (phase_ >= 1.0f)
        {
            phase_ -= 1.0f;
            wrapOccurred = true;
            wrapFrac = (inc > 1.0e-8f) ? (phase_ / inc) : 0.0f;
            if (rngState_ == 0u) rngState_ = 0x2468ACE1u;
            rngState_ ^= rngState_ << 13;
            rngState_ ^= rngState_ >> 17;
            rngState_ ^= rngState_ << 5;
            heldNoise_ = static_cast<float>(static_cast<int32_t>(rngState_)) * (1.0f / 2147483648.0f);
        }

        // Sub-oscillator (-1 Oct / -2 Oct) phase-locked divider
        subPhase_ += 0.25f * inc;
        if (subPhase_ >= 1.0f) subPhase_ -= 1.0f;
        const float sub1Phase = abd::synth::wrapPhase01(subPhase_ * 2.0f);
        const float tri2 = (subPhase_ < 0.5f) ? (4.0f * subPhase_ - 1.0f) : (3.0f - 4.0f * subPhase_);
        outSubMinus2 = 0.88f * abd::dsp::tanh(1.15f * tri2);
        outSubMinus1 = 0.88f * (abd::dsp::sin(kTwoPi * sub1Phase) - 0.35f * abd::dsp::sin(3.0f * kTwoPi * sub1Phase));

        return abd::dsp::flushDenorm(mainOut);
    }

private:
    float nextNoise() noexcept
    {
        if (rngState_ == 0u) rngState_ = 0x2468ACE1u;
        rngState_ ^= rngState_ << 13;
        rngState_ ^= rngState_ >> 17;
        rngState_ ^= rngState_ << 5;
        return static_cast<float>(static_cast<int32_t>(rngState_)) * (1.0f / 2147483648.0f);
    }
    float renderStandard(float p, float inc, float freqHz, int wave, float color) noexcept
    {
        switch (std::clamp(wave, 0, 5))
        {
        case 0: // Saw + Color harmonic tilt/double-saw
        {
            const float saw1 = (1.0f - 2.0f * p) + abd::synth::polyBlepResidual(p, inc);
            const float p2 = abd::synth::wrapPhase01(p + 0.5f * color);
            const float saw2 = (1.0f - 2.0f * p2) + abd::synth::polyBlepResidual(p2, inc);
            return 0.72f * ((1.0f - 0.5f * color) * saw1 + 0.5f * color * saw2);
        }
        case 1: // Square / PWM (DC-compensated, positive pulse width = duty)
        {
            const float duty = pulseDutyFromColor(color);
            const float raw = (p < duty ? 1.0f : -1.0f)
                            + abd::synth::polyBlepResidual(p, inc)
                            - abd::synth::polyBlepResidual(abd::synth::wrapPhase01(p - duty), inc);
            const float dcOffset = 2.0f * duty - 1.0f;
            return 0.72f * (raw - dcOffset);
        }
        case 2: // Triangle + Color fold
        {
            const float tri = (p < 0.5f) ? (1.0f - 4.0f * p) : (-3.0f + 4.0f * p);
            const float driven = tri * (1.0f + 1.8f * color);
            return 0.78f * abd::dsp::sin(driven * 1.35f);
        }
        case 3: // SuperSaw (7-voice cluster + f0 HPF)
        case 4: // SuperSquare
        case 5: // SuperTri
        {
            static constexpr std::array<float, kNumSuperVoices> kSpread{
                -0.50f, -0.29f, -0.09f, 0.0f, 0.092f, 0.285f, 0.495f
            };
            const float totalCents = superDetuneCents(color);
            const float sr = static_cast<float>(sampleRate_);
            float sum = 0.0f;
            for (int v = 0; v < kNumSuperVoices; ++v)
            {
                const float cents = kSpread[static_cast<std::size_t>(v)] * totalCents;
                const float vInc = std::clamp(freqHz * abd::dsp::exp2(cents / 1200.0f), 8.0f, 0.45f * sr) / sr;
                float& sp = superPhases_[static_cast<std::size_t>(v)];
                if (wave == 3)
                    sum += (1.0f - 2.0f * sp) + abd::synth::polyBlepResidual(sp, vInc);
                else if (wave == 4)
                {
                    const float duty = 0.5f + 0.30f * color;
                    sum += (sp < duty ? -1.0f : 1.0f) - abd::synth::polyBlepResidual(sp, vInc)
                         + abd::synth::polyBlepResidual(abd::synth::wrapPhase01(sp - duty), vInc);
                }
                else
                    sum += (sp < 0.5f) ? (1.0f - 4.0f * sp) : (-3.0f + 4.0f * sp);

                sp += vInc;
                if (sp >= 1.0f) sp -= 1.0f;
            }
            const float norm = sum * 0.28f;
            const float hpAlpha = std::clamp(kTwoPi * std::min(freqHz * 0.85f, 400.0f) / sr, 0.001f, 0.25f);
            hpState_ = abd::dsp::flushDenorm(hpState_ + hpAlpha * (norm - hpState_));
            return norm - hpState_;
        }
        default:
            return 0.0f;
        }
    }

    float renderExtended(float p, float inc, float freqHz, int wave, float color) noexcept
    {
        (void)freqHz;
        switch (std::clamp(wave, 0, 5))
        {
        case 0: // Noise Saw
        {
            const float saw = (1.0f - 2.0f * p) + abd::synth::polyBlepResidual(p, inc);
            const float nMod = (0.14f + 0.65f * color) * nextNoise() * (0.4f + 0.6f * p);
            return 0.72f * (saw + nMod);
        }
        case 1: // Logic Operation
        {
            syncSlavePhase_ = abd::synth::wrapPhase01(syncSlavePhase_ + inc * (1.0f + 2.0f * color));
            const float s1 = abd::dsp::sin(kTwoPi * p);
            const float s2 = abd::dsp::sin(kTwoPi * (syncSlavePhase_ + 0.25f * color));
            const float logic = (s1 * s2 >= 0.0f) ? 1.0f : -1.0f;
            return 0.65f * s1 * (1.0f - 0.5f * color) + 0.55f * logic * (0.20f + 0.80f * color);
        }
        case 2: // FM (pure sine at Color=0, 2:1 self-FM with Color)
        {
            return 0.78f * abd::dsp::sin(kTwoPi * p + (3.6f * color) * abd::dsp::sin(2.0f * kTwoPi * p));
        }
        case 3: // FM + Sync
        {
            const float sInc = std::min(0.45f, inc * (1.0f + 4.0f * color));
            syncSlavePhase_ += sInc;
            if (syncSlavePhase_ >= 1.0f) syncSlavePhase_ -= 1.0f;
            if (p < inc) syncSlavePhase_ = 0.0f;
            return 0.78f * abd::dsp::sin(kTwoPi * syncSlavePhase_ + (2.4f * color) * abd::dsp::sin(kTwoPi * p));
        }
        case 4: // Vowel (Hanning-windowed dual formant)
        {
            const float win = 0.5f * (1.0f - abd::dsp::cos(kTwoPi * p));
            const float fA = abd::dsp::sin(kTwoPi * (3.25f + 2.5f * color) * p);
            const float fB = abd::dsp::sin(kTwoPi * (6.5f + 3.5f * color) * p);
            return 0.90f * win * (0.65f * fA + 0.45f * fB);
        }
        case 5: // CB (Cowbell metallic 1.0x + 1.498x pair with percussive onset)
        default:
        {
            cbEnv_ = abd::dsp::flushDenorm(cbEnv_ * (1.0f - 18.0f / static_cast<float>(sampleRate_)));
            const float env = std::max(cbEnv_, 0.03f + 0.72f * color);
            bellPhase_ = abd::synth::wrapPhase01(bellPhase_ + inc * 1.498f);
            const float c1 = abd::dsp::tanh(1.6f * abd::dsp::sin(kTwoPi * p));
            const float c2 = abd::dsp::tanh(1.6f * abd::dsp::sin(kTwoPi * bellPhase_));
            return 0.55f * env * (c1 + c2);
        }
        }
    }

    abd::synth::PhaseReal sampleRate_{48000.0};
    float phase_{0.0f};
    float subPhase_{0.0f};
    float syncSlavePhase_{0.0f};
    float bellPhase_{0.0f};
    float hpState_{0.0f};
    float cbEnv_{1.0f};
    uint32_t rngState_{0x13579BDFu};
    float heldNoise_{0.0f};
    std::array<float, kNumSuperVoices> superPhases_{};
};

} // namespace abd::sys1m::dsp
