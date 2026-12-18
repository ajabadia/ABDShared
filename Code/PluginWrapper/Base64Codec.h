#pragma once
// Base64Codec.h — Compact Base64 encode/decode helper (header-only, zero JUCE, RT-safe).
// Generic utility for any synth needing SysEx RPC payloads or binary-in-JSON transport.
// Strictly < 300 lines.

#include <cstdint>
#include <string>
#include <string_view>
#include <vector>

namespace abd::plugin
{

[[nodiscard]] inline std::string base64Encode(const std::uint8_t* data, std::size_t len) noexcept
{
    static constexpr char kTbl[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    out.reserve(((len + 2) / 3) * 4);
    for (std::size_t i = 0; i < len; i += 3)
    {
        const std::uint32_t b0 = data[i];
        const std::uint32_t b1 = (i + 1 < len) ? data[i + 1] : 0u;
        const std::uint32_t b2 = (i + 2 < len) ? data[i + 2] : 0u;
        const std::uint32_t triple = (b0 << 16) | (b1 << 8) | b2;
        out.push_back(kTbl[(triple >> 18) & 0x3Fu]);
        out.push_back(kTbl[(triple >> 12) & 0x3Fu]);
        out.push_back((i + 1 < len) ? kTbl[(triple >> 6) & 0x3Fu] : '=');
        out.push_back((i + 2 < len) ? kTbl[triple & 0x3Fu] : '=');
    }
    return out;
}

[[nodiscard]] inline std::vector<std::uint8_t> base64Decode(std::string_view input) noexcept
{
    static constexpr int kInv[256] = {
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,62,-1,-1,-1,63,52,53,54,55,56,57,58,59,60,61,-1,-1,-1,-1,-1,-1,
        -1, 0, 1, 2, 3, 4, 5, 6, 7, 8, 9,10,11,12,13,14,15,16,17,18,19,20,21,22,23,24,25,-1,-1,-1,-1,-1,
        -1,26,27,28,29,30,31,32,33,34,35,36,37,38,39,40,41,42,43,44,45,46,47,48,49,50,51,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,
        -1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1,-1
    };
    std::vector<std::uint8_t> out;
    out.reserve((input.size() * 3) / 4);
    std::uint32_t val = 0;
    int bits = -8;
    for (unsigned char c : input)
    {
        if (c == '=') break;
        const int d = kInv[c];
        if (d < 0) continue;
        val = (val << 6) + static_cast<std::uint32_t>(d);
        bits += 6;
        if (bits >= 0)
        {
            out.push_back(static_cast<std::uint8_t>((val >> bits) & 0xFFu));
            bits -= 8;
        }
    }
    return out;
}

} // namespace abd::plugin
