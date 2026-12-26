#pragma once
// Sys1mDelayReverb.h — 3-mode Stereo Delay (400..3000 Hz LPF) & 5-mode Reverb with Pre-Delay.
// Pure C++20 header-only (0% JUCE, 0 std::vector, fixed-size arrays, WASM-safe).

#include "Sys1mCurves.h"
#include <SynthCore/EngineTypes.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>

namespace abd::sys1m::dsp
{

class Sys1mDelayReverb
{
public:
    static constexpr std::size_t kMaxDelaySamples = 81920; // > 0.85s @ 96 kHz
    static constexpr std::size_t kMaxPreDelaySamples = 10240; // > 100ms @ 96 kHz
    static constexpr std::size_t kCombMax = 4096;
    static constexpr std::size_t kApMax = 1536;

    void prepare(abd::synth::PhaseReal sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                          ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
        const float srScale = static_cast<float>(sampleRate_ / static_cast<abd::synth::PhaseReal>(48000.0));
        static constexpr std::array<int, 4> kBaseCombL{ 1116, 1188, 1277, 1356 };
        static constexpr std::array<int, 4> kBaseCombR{ 1139, 1211, 1300, 1379 };
        static constexpr std::array<int, 2> kBaseAp{ 556, 441 };
        for (std::size_t i = 0; i < 4; ++i)
        {
            combLenL_[i] = std::min<std::size_t>(kCombMax - 1, static_cast<std::size_t>(static_cast<float>(kBaseCombL[i]) * srScale));
            combLenR_[i] = std::min<std::size_t>(kCombMax - 1, static_cast<std::size_t>(static_cast<float>(kBaseCombR[i]) * srScale));
        }
        for (std::size_t i = 0; i < 2; ++i)
            apLen_[i] = std::min<std::size_t>(kApMax - 1, static_cast<std::size_t>(static_cast<float>(kBaseAp[i]) * srScale));
        reset();
    }

    void reset() noexcept
    {
        dlyBufL_.fill(0.0f);
        dlyBufR_.fill(0.0f);
        preBuf_.fill(0.0f);
        dlyWrite_ = preWrite_ = 0;
        dlyLpStateL_ = dlyLpStateR_ = 0.0f;
        for (auto& c : combBufL_) c.fill(0.0f);
        for (auto& c : combBufR_) c.fill(0.0f);
        combIdxL_.fill(0);
        combIdxR_.fill(0);
        combDampL_.fill(0.0f);
        combDampR_.fill(0.0f);
        for (auto& a : apBufL_) a.fill(0.0f);
        for (auto& a : apBufR_) a.fill(0.0f);
        apIdx_.fill(0);
    }

    void processSample(float& l, float& r, int delayType, float delayLevel01, float delayTimeSec,
                       float delayLpfHz, int reverbType, float reverbLevel01, float preDelayMs) noexcept
    {
        const float sr = static_cast<float>(sampleRate_);
        const std::size_t dlySamples = std::clamp<std::size_t>(
            static_cast<std::size_t>(std::clamp(delayTimeSec, 0.015f, 0.800f) * sr), 1, kMaxDelaySamples - 1);
        const std::size_t rIdx = (dlyWrite_ + kMaxDelaySamples - dlySamples) % kMaxDelaySamples;
        const std::size_t rIdxR = (delayType == 2)
            ? ((dlyWrite_ + kMaxDelaySamples - std::min<std::size_t>(kMaxDelaySamples - 1, dlySamples + static_cast<std::size_t>(0.011f * sr))) % kMaxDelaySamples)
            : rIdx;
        const float dL = dlyBufL_[rIdx];
        const float dR = dlyBufR_[rIdxR];
        const float lpA = std::clamp(1.0f - std::exp(-kTwoPi * std::clamp(delayLpfHz, 400.0f, 3000.0f) / sr), 0.01f, 0.99f);
        dlyLpStateL_ = abd::dsp::flushDenorm(dlyLpStateL_ + lpA * (dL - dlyLpStateL_));
        dlyLpStateR_ = abd::dsp::flushDenorm(dlyLpStateR_ + lpA * (dR - dlyLpStateR_));

        const float fb = 0.36f * delayLevel01;
        if (delayType == 0)
        {
            const float monoIn = 0.5f * (l + r);
            dlyBufL_[dlyWrite_] = abd::dsp::flushDenorm(monoIn + fb * dlyLpStateL_);
            dlyBufR_[dlyWrite_] = dlyBufL_[dlyWrite_];
        }
        else if (delayType == 1)
        {
            dlyBufL_[dlyWrite_] = abd::dsp::flushDenorm(l + fb * dlyLpStateR_);
            dlyBufR_[dlyWrite_] = abd::dsp::flushDenorm(fb * dlyLpStateL_);
        }
        else
        {
            dlyBufL_[dlyWrite_] = abd::dsp::flushDenorm(l + fb * dlyLpStateL_);
            dlyBufR_[dlyWrite_] = abd::dsp::flushDenorm(r + fb * dlyLpStateR_);
        }
        dlyWrite_ = (dlyWrite_ + 1) % kMaxDelaySamples;
        const float wet = 0.50f * delayLevel01;
        l += wet * dL;
        r += wet * dR;

        static constexpr std::array<float, 5> kRevFb{ 0.64f, 0.74f, 0.80f, 0.86f, 0.83f };
        static constexpr std::array<float, 5> kRevDamp{ 0.42f, 0.35f, 0.30f, 0.24f, 0.16f };
        const std::size_t rt = static_cast<std::size_t>(std::clamp(reverbType, 0, 4));
        const float revFb = kRevFb[rt];
        const float revDamp = kRevDamp[rt];

        float revIn = 0.5f * (l + r);
        const std::size_t preSamp = std::clamp<std::size_t>(
            static_cast<std::size_t>(std::clamp(preDelayMs, 0.0f, 100.0f) * 0.001f * sr), 0, kMaxPreDelaySamples - 1);
        const std::size_t prIdx = (preWrite_ + kMaxPreDelaySamples - preSamp) % kMaxPreDelaySamples;
        const float delayed = (preSamp == 0) ? revIn : preBuf_[prIdx];
        preBuf_[preWrite_] = abd::dsp::flushDenorm(revIn);
        preWrite_ = (preWrite_ + 1) % kMaxPreDelaySamples;
        revIn = delayed;

        float rvL = 0.0f, rvR = 0.0f;
        for (std::size_t c = 0; c < 4; ++c)
        {
            const std::size_t idxL = combIdxL_[c], idxR = combIdxR_[c];
            const float yL = combBufL_[c][idxL], yR = combBufR_[c][idxR];
            combDampL_[c] = abd::dsp::flushDenorm((1.0f - revDamp) * yL + revDamp * combDampL_[c]);
            combDampR_[c] = abd::dsp::flushDenorm((1.0f - revDamp) * yR + revDamp * combDampR_[c]);
            combBufL_[c][idxL] = abd::dsp::flushDenorm(revIn + revFb * combDampL_[c]);
            combBufR_[c][idxR] = abd::dsp::flushDenorm(revIn + revFb * combDampR_[c]);
            combIdxL_[c] = (idxL + 1) % combLenL_[c];
            combIdxR_[c] = (idxR + 1) % combLenR_[c];
            rvL += yL;
            rvR += yR;
        }
        rvL *= 0.25f;
        rvR *= 0.25f;
        for (std::size_t a = 0; a < 2; ++a)
        {
            const std::size_t idx = apIdx_[a];
            const float bL = apBufL_[a][idx], bR = apBufR_[a][idx];
            apBufL_[a][idx] = abd::dsp::flushDenorm(rvL + 0.5f * bL);
            apBufR_[a][idx] = abd::dsp::flushDenorm(rvR + 0.5f * bR);
            rvL = bL - 0.5f * rvL;
            rvR = bR - 0.5f * rvR;
            apIdx_[a] = (idx + 1) % apLen_[a];
        }
        const float revWet = 0.38f * reverbLevel01;
        l += revWet * rvL;
        r += revWet * rvR;
    }

private:
    abd::synth::PhaseReal sampleRate_{48000.0};
    std::array<float, kMaxDelaySamples> dlyBufL_{}, dlyBufR_{};
    std::array<float, kMaxPreDelaySamples> preBuf_{};
    std::size_t dlyWrite_{0}, preWrite_{0};
    float dlyLpStateL_{0.0f}, dlyLpStateR_{0.0f};
    std::array<std::array<float, kCombMax>, 4> combBufL_{}, combBufR_{};
    std::array<std::size_t, 4> combIdxL_{}, combIdxR_{};
    std::array<std::size_t, 4> combLenL_{ 1116, 1188, 1277, 1356 };
    std::array<std::size_t, 4> combLenR_{ 1139, 1211, 1300, 1379 };
    std::array<float, 4> combDampL_{}, combDampR_{};
    std::array<std::array<float, kApMax>, 2> apBufL_{}, apBufR_{};
    std::array<std::size_t, 2> apIdx_{};
    std::array<std::size_t, 2> apLen_{ 556, 441 };
};

} // namespace abd::sys1m::dsp
