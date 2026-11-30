/*
   Retardo derivado propio para la superficie observada de la EB16.

   Tres topologias (estereo, ping-pong, mono) con realimentacion amortiguada.
   Las ecuaciones y rangos son propios; no reproducen taps ni ganancias del
   L7A1045 ni del DSP EB16. measured=false.
*/
#pragma once

#include "AkaiDerivedFxProvenance.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <vector>

namespace abd::dsp
{
class DspAkaiDerivedDelay
{
public:
    enum Mode : int { Stereo = 0, PingPong = 1, Mono = 2 };

    static constexpr const char* kSource = akai::kDerivedFxSource;
    static constexpr const char* kTolerance = akai::kDerivedFxTolerance;

    DspAkaiDerivedDelay() { prepare(44100.0); }

    void prepare(double sampleRate) noexcept
    {
        sr_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        const std::size_t need = static_cast<std::size_t>(std::ceil(2.5 * sr_)) + 8u;
        std::size_t cap = 4096u;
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
        wp_ = 0; lpL_ = lpR_ = 0.0f;
    }

    void setParameters(float timeSeconds, float feedback, float damping, int mode, float mix) noexcept
    {
        time_ = std::clamp(timeSeconds, 0.005f, 2.0f);
        feedback_ = std::clamp(feedback, 0.0f, 0.95f);
        damping_ = std::clamp(damping, 0.0f, 1.0f);
        mode_ = std::clamp(mode, 0, 2);
        mix_ = std::clamp(mix, 0.0f, 1.0f);
    }

    void process(const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        if (!inL || !inR || !outL || !outR || n <= 0) return;
        if (bufL_.empty()) prepare(sr_);

        const float delay = std::clamp(time_ * static_cast<float>(sr_), 16.0f,
                                       static_cast<float>(mask_ - 8));
        const float dampMix = damping_ * 0.70f;
        const float lpA = 0.03f + 0.62f * damping_;
        const float invDry = 1.0f - mix_;

        for (int i = 0; i < n; ++i)
        {
            float wetL = readHermite(bufL_, delay);
            float wetR = readHermite(bufR_, delay);
            if (mode_ == Mono)
            {
                const float m = 0.5f * (wetL + wetR);
                wetL = m; wetR = m;
            }
            lpL_ += lpA * (wetL - lpL_);
            lpR_ += lpA * (wetR - lpR_);
            const float fL = wetL * (1.0f - dampMix) + lpL_ * dampMix;
            const float fR = wetR * (1.0f - dampMix) + lpR_ * dampMix;
            const float fbL = mode_ == PingPong ? fR : fL;
            const float fbR = mode_ == PingPong ? fL : fR;
            const float xL = mode_ == Mono ? 0.5f * (inL[i] + inR[i]) : inL[i];
            const float xR = mode_ == Mono ? xL : inR[i];
            bufL_[static_cast<std::size_t>(wp_)] = std::tanh(xL + fbL * feedback_);
            bufR_[static_cast<std::size_t>(wp_)] = std::tanh(xR + fbR * feedback_);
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

    double sr_ { 44100.0 };
    int wp_ { 0 }, mask_ { 0 }, mode_ { Stereo };
    float time_ { 0.375f }, feedback_ { 0.42f }, damping_ { 0.35f }, mix_ { 1.0f };
    float lpL_ { 0.0f }, lpR_ { 0.0f };
    std::vector<float> bufL_, bufR_;
};

} // namespace abd::dsp
