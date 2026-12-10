#pragma once

#include <array>
#include <cmath>
#include <cstdint>

namespace abd::synth
{

/**
 * @brief Authentic 64 band-limited spectral wavetables extracted from the
 * Access Virus C (OS 6.6) DSP56362 ROM image (Y:0x20000 table, DFT-normalized
 * to 256-sample int16 frames). Index 0 is sine, 1 is triangle, 2..63 are spectral waves.
 */
struct VirusSpectralWavetables
{
    static constexpr int kWaveCount = 64;
    static constexpr int kSamples = 256;

    static const std::array<std::array<std::int16_t, kSamples>, kWaveCount>& allWaves() noexcept;

    [[nodiscard]] static const std::int16_t* rawWave(int waveIndex) noexcept
    {
        const int idx = (waveIndex < 0) ? 0 : ((waveIndex >= kWaveCount) ? (kWaveCount - 1) : waveIndex);
        return allWaves()[static_cast<std::size_t>(idx)].data();
    }

    [[nodiscard]] static float sampleLinear(int waveIndex, float phase01) noexcept
    {
        const std::int16_t* tbl = rawWave(waveIndex);
        float p = phase01 - std::floor(phase01);
        if (p < 0.0f)
            p += 1.0f;
        const float pos = p * static_cast<float>(kSamples);
        const int i0 = static_cast<int>(pos) & (kSamples - 1);
        const int i1 = (i0 + 1) & (kSamples - 1);
        const float frac = pos - static_cast<float>(static_cast<int>(pos));
        constexpr float kInv = 1.0f / 32767.0f;
        const float y0 = static_cast<float>(tbl[i0]) * kInv;
        const float y1 = static_cast<float>(tbl[i1]) * kInv;
        return y0 + frac * (y1 - y0);
    }
};

} // namespace abd::synth
