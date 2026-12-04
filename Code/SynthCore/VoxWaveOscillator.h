/*
  ==============================================================================

    VoxWaveOscillator.h
    Oscilador vocal de formantes (modelo Korg MS2000 "VoxWave").
    Promovido desde ABDMS2000 y desacoplado de JUCE y de utilidades privadas:
    float-only, sin heap, C++17-compatible.

  ==============================================================================
*/

#pragma once

namespace abd::synth
{

/**
 * @brief Oscilador vocal con ventana parabolica y camara resonante de 2 polos.
 *
 * Un tren de pulsos con ventana de bordes suavizados excita una camara resonante
 * que sigue la afinacion del oscilador. Los controles `vowel` (A-E-I-O-U) y
 * `formantShift` desplazan la frecuencia de la camara, que es lo que produce la
 * sensacion de vocal.
 */
class VoxWaveOscillator
{
public:
    VoxWaveOscillator() = default;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    /** Frecuencia base en Hz (normalmente la nota MIDI convertida). */
    void setFrequency(float freqHz) noexcept;

    /** Morph de vocal: 0 = A, 0.25 = E, 0.5 = I, 0.75 = O, 1 = U. */
    void setVowel(float vowel0to1) noexcept;

    /** Desplazamiento de formante sumado al morph (0..1). */
    void setFormantShift(float shift0to1) noexcept;

    /** Siguiente muestra, ya limitada a [-1, +1]. */
    float processSample() noexcept;

private:
    static float clamp01(float value) noexcept
    {
        return value < 0.0f ? 0.0f : (value > 1.0f ? 1.0f : value);
    }

    double sampleRate_{44100.0};
    float frequency_{440.0f};
    float phase_{0.0f};
    float phaseIncrement_{0.01f};
    float vowel_{0.0f};
    float formantShift_{0.0f};
    float chamber1_{0.0f};
    float chamber2_{0.0f};
};

} // namespace abd::synth
