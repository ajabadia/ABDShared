#include "TrDrumsCore.h"

#include <algorithm>

namespace abd::trdrums
{
namespace
{
constexpr double kDecayFactor = 6.9;

[[nodiscard]] float clampFreq(float hz, double sampleRate) noexcept
{
    return std::clamp(hz, 20.0f, static_cast<float>(sampleRate * 0.45));
}
} // namespace

void DoubleTeeResonator::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    silence();
}

void DoubleTeeResonator::trigger(float freqHz, float decaySec, float amplitude, float sweepRatio) noexcept
{
    const float base = clampFreq(std::fabs(freqHz), sampleRate_);
    const float start = clampFreq(base * std::max(1.0f, sweepRatio), sampleRate_);
    const double decay = std::max(0.01, static_cast<double>(decaySec));
    const double r = std::exp(-kDecayFactor / (decay * sampleRate_));
    const double omega = 2.0 * kPi * static_cast<double>(base) / sampleRate_;
    const double omegaStart = 2.0 * kPi * static_cast<double>(start) / sampleRate_;

    targetCoeff_ = static_cast<float>(2.0 * r * std::cos(omega));
    coeff_ = static_cast<float>(2.0 * r * std::cos(omegaStart));
    decayCoeff_ = static_cast<float>(r * r);
    glide_ = static_cast<float>(1.0 - std::exp(-18.0 / sampleRate_));
    y1_ = std::clamp(amplitude, 0.0f, 2.0f) * static_cast<float>(std::sin(omegaStart));
    y2_ = 0.0f;
    env_ = 1.0f;
    envDecay_ = static_cast<float>(r);
}

float DoubleTeeResonator::tick() noexcept
{
    if (env_ <= kSilenceThreshold)
    {
        y1_ = 0.0f; y2_ = 0.0f;
        return 0.0f;
    }
    coeff_ += (targetCoeff_ - coeff_) * glide_;
    const float y = std::fma(coeff_, y1_, -decayCoeff_ * y2_);
    y2_ = y1_; y1_ = y;
    env_ *= envDecay_;
    return y;
}

void DoubleTeeResonator::silence() noexcept
{
    coeff_ = 0.0f; targetCoeff_ = 0.0f; decayCoeff_ = 0.0f;
    y1_ = 0.0f; y2_ = 0.0f; env_ = 0.0f; envDecay_ = 0.0f; glide_ = 0.0f;
}

void ClickTransient::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    silence();
}

void ClickTransient::trigger(float amplitude, float decaySec) noexcept
{
    env_ = std::clamp(amplitude, 0.0f, 2.0f);
    const double decay = std::max(0.0005, static_cast<double>(decaySec));
    decay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * sampleRate_)));
}

float ClickTransient::tick() noexcept
{
    if (env_ <= kSilenceThreshold) return 0.0f;
    const float v = noise_.nextFloat() * env_;
    env_ *= decay_;
    return v;
}

void BandPassSvf::setFrequency(double sampleRate, float freqHz, float q) noexcept
{
    const double sr = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    const double hz = std::min<double>(std::fabs(freqHz), sr * 0.24);
    f_ = std::clamp(static_cast<float>(2.0 * std::sin(kPi * hz / sr)), 0.01f, 1.8f);
    q_ = 1.0f / std::max(0.25f, q);
}

void NoiseClapBurst::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    tapInterval_ = static_cast<int>(sampleRate_ * 0.011);
    filter_.setFrequency(sampleRate_, 1100.0f, 1.2f);
    silence();
}

void NoiseClapBurst::trigger(float amplitude, float decaySec) noexcept
{
    tapAmp_ = std::clamp(amplitude, 0.0f, 2.0f);
    tapsRemaining_ = 3;
    tapTimer_ = 0;
    env_ = tapAmp_;
    const double decay = std::max(0.02, static_cast<double>(decaySec));
    decay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * sampleRate_)));
}

float NoiseClapBurst::tick() noexcept
{
    if (isIdle()) return 0.0f;
    if (tapsRemaining_ > 0)
    {
        if (++tapTimer_ >= tapInterval_)
        {
            tapTimer_ = 0;
            --tapsRemaining_;
            env_ = tapAmp_ * (tapsRemaining_ > 0 ? 0.9f : 1.2f);
        }
    }
    const float raw = noise_.nextFloat() * env_;
    env_ *= decay_;
    return filter_.tick(raw);
}

void SquareCluster6::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    silence();
}

void SquareCluster6::trigger(float amplitude, float decaySec, float pitchRatio) noexcept
{
    constexpr float kBaseFreqs[6] = { 245.0f, 306.0f, 368.0f, 523.0f, 689.0f, 840.0f };
    const float pr = std::clamp(pitchRatio, 0.5f, 2.0f);
    for (int i = 0; i < 6; ++i)
    {
        step_[i] = (kBaseFreqs[i] * pr) / static_cast<float>(sampleRate_);
        phase_[i] = 0.0f;
    }
    env_ = std::clamp(amplitude, 0.0f, 2.0f);
    const double decay = std::max(0.01, static_cast<double>(decaySec));
    decay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * sampleRate_)));
}

float SquareCluster6::tick() noexcept
{
    if (env_ <= kSilenceThreshold) return 0.0f;
    float sum = 0.0f;
    for (int i = 0; i < 6; ++i)
    {
        sum += (phase_[i] < 0.5f) ? 1.0f : -1.0f;
        phase_[i] += step_[i];
        if (phase_[i] >= 1.0f) phase_[i] -= 1.0f;
    }
    env_ *= decay_;
    return sum * 0.166f * env_;
}

void CowbellDualSquare::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    bpf_.setFrequency(sampleRate_, 780.0f, 1.8f);
    silence();
}

void CowbellDualSquare::trigger(float amplitude, float decaySec, float pitchRatio) noexcept
{
    const float pr = std::clamp(pitchRatio, 0.5f, 2.0f);
    s1_ = (540.0f * pr) / static_cast<float>(sampleRate_);
    s2_ = (800.0f * pr) / static_cast<float>(sampleRate_);
    p1_ = 0.0f; p2_ = 0.0f;
    env_ = std::clamp(amplitude, 0.0f, 2.0f);
    const double decay = std::max(0.01, static_cast<double>(decaySec));
    decay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * sampleRate_)));
    bpf_.setFrequency(sampleRate_, 780.0f * pr, 1.8f);
}

float CowbellDualSquare::tick() noexcept
{
    if (env_ <= kSilenceThreshold) return 0.0f;
    const float sq1 = (p1_ < 0.5f) ? 0.6f : -0.6f;
    const float sq2 = (p2_ < 0.5f) ? 0.4f : -0.4f;
    p1_ += s1_; if (p1_ >= 1.0f) p1_ -= 1.0f;
    p2_ += s2_; if (p2_ >= 1.0f) p2_ -= 1.0f;
    env_ *= decay_;
    return bpf_.tick((sq1 + sq2) * env_);
}
} // namespace abd::trdrums
