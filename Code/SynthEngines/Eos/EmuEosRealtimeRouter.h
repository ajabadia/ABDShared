#pragma once

#include <cstddef>

namespace abd::eos
{
/**
 * @brief Destinos en tiempo real del corte EOS (derived, sin medir).
 *
 * Los identificadores son los publicados por getControlInputDescriptors().
 * El vector llega indexado por id; el slot 0 se ignora. No se interpretan ids
 * no declarados y no se asigna significado a posiciones ausentes. Sin heap.
 */
enum EosRealtimeDestination : std::size_t
{
    kRtCutoff = 1,
    kRtResonance = 2,
    kRtAmpAttack = 3,
    kRtVoiceLevel = 4,
    kRtFinePitch = 5,
    kRtPan = 6,
    kRtLfoDepth = 7,
};

struct EosRealtimeMod
{
    float cutoffStops { 0.0f };
    float resonance { 0.0f };
    float attackScale { 1.0f };
    float levelGain { 1.0f };
    float fineCents { 0.0f };
    float pan50 { 0.0f };
    float lfoDepthScale { 1.0f };
};

[[nodiscard]] EosRealtimeMod routeEosRealtimeInputs(const float* valuesById,
                                                    std::size_t count) noexcept;

} // namespace abd::eos
