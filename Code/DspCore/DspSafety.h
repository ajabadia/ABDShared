#pragma once

#include <algorithm>
#include <cmath>

namespace abd::dsp
{

/** Safe Nyquist ceiling keeping filters and additive oscillators away from 0.5*SR poles. */
inline constexpr float kNyquistMargin = 0.45f;

/** Flush sub-denormals to exactly zero (RT-safe, deterministic). */
[[nodiscard]] inline float flushDenorm(float x) noexcept
{
    return (std::fabs(x) < 1.0e-24f) ? 0.0f : x;
}

/** Gentle OTA tanh saturation (Padé 3/3, clamped to +/-3). */
[[nodiscard]] inline float fastTanh(float x) noexcept
{
    const float c = std::clamp(x, -3.0f, 3.0f);
    const float c2 = c * c;
    return c * (27.0f + c2) / (27.0f + 9.0f * c2);
}

/**
 * @brief Validates an incoming audio parameter against NaN/Inf/out-of-range bounds.
 */
template <typename T>
[[nodiscard]] inline T validateAudioParam(T value, T minVal, T maxVal, T fallback) noexcept
{
    if (maxVal < minVal)
        std::swap(minVal, maxVal);
    if (!std::isfinite(value) || value < minVal || value > maxVal)
        return std::clamp(fallback, minVal, maxVal);
    return std::clamp(value, minVal, maxVal);
}

} // namespace abd::dsp
