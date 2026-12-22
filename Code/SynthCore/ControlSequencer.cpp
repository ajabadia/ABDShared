#include "ControlSequencer.h"
#include <algorithm>
#include <cmath>

namespace abd::synth
{
float ControlSequencer::quartersPerStep(int div) noexcept
{
    static constexpr float kQuarters[16] = {
        16.0f, 12.0f, 8.0f, 4.0f, 2.0f, 1.5f, 4.0f / 3.0f, 1.0f,
        0.75f, 2.0f / 3.0f, 0.5f, 0.375f, 1.0f / 3.0f, 0.25f, 3.0f / 16.0f, 1.0f / 6.0f
    };
    return kQuarters[std::clamp(div, 0, 15)];
}

void ControlSequencer::prepare(double rate) noexcept
{
    sampleRate    = rate > 0.0 ? rate : 44100.0;
    phase         = 0.0;
    stepIndex     = 0;
    corrio        = false;
    bounceForward = true;
    targetValue   = steps[0];
    currentValue  = steps[0];
    randomSmoothCoef_    = 1.0f - std::exp(-1.0f / (0.035f * static_cast<float>(sampleRate)));
    cachedEffectiveSlew_ = -1.0f;
    cachedSlewCoef_      = 1.0f;
}

void ControlSequencer::setStepQuarters(float quarters) noexcept
{
    stepQuarters = std::max(0.01f, quarters);
    directStepRateHz = 0.0f;
}

void ControlSequencer::setStepRateHz(float hz) noexcept
{
    directStepRateHz = (hz > 0.0f) ? std::clamp(hz, 0.01f, 500.0f) : 0.0f;
}

void ControlSequencer::setStep(int stepOneBased, float bipolar) noexcept
{
    if (stepOneBased < 1 || stepOneBased > 32)
        return;
    steps[stepOneBased - 1] = std::clamp(bipolar, -1.0f, 1.0f);
    if (stepOneBased - 1 == stepIndex)
        updateTargetFromStep();
}

void ControlSequencer::reset() noexcept
{
    stepIndex     = 0;
    phase         = 0.0;
    corrio        = false;
    bounceForward = true;
    targetValue   = steps[0];
    currentValue  = steps[0];
    randomSmoothCoef_    = 1.0f - std::exp(-1.0f / (0.035f * static_cast<float>(sampleRate)));
    cachedEffectiveSlew_ = -1.0f;
    cachedSlewCoef_      = 1.0f;
}

double ControlSequencer::computeStepDuration(int stepIdx) const noexcept
{
    const double base = (directStepRateHz > 0.0f)
        ? (sampleRate / static_cast<double>(directStepRateHz))
        : (static_cast<double>(stepQuarters) * 60.0 / static_cast<double>(masterBpm) * sampleRate);

    if (straightSwing)
    {
        const double factor = 1.0 + 0.5 * static_cast<double>(swingAmount) * ((stepIdx % 2 == 0) ? 1.0 : -1.0);
        return std::max(1.0, base * factor);
    }
    const double r = 0.5 + 0.25 * static_cast<double>(swingAmount);
    return std::max(1.0, base * ((stepIdx % 2 == 0) ? r : (2.0 - r)));
}

int ControlSequencer::peekNextStepIndex() const noexcept
{
    const int cur = std::clamp(stepIndex, 0, length - 1);
    switch (direction)
    {
        case ControlSeqDirection::Forward:
            return (oneShot && cur >= length - 1) ? (length - 1) : ((cur + 1) % length);
        case ControlSeqDirection::Backward:
            return (oneShot && cur <= 0) ? 0 : ((cur - 1 + length) % length);
        case ControlSeqDirection::Bounce:
            if (bounceForward)
                return (cur + 1 >= length) ? std::max(0, length - 1) : (cur + 1);
            return (oneShot && cur <= 0) ? 0 : std::max(0, cur - 1);
        case ControlSeqDirection::Random:
        default:
            return cur;
    }
}

void ControlSequencer::updateTargetFromStep() noexcept
{
    if (oneShot && !holdLastOnOneShot && corrio)
    {
        targetValue = 0.0f;
        return;
    }
    targetValue = steps[std::clamp(stepIndex, 0, length - 1)];
}

void ControlSequencer::advanceStepIndex() noexcept
{
    switch (direction)
    {
        case ControlSeqDirection::Forward:
            if (oneShot && !holdLastOnOneShot)
            {
                ++stepIndex;
                if (stepIndex >= length)
                {
                    if (!corrio)
                        stepIndex = 0;
                    else
                        stepIndex = length - 1;
                    corrio = true;
                }
            }
            else if (oneShot)
            {
                if (stepIndex < length - 1) ++stepIndex;
                else { stepIndex = length - 1; corrio = true; }
            }
            else
            {
                stepIndex = (stepIndex + 1) % length;
            }
            break;

        case ControlSeqDirection::Backward:
            if (oneShot && stepIndex <= 0)
            {
                stepIndex = 0;
                corrio = true;
            }
            else
            {
                stepIndex = (stepIndex - 1 + length) % length;
            }
            break;

        case ControlSeqDirection::Bounce:
            if (length <= 1)
            {
                stepIndex = 0;
            }
            else if (bounceForward)
            {
                if (++stepIndex >= length - 1)
                {
                    stepIndex = length - 1;
                    bounceForward = false;
                }
            }
            else
            {
                if (oneShot && stepIndex <= 0)
                {
                    stepIndex = 0;
                    corrio = true;
                }
                else if (--stepIndex <= 0)
                {
                    stepIndex = 0;
                    if (!oneShot)
                        bounceForward = true;
                    else
                        corrio = true;
                }
            }
            break;

        case ControlSeqDirection::Random:
        {
            std::uint32_t x = rngState;
            x ^= x << 13;
            x ^= x >> 17;
            x ^= x << 5;
            rngState = (x != 0u) ? x : 0x12345678u;
            stepIndex = static_cast<int>(rngState % static_cast<std::uint32_t>(length));
            break;
        }
    }
    updateTargetFromStep();
}

float ControlSequencer::nextSample() noexcept
{
    if (!enabled)
    {
        currentValue = 0.0f;
        targetValue  = 0.0f;
        return 0.0f;
    }

    const double duracion = computeStepDuration(stepIndex);
    phase += 1.0;
    if (phase >= duracion)
    {
        phase = 0.0;
        advanceStepIndex();
    }

    if (motion == ControlSeqMotion::Step)
    {
        currentValue = targetValue;
    }
    else if (motion == ControlSeqMotion::SmoothLinear)
    {
        if (direction == ControlSeqDirection::Random)
        {
            currentValue += (targetValue - currentValue) * randomSmoothCoef_;
        }
        else
        {
            const float v0 = steps[std::clamp(stepIndex, 0, length - 1)];
            const float v1 = steps[peekNextStepIndex()];
            const float p = static_cast<float>(std::clamp(phase / computeStepDuration(stepIndex), 0.0, 1.0));
            currentValue = v0 + (v1 - v0) * p;
        }
    }
    else
    {
        const float s = std::clamp(slewRate + slewMod, 0.0f, 1.0f);
        if (s <= 0.0f)
        {
            currentValue = targetValue;
        }
        else
        {
            if (s != cachedEffectiveSlew_)
            {
                cachedSlewCoef_      = 1.0f - std::exp(-1.0f / (s * static_cast<float>(sampleRate)));
                cachedEffectiveSlew_ = s;
            }
            currentValue += (targetValue - currentValue) * cachedSlewCoef_;
        }
    }

    return currentValue;
}

float ControlSequencer::advanceBlock(int numSamples) noexcept
{
    if (!enabled)
    {
        currentValue = 0.0f;
        targetValue  = 0.0f;
        return 0.0f;
    }
    if (numSamples <= 0)
        return currentValue;

    phase += static_cast<double>(numSamples);
    double dur = computeStepDuration(stepIndex);
    while (phase >= dur)
    {
        phase -= dur;
        advanceStepIndex();
        dur = computeStepDuration(stepIndex);
    }

    if (motion == ControlSeqMotion::Step)
    {
        currentValue = targetValue;
    }
    else if (motion == ControlSeqMotion::SmoothLinear)
    {
        if (direction == ControlSeqDirection::Random)
        {
            const float bf = std::clamp(1.0f - std::exp(-static_cast<float>(numSamples) / (0.035f * static_cast<float>(sampleRate))), 0.01f, 1.0f);
            currentValue += (targetValue - currentValue) * bf;
        }
        else
        {
            const float v0 = steps[std::clamp(stepIndex, 0, length - 1)];
            const float v1 = steps[peekNextStepIndex()];
            const float p = (dur > 1.0) ? static_cast<float>(std::clamp(phase / dur, 0.0, 1.0)) : 0.0f;
            currentValue = v0 + (v1 - v0) * p;
        }
    }
    else
    {
        const float s = std::clamp(slewRate + slewMod, 0.0f, 1.0f);
        if (s <= 0.0f)
        {
            currentValue = targetValue;
        }
        else
        {
            const float bf = 1.0f - std::exp(-static_cast<float>(numSamples) / (s * static_cast<float>(sampleRate)));
            currentValue += (targetValue - currentValue) * bf;
        }
    }

    return currentValue;
}
} // namespace abd::synth
