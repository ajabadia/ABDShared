#pragma once
/**
 * @file ModCurveShaper.h
 * @brief Curvas no lineales C1-continuas y modos de combinación para rutas de ModMatrixT.
 *        Cero JUCE, cero asignaciones, constexpr / noexcept.
 */

#include <cmath>
#include <cstdint>

namespace abd::synth
{

enum class ModCurve : std::uint8_t
{
    Linear = 0,
    Exponential = 1,
    Logarithmic = 2,
    SCurve = 3,
    Rectify = 4,
    UnipolarPos = 5,
    Stepped12 = 6
};

enum class ModCombineMode : std::uint8_t
{
    Additive = 0,
    Multiplicative = 1,
    Replace = 2,
    ExponentialOctaves = 3
};

[[nodiscard]] constexpr float applyModCurve(float x, ModCurve curve) noexcept
{
    switch (curve)
    {
        case ModCurve::Linear:
            return x;
        case ModCurve::Exponential:
            return x * (x < 0.0f ? -x : x); // x * |x|, C1-continua en 0
        case ModCurve::Logarithmic:
        {
            const float clamped = x < -1.0f ? -1.0f : (x > 1.0f ? 1.0f : x);
            const float ax = clamped < 0.0f ? -clamped : clamped;
            const float shaped = 2.0f * ax - ax * ax; // convexa C1 en [0, 1]
            return clamped < 0.0f ? -shaped : shaped;
        }
        case ModCurve::SCurve:
        {
            const float c = x < -1.0f ? -1.0f : (x > 1.0f ? 1.0f : x);
            return c * (1.5f - 0.5f * c * c); // Hermite suave en [-1, 1]
        }
        case ModCurve::Rectify:
            return x < 0.0f ? -x : x;
        case ModCurve::UnipolarPos:
            return x > 0.0f ? x : 0.0f;
        case ModCurve::Stepped12:
        {
            const float scaled = x * 12.0f;
            const int rounded = static_cast<int>(scaled >= 0.0f ? (scaled + 0.5f) : (scaled - 0.5f));
            return static_cast<float>(rounded) / 12.0f;
        }
    }
    return x;
}

} // namespace abd::synth
