/*
  AkaiS3KFilter2.h — segundo filtro propio del S3000XL.

  Topologia propia de DOS secciones de un polo conmutables: LP+LP, HP+LP o HP
  solitario. No es un SVF: los taps no comparten un nucleo de dos polos. La
  resonancia es una realimentacion acotada, declarada como aproximacion sin
  medicion propia. Sin heap, sin locks, sin E/S, apto para renderBlock.
*/
#pragma once

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s3k
{

class AkaiS3KFilter2 final
{
public:
    static constexpr int kModeLpLp = 0;
    static constexpr int kModeHpLp = 1;
    static constexpr int kModeHpOnly = 2;
    static constexpr int kModeBypass = 3;

    void prepare(double sampleRate) noexcept
    {
        sr_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
        reset();
    }

    void reset() noexcept
    {
        lp1_ = lp2_ = 0.0f;
        fb_ = 0.0f;
    }

    void set(int mode, float cutoffHz, float resonance) noexcept
    {
        mode_ = std::clamp(mode, 0, 3);
        const double nyquist = sr_ * 0.5;
        const double hz = std::clamp(static_cast<double>(cutoffHz), 20.0, nyquist * 0.9);
        const double twoPi = 6.28318530717958647692;
        alpha_ = static_cast<float>(1.0 - std::exp(-twoPi * hz / sr_));
        res_ = std::clamp(resonance, 0.0f, 0.45f);
    }

    float process(float input) noexcept
    {
        if (mode_ == kModeBypass) return input;
        if (!std::isfinite(input)) { reset(); return 0.0f; }

        const float driven = input + res_ * std::clamp(fb_, -1.0f, 1.0f);
        float stage1 = driven;
        if (mode_ == kModeHpOnly || mode_ == kModeHpLp)
        {
            lp1_ += alpha_ * (driven - lp1_);
            stage1 = driven - lp1_;
        }
        else
        {
            lp1_ += alpha_ * (driven - lp1_);
            stage1 = lp1_;
        }
        fb_ = stage1;

        float out = stage1;
        if (mode_ != kModeHpOnly)
        {
            lp2_ += alpha_ * (stage1 - lp2_);
            out = lp2_;
        }
        return std::clamp(out, -8.0f, 8.0f);
    }

private:
    double sr_ {44100.0};
    float alpha_ {0.1f};
    float res_ {0.0f};
    float lp1_ {0.0f};
    float lp2_ {0.0f};
    float fb_ {0.0f};
    int mode_ {kModeLpLp};
};

} // namespace abd::synth::akai_s3k
