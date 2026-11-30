#include "TrDrumsRomSampleLoader.h"
#include "TrDrumsRomSamples.h"

#include <algorithm>
#include <cstdint>

namespace abd::trdrums
{
namespace
{
[[nodiscard]] std::int16_t sampleAt(std::size_t byteOffset, std::size_t frame) noexcept
{
    const auto* p = reinterpret_cast<const unsigned char*>(romdata::kSamples)
        + byteOffset + frame * 2u;
    const std::uint16_t u = static_cast<std::uint16_t>(p[0])
        | static_cast<std::uint16_t>(static_cast<std::uint16_t>(p[1]) << 8);
    return static_cast<std::int16_t>(u);
}
} // namespace

void loadTrDrumsRomSample(int model, int pad, float* dst, int maxFrames, double sampleRate) noexcept
{
    if (dst == nullptr || maxFrames <= 0) return;
    for (const auto& r : romdata::kRegions)
    {
        if (r.model != static_cast<std::uint8_t>(model) || r.pad != static_cast<std::uint8_t>(pad)) continue;
        const double sr = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        const int sourceFrames = static_cast<int>(r.frames);
        const int frames = std::min(maxFrames,
            static_cast<int>(sourceFrames * sr / 44100.0 + 0.5));
        for (int i = 0; i < frames; ++i)
        {
            const double pos = static_cast<double>(i) * 44100.0 / sr;
            const auto lo = static_cast<std::size_t>(pos);
            const float frac = static_cast<float>(pos - static_cast<double>(lo));
            const float a = static_cast<float>(sampleAt(r.offset, lo)) / 32768.0f;
            const std::size_t hi = std::min<std::size_t>(lo + 1u,
                static_cast<std::size_t>(sourceFrames - 1));
            const float b = static_cast<float>(sampleAt(r.offset, hi)) / 32768.0f;
            dst[i] = a + (b - a) * frac;
        }
        for (int i = frames; i < maxFrames; ++i) dst[i] = 0.0f;
        return;
    }
    for (int i = 0; i < maxFrames; ++i) dst[i] = 0.0f;
}
} // namespace abd::trdrums
