#include "SynthCore/MultiStageEnvelope.h"

#include <algorithm>
#include <cmath>

namespace abd::synth
{

namespace
{
float clampf(float value, float low, float high) noexcept
{
    return value < low ? low : (value > high ? high : value);
}

// Conversion autentica rate (0..99) -> segundos del chip CZ (exponente/mantisa).
float czRateToSeconds(int rate99, int envType) noexcept
{
    const int index = std::clamp(rate99, 0, 99);
    int hardwareValue = 0;
    if (envType == 1)
        hardwareValue = (index * 119) / 99 + 8; // DCW
    else if (envType == 2)
        hardwareValue = (index * 127) / 99; // DCO
    else
        hardwareValue = (index * 119) / 99; // DCA
    hardwareValue = std::clamp(hardwareValue, 0, 127);

    const int exponent = hardwareValue >> 3;
    const int mantissa = hardwareValue & 7;
    const std::uint32_t rateStep = static_cast<std::uint32_t>(8 + mantissa) << exponent;

    std::uint32_t targetMax = 127u << 18;
    if (envType == 2)
        targetMax = 63u << 16;

    const double samples = static_cast<double>(targetMax) / static_cast<double>(rateStep);
    constexpr double kCzSampleRate = 35714.28;
    return static_cast<float>(samples / kCzSampleRate);
}
} // namespace

MultiStageEnvelope::MultiStageEnvelope()
{
    setStage(0, 0.9f, 1.0f);
    setStage(1, 0.8f, 0.5f);
    setStage(2, 0.99f, 0.5f);
    setStage(3, 0.8f, 0.0f);
    setSustainPoint(2);
    setEndPoint(3);
    current_ = target_ = initialValue_;
}

void MultiStageEnvelope::setSampleRate(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
}

void MultiStageEnvelope::setStage(int index, float rate, float level) noexcept
{
    if (index < 0 || index >= kStages)
        return;
    stages_[static_cast<std::size_t>(index)].rate = clampf(rate, 0.0f, 1.0f);
    stages_[static_cast<std::size_t>(index)].level = clampf(level, 0.0f, 1.0f);
}

void MultiStageEnvelope::setSustainPoint(int stageIndex) noexcept
{
    if (stageIndex >= -1 && stageIndex < kStages)
        sustainPoint_ = stageIndex;
}

void MultiStageEnvelope::setEndPoint(int stageIndex) noexcept
{
    if (stageIndex >= 0 && stageIndex < kStages)
        endPoint_ = stageIndex;
}

void MultiStageEnvelope::setRateScaler(float scale) noexcept
{
    rateScaler_ = (scale > 0.0f) ? scale : 1.0f;
}

void MultiStageEnvelope::setLevelScaler(float scale) noexcept
{
    levelScaler_ = clampf(scale, 0.0f, 1.0f);
}

void MultiStageEnvelope::setInitialValue(float value) noexcept
{
    initialValue_ = clampf(value, 0.0f, 1.0f);
    if (!active_)
        current_ = target_ = initialValue_;
}

void MultiStageEnvelope::noteOn() noexcept
{
    currentStage_ = 0;
    active_ = true;
    released_ = false;
    current_ = initialValue_;
    startStage(0);
}

void MultiStageEnvelope::noteOff() noexcept
{
    released_ = true;
    if (!active_)
        return;

    if (sustainPoint_ < 0)
        return; // sin sostenido: la envolvente sigue su curso

    if (sustainPoint_ >= endPoint_)
    {
        active_ = false;
        current_ = target_;
        return;
    }

    currentStage_ = sustainPoint_ + 1;
    startStage(currentStage_);
}

void MultiStageEnvelope::reset() noexcept
{
    active_ = false;
    released_ = false;
    currentStage_ = 0;
    current_ = target_ = initialValue_;
    increment_ = 0.0f;
    remainingSamples_ = 0;
}

float MultiStageEnvelope::processSample() noexcept
{
    if (!active_)
        return current_;

    if (remainingSamples_ > 0)
    {
        current_ += increment_;
        --remainingSamples_;
        if (remainingSamples_ == 0)
            current_ = target_;
    }

    if (remainingSamples_ == 0)
    {
        if (currentStage_ == sustainPoint_ && !released_)
        {
            // Retenido en el punto de sostenido hasta el note off.
        }
        else if (currentStage_ >= endPoint_)
        {
            current_ = target_;
            active_ = false;
        }
        else
        {
            const int next = currentStage_ + 1;
            if (next < kStages)
            {
                currentStage_ = next;
                startStage(next);
            }
            else
            {
                active_ = false;
            }
        }
    }

    return current_;
}

float MultiStageEnvelope::getStageRate(int index) const noexcept
{
    if (index < 0 || index >= kStages)
        return 0.0f;
    return stages_[static_cast<std::size_t>(index)].rate;
}

float MultiStageEnvelope::getStageLevel(int index) const noexcept
{
    if (index < 0 || index >= kStages)
        return 0.0f;
    return stages_[static_cast<std::size_t>(index)].level;
}

float MultiStageEnvelope::rateToSeconds(float rate) const noexcept
{
    const int rate99 = static_cast<int>(std::lround(clampf(rate, 0.0f, 1.0f) * 99.0f));
    int envType = 0;
    if (envType_ == EnvType::Dcw)
        envType = 1;
    else if (envType_ == EnvType::Dco)
        envType = 2;
    return czRateToSeconds(rate99, envType) * rateScaler_;
}

float MultiStageEnvelope::scaledLevel(int index) const noexcept
{
    if (index < 0 || index >= kStages)
        return initialValue_;
    const float level = stages_[static_cast<std::size_t>(index)].level;
    return initialValue_ + (level - initialValue_) * levelScaler_;
}

void MultiStageEnvelope::startStage(int index) noexcept
{
    target_ = scaledLevel(index);
    const float seconds = rateToSeconds(stages_[static_cast<std::size_t>(index)].rate);
    const float delta = std::fabs(target_ - current_);
    const int samples = static_cast<int>(seconds * static_cast<float>(sampleRate_));
    remainingSamples_ = std::max(1, samples);
    increment_ = (target_ - current_) / static_cast<float>(remainingSamples_);
}

} // namespace abd::synth
