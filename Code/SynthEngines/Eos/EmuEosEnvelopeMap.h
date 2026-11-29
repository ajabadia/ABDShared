#pragma once

#include <cstdint>

namespace abd::eos
{
/**
 * @brief Conversiones propias de rates/levels a tiempos en ms (derived, sin medir).
 *
 * Las leyes son reformulaciones de los rangos públicos documentados, no curvas
 * ni coeficientes leídos del hardware. Sin asignación dinámica.
 */
struct EosEnvelopeShape
{
    float t1Ms { 5.0f };
    float t2Ms { 40.0f };
    float t3Ms { 180.0f };
    float t4Ms { 250.0f };
    float l0 { 0.0f };
    float l1 { 1.0f };
    float l2 { 0.8f };
    float l3 { 0.65f };
    float l4 { 0.0f };
};

[[nodiscard]] float eosRateToMs(int rate) noexcept;
[[nodiscard]] float eosDbToGain(float db) noexcept;

/** Env4T4L de amplitud: seis rates y seis niveles normalizados 0..1. */
[[nodiscard]] EosEnvelopeShape mapAmpEnvelope(const std::uint8_t* rates,
                                              const float* levels) noexcept;

/** Envolvente auxiliar derivada: comparte rates, usa niveles propios y `depth` (0..1). */
[[nodiscard]] EosEnvelopeShape mapAuxEnvelope(const std::uint8_t* rates,
                                              float sustain, float depth) noexcept;

} // namespace abd::eos
