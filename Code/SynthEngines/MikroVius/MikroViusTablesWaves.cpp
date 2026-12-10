#include "MikroViusTables.h"
#include "DspCore/DspMath.h"
#include "DspCore/DspSafety.h"
#include "SynthCore/VirusSpectralWavetables.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius
{

namespace
{
constexpr float kTwoPi = 6.2831853071795864769f;
} // namespace

void MikroViusSharedTables::buildSpectralWavetables() noexcept
{
    for (int w = 0; w < kWaveCount; ++w)
    {
        const int id = w + 2;
        const std::int16_t* romWave = abd::synth::VirusSpectralWavetables::rawWave(id);
        std::array<float, 65> ah {};
        std::array<float, 65> bh {};
        constexpr float kInvNorm = 2.0f / (static_cast<float>(kWaveSamples) * 32767.0f);
        for (int h = 1; h <= 64; ++h)
        {
            const float step = kTwoPi * static_cast<float>(h) / static_cast<float>(kWaveSamples);
            float cSum = 0.0f;
            float sSum = 0.0f;
            for (int n = 0; n < kWaveSamples; ++n)
            {
                const float x = static_cast<float>(romWave[n]);
                const float ang = step * static_cast<float>(n);
                cSum += x * abd::dsp::cos(ang);
                sSum += x * abd::dsp::sin(ang);
            }
            ah[static_cast<std::size_t>(h)] = cSum * kInvNorm;
            bh[static_cast<std::size_t>(h)] = sSum * kInvNorm;
        }

        for (int lvl = 0; lvl < kWaveMipLevels; ++lvl)
        {
            const int top = 64 >> lvl;
            for (int i = 0; i <= kWaveSamples; ++i)
            {
                const float t = static_cast<float>(i) / static_cast<float>(kWaveSamples);
                float y = 0.0f;
                for (int h = 1; h <= top; ++h)
                {
                    const float ang = kTwoPi * static_cast<float>(h) * t;
                    y += ah[static_cast<std::size_t>(h)] * abd::dsp::cos(ang)
                       + bh[static_cast<std::size_t>(h)] * abd::dsp::sin(ang);
                }
                waves[static_cast<std::size_t>(w)][static_cast<std::size_t>(lvl)][static_cast<std::size_t>(i)] = y;
            }
        }
    }
}

float MikroViusSharedTables::lookupWave(int waveId, int mipLevel, float phase01) const noexcept
{
    if (waveId < 2 || waveId > 63)
        return abd::dsp::sin(kTwoPi * phase01);
    const int w = waveId - 2;
    const int lvl = std::clamp(mipLevel, 0, kWaveMipLevels - 1);
    const float p = phase01 - std::floor(phase01);
    const float fidx = p * static_cast<float>(kWaveSamples);
    const int i0 = static_cast<int>(fidx) & (kWaveSamples - 1);
    const float frac = fidx - std::floor(fidx);
    const auto& row = waves[static_cast<std::size_t>(w)][static_cast<std::size_t>(lvl)];
    return row[static_cast<std::size_t>(i0)] + frac * (row[static_cast<std::size_t>(i0 + 1)] - row[static_cast<std::size_t>(i0)]);
}

int MikroViusSharedTables::selectMipLevel(float incCyclesPerSample) const noexcept
{
    const float maxHarm = abd::dsp::kNyquistMargin / std::max(incCyclesPerSample, 1e-6f);
    int lvl = 0;
    int top = 64;
    while (lvl < kWaveMipLevels - 1 && static_cast<float>(top) > maxHarm)
    {
        ++lvl;
        top >>= 1;
    }
    return lvl;
}

float MikroViusSharedTables::evalLfoShape(int shape, float phase01, float symmetry01, float shValue) const noexcept
{
    const float p = phase01 - std::floor(phase01);
    const float sym = std::clamp(symmetry01, 0.05f, 0.95f);
    switch (shape)
    {
    case 0: return abd::dsp::sin(kTwoPi * p);
    case 1: return (p < sym) ? (-1.0f + 2.0f * (p / sym)) : (1.0f - 2.0f * ((p - sym) / (1.0f - sym)));
    case 2: return 1.0f - 2.0f * p;
    case 3: return (p < sym) ? 1.0f : -1.0f;
    case 4:
    case 5: return shValue;
    default:
        if (shape >= 6 && shape <= 67)
            return std::clamp(lookupWave(shape - 4, 2, p) * 2.5f, -1.0f, 1.0f);
        return abd::dsp::sin(kTwoPi * p);
    }
}

} // namespace abd::mikrovius
