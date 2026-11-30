/*
   Reverb derivada propia para la superficie observada de la EB16.

   No replica coeficientes, taps ni codigo del DSP L7A1414 ni del modelo de
   retardo L7A1045. Las longitudes de la FDN son una progresion propia de
   primos y el feedback se deriva del tiempo de caida RT60; damping,
   pre-delay y difusion son controles formulados aqui. measured=false.
*/
#pragma once

#include "AkaiDerivedFxProvenance.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <vector>

namespace abd::dsp
{
class DspAkaiDerivedReverb
{
public:
    static constexpr const char* kSource  = akai::kDerivedFxSource;
    static constexpr const char* kTolerance = akai::kDerivedFxTolerance;
    static constexpr int kLines = 6;

    DspAkaiDerivedReverb() { prepare(44100.0); }

    void prepare(double sampleRate) noexcept
    {
        sr_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        const double scale = sr_ / 44100.0;
        static constexpr std::array<int, kLines> kBase { 811, 997, 1213, 1489, 1789, 2111 };
        for (int i = 0; i < kLines; ++i)
        {
            len_[static_cast<std::size_t>(i)] =
                std::max(64, static_cast<int>(std::lround(kBase[static_cast<std::size_t>(i)] * scale)) + 1);
            linesL_[static_cast<std::size_t>(i)].assign(static_cast<std::size_t>(len_[static_cast<std::size_t>(i)]), 0.0f);
            linesR_[static_cast<std::size_t>(i)].assign(static_cast<std::size_t>(len_[static_cast<std::size_t>(i)] + 1), 0.0f);
        }
        const std::size_t apLen = static_cast<std::size_t>(std::max(32.0, 0.004 * sr_)) + 1u;
        for (int c = 0; c < 2; ++c)
        {
            apL_[static_cast<std::size_t>(c)].assign(apLen, 0.0f);
            apR_[static_cast<std::size_t>(c)].assign(apLen, 0.0f);
        }
        preLen_ = static_cast<int>(std::max(64.0, std::ceil(0.25 * sr_))) + 4;
        preL_.assign(static_cast<std::size_t>(preLen_), 0.0f);
        preR_.assign(static_cast<std::size_t>(preLen_), 0.0f);
        reset();
    }

    void reset() noexcept
    {
        for (auto& v : linesL_) std::fill(v.begin(), v.end(), 0.0f);
        for (auto& v : linesR_) std::fill(v.begin(), v.end(), 0.0f);
        for (auto& v : apL_) std::fill(v.begin(), v.end(), 0.0f);
        for (auto& v : apR_) std::fill(v.begin(), v.end(), 0.0f);
        std::fill(preL_.begin(), preL_.end(), 0.0f);
        std::fill(preR_.begin(), preR_.end(), 0.0f);
        idxL_.fill(0); idxR_.fill(0); lpL_.fill(0.0f); lpR_.fill(0.0f);
        apIdxL_.fill(0); apIdxR_.fill(0);
        preWp_ = 0;
    }

    void setParameters(float decaySeconds, float damping, float preDelayMs,
                       float diffusion, float mix) noexcept
    {
        decay_ = std::clamp(decaySeconds, 0.05f, 12.0f);
        damping_ = std::clamp(damping, 0.0f, 1.0f);
        preMs_ = std::clamp(preDelayMs, 0.0f, 250.0f);
        diffusion_ = std::clamp(diffusion, 0.0f, 1.0f);
        mix_ = std::clamp(mix, 0.0f, 1.0f);
    }

    void process(const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        if (!inL || !inR || !outL || !outR || n <= 0) return;
        if (preL_.empty()) prepare(sr_);

        const float pre = std::clamp(preMs_ * 0.001f * static_cast<float>(sr_), 1.0f,
                                     static_cast<float>(preLen_ - 4));
        const float dampMix = damping_ * 0.68f;
        const float lpA = 0.02f + 0.52f * damping_;
        const float apG1 = 0.24f + 0.42f * diffusion_;
        const float apG2 = 0.16f + 0.36f * diffusion_;
        const float invDry = 1.0f - mix_;
        const double rt60Samples = std::max(1.0, static_cast<double>(decay_) * sr_);
        std::array<float, kLines> fb {};
        for (int k = 0; k < kLines; ++k)
            fb[static_cast<std::size_t>(k)] = static_cast<float>(
                std::exp(-6.907755278982137 * static_cast<double>(len_[static_cast<std::size_t>(k)]) / rt60Samples));

        static constexpr std::array<float, kLines> kSignL { 1.0f, -1.0f, 1.0f, -1.0f, -1.0f, 1.0f };
        static constexpr std::array<float, kLines> kSignR { 1.0f, 1.0f, -1.0f, -1.0f, 1.0f, -1.0f };

        for (int i = 0; i < n; ++i)
        {
            float xL = readLinear(preL_, preWp_, pre, preLen_);
            float xR = readLinear(preR_, preWp_, pre, preLen_);
            preL_[static_cast<std::size_t>(preWp_)] = inL[i];
            preR_[static_cast<std::size_t>(preWp_)] = inR[i];
            preWp_ = (preWp_ + 1) % preLen_;

            xL = tickAp(apL_[0], apIdxL_[0], tickAp(apL_[1], apIdxL_[1], xL, apG2), apG1);
            xR = tickAp(apR_[0], apIdxR_[0], tickAp(apR_[1], apIdxR_[1], xR, apG2), apG1);

            float wetL = 0.0f, wetR = 0.0f;
            for (int k = 0; k < kLines; ++k)
            {
                const auto u = static_cast<std::size_t>(k);
                auto& bl = linesL_[u];
                auto& br = linesR_[u];
                const int il = idxL_[u] % static_cast<int>(bl.size());
                const int ir = idxR_[u] % static_cast<int>(br.size());
                const float oL = bl[static_cast<std::size_t>(il)];
                const float oR = br[static_cast<std::size_t>(ir)];
                lpL_[u] += lpA * (oL - lpL_[u]);
                lpR_[u] += lpA * (oR - lpR_[u]);
                const float fL = oL * (1.0f - dampMix) + lpL_[u] * dampMix;
                const float fR = oR * (1.0f - dampMix) + lpR_[u] * dampMix;
                bl[static_cast<std::size_t>(il)] = std::clamp(xL * 0.55f + fL * fb[u], -4.0f, 4.0f);
                br[static_cast<std::size_t>(ir)] = std::clamp(xR * 0.55f + fR * fb[u], -4.0f, 4.0f);
                idxL_[u] = il + 1; idxR_[u] = ir + 1;
                wetL += oL * kSignL[u];
                wetR += oR * kSignR[u];
            }
            wetL *= 0.24f; wetR *= 0.24f;
            outL[i] = inL[i] * invDry + std::tanh(wetL) * mix_;
            outR[i] = inR[i] * invDry + std::tanh(wetR) * mix_;
        }
    }

private:
    static float readLinear(const std::vector<float>& buf, int wp, float delay, int len) noexcept
    {
        const float pos = static_cast<float>(wp) - delay;
        const int i0 = static_cast<int>(std::floor(pos));
        const float f = pos - static_cast<float>(i0);
        const int a = ((i0 % len) + len) % len;
        const int b = (a + len - 1) % len;
        return buf[static_cast<std::size_t>(b)] * f + buf[static_cast<std::size_t>(a)] * (1.0f - f);
    }

    static float tickAp(std::vector<float>& buf, int& idx, float x, float g) noexcept
    {
        const int i = idx % static_cast<int>(buf.size());
        const float y = buf[static_cast<std::size_t>(i)] - g * x;
        buf[static_cast<std::size_t>(i)] = x + g * y;
        idx = i + 1;
        return y;
    }

    double sr_ { 44100.0 };
    float decay_ { 2.4f }, damping_ { 0.45f }, preMs_ { 20.0f }, diffusion_ { 0.55f }, mix_ { 1.0f };
    int preLen_ { 0 }, preWp_ { 0 };
    std::array<int, kLines> len_ {};
    std::array<int, kLines> idxL_ {}, idxR_ {};
    std::array<float, kLines> lpL_ {}, lpR_ {};
    std::array<int, 2> apIdxL_ {}, apIdxR_ {};
    std::array<std::vector<float>, 2> apL_, apR_;
    std::array<std::vector<float>, kLines> linesL_, linesR_;
    std::vector<float> preL_, preR_;
};

} // namespace abd::dsp
