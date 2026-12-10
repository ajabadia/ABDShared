#pragma once

#include "MikroViusPatch.h"

#include <cstddef>
#include <cstdint>
#include <vector>

namespace abd::mikrovius
{

// Access Virus A/B/C SysEx single patch frame:
// F0 00 20 33 01 <dev> 10 <bank> <prog> <256 data bytes> <checksum> F7 = 267 bytes.
inline constexpr std::size_t kVirusSysExSingleSize = 267;
inline constexpr std::size_t kVirusSysExHeaderSize = 9;
inline constexpr std::size_t kInfeKtPanelFormSize = 265; // 256 + 8 shimmer + 1 w_glide

[[nodiscard]] std::uint8_t computeVirusChecksum(const std::uint8_t* msg, std::size_t len) noexcept;

bool parseSysExSingle(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch, bool verifyChecksum = false) noexcept;

std::size_t parseSysExBank(const std::uint8_t* data, std::size_t len, std::vector<MikroViusPatch>& outPatches, bool verifyChecksum = false);

std::vector<std::uint8_t> serializeSysExSingle(const MikroViusPatch& patch,
                                               std::uint8_t deviceId = 0x10,
                                               std::uint8_t bank = 0x00,
                                               std::uint8_t program = 0x00);

bool loadRaw256(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch) noexcept;

bool loadPanelForm(const std::uint8_t* data, std::size_t len, MikroViusPatch& outPatch) noexcept;

} // namespace abd::mikrovius
