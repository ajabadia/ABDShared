#pragma once

#include <algorithm>
#include <cmath>

namespace abd::dsp
{

/** Safe Nyquist ceiling keeping filters and additive oscillators away from 0.5*SR poles. */
inline constexpr float kNyquistMargin = 0.45f;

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
