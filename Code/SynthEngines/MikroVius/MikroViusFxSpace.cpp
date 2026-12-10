#include "MikroViusFxInternal.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{

inline float readFracRing(const std::array<float, kShimSize>& buf, std::uint32_t writePos, float delaySamples) noexcept
{
    const float d = std::max(1.0f, delaySamples);
    const std::uint32_t dInt = static_cast<std::uint32_t>(d);
    const float frac = d - static_cast<float>(dInt);
    const std::uint32_t i0 = (writePos - dInt) & kShimMask;
    const std::uint32_t i1 = (i0 - 1u) & kShimMask;
    return buf[i0] + frac * (buf[i1] - buf[i0]);
}

} // namespace

SpaceParams prepareDelayOrReverb(
    FxSpaceBundle& fx, const MikroViusPatch& patch,
    double bpm, const MikroViusSharedTables& tables) noexcept
{
    const auto& b = patch.bytes;
    SpaceParams sp {};
    const int fxMode = b[param::kDelayReverbMode];
    sp.send = static_cast<float>(b[param::kDelayReverbSend]) / 127.0f;
    sp.delayOn = (fxMode == 1 && sp.send > 0.0f);
    sp.reverbOn = (fxMode >= 2 && sp.send > 0.0f);

    if (sp.delayOn)
    {
        sp.baseDelayNorm = MikroViusParamMapper::toDelayTimeNorm(b[param::kDelayTime], b[param::kDelayClock], bpm);
        sp.delayModDepth = (static_cast<float>(b[param::kDelayDepth]) / 127.0f) * 0.035f;
        sp.delayModHz = tables.lookup(TableId::ChorusHz, static_cast<float>(b[param::kDelayRateOrDecay]));
        fx.delay.setTimeNorm(sp.baseDelayNorm);
        fx.delay.setMode(MikroViusParamMapper::toDelayMode(b[param::kDelayShape]));
        fx.delay.setFactorLNorm(0.5f);
        fx.delay.setFactorRNorm(0.375f);
        fx.delay.setOffsetNorm(0.5f);
        const float fb = std::clamp(static_cast<float>(b[param::kDelayFeedback]) / 127.0f * 0.92f, 0.0f, 0.92f);
        fx.delay.setFeedbackLNorm(fb);
        fx.delay.setFeedbackRNorm(fb);
        fx.delay.setHiCutNorm(static_cast<float>(b[param::kDelayColor]) / 127.0f);
        fx.delay.setLoCutNorm(0.05f);
    }
    if (sp.reverbOn)
    {
        static constexpr float kRoomSizes[4] = { 0.25f, 0.45f, 0.72f, 0.92f };
        static constexpr float kRoomDiffs[4] = { 0.55f, 0.70f, 0.80f, 0.90f };
        const int room = b[param::kDelayDepth] & 3;
        fx.reverb.setSizeNorm(kRoomSizes[room]);
        fx.reverb.setDecayNorm(static_cast<float>(b[param::kDelayRateOrDecay]) / 127.0f);
        fx.reverb.setDiffusionNorm(kRoomDiffs[room]);
        fx.reverb.setDampingNorm(1.0f - static_cast<float>(b[param::kDelayColor]) / 127.0f);
        fx.reverb.setMixNorm(1.0f);
    }

    sp.shimAmt = static_cast<float>(patch.shim[shimmer::kAmount]) / 127.0f;
    sp.shimLayers = (patch.shim[shimmer::kLayers] >= 1) ? 0.55f : 0.35f;
    sp.shimOn = sp.reverbOn && (sp.shimAmt > 0.01f);
    sp.shimModDepth = (static_cast<float>(patch.shim[shimmer::kModulation]) / 127.0f) * 0.02f;
    return sp;
}

void processDelayOrReverbShimmer(
    FxSpaceBundle& fx, float* chL, float* chR, int n,
    float invFs, const SpaceParams& sp) noexcept
{
    if (sp.delayOn)
    {
        if (sp.delayModDepth > 0.0f)
        {
            fx.delayModPhase += sp.delayModHz * (static_cast<float>(n) * invFs);
            if (fx.delayModPhase >= 1.0f)
                fx.delayModPhase -= std::floor(fx.delayModPhase);
            const float modTime = std::clamp(
                sp.baseDelayNorm + sp.delayModDepth * abd::dsp::sin(kFxTwoPi * fx.delayModPhase), 0.0f, 1.0f);
            fx.delay.setTimeNorm(modTime);
        }
        for (int i = 0; i < n; ++i)
        {
            fx.inL[static_cast<std::size_t>(i)] = chL[i] * sp.send;
            fx.inR[static_cast<std::size_t>(i)] = chR[i] * sp.send;
        }
        fx.delay.process(fx.inL.data(), fx.inR.data(), fx.wetL.data(), fx.wetR.data(), n);
        for (int i = 0; i < n; ++i)
        {
            chL[i] += fx.wetL[static_cast<std::size_t>(i)] * 0.85f;
            chR[i] += fx.wetR[static_cast<std::size_t>(i)] * 0.85f;
        }
    }
    else if (sp.reverbOn)
    {
        for (int i = 0; i < n; ++i)
        {
            float shimFeed = 0.0f;
            if (sp.shimOn)
            {
                constexpr float kGrainSamples = 1400.0f;
                const float pA = fx.shimPhaseA;
                const float pB = (pA >= 0.5f) ? (pA - 0.5f) : (pA + 0.5f);
                const float winA = 1.0f - std::fabs(2.0f * pA - 1.0f);
                const float winB = 1.0f - std::fabs(2.0f * pB - 1.0f);
                const float rdA = readFracRing(fx.shimBufL, fx.shimWrite, 32.0f + (1.0f - pA) * kGrainSamples);
                const float rdB = readFracRing(fx.shimBufL, fx.shimWrite, 32.0f + (1.0f - pB) * kGrainSamples);
                shimFeed = (rdA * winA + rdB * winB) * sp.shimAmt * sp.shimLayers;

                fx.shimPhaseA += (1.0f / kGrainSamples) * (1.0f + sp.shimModDepth * abd::dsp::sin(kFxTwoPi * fx.shimLfoPhase));
                if (fx.shimPhaseA >= 1.0f)
                    fx.shimPhaseA -= 1.0f;
            }
            fx.shimLfoPhase += 0.45f * invFs;
            if (fx.shimLfoPhase >= 1.0f)
                fx.shimLfoPhase -= 1.0f;

            fx.inL[static_cast<std::size_t>(i)] = chL[i] * sp.send + shimFeed;
            fx.inR[static_cast<std::size_t>(i)] = chR[i] * sp.send + shimFeed;
        }

        fx.reverb.process(fx.inL.data(), fx.inR.data(), fx.wetL.data(), fx.wetR.data(), n);
        const float wetGain = sp.send * 0.65f;
        for (int i = 0; i < n; ++i)
        {
            const float wL = fx.wetL[static_cast<std::size_t>(i)];
            const float wR = fx.wetR[static_cast<std::size_t>(i)];
            if (sp.shimOn)
            {
                fx.shimBufL[fx.shimWrite & kShimMask] = 0.5f * (wL + wR);
                ++fx.shimWrite;
            }
            chL[i] += wL * wetGain;
            chR[i] += wR * wetGain;
        }
    }
}

} // namespace abd::mikrovius::detail
