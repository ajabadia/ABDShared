/*
   Coro derivado propio para la superficie observada de la EB16.

   Dos lineas moduladas con LFO de fase separada. La formula, la base de
   retardo y la separacion son propias; no se toman valores del DSP EB16 ni
   del modelo L7A1045. measured=false.
*/
#pragma once

#include "AkaiDerivedFxProvenance.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <vector>

namespace abd::dsp
{
class DspAkaiDerivedChorus
{
public:
    static constexpr const char* kSource = akai::kDerivedFxSource;
    static constexpr const char* kTolerance = akai::kDerivedFxTolerance;

    DspAkaiDerivedChorus() { prepare(44100.0); }

    void prepare(double sampleRate) noexcept
    {
        sr_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        const std::size_t need = static_cast<std::size_t>(std::ceil(0.12 * sr_)) + 8u;
        std::size_t cap = 1024u;
        while (cap < need) cap <<= 1u;
        bufL_.assign(cap, 0.0f);
        bufR_.assign(cap, 0.0f);
        mask_ = static_cast<int>(cap - 1u);
        reset();
    }

    void reset() noexcept
    {
        std::fill(bufL_.begin(), bufL_.end(), 0.0f);
        std::fill(bufR_.begin(), bufR_.end(), 0.0f);
        wp_ = 0; phase_ = 0.0;
    }

    void setParameters(float rateHz, float depthMs, float spread, float mix) noexcept
    {
        rate_ = std::clamp(rateHz, 0.05f, 8.0f);
        depthMs_ = std::clamp(depthMs, 0.1f, 16.0f);
        spread_ = std::clamp(spread, 0.0f, 1.0f);
        mix_ = std::clamp(mix, 0.0f, 1.0f);
    }

    void process(const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        if (!inL || !inR || !outL || !outR || n <= 0) return;
        if (bufL_.empty()) prepare(sr_);

        const float base = std::clamp(0.008f * static_cast<float>(sr_), 32.0f,
                                      static_cast<float>(mask_ - 24));
        const float depth = std::clamp(depthMs_ * 0.001f * static_cast<float>(sr_), 1.0f, base - 8.0f);
        const float inc = static_cast<float>(rate_ / sr_);
        const float invDry = 1.0f - mix_;
        const float spreadPhase = 0.12f + 0.38f * spread_;

        for (int i = 0; i < n; ++i)
        {
            phase_ += inc;
            if (phase_ >= 1.0) phase_ -= 1.0;
            const float a = 6.28318530717958647692f * static_cast<float>(phase_);
            const float b = a + 3.14159265358979323846f * spreadPhase;
            const float wetL = readHermite(bufL_, base + depth * std::sin(a));
            const float wetR = readHermite(bufR_, base + depth * std::sin(b));
            bufL_[static_cast<std::size_t>(wp_)] = inL[i];
            bufR_[static_cast<std::size_t>(wp_)] = inR[i];
            wp_ = (wp_ + 1) & mask_;
            outL[i] = inL[i] * invDry + std::tanh(wetL) * mix_;
            outR[i] = inR[i] * invDry + std::tanh(wetR) * mix_;
        }
    }

private:
    float readHermite(const std::vector<float>& buf, float delay) const noexcept
    {
        const float pos = static_cast<float>(wp_) - std::clamp(delay, 1.0f, static_cast<float>(mask_ - 4));
        const int i1 = static_cast<int>(std::floor(pos));
        const float f = pos - static_cast<float>(i1);
        const float y0 = buf[static_cast<std::size_t>((i1 - 1) & mask_)];
        const float y1 = buf[static_cast<std::size_t>(i1 & mask_)];
        const float y2 = buf[static_cast<std::size_t>((i1 + 1) & mask_)];
        const float y3 = buf[static_cast<std::size_t>((i1 + 2) & mask_)];
        const float c1 = 0.5f * (y2 - y0);
        const float c2 = y0 - 2.5f * y1 + 2.0f * y2 - 0.5f * y3;
        const float c3 = 0.5f * (y3 - y0) + 1.5f * (y1 - y2);
        return ((c3 * f + c2) * f + c1) * f + y1;
    }

    double sr_ { 44100.0 }, phase_ { 0.0 };
    int wp_ { 0 }, mask_ { 0 };
    float rate_ { 0.85f }, depthMs_ { 4.0f }, spread_ { 0.55f }, mix_ { 1.0f };
    std::vector<float> bufL_, bufR_;
};

} // namespace abd::dsp
