#pragma once

#include <cstdint>

namespace abd::eos
{
/**
 * @brief Reglas propias de selección y mezcla de zonas EOS (derived, sin medir).
 *
 * No copia curvas ni tablas del hardware: la atenuación por velocidad y el
 * crossfade son leyes propias declaradas en emu_eos_parameter_spec.json.
 * Todo opera sobre POD y punteros prestados: cero heap en el hilo de audio.
 */
enum EosZoneFlag : std::uint8_t
{
    kZoneMute = 0x01,    // convención propia del corte
    kZoneSolo = 0x02,    // convención propia del corte
    kZoneSwitch = 0x04,  // prioridad estricta en vez de crossfade
};

struct EosZoneRule
{
    int lowVel { 1 };
    int highVel { 127 };
    std::uint8_t layer { 0 }; // 0 = primary, 1 = secondary
    std::uint8_t flags { 0 };
    float velToLevel { 0.0f };
    float velToPitchCents { 0.0f };
    float velToCutoff { 0.0f };
};

struct EosZoneMix
{
    int primary { -1 };
    int secondary { -1 };
    float primaryGain { 1.0f };
    float secondaryGain { 0.0f };
};

[[nodiscard]] EosZoneMix selectZoneMix(const EosZoneRule* rules, int count, int velocity) noexcept;
[[nodiscard]] float velocityLevelGain(const EosZoneRule& rule, int velocity) noexcept;
[[nodiscard]] float velocityPitchCents(const EosZoneRule& rule, int velocity) noexcept;
[[nodiscard]] float velocityCutoffStops(const EosZoneRule& rule, int velocity) noexcept;

} // namespace abd::eos
