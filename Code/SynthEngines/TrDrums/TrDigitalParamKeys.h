#pragma once

#include <string_view>

// Lectores de claves de parametros del motor TR Digital. Helpers inline para
// mantener TrDigitalSoundEngine.cpp por debajo del limite de 300 lineas.
namespace abd::engines::trdigital_detail
{
[[nodiscard]] inline bool parsePadDigits(std::string_view digits, int& pad) noexcept
{
    if (digits.empty() || digits.size() > 2) return false;
    int v = 0;
    for (const char c : digits) { if (c < '0' || c > '9') return false; v = v * 10 + (c - '0'); }
    if (v >= 16) return false;
    pad = v;
    return true;
}

[[nodiscard]] inline bool padLevelKey(std::string_view key, int& pad) noexcept
{
    if (key.starts_with("padLevel")) return parsePadDigits(key.substr(8), pad);
    if (key.starts_with("padVol")) return parsePadDigits(key.substr(6), pad);
    if (key.starts_with("pad") && key.ends_with(".level")) return parsePadDigits(key.substr(3, key.size() - 9), pad);
    if (key.starts_with("pad") && key.ends_with(".vol")) return parsePadDigits(key.substr(3, key.size() - 7), pad);
    if (key.starts_with("p") && key.ends_with(".level")) return parsePadDigits(key.substr(1, key.size() - 7), pad);
    return false;
}

[[nodiscard]] inline bool padTuneKey(std::string_view key, int& pad) noexcept
{
    if (key.starts_with("padTune")) return parsePadDigits(key.substr(7), pad);
    if (key.starts_with("pad") && key.ends_with(".tune")) return parsePadDigits(key.substr(3, key.size() - 8), pad);
    return false;
}

[[nodiscard]] inline bool groupLevelKey(std::string_view key, int& grp) noexcept
{
    std::string_view digits;
    if (key.starts_with("groupVol")) digits = key.substr(8);
    else if (key.starts_with("groupLevel")) digits = key.substr(10);
    else if (key.starts_with("grp") && key.ends_with(".level")) digits = key.substr(3, key.size() - 9);
    else return false;
    if (digits.empty() || digits.size() > 1 || digits[0] < '0' || digits[0] > '7') return false;
    grp = digits[0] - '0';
    return true;
}
} // namespace abd::engines::trdigital_detail
