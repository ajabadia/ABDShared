#pragma once
// MultiWavePolyBlepOsc.h — Simultaneous multi-waveform PolyBLEP VCO generator (Saw, Tri, Rect)
// with phase-wrap fraction reporting for sub-sample hard-sync.
// Pure C++20 header-only (zero JUCE, zero heap allocation, RT-safe).

#include <cmath>

namespace abd::synth
{

[[nodiscard]] inline float polyBlepResidual(float t, float dt) noexcept
{
    if (t < dt)
    {
        const float x = t / dt;
        return x + x - x * x - 1.0f;
    }
    if (t > 1.0f - dt)
    {
        const float x = (t - 1.0f) / dt;
        return x * x + x + x + 1.0f;
    }
    return 0.0f;
}

[[nodiscard]] inline float wrapPhase01(float x) noexcept
{
    return x - std::floor(x);
}

[[nodiscard]] inline float multiWavePolyBlepSample(float& phase, float inc, bool saw, bool tri, bool rect,
                                                   float duty, bool& wrapped, float& wrapFrac) noexcept
{
    float y = 0.0f;
    const float p = phase;
    if (saw)
        y += (1.0f - 2.0f * p) + polyBlepResidual(p, inc);
    if (tri)
        y += 1.25f * (p < 0.5f ? (1.0f - 4.0f * p) : (-3.0f + 4.0f * p));
    if (rect)
        y += 0.85f * ((p < duty ? -1.0f : 1.0f) - polyBlepResidual(p, inc) + polyBlepResidual(wrapPhase01(p - duty), inc));

    phase += inc;
    wrapped = false;
    wrapFrac = 0.0f;
    if (phase >= 1.0f)
    {
        phase -= 1.0f;
        wrapped = true;
        wrapFrac = (inc > 1.0e-8f) ? (phase / inc) : 0.0f;
    }
    return y;
}

} // namespace abd::synth
