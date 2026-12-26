#include "Sys1mVoice.h"

#include <algorithm>
#include <cmath>

namespace abd::sys1m::dsp
{

void Sys1mVoice::prepare(abd::synth::PhaseReal sampleRate, int voiceIndex) noexcept
{
    sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                      ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
    voiceIndex_ = voiceIndex;
    stealTotalSamples_ = std::max(32, static_cast<int>(sampleRate_ * static_cast<abd::synth::PhaseReal>(0.002)));
    osc1_.prepare(sampleRate_);
    osc2_.prepare(sampleRate_);
    filter_.prepare(sampleRate_, 256);
    voiceLfo_.prepare(sampleRate_);
    cutoffSmoother_.reset(static_cast<double>(sampleRate_), 0.004);
    reset();
}

void Sys1mVoice::reset() noexcept
{
    note_ = -1;
    gate_ = false;
    stealSamplesLeft_ = 0;
    pendNote_ = -1;
    osc1_.reset(0x13579BDFu + static_cast<uint32_t>(voiceIndex_) * 7919u);
    osc2_.reset(0x2468ACE1u + static_cast<uint32_t>(voiceIndex_) * 6271u);
    filter_.reset();
    voiceLfo_.reset();
    pitchEnv_.reset();
    filterEnv_.reset();
    ampEnv_.reset();
    cutoffSmoother_.setCurrentAndTargetValue(21000.0f);
    noiseRng_ = 0x9E3779B9u ^ static_cast<uint32_t>(voiceIndex_ + 1) * 2654435761u;
    pinkB0_ = pinkB1_ = pinkB2_ = 0.0f;
    osc1Last_ = subLast_ = jackFilterLfoLp_ = mixLast_ = outLast_ = 0.0f;
    prevOsc1SyncSig_ = prevLfoSyncSig_ = 0.0f;
}

void Sys1mVoice::noteOn(int midiNote, float velocity01, bool legatoRetrigger,
                        const Sys1mPatch& patch, uint32_t stamp, float dispersionCents) noexcept
{
    const bool hadPrevNote = (note_ >= 0);
    note_ = midiNote;
    velocity_ = std::clamp(velocity01, 0.0f, 1.0f);
    gate_ = true;
    stamp_ = stamp;
    dispersionCents_ = dispersionCents;
    targetPitchNote_ = static_cast<float>(midiNote);
    if (!hadPrevNote || !legatoRetrigger || patch.portamentoSec <= 0.002f)
        currentPitchNote_ = targetPitchNote_;

    if (!legatoRetrigger)
    {
        cutoffSmoother_.setCurrentAndTargetValue(std::clamp(patch.lpfCutoffHz, 21.0f, 21000.0f));
        osc1_.triggerNote();
        osc2_.triggerNote();
        pitchEnv_.gateOn(true);
        filterEnv_.gateOn(true);
        ampEnv_.gateOn(true);
        voiceLfo_.trigger(patch.lfoKeyTrig);
    }
}

void Sys1mVoice::noteOff() noexcept
{
    gate_ = false;
    pendNote_ = -1;
    pitchEnv_.gateOff();
    filterEnv_.gateOff();
    ampEnv_.gateOff();
}

void Sys1mVoice::scheduleSteal(int midiNote, float velocity01, float dispersionCents) noexcept
{
    stealSamplesLeft_ = stealTotalSamples_;
    pendNote_ = midiNote;
    pendVel_ = std::clamp(velocity01, 0.0f, 1.0f);
    pendDispCents_ = dispersionCents;
    note_ = midiNote;
    gate_ = true;
}

float Sys1mVoice::nextWhiteNoise() noexcept
{
    noiseRng_ ^= noiseRng_ << 13;
    noiseRng_ ^= noiseRng_ >> 17;
    noiseRng_ ^= noiseRng_ << 5;
    return static_cast<float>(static_cast<int32_t>(noiseRng_)) * (1.0f / 2147483648.0f);
}

float Sys1mVoice::selectColorMod(int mode0_5, float lfoVal, float pEnv,
                                 float fEnv, float aEnv, float auxSrc) const noexcept
{
    switch (std::clamp(mode0_5, 0, 5))
    {
    case 1: return 0.5f * (lfoVal + 1.0f);
    case 2: return pEnv;
    case 3: return fEnv;
    case 4: return aEnv;
    case 5: return 0.5f * (auxSrc + 1.0f);
    case 0:
    default: return 0.0f;
    }
}

void Sys1mVoice::renderSample(const Sys1mPatch& patch, float pitchBendSt, float lfoShared,
                              float& outL, float& outR) noexcept
{
    const float dt = 1.0f / static_cast<float>(sampleRate_);
    if (stealSamplesLeft_ > 0)
    {
        --stealSamplesLeft_;
        if (stealSamplesLeft_ == 0 && pendNote_ >= 0)
        {
            const int n = pendNote_;
            const float v = pendVel_;
            const float d = pendDispCents_;
            pendNote_ = -1;
            reset();
            noteOn(n, v, false, patch, stamp_, d);
        }
    }

    const float pSec = (patch.modAssign == 4)
                           ? std::clamp(patch.portamentoSec + patch.modWheel * 1.15f, 0.0f, 1.15f)
                           : std::clamp(patch.portamentoSec, 0.0f, 1.15f);
    if (pSec > 0.002f)
    {
        const float k = 1.0f - std::exp(-dt / (0.35f * pSec));
        currentPitchNote_ += k * (targetPitchNote_ - currentPitchNote_);
    }
    else
    {
        currentPitchNote_ = targetPitchNote_;
    }

    const bool useVoiceLfo = patch.lfoKeyTrig || (patch.voiceMode == 1 && patch.lfoSyncIn != Sys1mPatch::JackSource::Normalled);
    const float lfo = useVoiceLfo
                          ? voiceLfo_.nextSample(patch.lfoWave, patch.lfoRateHz, patch.lfoFadeSec, patch.tempoSync, patch.tempoBpm)
                          : lfoShared;
    const float pEnv = pitchEnv_.tick(dt, std::max(0.0005f, patch.pitchEnvAttackSec),
                                      std::max(0.005f, patch.pitchEnvDecaySec), 0.0f, 0.01f, true, false);
    float fEnv = filterEnv_.tick(dt, std::max(0.0005f, patch.filterAttackSec),
                                 std::max(0.005f, patch.filterDecaySec),
                                 std::clamp(patch.filterSustainPct * 0.01f, 0.0f, 1.0f),
                                 std::max(0.015f, patch.filterReleaseSec), true, false);
    const float aEnv = ampEnv_.tick(dt, std::max(0.0005f, patch.ampAttackSec),
                                    std::max(0.005f, patch.ampDecaySec),
                                    std::clamp(patch.ampSustainPct * 0.01f, 0.0f, 1.0f),
                                    std::max(0.015f, patch.ampReleaseSec), true, true);

    const bool monoJacks = (patch.voiceMode == 1);
    auto pickJack = [&](Sys1mPatch::JackSource src, float fallback) noexcept -> float {
        switch (src)
        {
        case Sys1mPatch::JackSource::Osc1Out:      return osc1Last_;
        case Sys1mPatch::JackSource::Osc2Out:      return 0.0f;
        case Sys1mPatch::JackSource::MixOut:       return mixLast_;
        case Sys1mPatch::JackSource::LfoOut:       return lfo;
        case Sys1mPatch::JackSource::PitchEnvOut:  return pEnv;
        case Sys1mPatch::JackSource::FilterEnvOut: return fEnv;
        case Sys1mPatch::JackSource::AmpEnvOut:    return aEnv;
        case Sys1mPatch::JackSource::MainOut:      return outLast_;
        case Sys1mPatch::JackSource::Normalled:
        default: return fallback;
        }
    };
    if (monoJacks && patch.lfoSyncIn != Sys1mPatch::JackSource::Normalled)
    {
        const float syncSig = pickJack(patch.lfoSyncIn, 0.0f);
        if (prevLfoSyncSig_ <= 0.0f && syncSig > 0.0f) voiceLfo_.trigger(true);
        prevLfoSyncSig_ = syncSig;
    }

    const float baseNote = currentPitchNote_ + static_cast<float>(patch.transposeSemitones)
                         + pitchBendSt + patch.pitchEnvDepthSt * pEnv
                         + (patch.lfoPitchDepthPct * 0.01f) * 2.0f * lfo
                         + (dispersionCents_ / 100.0f);
    const float baseHz = 440.0f * abd::dsp::exp2((baseNote - 69.0f) / 12.0f);
    const float f1 = baseHz * rangeOctaveMultiplier(patch.osc1Range);
    const float f2 = baseHz * rangeOctaveMultiplier(patch.osc2Range)
                   * abd::dsp::exp2((static_cast<float>(patch.osc2CoarseSt) * 100.0f + patch.osc2FineCents) / 1200.0f);

    const float rawC1 = std::clamp(patch.osc1ColorPct * 0.01f, 0.0f, 1.0f);
    const float baseC1 = (patch.modAssign == 3) ? std::clamp(rawC1 + patch.modWheel, 0.0f, 1.0f) : rawC1;
    const float color1 = (patch.osc1ColorMod == 0)
                             ? baseC1
                             : std::clamp(baseC1 + selectColorMod(patch.osc1ColorMod, lfo, pEnv, fEnv, aEnv, subLast_), 0.0f, 1.0f);
    const float rawC2 = std::clamp(patch.osc2ColorPct * 0.01f, 0.0f, 1.0f);
    const float color2 = (patch.osc2ColorMod == 0)
                             ? rawC2
                             : std::clamp(rawC2 + selectColorMod(patch.osc2ColorMod, lfo, pEnv, fEnv, aEnv, osc1Last_), 0.0f, 1.0f);

    bool wrap1 = false, wrap2 = false;
    float frac1 = 0.0f, frac2 = 0.0f, sub1 = 0.0f, sub2 = 0.0f, dummySub1 = 0.0f, dummySub2 = 0.0f;
    const float o2 = osc2_.processSample(f2, patch.osc2Wave, patch.osc2Variant, color2, 0.0f, wrap2, frac2, dummySub1, dummySub2);
    auto pickLiveJack = [&](Sys1mPatch::JackSource src, float fallback) noexcept -> float {
        return (src == Sys1mPatch::JackSource::Osc2Out) ? o2 : pickJack(src, fallback);
    };
    if (monoJacks && patch.osc1SyncIn != Sys1mPatch::JackSource::Normalled)
    {
        const float s = pickLiveJack(patch.osc1SyncIn, 0.0f);
        if (prevOsc1SyncSig_ <= 0.0f && s > 0.0f) osc1_.forceSyncReset(0.0f);
        prevOsc1SyncSig_ = s;
    }
    const float rawXmod = std::clamp(patch.osc1CrossModPct * 0.01f, 0.0f, 1.0f);
    const float xmodAmt = (patch.modAssign == 6) ? std::clamp(rawXmod + patch.modWheel, 0.0f, 1.0f) : rawXmod;
    const float o1 = osc1_.processSample(f1, patch.osc1Wave, patch.osc1Variant, color1, xmodAmt * 3.14159265f * o2, wrap1, frac1, sub1, sub2);
    if (patch.osc2Sync && wrap1)
        osc2_.forceSyncReset(frac1 * (f2 / std::max(f1, 1.0f)));

    osc1Last_ = o1;
    subLast_ = patch.subOneOct ? sub1 : sub2;

    const float white = nextWhiteNoise();
    pinkB0_ = abd::dsp::flushDenorm(0.99765f * pinkB0_ + white * 0.0990460f);
    pinkB1_ = abd::dsp::flushDenorm(0.96300f * pinkB1_ + white * 0.2965164f);
    pinkB2_ = abd::dsp::flushDenorm(0.57000f * pinkB2_ + white * 1.0526913f);
    const float pink = (pinkB0_ + pinkB1_ + pinkB2_ + white * 0.1848f) * 0.20f;
    const float noise = patch.noiseWhite ? (white * 0.50f) : pink;

    const float osc2Sig = (monoJacks && patch.ringIn != Sys1mPatch::JackSource::Normalled)
                              ? (o1 * pickLiveJack(patch.ringIn, o2) * 1.4f)
                              : (patch.osc2Ring ? (o1 * o2 * 1.4f) : o2);
    const float extOrSubSig = (monoJacks && patch.extIn != Sys1mPatch::JackSource::Normalled)
                                  ? pickLiveJack(patch.extIn, subLast_)
                                  : (subLast_ * 0.72f);
    const float mix = mixerLinearGain(patch.mixOsc1Pct * 0.01f) * o1
                    + mixerLinearGain(patch.mixOsc2Pct * 0.01f) * osc2Sig
                    + mixerLinearGain(patch.mixSubPct * 0.01f) * extOrSubSig
                    + mixerLinearGain(patch.mixNoisePct * 0.01f) * noise;
    mixLast_ = abd::dsp::tanh(mix * 0.65f);

    float fltLfoModOct = (patch.lfoFilterDepthPct * 0.01f) * 2.5f * lfo;
    if (monoJacks && patch.filterLfoIn != Sys1mPatch::JackSource::Normalled)
    {
        const float cvA = std::clamp(1.0f - std::exp(-kTwoPi * 12000.0f / static_cast<float>(sampleRate_)), 0.05f, 0.99f);
        jackFilterLfoLp_ = abd::dsp::flushDenorm(jackFilterLfoLp_ + cvA * (pickLiveJack(patch.filterLfoIn, lfo) - jackFilterLfoLp_));
        fltLfoModOct = (patch.lfoFilterDepthPct * 0.01f) * 1.0f * jackFilterLfoLp_;
    }
    if (monoJacks && patch.filterEnvIn != Sys1mPatch::JackSource::Normalled)
        fEnv = std::clamp(pickLiveJack(patch.filterEnvIn, fEnv), -1.0f, 1.0f);

    const float keyFollowSt = (patch.filterKeyFollowPct * 0.01f) * (currentPitchNote_ - 60.0f);
    const float modOct = ((patch.filterEnvDepthPct * 0.01f) * 4.5f * fEnv)
                       + fltLfoModOct
                       + ((patch.modAssign == 0) ? (patch.modWheel * 3.0f) : 0.0f)
                       + (keyFollowSt / 12.0f);
    cutoffSmoother_.setTargetValue(std::clamp(patch.lpfCutoffHz, 21.0f, 21000.0f));
    const float cutoffHz = cutoffSmoother_.getNextValue() * abd::dsp::exp2(modOct);
    const float hpfHz = (patch.modAssign == 1) ? std::clamp(patch.hpfCutoffHz * abd::dsp::exp2(patch.modWheel * 4.0f), 10.0f, 8600.0f) : patch.hpfCutoffHz;
    const float resEff = std::clamp((patch.lpfResPct * 0.01f) + ((patch.modAssign == 2) ? patch.modWheel : 0.0f), 0.0f, 1.0f);

    filter_.setTopology(hpfHz, patch.lpf12dB);
    const float filtered = filter_.processSample(mix, cutoffHz, resEff);

    const float tremolo = std::clamp(1.0f + (patch.lfoAmpDepthPct * 0.01f) * 0.5f * lfo, 0.0f, 1.5f);
    const float effAmpEnv = (monoJacks && patch.ampEnvIn != Sys1mPatch::JackSource::Normalled)
                                ? std::clamp(pickLiveJack(patch.ampEnvIn, aEnv), 0.0f, 1.0f)
                                : aEnv;
    const float stealGain = (stealSamplesLeft_ > 0)
                                ? (static_cast<float>(stealSamplesLeft_) / static_cast<float>(stealTotalSamples_))
                                : 1.0f;
    const float amp = filtered * effAmpEnv * tremolo * (0.4f + 0.6f * velocity_) * stealGain;
    outLast_ = abd::dsp::tanh(amp * 0.85f);
    outL = amp;
    outR = amp;
}

} // namespace abd::sys1m::dsp
