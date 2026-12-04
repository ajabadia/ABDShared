#include "Tr909DspCore.h"

#include <algorithm>
#include <cmath>

namespace abd::trdrums
{
namespace
{
constexpr double kDecayFactor = 6.9;
}

float Tr909DspCore::semitoneRatio(float st) const noexcept
{
    return std::pow(2.0f, std::clamp(st, -36.0f, 36.0f) * (1.0f / 12.0f));
}

void Tr909DspCore::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    bass_.prepare(sampleRate_);
    click_.prepare(sampleRate_);
    snareTone1_.prepare(sampleRate_);
    snareTone2_.prepare(sampleRate_);
    lowTom_.prepare(sampleRate_);
    midTom_.prepare(sampleRate_);
    hiTom_.prepare(sampleRate_);
    rimshot_.prepare(sampleRate_);
    clap_.prepare(sampleRate_);
    hatOsc_.prepare(sampleRate_);
    hatHpf_.setCutoff(sampleRate_, 5500.0f);
    crashOsc_.prepare(sampleRate_);
    crashBpf_.setFrequency(sampleRate_, 3800.0f, 1.3f);
    crashHpf_.setCutoff(sampleRate_, 2500.0f);
    rideOsc_.prepare(sampleRate_);
    rideHpf_.setCutoff(sampleRate_, 1800.0f);
    setCutoffHz(18000.0f);
    setPan(0.0f);
    reset();
}

void Tr909DspCore::reset() noexcept
{
    // Estado reproducible: ademas de las envolventes se siembran los PRNG de las
    // voces con ruido (click del bombo, caja y palmas) y se limpian los filtros con
    // memoria, para que dos instancias con historiales distintos suenen igual tras
    // el reset (comprobado en Tr909SoundEngineTests).
    bass_.silence();
    click_.reset();
    snareTone1_.silence();
    snareTone2_.silence();
    snareFilter_.reset();
    snareNoise_.seed(kSnareNoiseSeed);
    snareNoiseEnv_ = 0.0f;
    snareNoiseDecay_ = 0.0f;
    lowTom_.silence();
    midTom_.silence();
    hiTom_.silence();
    rimshot_.silence();
    clap_.reset();
    hatOsc_.silence();
    hatHpf_.reset();
    crashOsc_.silence();
    crashBpf_.reset();
    crashHpf_.reset();
    rideOsc_.reset();
    rideHpf_.reset();
    lpState_ = 0.0f;
    dcPrevX_ = 0.0f;
    dcPrevY_ = 0.0f;
}

void Tr909DspCore::triggerBass(float tuneSemi, float decaySec, float level, float attackPunch) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    bass_.trigger(54.0f * semitoneRatio(tuneSemi), decay, level, 3.8f);
    click_.trigger(level * std::clamp(attackPunch, 0.0f, 1.5f) * 1.5f, 0.0035f);
}

void Tr909DspCore::triggerSnare(float tuneSemi, float decaySec, float snappy, float tone, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    const float f1 = 180.0f * semitoneRatio(tuneSemi);
    const float f2 = 330.0f * semitoneRatio(tuneSemi);
    snareTone1_.trigger(f1, decay * 0.7f, level * 0.55f, 1.0f);
    snareTone2_.trigger(f2, decay * 0.45f, level * 0.35f * (0.5f + tone * 0.5f), 1.0f);
    snareFilter_.setFrequency(sampleRate_, 1900.0f * semitoneRatio(tuneSemi * 0.35f), 1.1f);
    snareNoiseEnv_ = std::clamp(level, 0.0f, 2.0f) * std::clamp(snappy, 0.0f, 1.0f) * 1.3f;
    snareNoiseDecay_ = static_cast<float>(std::exp(-kDecayFactor / (decay * 0.55 * sampleRate_)));
}

void Tr909DspCore::triggerLowTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    lowTom_.trigger(82.0f * semitoneRatio(tuneSemi), decay, level, 1.8f);
}

void Tr909DspCore::triggerMidTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    midTom_.trigger(125.0f * semitoneRatio(tuneSemi), decay, level, 1.8f);
}

void Tr909DspCore::triggerHiTom(float tuneSemi, float decaySec, float level) noexcept
{
    const float decay = std::max(0.02f, decaySec * decayScale_);
    hiTom_.trigger(175.0f * semitoneRatio(tuneSemi), decay, level, 1.8f);
}

void Tr909DspCore::triggerRimshot(float tuneSemi, float level) noexcept
{
    rimshot_.trigger(1680.0f * semitoneRatio(tuneSemi), 0.028f * decayScale_, level, 1.2f);
}

void Tr909DspCore::triggerClap(float decaySec, float level) noexcept
{
    clap_.trigger(level, std::max(0.04f, decaySec * decayScale_));
}

void Tr909DspCore::triggerClosedHat(float decaySec, float level) noexcept
{
    hatOsc_.silence();
    hatOsc_.trigger(level * 0.85f, std::max(0.015f, decaySec * decayScale_), 1.1f);
}

void Tr909DspCore::triggerOpenHat(float decaySec, float level) noexcept
{
    hatOsc_.silence();
    hatOsc_.trigger(level * 0.85f, std::max(0.05f, decaySec * decayScale_), 1.1f);
}

void Tr909DspCore::triggerCrash(float tuneSemi, float level) noexcept
{
    crashOsc_.trigger(level * 0.9f, 1.4f * decayScale_, semitoneRatio(tuneSemi));
}

void Tr909DspCore::triggerRide(float tuneSemi, float level) noexcept
{
    rideOsc_.trigger(level * 0.85f, 1.8f * decayScale_, semitoneRatio(tuneSemi));
}

bool Tr909DspCore::isIdle() const noexcept
{
    return bass_.isIdle() && click_.isIdle() && snareTone1_.isIdle() && snareTone2_.isIdle()
        && snareNoiseEnv_ <= kSilenceThreshold && lowTom_.isIdle() && midTom_.isIdle()
        && hiTom_.isIdle() && rimshot_.isIdle() && clap_.isIdle()
        && hatOsc_.isIdle() && crashOsc_.isIdle() && rideOsc_.isIdle();
}

bool Tr909DspCore::render(float* outL, float* outR, int numSamples) noexcept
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
                + click_.tick()
                + snareTone1_.tick()
                + snareTone2_.tick()
                + lowTom_.tick()
                + midTom_.tick()
                + hiTom_.tick()
                + rimshot_.tick()
                + clap_.tick();

        if (snareNoiseEnv_ > kSilenceThreshold)
        {
            x += snareFilter_.tick(snareNoise_.nextFloat()) * snareNoiseEnv_ * 1.5f;
            snareNoiseEnv_ *= snareNoiseDecay_;
        }

        if (!hatOsc_.isIdle())
        {
            x += hatHpf_.tick(hatOsc_.tick()) * 1.1f;
        }

        if (!crashOsc_.isIdle())
        {
            const float raw = crashOsc_.tick();
            x += crashBpf_.tick(crashHpf_.tick(raw)) * 1.3f;
        }

        if (!rideOsc_.isIdle())
        {
            x += rideHpf_.tick(rideOsc_.tick()) * 0.9f;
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

void Tr909DspCore::setCutoffHz(float hz) noexcept
{
    const double sr = (sampleRate_ > 1000.0) ? sampleRate_ : 44100.0;
    const double f = std::clamp(static_cast<double>(hz), 100.0, sr * 0.45);
    lpCoeff_ = static_cast<float>(std::clamp(1.0 - std::exp(-2.0 * kPi * f / sr), 0.01, 1.0));
}
void Tr909DspCore::setDecayScale(float scale) noexcept { decayScale_ = std::clamp(scale, 0.05f, 8.0f); }
void Tr909DspCore::setMasterGain(float gain) noexcept { masterGain_ = std::clamp(gain, 0.0f, 1.5f); }
void Tr909DspCore::setPan(float pan) noexcept
{
    const float p = std::clamp(pan, -1.0f, 1.0f);
    const double angle = (static_cast<double>(p) + 1.0) * kPi * 0.25;
    panL_ = static_cast<float>(std::cos(angle));
    panR_ = static_cast<float>(std::sin(angle));
}
} // namespace abd::trdrums
