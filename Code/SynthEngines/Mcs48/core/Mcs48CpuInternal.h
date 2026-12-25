// Mcs48CpuInternal.h - Constantes y utilidades compartidas por el core MCS-48.
//
// El nucleo esta repartido en varias unidades (estado, despacho y familias de
// opcodes) para que cada fichero quede corto. Estas constantes son comunes.

#pragma once

#include <cstdint>
#include <cstdio>
#include <string>

namespace bdmcs48::core::detail {

constexpr std::uint8_t kRegisterBank0 = 0x00;
constexpr std::uint8_t kRegisterBank1 = 0x18;
constexpr std::uint8_t kStackBase = 0x08;
constexpr std::uint8_t kStackLevels = 8;
constexpr std::uint16_t kAddressMask = 0x0fff;
constexpr std::uint16_t kSequentialMask = 0x07ff;
constexpr std::uint16_t kBankBit = 0x0800;
constexpr std::uint16_t kPageMask = 0x0f00;

inline std::string toHex(std::uint8_t value) {
    char buffer[8];
    std::snprintf(buffer, sizeof(buffer), "0x%02X", value);
    return std::string(buffer);
}

} // namespace bdmcs48::core::detail
