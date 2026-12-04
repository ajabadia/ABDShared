#include "Tr808DspCore.h"

#include <algorithm>
#include <cmath>

namespace abd::trdrums
{
namespace
{
constexpr double kDecayFactor = 6.9;
}

float Tr808DspCore::semitoneRatio(float st) const noexcept
{
    return std::pow(2.0f, std::clamp(st, -36.0f, 36.0f) * (1.0f / 12.0f));
}

void Tr808DspCore::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    bass_.prepare(sampleRate_);
    snareTone_.prepare(sampleRate_);
    lowTom_.prepare(sampleRate_);
    midTom_.prepare(sampleRate_);
    hiTom_.prepare(sampleRate_);
    rimshot_.prepare(sampleRate_);
    clap_.prepare(sampleRate_);
    cowbell_.prepare(sampleRate_);
    cymbalOsc_.prepare(sampleRate_);
    cymbalBpf_.setFrequency(sampleRate_, 3200.0f, 1.4f);
    cymbalHpf_.setCutoff(sampleRate_, 2200.0f);
    hatOsc_.prepare(sampleRate_);
    hatHpf_.setCutoff(sampleRate_, 4500.0f);
    setCutoffHz(16000.0f);
    setPan(0.0f);
    reset();
}

void Tr808DspCore::reset() noexcept
{
    bass_.silence();
    snareTone_.silence();
    snareFilter_.reset();
    snareNoise_.seed(0xA5A5A5A5u);
    snareNoiseEnv_ = 0.0f;
    snareNoiseDecay_ = 0.0f;
    lowTom_.silence();
    midTom_.silence();
    hiTom_.silence();
    rimshot_.silence();
    clap_.silence();
    cowbell_.silence();
    cymbalOsc_.silence();
    hatOsc_.silence();
    hatOpen_ = false;
    lpState_ = 0.0f;
    dcPrevX_ = 0.0f;
    dcPrevY_ = 0.0f;
}

void Tr808DspCore::triggerBass(float tuneSemi, float decaySec, float level, float tone) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    const float sweep = 2.5f + std::clamp(tone, 0.0f, 1.0f) * 1.5f;
    bass_.trigger(52.0f * semitoneRatio(tuneSemi), decay, level, sweep);
}

void Tr808DspCore::triggerSnare(float tuneSemi, float decaySec, float snappy, float tone, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    const float fTone = 185.0f * semitoneRatio(tuneSemi);
    snareTone_.trigger(fTone, decay * 0.75f, level * 0.65f, 1.0f);
    snareFilter_.setFrequency(sampleRate_, (1200.0f + tone * 1000.0f) * semitoneRatio(tuneSemi * 0.3f), 0.9f);
    snareNoiseEnv_ = std::clamp(level, 0.0f, 2.0f) * std::clamp(snappy, 0.0f, 1.0f);
    snareNoiseDecay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * 0.6 * sampleRate_)));
}

void Tr808DspCore::triggerLowTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    lowTom_.trigger(75.0f * semitoneRatio(tuneSemi), decay, level, 1.3f);
}

void Tr808DspCore::triggerMidTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    midTom_.trigger(110.0f * semitoneRatio(tuneSemi), decay, level, 1.3f);
}

void Tr808DspCore::triggerHiTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    hiTom_.trigger(160.0f * semitoneRatio(tuneSemi), decay, level, 1.3f);
}

void Tr808DspCore::triggerRimshot(float tuneSemi, float level) noexcept
{
    rimshot_.trigger(1750.0f * semitoneRatio(tuneSemi), 0.035f * decayScale_, level, 1.1f);
}

void Tr808DspCore::triggerClap(float decaySec, float level) noexcept
{
    clap_.trigger(level, std::max(0.04f, decaySec * decayScale_));
}

void Tr808DspCore::triggerCowbell(float tuneSemi, float level) noexcept
{
    cowbell_.trigger(level, 0.22f * decayScale_, semitoneRatio(tuneSemi));
}

void Tr808DspCore::triggerCymbal(float tone, float decaySec, float level) noexcept
{
    const float decay = std::max(0.1f, decaySec * decayScale_);
    cymbalOsc_.trigger(level * 0.9f, decay, 1.0f);
    cymbalHpf_.setCutoff(sampleRate_, 1500.0f + std::clamp(tone, 0.0f, 1.0f) * 2000.0f);
    cymbalBpf_.setFrequency(sampleRate_, 3200.0f + std::clamp(tone, 0.0f, 1.0f) * 1500.0f, 1.2f);
}

void Tr808DspCore::triggerClosedHat(float tone, float level) noexcept
{
    hatOpen_ = false;
    hatOsc_.silence();
    hatOsc_.trigger(level * 0.85f, 0.05f * decayScale_, 1.0f);
    hatHpf_.setCutoff(sampleRate_, 3500.0f + std::clamp(tone, 0.0f, 1.0f) * 2500.0f);
}

void Tr808DspCore::triggerOpenHat(float tone, float decaySec, float level) noexcept
{
    hatOpen_ = true;
    hatOsc_.silence();
    const float decay = std::max(0.05f, decaySec * decayScale_);
    hatOsc_.trigger(level * 0.85f, decay, 1.0f);
    hatHpf_.setCutoff(sampleRate_, 3500.0f + std::clamp(tone, 0.0f, 1.0f) * 2500.0f);
}

bool Tr808DspCore::isIdle() const noexcept
{
    return bass_.isIdle() && snareTone_.isIdle() && snareNoiseEnv_ <= kSilenceThreshold
        && lowTom_.isIdle() && midTom_.isIdle() && hiTom_.isIdle()
        && rimshot_.isIdle() && clap_.isIdle() && cowbell_.isIdle()
        && cymbalOsc_.isIdle() && hatOsc_.isIdle();
}

bool Tr808DspCore::render(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return false;
    if (isIdle())
    {
        // Reposo = estado limpio: se descarta tambien el residuo del DC-blocker y del
        // one-pole, para que el golpe siguiente sea identico al de un reset (contrato
        // de host comprobado en noteAfterIdleMatchesReset).
        lpState_ = 0.0f;
        dcPrevX_ = 0.0f;
        dcPrevY_ = 0.0f;
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
        return false;
    }

    bool produced = false;
    for (int i = 0; i < numSamples; ++i)
    {
        float x = bass_.tick()
                + snareTone_.tick() * 0.7f
                + lowTom_.tick()
                + midTom_.tick()
                + hiTom_.tick()
                + rimshot_.tick() * 0.8f
                + clap_.tick()
                + cowbell_.tick();

        if (snareNoiseEnv_ > kSilenceThreshold)
        {
            x += snareFilter_.tick(snareNoise_.nextFloat()) * snareNoiseEnv_ * 1.4f;
            snareNoiseEnv_ *= snareNoiseDecay_;
        }

        if (!cymbalOsc_.isIdle())
        {
            const float cyRaw = cymbalOsc_.tick();
            x += cymbalBpf_.tick(cymbalHpf_.tick(cyRaw)) * 1.2f;
        }

        if (!hatOsc_.isIdle())
        {
            const float hatRaw = hatOsc_.tick();
            x += hatHpf_.tick(hatRaw) * 1.1f;
        }

        const float dc = x - dcPrevX_ + 0.997f * dcPrevY_;
        dcPrevX_ = x; dcPrevY_ = dc;
        lpState_ += lpCoeff_ * (dc - lpState_);
        const float y = std::clamp(lpState_ * masterGain_, -1.0f, 1.0f);
        outL[i] = y * panL_;
        outR[i] = y * panR_;
        produced = produced || (std::fabs(y) > kSilenceThreshold);
    }
    if (!produced)
    {
        lpState_ = 0.0f;
        dcPrevX_ = 0.0f;
        dcPrevY_ = 0.0f;
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
    }
    return produced;
}

void Tr808DspCore::setCutoffHz(float hz) noexcept
{
    const double sr = (sampleRate_ > 1000.0) ? sampleRate_ : 44100.0;
    const double f = std::clamp(static_cast<double>(hz), 100.0, sr * 0.45);
    lpCoeff_ = static_cast<float>(std::clamp(1.0 - std::exp(-2.0 * kPi * f / sr), 0.01, 1.0));
}
void Tr808DspCore::setDecayScale(float scale) noexcept { decayScale_ = std::clamp(scale, 0.05f, 8.0f); }
void Tr808DspCore::setMasterGain(float gain) noexcept { masterGain_ = std::clamp(gain, 0.0f, 1.5f); }
void Tr808DspCore::setPan(float pan) noexcept
{
    const float p = std::clamp(pan, -1.0f, 1.0f);
    const double angle = (static_cast<double>(p) + 1.0) * kPi * 0.25;
    panL_ = static_cast<float>(std::cos(angle));
    panR_ = static_cast<float>(std::sin(angle));
}
} // namespace abd::trdrums
