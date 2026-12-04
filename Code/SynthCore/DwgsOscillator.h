/*
  ==============================================================================

    DwgsOscillator.h
    Reproductor de ondas DWGS de ciclo unico (64 ondas del Korg DW-8000 /
    MS2000). Promovido desde ABDMS2000 con los datos de hardware intactos:
    float-only, sin heap, C++17-compatible.

  ==============================================================================
*/

#pragma once

#include <cstddef>
#include <cstdint>

namespace abd::synth
{

/**
 * @brief Banco de 64 ondas DWGS con interpolacion lineal de fase.
 *
 * Las tablas son las 64 formas de onda raiz extraidas del hardware. La lectura
 * interpola dentro de la longitud real de cada onda y normaliza a [-1, +1], sin
 * resamplear a una rejilla fija: asi se conserva el caracter de cada tabla.
 */
class DwgsOscillator
{
public:
    static constexpr std::size_t kNumWaves = 64;

    DwgsOscillator() = default;

    void prepare(double sampleRate) noexcept;
    void reset(float initialPhase = 0.0f) noexcept;

    void setFrequency(float frequencyHz) noexcept;
    void setWaveIndex(int index) noexcept;

    /** Nombre LCD de la onda (nunca nullptr). */
    [[nodiscard]] static const char* waveName(int index) noexcept;

    /** Siguiente muestra normalizada a [-1, +1]. */
    float processSample() noexcept;

private:
    double sampleRate_{44100.0};
    float frequency_{440.0f};
    double phase_{0.0};
    double phaseIncrement_{0.0};
    int waveIndex_{0};
};

} // namespace abd::synth
