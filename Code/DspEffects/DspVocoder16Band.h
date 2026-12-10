#pragma once

#include "DspCore/DspEnvelopeFollower.h"
#include "DspEffects/DspVocoder.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace abd::dsp
{

/**
 * @brief RT-safe 16-band stereo channel vocoder with per-band level/pan, formant shift (-2..+2), and formant hold.
 */
class DspVocoder16Band
{
public:
    static constexpr int kNumBands = 16;

    static constexpr std::array<float, kNumBands> kDefaultBandHz {
        100.0f, 145.0f, 210.0f, 305.0f,
        440.0f, 640.0f, 920.0f, 1340.0f,
        1750.0f, 2280.0f, 2950.0f, 3750.0f,
        4550.0f, 5400.0f, 6250.0f, 7200.0f
    };

    DspVocoder16Band() noexcept
    {
        bandLevels_.fill(1.0f);
        bandPans_.fill(0.0f);
        heldEnvL_.fill(0.0f);
        heldEnvR_.fill(0.0f);
    }

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        for (int b = 0; b < kNumBands; ++b)
        {
            followersL_[b].prepare(sampleRate_);
            followersR_[b].prepare(sampleRate_);
            followersL_[b].setTimes(attackSec_, releaseSec_);
            followersR_[b].setTimes(attackSec_, releaseSec_);
        }
        reset();
        updateFilters();
    }

    void reset() noexcept
    {
        for (int b = 0; b < kNumBands; ++b)
        {
            analysisL_[b].reset();
            analysisR_[b].reset();
            resynthL_[b].reset();
            resynthR_[b].reset();
            followersL_[b].reset();
            followersR_[b].reset();
        }
        heldEnvL_.fill(0.0f);
        heldEnvR_.fill(0.0f);
    }

    void setBandLevel(int band, float gain) noexcept
    {
        if (band < 0 || band >= kNumBands)
            return;
        bandLevels_[static_cast<std::size_t>(band)] = std::clamp(gain, 0.0f, 2.0f);
    }

    void setBandPan(int band, float pan) noexcept
    {
        if (band < 0 || band >= kNumBands)
            return;
        bandPans_[static_cast<std::size_t>(band)] = std::clamp(pan, -1.0f, 1.0f);
    }

    void setFormantShift(int shiftSteps) noexcept
    {
        const int clamped = std::clamp(shiftSteps, -2, 2);
        if (clamped != formantShiftSteps_)
        {
            formantShiftSteps_ = clamped;
            updateFilters();
        }
    }

    void setFormantHold(bool hold) noexcept
    {
        formantHold_ = hold;
    }

    void setAttackRelease(float attackMs, float releaseMs) noexcept
    {
        attackSec_ = std::max(0.001f, attackMs * 0.001f);
        releaseSec_ = std::max(0.001f, releaseMs * 0.001f);
        for (int b = 0; b < kNumBands; ++b)
        {
            followersL_[b].setTimes(attackSec_, releaseSec_);
            followersR_[b].setTimes(attackSec_, releaseSec_);
        }
    }

    void processStereo(float modL, float modR, float carL, float carR, float& outL, float& outR) noexcept
    {
        constexpr float kNorm = 1.0f / static_cast<float>(kNumBands);
        float sumL = 0.0f;
        float sumR = 0.0f;

        for (int b = 0; b < kNumBands; ++b)
        {
            const std::size_t idx = static_cast<std::size_t>(b);
            float envL = heldEnvL_[idx];
            float envR = heldEnvR_[idx];

            if (!formantHold_)
            {
                envL = followersL_[idx].process(analysisL_[idx].process(modL));
                envR = followersR_[idx].process(analysisR_[idx].process(modR));
                heldEnvL_[idx] = envL;
                heldEnvR_[idx] = envR;
            }

            const float resL = resynthL_[idx].process(carL) * envL * bandLevels_[idx];
            const float resR = resynthR_[idx].process(carR) * envR * bandLevels_[idx];

            const float pan = bandPans_[idx];
            const float panL = std::clamp(1.0f - std::max(0.0f, pan), 0.0f, 1.0f);
            const float panR = std::clamp(1.0f + std::min(0.0f, pan), 0.0f, 1.0f);
            const float monoMix = 0.5f * (resL + resR);

            sumL += (resL * (1.0f - std::abs(pan)) + monoMix * std::abs(pan)) * panL * kNorm;
            sumR += (resR * (1.0f - std::abs(pan)) + monoMix * std::abs(pan)) * panR * kNorm;
        }

        outL = sumL;
        outR = sumR;
    }

private:
    void updateFilters() noexcept
    {
        constexpr float kQ = 6.0f;
        for (int b = 0; b < kNumBands; ++b)
        {
            const std::size_t idx = static_cast<std::size_t>(b);
            const int carIdx = std::clamp(b + formantShiftSteps_, 0, kNumBands - 1);
            analysisL_[idx].setBandpass(kDefaultBandHz[idx], kQ, sampleRate_);
            analysisR_[idx].setBandpass(kDefaultBandHz[idx], kQ, sampleRate_);
            resynthL_[idx].setBandpass(kDefaultBandHz[static_cast<std::size_t>(carIdx)], kQ, sampleRate_);
            resynthR_[idx].setBandpass(kDefaultBandHz[static_cast<std::size_t>(carIdx)], kQ, sampleRate_);
        }
    }

    double sampleRate_ { 44100.0 };
    int formantShiftSteps_ { 0 };
    bool formantHold_ { false };
    float attackSec_ { 0.008f };
    float releaseSec_ { 0.045f };

    std::array<float, kNumBands> bandLevels_ {};
    std::array<float, kNumBands> bandPans_ {};
    std::array<float, kNumBands> heldEnvL_ {};
    std::array<float, kNumBands> heldEnvR_ {};

    std::array<VocoderBiquad, kNumBands> analysisL_ {};
    std::array<VocoderBiquad, kNumBands> analysisR_ {};
    std::array<VocoderBiquad, kNumBands> resynthL_ {};
    std::array<VocoderBiquad, kNumBands> resynthR_ {};
    std::array<EnvelopeFollower, kNumBands> followersL_ {};
    std::array<EnvelopeFollower, kNumBands> followersR_ {};
};

} // namespace abd::dsp
