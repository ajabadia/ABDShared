#include "RolandS7xxCore.h"

namespace abd::synth::roland_s7xx
{

float Env4T4L::step(float dt, float l2, float t2Sec, float l3, float t3Sec) noexcept
{
    if (stage == Stage::Idle) return 0.0f;
    if (stage == Stage::Sustain) return level;

    phase += dt / durSec;
    if (phase < 1.0f)
    {
        level = startLevel + (targetLevel - startLevel) * phase;
        return level;
    }

    level = targetLevel;
    phase = 0.0f;
    switch (stage)
    {
        case Stage::T1:
            stage = Stage::T2;
            startLevel = level;
            targetLevel = l2;
            durSec = std::max(0.001f, t2Sec);
            break;
        case Stage::T2:
            stage = Stage::T3;
            startLevel = level;
            targetLevel = l3;
            durSec = std::max(0.001f, t3Sec);
            break;
        case Stage::T3:
            stage = Stage::Sustain;
            break;
        case Stage::T4:
            stage = Stage::Idle;
            level = 0.0f;
            break;
        default:
            break;
    }
    return level;
}

int paramIndex(std::string_view key) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        if (key == kParamInfo[i].key)
            return i;
    return -1;
}

void fillDefaultParams(std::array<float, kParamCount>& out) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        out[static_cast<std::size_t>(i)] = kParamInfo[i].def;
}

} // namespace abd::synth::roland_s7xx
