#include "SynthCore/DwgsOscillator.h"

#include "SynthCore/DwgsHardwareTables.h"

#include <cmath>

namespace abd::synth
{

namespace
{
constexpr float kInt16ToFloat = 1.0f / 32768.0f;

float clampf(float value, float low, float high) noexcept
{
    return value < low ? low : (value > high ? high : value);
}
} // namespace

void DwgsOscillator::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    setFrequency(frequency_);
    reset();
}

void DwgsOscillator::reset(float initialPhase) noexcept
{
    double phase = static_cast<double>(initialPhase);
    phase -= std::floor(phase);
    phase_ = phase;
}

void DwgsOscillator::setFrequency(float frequencyHz) noexcept
{
    const float maximum = static_cast<float>(sampleRate_ * 0.499);
    frequency_ = clampf(frequencyHz, 0.1f, maximum);
    phaseIncrement_ = static_cast<double>(frequency_) / sampleRate_;
}

void DwgsOscillator::setWaveIndex(int index) noexcept
{
    if (index < 0)
        index = 0;
    if (index >= static_cast<int>(dwgs::kNumWaves))
        index = static_cast<int>(dwgs::kNumWaves) - 1;
    waveIndex_ = index;
}

const char* DwgsOscillator::waveName(int index) noexcept
{
    if (index < 0)
        index = 0;
    if (index >= static_cast<int>(dwgs::kNumWaves))
        index = static_cast<int>(dwgs::kNumWaves) - 1;
    return dwgs::kNames[static_cast<std::size_t>(index)];
}

float DwgsOscillator::processSample() noexcept
{
    const std::size_t wave = static_cast<std::size_t>(waveIndex_);
    const std::size_t length = static_cast<std::size_t>(dwgs::kLengths[wave]);
    if (length == 0)
        return 0.0f;

    const std::size_t offset = static_cast<std::size_t>(dwgs::kOffsets[wave]);
    const double position = phase_ * static_cast<double>(length);
    const std::size_t index0 = static_cast<std::size_t>(position) % length;
    const std::size_t index1 = (index0 + 1) % length;
    const float fraction = static_cast<float>(position - std::floor(position));

    const float sample0 = static_cast<float>(dwgs::kSamples[offset + index0]) * kInt16ToFloat;
    const float sample1 = static_cast<float>(dwgs::kSamples[offset + index1]) * kInt16ToFloat;
    const float out = sample0 + (sample1 - sample0) * fraction;

    phase_ += phaseIncrement_;
    if (phase_ >= 1.0)
        phase_ -= 1.0;

    return out;
}

} // namespace abd::synth
