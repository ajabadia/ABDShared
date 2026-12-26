#pragma once
// Sys1mCurves.h — Empirically calibrated DSP helpers for Roland SYSTEM-1m (96 kHz measurements).
// Pure C++20 header-only using deterministic abd::dsp::DspMath (0% JUCE, WASM-safe).

#include <DspCore/DspMath.h>
#include <DspCore/DspSafety.h>

#include <algorithm>
#include <array>
#include <cmath>

namespace abd::sys1m::dsp
{

inline constexpr float kPi = 3.14159265358979323846f;
inline constexpr float kTwoPi = 2.0f * kPi;

// Square PWM duty cycle vs Color (0..1): measured 50.34% @ CC0 -> 96.19% @ CC127.
[[nodiscard]] inline float pulseDutyFromColor(float color01) noexcept
{
    return std::clamp(0.5034f + 0.4585f * std::clamp(color01, 0.0f, 1.0f), 0.50f, 0.965f);
}

// SuperSaw/SuperSquare/SuperTri detune spread: reaches ~120 cents total spread at Color=100%.
[[nodiscard]] inline float superDetuneCents(float color01) noexcept
{
    const float u = std::clamp(color01, 0.0f, 1.0f);
    return 120.0f * (0.28f * u + 0.72f * u * u);
}

[[nodiscard]] inline float rangeOctaveMultiplier(int rangeIdx0_5) noexcept
{
    static constexpr std::array<float, 6> kMult{ 0.125f, 0.25f, 0.5f, 1.0f, 2.0f, 4.0f };
    return kMult[static_cast<std::size_t>(std::clamp(rangeIdx0_5, 0, 5))];
}

// Calibrated to measured mix_osc1 (-62.11 dB @ 0 -> -16.52 dB @ 127)
[[nodiscard]] inline float mixerLinearGain(float u01) noexcept
{
    const float u = std::clamp(u01, 0.0f, 1.0f);
    if (u <= 0.003f) return 0.0f;
    const float db = -45.5f * (1.0f - abd::dsp::pow(u, 0.45f));
    return abd::dsp::exp2(db / 6.0205999f);
}

// Quantizes physical LFO rate (Hz) to 12 musical beat divisions when tempoSync is active.
[[nodiscard]] inline float tempoSyncLfoHz(float rateHz, float tempoBpm) noexcept
{
    static constexpr std::array<float, 12> kBeatsPerCycle{
        16.0f, 8.0f, 4.0f, 2.0f, 1.3333334f, 1.0f, 0.6666667f, 0.5f, 0.33333334f, 0.25f, 0.16666667f, 0.125f
    };
    const float bpm = std::clamp(tempoBpm, 20.0f, 300.0f);
    const float norm = std::clamp((abd::dsp::log2(std::clamp(rateHz, 0.05f, 29.0f) / 0.05f)) / 9.18f, 0.0f, 1.0f);
    const std::size_t idx = static_cast<std::size_t>(std::lround(norm * static_cast<float>(kBeatsPerCycle.size() - 1u)));
    const float cycleSec = kBeatsPerCycle[idx] * (60.0f / bpm);
    return std::clamp(1.0f / std::max(0.01f, cycleSec), 0.05f, 196.0f);
}

// Quantizes physical Delay time (ms) to 8 musical subdivisions when tempoSync is active.
[[nodiscard]] inline float tempoSyncDelaySec(float delayMs, float tempoBpm) noexcept
{
    static constexpr std::array<float, 8> kBeats{
        0.125f, 0.16666667f, 0.25f, 0.33333334f, 0.375f, 0.5f, 0.75f, 1.0f
    };
    const float bpm = std::clamp(tempoBpm, 20.0f, 300.0f);
    const float norm = std::clamp((delayMs - 15.0f) / 785.0f, 0.0f, 1.0f);
    const std::size_t idx = static_cast<std::size_t>(std::lround(norm * static_cast<float>(kBeats.size() - 1u)));
    return std::clamp(kBeats[idx] * (60.0f / bpm), 0.015f, 0.800f);
}

} // namespace abd::sys1m::dsp
