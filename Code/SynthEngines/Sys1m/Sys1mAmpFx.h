#pragma once
// Sys1mAmpFx.h — Dual-pivot 700/800 Hz Amp Tone, Crusher, Patch Level, Pan/Gain Smoothers & Delay/Reverb.
// Implements abd::dsp::BlockProcessorNode (0% JUCE, 0 heap, WASM-safe).

#include "Sys1mCurves.h"
#include "Sys1mDelayReverb.h"
#include "Sys1mPatch.h"

#include <DspCore/DspMath.h>
#include <DspCore/LegoConcepts.h>
#include <SynthCore/EngineTypes.h>
#include <SynthCore/LinearSmoother.h>

#include <algorithm>
#include <cmath>

namespace abd::sys1m::dsp
{

class Sys1mAmpFx
{
public:
    void prepare(abd::synth::PhaseReal sampleRate, int /*maxBlockSize*/ = 256) noexcept
    {
        sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                          ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
        delayReverb_.prepare(sampleRate_);
        gainSmoother_.reset(static_cast<double>(sampleRate_), 0.005);
        panSmoother_.reset(static_cast<double>(sampleRate_), 0.005);
        reset();
    }

    void reset() noexcept
    {
        tiltLpL_ = tiltLpR_ = 0.0f;
        crushHoldL_ = crushHoldR_ = 0.0f;
        crushCounter_ = 0;
        gainSmoother_.setCurrentAndTargetValue(0.86155f);
        panSmoother_.setCurrentAndTargetValue(0.0f);
        delayReverb_.reset();
    }

    void setParams(const Sys1mPatch& p) noexcept
    {
        tone_ = std::clamp(p.ampTonePct * 0.01f, -1.0f, 1.0f);
        const float rawCrush = std::clamp(p.ampCrusherPct * 0.01f, 0.0f, 1.0f);
        crusher_ = (p.modAssign == 5) ? std::clamp(rawCrush + p.modWheel, 0.0f, 1.0f) : rawCrush;
        delayType_ = std::clamp(p.delayType, 0, 2);
        delayLevel_ = std::clamp(p.delayLevelPct * 0.01f, 0.0f, 1.0f);
        delayTimeSec_ = p.tempoSync ? tempoSyncDelaySec(p.delayTimeMs, p.tempoBpm)
                                    : std::clamp(p.delayTimeMs * 0.001f, 0.015f, 0.800f);
        delayLpfHz_ = std::clamp(p.delayLpfHz, 400.0f, 3000.0f);
        reverbType_ = std::clamp(p.reverbType, 0, 4);
        reverbLevel_ = std::clamp(p.reverbLevelPct * 0.01f, 0.0f, 1.0f);
        preDelayMs_ = std::clamp(p.reverbPreDelayMs, 0.0f, 100.0f);
        const float masterVol01 = std::clamp(p.masterVolumePct * 0.01f, 0.0f, 1.0f);
        const float patchLin = abd::dsp::exp2(std::clamp(p.patchLevelDb, -19.8f, 4.8f) / 6.0205999f);
        gainSmoother_.setTargetValue((0.35f + 0.65f * masterVol01) * std::clamp(p.expression, 0.0f, 1.0f) * patchLin);
        panSmoother_.setTargetValue(std::clamp(p.panpotPct * 0.01f, -1.0f, 1.0f));
    }

    void processBlock(float* outL, float* outR, int numSamples) noexcept
    {
        const float sr = static_cast<float>(sampleRate_);
        const float pivotHz = (tone_ < 0.0f) ? 700.0f : 800.0f;
        const float tiltA = std::clamp(1.0f - std::exp(-kTwoPi * pivotHz / sr), 0.001f, 0.99f);
        const float lowGain = (tone_ == 0.0f) ? 1.0f : abd::dsp::exp2(-tone_ * 0.90f);
        const float highGain = (tone_ == 0.0f) ? 1.0f : abd::dsp::exp2(tone_ * 0.90f);
        const int crushStep = (crusher_ <= 0.01f) ? 1 : (1 + static_cast<int>(crusher_ * crusher_ * 42.0f));
        const float quantSteps = (crusher_ <= 0.01f) ? 0.0f : (256.0f * abd::dsp::exp2(-crusher_ * 6.0f));

        for (int i = 0; i < numSamples; ++i)
        {
            float l = outL[i];
            float r = outR[i];
            if (tone_ != 0.0f)
            {
                tiltLpL_ = abd::dsp::flushDenorm(tiltLpL_ + tiltA * (l - tiltLpL_));
                tiltLpR_ = abd::dsp::flushDenorm(tiltLpR_ + tiltA * (r - tiltLpR_));
                l = lowGain * tiltLpL_ + highGain * (l - tiltLpL_);
                r = lowGain * tiltLpR_ + highGain * (r - tiltLpR_);
            }
            if (crushStep > 1)
            {
                if (crushCounter_ == 0)
                {
                    crushHoldL_ = std::round(l * quantSteps) / quantSteps;
                    crushHoldR_ = std::round(r * quantSteps) / quantSteps;
                }
                crushCounter_ = (crushCounter_ + 1) % crushStep;
                l = crushHoldL_;
                r = crushHoldR_;
            }
            delayReverb_.processSample(l, r, delayType_, delayLevel_, delayTimeSec_, delayLpfHz_,
                                       reverbType_, reverbLevel_, preDelayMs_);
            const float g = gainSmoother_.getNextValue();
            const float pan = panSmoother_.getNextValue();
            outL[i] = abd::dsp::flushDenorm(l * g * (1.0f - std::max(0.0f, pan)));
            outR[i] = abd::dsp::flushDenorm(r * g * (1.0f + std::min(0.0f, pan)));
        }
    }

private:
    abd::synth::PhaseReal sampleRate_{48000.0};
    float tone_{0.0f}, crusher_{0.0f}, delayLevel_{0.0f}, delayTimeSec_{0.214f}, delayLpfHz_{2200.0f};
    float reverbLevel_{0.0f}, preDelayMs_{12.0f};
    int delayType_{2}, reverbType_{2};
    float tiltLpL_{0.0f}, tiltLpR_{0.0f};
    float crushHoldL_{0.0f}, crushHoldR_{0.0f};
    int crushCounter_{0};
    abd::synth::LinearSmoother<float> gainSmoother_{0.86155f};
    abd::synth::LinearSmoother<float> panSmoother_{0.0f};
    Sys1mDelayReverb delayReverb_;
};

static_assert(abd::dsp::BlockProcessorNode<Sys1mAmpFx>);

} // namespace abd::sys1m::dsp
