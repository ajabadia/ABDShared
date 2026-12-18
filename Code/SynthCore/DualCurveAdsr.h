#pragma once
// DualCurveAdsr.h — Analog-style ADSR envelope supporting both Linear and Exponential modes.
// Pure C++20 header-only (zero JUCE, zero heap allocation, RT-safe).

#include <algorithm>
#include <cmath>

namespace abd::synth
{

class DualCurveAdsr
{
public:
    enum class Stage { Idle, Attack, Decay, Sustain, Release };

    void setAttackStart(float startLevel) noexcept { attackStart_ = startLevel; }

    void reset() noexcept
    {
        stage_ = Stage::Idle;
        level_ = 0.0f;
    }

    void gateOn(bool fromZero) noexcept
    {
        if (fromZero || level_ <= 0.0f)
            level_ = attackStart_;
        stage_ = Stage::Attack;
    }

    void gateOff() noexcept
    {
        if (stage_ != Stage::Idle)
            stage_ = Stage::Release;
    }

    [[nodiscard]] Stage stage() const noexcept { return stage_; }
    [[nodiscard]] bool isIdle() const noexcept { return stage_ == Stage::Idle; }
    [[nodiscard]] float level() const noexcept { return level_; }

    float tick(float dt, float ta, float td, float sustain, float tr, bool expShape, bool expUnder = true) noexcept
    {
        const float safeTa = std::max(ta, 1.0e-4f);
        const float safeTd = std::max(td, 1.0e-4f);
        const float safeTr = std::max(tr, 1.0e-4f);
        const float sus = std::clamp(sustain, 0.0f, 1.0f);

        switch (stage_)
        {
        case Stage::Idle:
            level_ = 0.0f;
            break;

        case Stage::Attack:
            if (expShape)
            {
                const float k = 1.0f - std::exp(-dt / (0.66f * safeTa));
                level_ += (1.2f - level_) * k;
            }
            else
            {
                level_ += dt / safeTa;
            }
            if (level_ >= 1.0f)
            {
                level_ = 1.0f;
                stage_ = Stage::Decay;
            }
            break;

        case Stage::Decay:
            if (expShape)
            {
                const float target = expUnder ? (sus - 0.05f * (1.0f - sus)) : sus;
                const float k = std::exp(-dt / (0.46f * safeTd));
                level_ = target + (level_ - target) * k;
                if (level_ <= sus + 1.0e-4f)
                {
                    level_ = sus;
                    stage_ = Stage::Sustain;
                }
            }
            else
            {
                level_ -= dt / safeTd;
                if (level_ <= sus)
                {
                    level_ = sus;
                    stage_ = Stage::Sustain;
                }
            }
            break;

        case Stage::Sustain:
            level_ = sus;
            break;

        case Stage::Release:
            if (expShape)
            {
                const float target = expUnder ? -0.05f : 0.0f;
                const float k = std::exp(-dt / (0.46f * safeTr));
                level_ = target + (level_ - target) * k;
                if (level_ <= 1.0e-4f)
                {
                    level_ = 0.0f;
                    stage_ = Stage::Idle;
                }
            }
            else
            {
                level_ -= dt / safeTr;
                if (level_ <= 0.0f)
                {
                    level_ = 0.0f;
                    stage_ = Stage::Idle;
                }
            }
            break;
        }

        level_ = (std::fabs(level_) < 1.0e-24f) ? 0.0f : level_;
        return std::max(0.0f, level_);
    }

private:
    Stage stage_{Stage::Idle};
    float level_{0.0f};
    float attackStart_{0.0f};
};

} // namespace abd::synth
