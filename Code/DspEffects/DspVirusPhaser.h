#pragma once

#include "DspCore/DspMath.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace abd::dsp
{

/**
 * Geometric 1..6-stage stereo allpass phaser promoted from MikroViusFx.
 * RT-safe, zero heap allocation.
 * Stage frequencies are distributed geometrically around baseHz:
 *   f_k = baseHz * 2^((k - (n - 1) / 2) / n)
 */
class DspVirusPhaser
{
public:
    static constexpr int kMaxStages = 6;
    static constexpr float kTwoPi = 6.2831853071795864769f;

    void reset() noexcept
    {
        for (auto& ch : apZ_) ch.fill(0.0f);
        fbState_.fill(0.0f);
        lfoPhase_ = 0.0f;
    }

    [[nodiscard]] static inline float stageFreqHz(float baseHz, int stageIdx, int numStages) noexcept
    {
        const float ctr = 0.5f * static_cast<float>(numStages - 1);
        return baseHz * abd::dsp::exp2((static_cast<float>(stageIdx) - ctr) / static_cast<float>(numStages));
    }

    void processStereoBlock(
        float* chL, float* chR, int numSamples, float sampleRate,
        int stages, float rateHz, float baseHz, float depthOct,
        float q, float feedback, float mix, float stereoPhaseOffset = 0.25f) noexcept
    {
        if (numSamples <= 0 || sampleRate <= 0.0f || mix <= 0.0001f)
            return;

        const int ns = std::clamp(stages, 1, kMaxStages);
        const float invFs = 1.0f / sampleRate;
        const float fLim = 0.45f * sampleRate;
        const float qSafe = std::max(0.15f, q);
        const float fb = std::clamp(feedback, -0.95f, 0.95f);
        const float m = std::clamp(mix, 0.0f, 1.0f);
        const float dry = 1.0f - 0.5f * m;
        const float wet = 0.5f * m;

        lfoPhase_ += std::max(0.0f, rateHz) * (static_cast<float>(numSamples) * invFs);
        if (lfoPhase_ >= 1.0f)
            lfoPhase_ -= std::floor(lfoPhase_);

        float* chans[2] = { chL, chR };
        for (int ch = 0; ch < 2; ++ch)
        {
            float ph = lfoPhase_ + (ch ? stereoPhaseOffset : 0.0f);
            ph -= std::floor(ph);
            const float tri = std::fabs(1.0f - 2.0f * ph);
            const float f = std::min(baseHz * abd::dsp::exp2(depthOct * tri), fLim);

            std::array<float, kMaxStages> kb0 {};
            std::array<float, kMaxStages> kb1 {};
            for (int k = 0; k < ns; ++k)
            {
                const float fk = std::min(stageFreqHz(f, k, ns), fLim);
                const float wk = kTwoPi * fk * invFs;
                const float al = abd::dsp::sin(wk) / (2.0f * qSafe);
                const float ia = 1.0f / (1.0f + al);
                kb0[static_cast<std::size_t>(k)] = (1.0f - al) * ia;
                kb1[static_cast<std::size_t>(k)] = -2.0f * abd::dsp::cos(wk) * ia;
            }

            float* buf = chans[ch];
            float* z = apZ_[static_cast<std::size_t>(ch)].data();
            float fbv = fbState_[static_cast<std::size_t>(ch)];
            for (int i = 0; i < numSamples; ++i)
            {
                float y = buf[i] + fb * fbv;
                for (int k = 0; k < ns; ++k)
                {
                    const int zi = k * 2;
                    const float b0 = kb0[static_cast<std::size_t>(k)];
                    const float b1 = kb1[static_cast<std::size_t>(k)];
                    const float out = b0 * y + z[zi];
                    z[zi] = b1 * y - b1 * out + z[zi + 1];
                    z[zi + 1] = y - b0 * out;
                    y = out;
                }
                fbv = y;
                buf[i] = dry * buf[i] + wet * y;
            }
            fbState_[static_cast<std::size_t>(ch)] = fbv;
        }
    }

private:
    std::array<std::array<float, 2 * kMaxStages>, 2> apZ_ {};
    std::array<float, 2> fbState_ {};
    float lfoPhase_ { 0.0f };
};

} // namespace abd::dsp
