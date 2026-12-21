#include "RomplerPartialExciter.h"
#include "SynthCore/DSPUtils.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace abd::rompler
{

namespace
{
constexpr double kTwoPi = 6.28318530717958647692;

const std::array<float, RomplerPartialExciter::kCycleTableSize>& getSharedHarmonicCycle() noexcept
{
    static const std::array<float, RomplerPartialExciter::kCycleTableSize> cycle = []() {
        std::array<float, RomplerPartialExciter::kCycleTableSize> arr {};
        for (int i = 0; i < RomplerPartialExciter::kCycleTableSize; ++i)
        {
            const double phase = static_cast<double>(i) / static_cast<double>(RomplerPartialExciter::kCycleTableSize);
            double s = 0.0;
            for (int h = 1; h <= 16; ++h)
                s += (1.0 / static_cast<double>(h)) * std::sin(kTwoPi * static_cast<double>(h) * phase);
            arr[static_cast<std::size_t>(i)] = static_cast<float>(s * 0.55);
        }
        return arr;
    }();
    return cycle;
}
} // namespace

void RomplerPartialExciter::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    oscMain_.prepare(sampleRate_);
    oscDetuneA_.prepare(sampleRate_);
    oscDetuneB_.prepare(sampleRate_);
    reset();
}

void RomplerPartialExciter::resetPlaybackState() noexcept
{
    oscMain_.reset();
    oscDetuneA_.reset();
    oscDetuneB_.reset();
    tablePos_ = 0.0;
    reverseDir_ = false;
    loopedOnce_ = false;
    oneShotDone_ = false;
    fmModPhase_ = 0.0;
}

void RomplerPartialExciter::reset() noexcept
{
    resetPlaybackState();
    externalSamplesL_ = nullptr;
    externalSamplesR_ = nullptr;
    externalLen_ = 0;
    loopStart_ = 0;
    loopEnd_ = 0;
    externalSampleRate_ = 44100.0;
    externalRootHz_ = 261.625565;
}

void RomplerPartialExciter::setExternalTable(const float* samplesL,
                                             int length,
                                             int loopStart,
                                             int loopEnd,
                                             const float* samplesR,
                                             double sourceSampleRate,
                                             int rootKey) noexcept
{
    externalSamplesL_ = (samplesL != nullptr && length > 1) ? samplesL : nullptr;
    externalSamplesR_ = (externalSamplesL_ != nullptr && samplesR != nullptr && samplesR != samplesL)
                            ? samplesR
                            : nullptr;
    externalLen_ = (externalSamplesL_ != nullptr) ? length : 0;
    loopStart_ = std::clamp(loopStart, 0, std::max(0, externalLen_ - 1));
    loopEnd_ = (loopEnd > loopStart_ && loopEnd <= externalLen_) ? loopEnd : externalLen_;
    externalSampleRate_ = (sourceSampleRate > 1000.0) ? sourceSampleRate : sampleRate_;
    externalRootHz_ = std::max(8.0, static_cast<double>(abd::synth::DSPUtils::midiNoteToFrequency(static_cast<float>(std::clamp(rootKey, 0, 127)))));
}

void RomplerPartialExciter::noteOn(const PartialConfig& cfg, float baseMidiNote) noexcept
{
    resetPlaybackState();
    baseMidiNote_ = baseMidiNote + static_cast<float>(cfg.coarseSemitones) + (cfg.fineCents * 0.01f);
    baseFrequencyHz_ = abd::synth::DSPUtils::midiNoteToFrequency(baseMidiNote_);

    if (externalSamplesL_ != nullptr && cfg.altStartOffset > 0 && cfg.altStartOffset < externalLen_)
        tablePos_ = static_cast<double>(cfg.altStartOffset);

    if (cfg.sourceKind == OscSourceKind::VaOsc && cfg.vaWaveform == 4)
    {
        oscMain_.setWaveform(abd::synth::OscWaveform::Sawtooth);
        oscDetuneA_.setWaveform(abd::synth::OscWaveform::Sawtooth);
        oscDetuneB_.setWaveform(abd::synth::OscWaveform::Sawtooth);
    }
}

void RomplerPartialExciter::setFrequency(double hz, float loopTuneCents) noexcept
{
    const float cents = loopedOnce_ ? loopTuneCents : 0.0f;
    baseFrequencyHz_ = std::max(1.0, hz * std::pow(2.0, static_cast<double>(cents) / 1200.0));
}

float RomplerPartialExciter::processVaSample(const PartialConfig& cfg, double hz) noexcept
{
    if (cfg.vaWaveform == 5)
        return abd::synth::DSPUtils::randomBipolar(rngState_) * 0.7f;

    if (cfg.vaWaveform == 4)
    {
        oscMain_.setWaveform(abd::synth::OscWaveform::Sawtooth);
        oscDetuneA_.setWaveform(abd::synth::OscWaveform::Sawtooth);
        oscDetuneB_.setWaveform(abd::synth::OscWaveform::Sawtooth);
        oscMain_.setFrequency(hz);
        oscDetuneA_.setFrequency(hz * 0.9942);
        oscDetuneB_.setFrequency(hz * 1.0059);
        const double sum = oscMain_.processSample() + 0.75 * (oscDetuneA_.processSample() + oscDetuneB_.processSample());
        return static_cast<float>(sum * 0.42);
    }

    abd::synth::OscWaveform wf = abd::synth::OscWaveform::Sawtooth;
    if (cfg.vaWaveform == 1) wf = abd::synth::OscWaveform::Rectangle;
    else if (cfg.vaWaveform == 2) wf = abd::synth::OscWaveform::Triangle;
    else if (cfg.vaWaveform == 3) wf = abd::synth::OscWaveform::Sine;

    oscMain_.setWaveform(wf);
    oscMain_.setPulseWidth(static_cast<double>(cfg.pulseWidth));
    oscMain_.setFrequency(hz);
    return static_cast<float>(oscMain_.processSample());
}

void RomplerPartialExciter::processCycleStereo(const PartialConfig& cfg, double hz, float& outL, float& outR) noexcept
{
    if (oneShotDone_)
    {
        outL = outR = 0.0f;
        return;
    }

    if (cfg.sourceKind == OscSourceKind::Fm2Op)
    {
        const double inc = hz / sampleRate_;
        fmModPhase_ += inc * 2.0;
        if (fmModPhase_ >= 1.0) fmModPhase_ -= 1.0;
        tablePos_ += inc;
        if (tablePos_ >= 1.0)
        {
            tablePos_ -= 1.0;
            loopedOnce_ = true;
        }
        const double mod = std::sin(kTwoPi * fmModPhase_) * (0.4 + static_cast<double>(cfg.drive) * 1.6);
        outL = outR = static_cast<float>(std::sin(kTwoPi * tablePos_ + mod));
        return;
    }

    const bool hasExt = (externalSamplesL_ != nullptr);
    const float* bufL = hasExt ? externalSamplesL_ : getSharedHarmonicCycle().data();
    const float* bufR = hasExt ? externalSamplesR_ : nullptr;
    const int len = hasExt ? externalLen_ : kCycleTableSize;
    const int lStart = hasExt ? loopStart_ : 0;
    const int lEnd = hasExt ? loopEnd_ : kCycleTableSize;

    const double step = hasExt
                            ? ((hz / externalRootHz_) * (externalSampleRate_ / sampleRate_))
                            : (hz * static_cast<double>(len) / sampleRate_);

    const int i0 = std::clamp(static_cast<int>(tablePos_), 0, len - 1);
    const int i1 = (i0 + 1 < lEnd)
                       ? (i0 + 1)
                       : (cfg.oneShotMode ? std::min(i0 + 1, len - 1) : (cfg.pingPongLoop ? std::max(0, lEnd - 2) : lStart));
    const float frac = static_cast<float>(tablePos_ - static_cast<double>(i0));
    outL = bufL[i0] * (1.0f - frac) + bufL[i1] * frac;
    outR = (bufR != nullptr) ? (bufR[i0] * (1.0f - frac) + bufR[i1] * frac) : outL;

    if (hasExt && !cfg.oneShotMode && !cfg.pingPongLoop)
    {
        const int loopSpan = lEnd - lStart;
        const int xfade = std::min(64, std::min(loopSpan / 4, lStart));
        if (xfade >= 8 && tablePos_ >= static_cast<double>(lEnd - xfade))
        {
            const double posInXfade = tablePos_ - static_cast<double>(lEnd - xfade);
            const float alpha = std::clamp(static_cast<float>(posInXfade / static_cast<double>(xfade)), 0.0f, 1.0f);
            const double prePos = static_cast<double>(lStart - xfade) + posInXfade;
            const int p0 = std::clamp(static_cast<int>(prePos), 0, len - 1);
            const int p1 = std::min(p0 + 1, len - 1);
            const float pFrac = static_cast<float>(prePos - static_cast<double>(p0));
            const float preL = bufL[p0] * (1.0f - pFrac) + bufL[p1] * pFrac;
            const float preR = (bufR != nullptr) ? (bufR[p0] * (1.0f - pFrac) + bufR[p1] * pFrac) : preL;
            outL = outL * (1.0f - alpha) + preL * alpha;
            outR = outR * (1.0f - alpha) + preR * alpha;
        }
    }

    const double signedStep = reverseDir_ ? -step : step;
    tablePos_ += signedStep;

    if (!reverseDir_ && tablePos_ >= static_cast<double>(lEnd))
    {
        if (cfg.oneShotMode)
        {
            oneShotDone_ = true;
            return;
        }
        loopedOnce_ = true;
        if (cfg.pingPongLoop && lEnd > lStart + 1)
        {
            reverseDir_ = true;
            tablePos_ = static_cast<double>(lEnd - 1) - (tablePos_ - static_cast<double>(lEnd));
        }
        else
        {
            const int loopSpan = std::max(1, lEnd - lStart);
            tablePos_ = static_cast<double>(lStart) + std::fmod(tablePos_ - static_cast<double>(lStart), static_cast<double>(loopSpan));
        }
    }
    else if (reverseDir_ && tablePos_ <= static_cast<double>(lStart))
    {
        reverseDir_ = false;
        tablePos_ = static_cast<double>(lStart) + (static_cast<double>(lStart) - tablePos_);
    }
}

void RomplerPartialExciter::processStereo(const PartialConfig& cfg, float pitchModSemitones, float& outL, float& outR) noexcept
{
    const float loopCents = loopedOnce_ ? cfg.loopTuneCents : 0.0f;
    const double tunedHz = std::clamp(
        baseFrequencyHz_ * std::pow(2.0, static_cast<double>(pitchModSemitones + loopCents * 0.01f) / 12.0),
        5.0,
        sampleRate_ * 0.45);

    if (cfg.sourceKind != OscSourceKind::VaOsc)
    {
        processCycleStereo(cfg, tunedHz, outL, outR);
        return;
    }

    const float mono = processVaSample(cfg, tunedHz);
    if (cfg.vaWaveform == 4)
    {
        outL = mono + static_cast<float>(oscDetuneA_.getPhase() - 0.5) * 0.04f;
        outR = mono - static_cast<float>(oscDetuneB_.getPhase() - 0.5) * 0.04f;
    }
    else
    {
        outL = mono;
        outR = mono;
    }
}

} // namespace abd::rompler
