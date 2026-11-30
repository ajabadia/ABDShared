#pragma once

// P4 (SP-12 / DMX / RZ-1) PCM sintetizado propio.
// La ley de 12 bits es derivada y NO medida: measured=false.
// Ningun coeficiente, tabla, curva o muestra procede de una ROM; las ROM del
// corpus se usan solo como oraculo de escucha fuera del repositorio.

namespace abd::trdrums
{
// Cuantizacion simetrica de 12 bits (2^11 pasos por lado) con redondeo a
// 0.5 LSB y dither triangular opcional, en LSB. Formula propia, no calibrada.
[[nodiscard]] float quantizeP4TwelveBit(float x, float ditherLsb = 0.0f) noexcept;

// Cada funcion rellena 16 pads de kMaxFrames muestras con PCM sintetizado.
void generateSp12Pad(float* dst, int pad, double sampleRate) noexcept;
void generateDmxPad(float* dst, int pad, double sampleRate) noexcept;
void generateRz1Pad(float* dst, int pad, double sampleRate) noexcept;
} // namespace abd::trdrums
