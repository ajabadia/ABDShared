/*
  ==============================================================================

    TapeSignalRestorer.h
    Utilidades de restauracion para grabaciones FSK de cinta (Juno-60/106).
    Promovido desde ABDJUNiO601 y desacoplado de JUCE: trabaja sobre float*.

  ==============================================================================
*/

#pragma once

#include <algorithm>
#include <cmath>
#include <cstddef>

namespace abd::tape
{

struct RestorationParams
{
    bool enableHighPass{true};
    bool enableExpansion{false};
    float expansionGamma{0.5f};
    bool enableBandpass{false};
    float centerFreqSpace{1360.0f};
    float centerFreqMark{2380.0f};
    float bandwidth{150.0f};
};

/**
 * @brief Limpieza de senal previa a la demodulacion (DC, nivel, bandpass).
 *
 * Todo el procesado es en sitio sobre un buffer mono y no reserva memoria: el
 * consumidor aporta el buffer de trabajo para el filtrado.
 */
class TapeSignalRestorer
{
public:
    /**
     * @param samples Buffer mono a restaurar.
     * @param numSamples Numero de muestras.
     * @param sampleRate Frecuencia de muestreo del buffer.
     * @param params Ajustes de restauracion.
     * @param scratch Buffer auxiliar de al menos numSamples (puede ser nullptr si
     *                no se pide bandpass).
     */
    static void process(float* samples, std::size_t numSamples, double sampleRate,
                        const RestorationParams& params, float* scratch) noexcept
    {
        if (samples == nullptr || numSamples == 0)
            return;

        if (params.enableHighPass)
        {
            constexpr float kAlpha = 0.9943f;
            float previousOut = 0.0f;
            float previousIn = 0.0f;
            for (std::size_t i = 0; i < numSamples; ++i)
            {
                const float x = samples[i];
                const float y = kAlpha * (previousOut + x - previousIn);
                samples[i] = y;
                previousOut = y;
                previousIn = x;
            }
        }

        const float peak = magnitude(samples, numSamples);
        if (peak > 0.0001f)
            applyGain(samples, numSamples, 1.0f / peak);

        if (params.enableExpansion)
        {
            const float gamma = (params.expansionGamma > 0.0f) ? params.expansionGamma : 1.0f;
            for (std::size_t i = 0; i < numSamples; ++i)
            {
                const float value = samples[i];
                const float sign = (value >= 0.0f) ? 1.0f : -1.0f;
                samples[i] = sign * std::pow(std::fabs(value), gamma);
            }
        }

        if (params.enableBandpass && scratch != nullptr)
            applyDualBandpass(samples, numSamples, sampleRate, params, scratch);
    }

private:
    static float magnitude(const float* samples, std::size_t numSamples) noexcept
    {
        float peak = 0.0f;
        for (std::size_t i = 0; i < numSamples; ++i)
            peak = std::max(peak, std::fabs(samples[i]));
        return peak;
    }

    static void applyGain(float* samples, std::size_t numSamples, float gain) noexcept
    {
        for (std::size_t i = 0; i < numSamples; ++i)
            samples[i] *= gain;
    }

    static void applyBandpass(const float* source, float* destination, std::size_t numSamples,
                              double sampleRate, float centerHz, float bandwidthHz) noexcept
    {
        constexpr double kPi = 3.14159265358979323846;
        const double rate = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        const double omega = 2.0 * kPi * static_cast<double>(centerHz) / rate;
        const double q = static_cast<double>(centerHz) / std::max(1.0, static_cast<double>(bandwidthHz));
        const double alpha = std::sin(omega) / (2.0 * std::max(0.1, q));

        const double a0 = 1.0 + alpha;
        const double b0 = alpha / a0;
        const double b2 = -alpha / a0;
        const double a1 = (-2.0 * std::cos(omega)) / a0;
        const double a2 = (1.0 - alpha) / a0;

        double x1 = 0.0;
        double x2 = 0.0;
        double y1 = 0.0;
        double y2 = 0.0;
        for (std::size_t i = 0; i < numSamples; ++i)
        {
            const double x = static_cast<double>(source[i]);
            const double y = b0 * x + b2 * x2 - a1 * y1 - a2 * y2;
            x2 = x1;
            x1 = x;
            y2 = y1;
            y1 = y;
            destination[i] += static_cast<float>(y);
        }
    }

    static void applyDualBandpass(float* samples, std::size_t numSamples, double sampleRate,
                                  const RestorationParams& params, float* scratch) noexcept
    {
        std::fill(scratch, scratch + numSamples, 0.0f);
        applyBandpass(samples, scratch, numSamples, sampleRate, params.centerFreqSpace, params.bandwidth);
        applyBandpass(samples, scratch, numSamples, sampleRate, params.centerFreqMark, params.bandwidth);

        const float peak = magnitude(scratch, numSamples);
        const float gain = (peak > 0.0001f) ? (1.0f / peak) : 0.0f;
        for (std::size_t i = 0; i < numSamples; ++i)
            samples[i] = scratch[i] * gain;
    }
};

} // namespace abd::tape
