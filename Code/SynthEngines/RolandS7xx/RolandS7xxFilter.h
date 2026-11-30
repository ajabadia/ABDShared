/*
  RolandS7xxFilter.h — TVF multimodo biquad (Off/LPF/BPF/HPF) con saturacion de
  resonancia estilo Roland y etapa opcional DAC 12-bit (S-50/S-550/W-30).
*/
#pragma once

#include <algorithm>
#include <cmath>

namespace abd::synth::roland_s7xx
{

class RolandS7xxFilter
{
public:
    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > 1000.0) ? static_cast<float>(sampleRate) : 44100.0f;
        reset();
    }

    void reset() noexcept
    {
        z1_ = 0.0f; z2_ = 0.0f;
        z1b_ = 0.0f; z2b_ = 0.0f;
    }

    void setParams(int mode, float cutoffHz, float reso01) noexcept
    {
        mode_ = mode;
        if (mode_ <= 0) return;

        const float fc = std::clamp(cutoffHz, 20.0f, sampleRate_ * 0.47f);
        const float qNorm = std::clamp(reso01, 0.0f, 1.0f);
        const float q = 0.707f + qNorm * qNorm * 14.0f;

        const float omega = 6.283185307f * fc / sampleRate_;
        const float sn = std::sin(omega);
        const float cs = std::cos(omega);
        const float alpha = sn / (2.0f * q);
        const float invA0 = 1.0f / (1.0f + alpha);

        if (mode_ == 1) // LPF
        {
            b0_ = (1.0f - cs) * 0.5f * invA0;
            b1_ = (1.0f - cs) * invA0;
            b2_ = b0_;
        }
        else if (mode_ == 2) // BPF
        {
            b0_ = alpha * invA0;
            b1_ = 0.0f;
            b2_ = -alpha * invA0;
        }
        else // HPF
        {
            b0_ = (1.0f + cs) * 0.5f * invA0;
            b1_ = -(1.0f + cs) * invA0;
            b2_ = b0_;
        }
        a1_ = (-2.0f * cs) * invA0;
        a2_ = (1.0f - alpha) * invA0;
    }

    [[nodiscard]] float process(float x, bool twelveBitMode) noexcept
    {
        if (twelveBitMode)
            x = std::round(x * 2048.0f) * (1.0f / 2048.0f);

        if (mode_ <= 0) return x;

        // Transposed Direct Form II (stage 1)
        const float y1 = b0_ * x + z1_;
        z1_ = b1_ * x - a1_ * y1 + z2_;
        z2_ = b2_ * x - a2_ * y1;

        if (mode_ == 1)
        {
            // 24 dB/oct cascade for Roland TVF LPF character
            const float y2 = b0_ * y1 + z1b_;
            z1b_ = b1_ * y1 - a1_ * y2 + z2b_;
            z2b_ = b2_ * y1 - a2_ * y2;
            return std::tanh(y2 * 1.02f);
        }
        return y1;
    }

private:
    float sampleRate_ { 44100.0f };
    int mode_ { 1 };
    float b0_ { 1.0f }, b1_ { 0.0f }, b2_ { 0.0f }, a1_ { 0.0f }, a2_ { 0.0f };
    float z1_ { 0.0f }, z2_ { 0.0f }, z1b_ { 0.0f }, z2b_ { 0.0f };
};

} // namespace abd::synth::roland_s7xx
