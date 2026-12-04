#include "SynthCore/VoxWaveOscillator.h"

#include <cmath>

namespace abd::synth
{

namespace
{
constexpr float kPi = 3.14159265358979323846f;
constexpr float kTwoPi = 6.28318530717958647692f;

float clampf(float value, float low, float high) noexcept
{
    return value < low ? low : (value > high ? high : value);
}
} // namespace

void VoxWaveOscillator::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    setFrequency(frequency_);
    reset();
}

void VoxWaveOscillator::reset() noexcept
{
    phase_ = 0.0f;
    chamber1_ = 0.0f;
    chamber2_ = 0.0f;
}

void VoxWaveOscillator::setFrequency(float freqHz) noexcept
{
    frequency_ = clampf(freqHz, 10.0f, 8000.0f);
    phaseIncrement_ = frequency_ / static_cast<float>(sampleRate_);
}

void VoxWaveOscillator::setVowel(float vowel0to1) noexcept
{
    vowel_ = clamp01(vowel0to1);
}

void VoxWaveOscillator::setFormantShift(float shift0to1) noexcept
{
    formantShift_ = clamp01(shift0to1);
}

float VoxWaveOscillator::processSample() noexcept
{
    // 1. Fase bipolar en [-1, +1).
    const float phi = (2.0f * phase_) - 1.0f;
    phase_ += phaseIncrement_;
    if (phase_ >= 1.0f)
        phase_ -= 1.0f;

    // 2. Morfologia de control: constante cuadratica del hardware.
    constexpr float kC2 = 0.483373f;
    constexpr float kC1 = 0.384152f;
    const float effective = clamp01(vowel_ + (formantShift_ * 0.35f));
    const float shaped = 2.0f * (effective * (kC1 + effective * kC2));

    // 3. Ventana parabolica de bordes redondeados sobre la sierra.
    const float distanceToEdge = 1.0f - std::fabs(phi);
    const float edgeSlope = clampf(0.25f / (phaseIncrement_ > 0.0005f ? phaseIncrement_ : 0.0005f), 2.0f, 64.0f);
    const float windowInput = clamp01(distanceToEdge * edgeSlope);
    const float oneMinus = 1.0f - windowInput;
    const float window = 1.0f - (oneMinus * oneMinus);
    const float excitation = phi * window;

    // 4. Camara resonante de 2 polos que sigue la afinacion (1.5x a 6.5x f0).
    const float formantRatio = 1.5f + shaped * 3.0f;
    const float maxHz = static_cast<float>(sampleRate_) * 0.42f;
    const float formantHz = clampf(frequency_ * formantRatio, 150.0f, maxHz);
    const float coefficient = clampf(
        2.0f * std::sin(kPi * formantHz / static_cast<float>(sampleRate_)), 0.01f, 0.92f);
    constexpr float kDamping = 0.22f;

    const float highPass = excitation * 0.35f - chamber2_ - kDamping * chamber1_;
    chamber1_ = clampf(chamber1_ + coefficient * highPass, -1.0f, 1.0f);
    chamber2_ = clampf(chamber2_ + coefficient * chamber1_, -1.0f, 1.0f);

    const float out = (chamber1_ * 1.4f) + (chamber2_ * 0.6f);
    return clampf(out, -1.0f, 1.0f);
}

} // namespace abd::synth
