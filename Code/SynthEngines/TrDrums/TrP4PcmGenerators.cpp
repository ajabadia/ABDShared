#include "TrP4PcmGenerators.h"
#include "TrDigitalPcmBanks.h"

#include <algorithm>
#include <cmath>

namespace abd::trdrums
{
namespace
{
constexpr float kHalfScale = 2048.0f; // 12 bits con signo: 2^11 pasos por lado.
struct Spec final
{
    float f0;
    float sweep;
    float decay;
    float noise;
    float ring;
};

// Perfiles sintetizados a mano; no son lecturas de ROM (measured=false).
constexpr Spec kSp12[16] = {
    { 118.0f, -72.0f, 20.0f, 0.04f, 0.25f }, { 152.0f, -90.0f, 26.0f, 0.05f, 0.20f },
    { 196.0f, -22.0f, 27.0f, 0.55f, 0.10f }, { 246.0f, -30.0f, 32.0f, 0.60f, 0.10f },
    { 104.0f, -26.0f, 13.0f, 0.03f, 0.30f }, { 142.0f, -32.0f, 14.0f, 0.04f, 0.28f },
    { 188.0f, -38.0f, 16.0f, 0.05f, 0.26f }, { 1320.0f, -60.0f, 58.0f, 0.18f, 0.60f },
    { 560.0f, 0.0f, 22.0f, 0.05f, 0.80f }, { 820.0f, 0.0f, 24.0f, 0.06f, 0.82f },
    { 3100.0f, 0.0f, 47.0f, 1.00f, 0.00f }, { 6800.0f, 0.0f, 64.0f, 1.00f, 0.00f },
    { 6200.0f, 0.0f, 9.0f, 1.00f, 0.00f }, { 3900.0f, 0.0f, 4.0f, 0.90f, 0.12f },
    { 7100.0f, 0.0f, 7.0f, 0.80f, 0.08f }, { 2500.0f, 0.0f, 38.0f, 0.25f, 0.35f },
};
constexpr Spec kDmx[16] = {
    { 128.0f, -88.0f, 23.0f, 0.07f, 0.30f }, { 170.0f, -104.0f, 29.0f, 0.08f, 0.26f },
    { 214.0f, -30.0f, 25.0f, 0.68f, 0.14f }, { 270.0f, -38.0f, 30.0f, 0.72f, 0.12f },
    { 112.0f, -28.0f, 12.0f, 0.05f, 0.34f }, { 154.0f, -34.0f, 13.0f, 0.06f, 0.32f },
    { 202.0f, -42.0f, 15.0f, 0.07f, 0.30f }, { 1450.0f, -80.0f, 62.0f, 0.22f, 0.66f },
    { 610.0f, 0.0f, 19.0f, 0.07f, 0.86f }, { 910.0f, 0.0f, 21.0f, 0.08f, 0.88f },
    { 3300.0f, 0.0f, 42.0f, 1.00f, 0.00f }, { 7200.0f, 0.0f, 70.0f, 1.00f, 0.00f },
    { 6500.0f, 0.0f, 8.0f, 1.00f, 0.00f }, { 4200.0f, 0.0f, 3.6f, 0.94f, 0.14f },
    { 7600.0f, 0.0f, 6.0f, 0.84f, 0.10f }, { 2750.0f, 0.0f, 34.0f, 0.30f, 0.38f },
};
constexpr Spec kRz1[16] = {
    { 108.0f, -66.0f, 17.0f, 0.10f, 0.18f }, { 140.0f, -82.0f, 21.0f, 0.12f, 0.16f },
    { 186.0f, -28.0f, 24.0f, 0.62f, 0.08f }, { 232.0f, -36.0f, 28.0f, 0.66f, 0.08f },
    { 98.0f, -24.0f, 11.0f, 0.07f, 0.22f }, { 134.0f, -30.0f, 12.0f, 0.08f, 0.20f },
    { 178.0f, -36.0f, 14.0f, 0.09f, 0.20f }, { 1180.0f, -70.0f, 52.0f, 0.26f, 0.52f },
    { 520.0f, 0.0f, 18.0f, 0.10f, 0.74f }, { 780.0f, 0.0f, 20.0f, 0.11f, 0.76f },
    { 2900.0f, 0.0f, 40.0f, 1.00f, 0.00f }, { 6400.0f, 0.0f, 58.0f, 1.00f, 0.00f },
    { 6000.0f, 0.0f, 7.0f, 1.00f, 0.00f }, { 3600.0f, 0.0f, 3.2f, 0.92f, 0.16f },
    { 6900.0f, 0.0f, 5.0f, 0.86f, 0.12f }, { 2300.0f, 0.0f, 30.0f, 0.34f, 0.30f },
};

template <int Kind>
void fill(float* dst, double sr, const Spec& s, std::uint32_t seed) noexcept
{
    if (dst == nullptr) return;
    Xorshift32 rng(seed);
    const double rate = (sr > 1000.0) ? sr : 44100.0;
    float phase = 0.0f;
    float prevNoise = 0.0f;
    for (int i = 0; i < TrDigitalPcmBanks::kMaxFrames; ++i)
    {
        const float t = static_cast<float>(i) / static_cast<float>(rate);
        const float n = rng.nextFloat();
        const float hp = n - prevNoise;
        phase += static_cast<float>(2.0 * kPi * (s.f0 + s.sweep * t) / rate);
        const float body = std::sin(phase);

        float v = 0.0f;
        if constexpr (Kind == 0) { // SP-12: corto, seco, con cuerpo sinusoidal.
            v = body * (1.0f - 0.35f * s.noise) + hp * s.noise;
            v += std::sin(phase * 2.0f) * s.ring * 0.22f;
        } else if constexpr (Kind == 1) { // DMX: filo cuadrado y ruido alto.
            const float sq = body >= 0.0f ? 1.0f : -1.0f;
            v = (body * 0.55f + sq * 0.45f) * (1.0f - 0.5f * s.noise) + hp * s.noise;
            v += std::sin(phase * 3.0f) * s.ring * 0.24f;
        } else { // RZ-1: caida rapida y anillo metalico.
            v = body * (1.0f - 0.4f * s.noise) + hp * s.noise;
            v += (std::sin(phase * 2.01f) + std::sin(phase * 2.79f)) * s.ring * 0.18f;
        }
        const float dither = (n - rng.nextFloat()) * 0.5f;
        dst[i] = quantizeP4TwelveBit(v * std::exp(-t * s.decay), dither);
        prevNoise = n;
    }
}
} // namespace

float quantizeP4TwelveBit(float x, float ditherLsb) noexcept
{
    const float y = std::clamp(x, -1.0f, 1.0f) * kHalfScale;
    const float q = std::floor(y + 0.5f + std::clamp(ditherLsb, -0.5f, 0.5f));
    return std::clamp(q / kHalfScale, -1.0f, 1.0f);
}

void generateSp12Pad(float* dst, int pad, double sr) noexcept
{
    const int p = std::clamp(pad, 0, 15);
    fill<0>(dst, sr, kSp12[p], 0x51251212u + static_cast<std::uint32_t>(p) * 0x9E3779B9u);
}

void generateDmxPad(float* dst, int pad, double sr) noexcept
{
    const int p = std::clamp(pad, 0, 15);
    fill<1>(dst, sr, kDmx[p], 0xD4D4D4D4u + static_cast<std::uint32_t>(p) * 0x9E3779B9u);
}

void generateRz1Pad(float* dst, int pad, double sr) noexcept
{
    const int p = std::clamp(pad, 0, 15);
    fill<2>(dst, sr, kRz1[p], 0x2E1E2E1Eu + static_cast<std::uint32_t>(p) * 0x9E3779B9u);
}
} // namespace abd::trdrums
