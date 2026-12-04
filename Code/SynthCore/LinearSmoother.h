#pragma once

#include <algorithm>
#include <cmath>
#include <limits>

namespace abd::synth
{

/**
 * Pure C++20 linear parameter smoother (JUCE-free replacement for juce::LinearSmoothedValue).
 */
template <typename FloatType = float>
class LinearSmoother
{
  public:
    explicit LinearSmoother(FloatType initialValue = FloatType(0)) noexcept
        : currentValue_(initialValue), targetValue_(initialValue)
    {
    }

    void reset(double sampleRate, double rampLengthSec) noexcept
    {
        if (rampLengthSec <= 0.0 || sampleRate <= 0.0)
        {
            stepsToTarget_ = 0;
        }
        else
        {
            stepsToTarget_ = std::max(1, static_cast<int>(std::floor(sampleRate * rampLengthSec)));
        }
        countdown_ = 0;
        currentValue_ = targetValue_;
        step_ = FloatType(0);
    }

    void setCurrentAndTargetValue(FloatType newValue) noexcept
    {
        currentValue_ = newValue;
        targetValue_ = newValue;
        countdown_ = 0;
        step_ = FloatType(0);
    }

    void setTargetValue(FloatType newTarget) noexcept
    {
        if (std::isfinite(newTarget) && std::isfinite(targetValue_))
        {
            const FloatType diff = std::abs(newTarget - targetValue_);
            if (diff <= std::numeric_limits<FloatType>::min()
                || diff <= std::numeric_limits<FloatType>::epsilon() * std::max(std::abs(newTarget), std::abs(targetValue_)))
                return;
        }
        else if (newTarget == targetValue_)
        {
            return;
        }

        targetValue_ = newTarget;
        if (stepsToTarget_ <= 0)
        {
            setCurrentAndTargetValue(newTarget);
            return;
        }

        countdown_ = stepsToTarget_;
        step_ = (targetValue_ - currentValue_) / static_cast<FloatType>(stepsToTarget_);
    }

    [[nodiscard]] FloatType getNextValue() noexcept
    {
        if (countdown_ <= 0)
            return targetValue_;

        if (--countdown_ == 0)
        {
            currentValue_ = targetValue_;
            return currentValue_;
        }

        currentValue_ += step_;
        return currentValue_;
    }

    [[nodiscard]] FloatType skip(int numSamples) noexcept
    {
        if (numSamples <= 0)
            return currentValue_;

        if (countdown_ <= 0)
            return targetValue_;

        if (numSamples >= countdown_)
        {
            currentValue_ = targetValue_;
            countdown_ = 0;
            step_ = FloatType(0);
            return currentValue_;
        }

        currentValue_ += step_ * static_cast<FloatType>(numSamples);
        countdown_ -= numSamples;
        return currentValue_;
    }

    [[nodiscard]] FloatType getCurrentValue() const noexcept { return currentValue_; }
    [[nodiscard]] FloatType getTargetValue() const noexcept { return targetValue_; }
    [[nodiscard]] bool isSmoothing() const noexcept { return countdown_ > 0; }

  private:
    FloatType currentValue_ {FloatType(0)};
    FloatType targetValue_ {FloatType(0)};
    FloatType step_ {FloatType(0)};
    int countdown_ {0};
    int stepsToTarget_ {0};
};

}  // namespace abd::synth
