#pragma once

#include <algorithm>

namespace abd::synth
{

/** Corriente mínima que el modelo admite; por debajo no hay umbral que cruzar. */
constexpr double minTimingCurrent = 1.0e-12;

/** Pasos de bisección: el intervalo relativo queda por debajo de 1e-12. */
constexpr int timingSolves = 40;

/**
 * Línea de escalón limitado en banda: corrección cuadrática (polyBLEP) para un
 * suceso que cae en una fracción de muestra. Entrega la muestra anterior, por lo
 * que el escalón entre n-1 y n corrige ambas.
 */
struct OscVcoMinMgBlepLine
{
    double held    = 0.0;
    double pending = 0.0;

    void reset() noexcept
    {
        held    = 0.0;
        pending = 0.0;
    }

    void step(double delta, double frac) noexcept
    {
        const double d = std::min(std::max(1.0 - frac, 0.0), 1.0);
        held += delta * d * d * 0.5;
        pending -= delta * (1.0 - d) * (1.0 - d) * 0.5;
    }

    void impulse(double area, double frac) noexcept
    {
        const double d = std::min(std::max(1.0 - frac, 0.0), 1.0);
        held += area * d;
        pending += area * (1.0 - d);
    }

    double push(double naive) noexcept
    {
        const double out = held;
        held    = naive + pending;
        pending = 0.0;
        return out;
    }
};

} // namespace abd::synth
