#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>

namespace abd::dsp
{

/**
 * Vintage 32 kHz DAC + analog reconstruction filter (Roland PCM54HP / RS-PCM character).
 * Header-only, RT-safe, zero heap allocations.
 */
class Dac32kStage
{
public:
    void prepare(double hostSampleRate, double dacRateHz = 32000.0, double reconCutoffHz = 14200.0) noexcept
    {
        hostSr_ = (hostSampleRate > 1000.0) ? hostSampleRate : 48000.0;
        updateCoeffs(dacRateHz, reconCutoffHz);
        reset();
    }

    void setParameters(double dacRateHz, double reconCutoffHz) noexcept
    {
        if (std::abs(dacRateHz - dacRate_) > 1.0 || std::abs(reconCutoffHz - reconCutoffHz_) > 1.0)
            updateCoeffs(dacRateHz, reconCutoffHz);
    }

    void process(const float* inL, const float* inR, float* outL, float* outR, int numSamples) noexcept
    {
        if (!inL || !inR || !outL || !outR || numSamples <= 0) return;
        if (outL != inL) std::memcpy(outL, inL, sizeof(float) * static_cast<std::size_t>(numSamples));
        if (outR != inR) std::memcpy(outR, inR, sizeof(float) * static_cast<std::size_t>(numSamples));
        processStereo(outL, outR, numSamples);
    }

    void reset() noexcept
    {
        phase_ = 0.0f;
        prevL_ = holdL_ = prevR_ = holdR_ = 0.0f;
        z1L_ = z2L_ = z1R_ = z2R_ = 0.0f;
    }

    void setEnabled(bool enabled) noexcept { enabled_ = enabled; }
    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }

    void processStereo(float* outL, float* outR, int numSamples) noexcept
    {
        if (!enabled_ || !outL || !outR || numSamples <= 0) return;

        for (int i = 0; i < numSamples; ++i)
        {
            const float inL = outL[i];
            const float inR = outR[i];

            float sL = inL;
            float sR = inR;
            if (stepRatio_ < 0.999f)
            {
                phase_ += stepRatio_;
                if (phase_ >= 1.0f)
                {
                    phase_ -= 1.0f;
                    prevL_ = holdL_;
                    prevR_ = holdR_;
                    // 16-bit DAC quantization with slight rounding
                    holdL_ = std::round(inL * 32768.0f) * (1.0f / 32768.0f);
                    holdR_ = std::round(inR * 32768.0f) * (1.0f / 32768.0f);
                }
                // Linear interpolation between 32 kHz DAC steps (RS-PCM / PCM54HP texture)
                sL = prevL_ + (holdL_ - prevL_) * phase_;
                sR = prevR_ + (holdR_ - prevR_) * phase_;
            }

            // 2nd-order analog reconstruction low-pass filter (~14.2 kHz)
            const float yL = b0_ * sL + z1L_;
            z1L_ = b1_ * sL - a1_ * yL + z2L_;
            z2L_ = b2_ * sL - a2_ * yL;

            const float yR = b0_ * sR + z1R_;
            z1R_ = b1_ * sR - a1_ * yR + z2R_;
            z2R_ = b2_ * sR - a2_ * yR;

            if (!std::isfinite(z1L_) || std::abs(z1L_) < 1e-30f) z1L_ = 0.0f;
            if (!std::isfinite(z2L_) || std::abs(z2L_) < 1e-30f) z2L_ = 0.0f;
            if (!std::isfinite(z1R_) || std::abs(z1R_) < 1e-30f) z1R_ = 0.0f;
            if (!std::isfinite(z2R_) || std::abs(z2R_) < 1e-30f) z2R_ = 0.0f;

            outL[i] = std::isfinite(yL) ? yL : 0.0f;
            outR[i] = std::isfinite(yR) ? yR : 0.0f;
        }
    }

private:
    void updateCoeffs(double dacRateHz, double reconCutoffHz) noexcept
    {
        dacRate_ = std::clamp(dacRateHz, 8000.0, hostSr_);
        stepRatio_ = static_cast<float>(dacRate_ / hostSr_);
        reconCutoffHz_ = std::clamp(reconCutoffHz, 2000.0, hostSr_ * 0.45);
        const double w0 = 2.0 * 3.14159265358979323846 * (reconCutoffHz_ / hostSr_);
        const double cosW = std::cos(w0);
        const double alpha = std::sin(w0) / 1.4142135623730951;
        const double a0 = 1.0 + alpha;
        b0_ = static_cast<float>(((1.0 - cosW) * 0.5) / a0);
        b1_ = static_cast<float>((1.0 - cosW) / a0);
        b2_ = b0_;
        a1_ = static_cast<float>((-2.0 * cosW) / a0);
        a2_ = static_cast<float>((1.0 - alpha) / a0);
    }

    bool enabled_ { true };
    double hostSr_ { 48000.0 };
    double dacRate_ { 32000.0 };
    double reconCutoffHz_ { 14200.0 };
    float stepRatio_ { 32000.0f / 48000.0f };
    float phase_ { 0.0f };
    float prevL_ { 0.0f }, holdL_ { 0.0f }, prevR_ { 0.0f }, holdR_ { 0.0f };
    float b0_ { 1.0f }, b1_ { 0.0f }, b2_ { 0.0f }, a1_ { 0.0f }, a2_ { 0.0f };
    float z1L_ { 0.0f }, z2L_ { 0.0f }, z1R_ { 0.0f }, z2R_ { 0.0f };
};

} // namespace abd::dsp
