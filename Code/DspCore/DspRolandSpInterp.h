/*
  DspRolandSpInterp.h — Interpolador windowed-sinc de 128 fases (4 taps) del
  chip Roland MB87423A (SP-IP: S-770, S-750, S-760, SP-700, DJ-70).

  Clean-room: formula de kernel medida en un Roland S-760 real
  (h(x) = sinc(x/2) * (0.4668 + 0.4832*cos(pi*x/2) + 0.05*cos(pi*x)), |x| < 2),
  tres pesos en punto fijo sobre las diferencias respecto a s0:
    weight[j][p] = floor(8191 * a[j + 1] / (a0 + a1 + a2 + a3)), t = (p + 1) / 128.
  Header-only, 0 heap, RT-safe.
*/
#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace abd::dsp
{

class RolandSpInterp
{
public:
    static constexpr int kPhases = 128;
    static constexpr float kInvWeightScale = 1.0f / 8191.0f;

    struct Table
    {
        std::array<std::array<std::int16_t, kPhases>, 3> weight {};

        Table() noexcept
        {
            constexpr double kPi = 3.14159265358979323846;
            auto h = [](double x) noexcept -> double {
                x = std::fabs(x);
                if (x >= 2.0) return 0.0;
                const double u = kPi * x * 0.5;
                const double sinc = (x == 0.0) ? 1.0 : std::sin(u) / u;
                return sinc * (0.4668 + 0.4832 * std::cos(u) + 0.05 * std::cos(kPi * x));
            };

            for (int p = 0; p < kPhases; ++p)
            {
                const double t = static_cast<double>(p + 1) / static_cast<double>(kPhases);
                const double a0 = h(1.0 + t);
                const double a1 = h(t);
                const double a2 = h(1.0 - t);
                const double a3 = h(2.0 - t);
                const double total = a0 + a1 + a2 + a3;
                weight[0][static_cast<std::size_t>(p)] =
                    static_cast<std::int16_t>(std::floor(8191.0 * a1 / total));
                weight[1][static_cast<std::size_t>(p)] =
                    static_cast<std::int16_t>(std::floor(8191.0 * a2 / total));
                weight[2][static_cast<std::size_t>(p)] =
                    static_cast<std::int16_t>(std::floor(8191.0 * a3 / total));
            }
        }
    };

    [[nodiscard]] static const Table& table() noexcept
    {
        static const Table kTable {};
        return kTable;
    }

    // Evalua una muestra con interpolacion SP-IP de 4 taps.
    // `fracQ32` son los 32 bits fraccionales de la fase (0..0xFFFFFFFF).
    [[nodiscard]] static float interpolate(
        const float* data, int frames, int idx, std::uint32_t fracQ32,
        bool looping = false, int loopStart = 0, int loopEnd = 0) noexcept
    {
        if (!data || frames < 2 || idx < 0 || idx >= frames) return 0.0f;

        auto clampIdx = [frames, looping, loopStart, loopEnd](int i) noexcept -> int {
            if (looping && loopEnd > loopStart && loopEnd < frames)
            {
                const int span = loopEnd - loopStart;
                while (i >= loopEnd) i -= span;
                if (i < 0) i = 0;
                return i;
            }
            return std::clamp(i, 0, frames - 1);
        };

        const float s0 = data[clampIdx(idx - 1)];
        const float s1 = data[idx];
        const float s2 = data[clampIdx(idx + 1)];
        const float s3 = data[clampIdx(idx + 2)];

        const std::size_t p = static_cast<std::size_t>((fracQ32 >> 25) & (kPhases - 1));
        const auto& tbl = table();
        const float w1 = static_cast<float>(tbl.weight[0][p]);
        const float w2 = static_cast<float>(tbl.weight[1][p]);
        const float w3 = static_cast<float>(tbl.weight[2][p]);

        return s0 + ((s1 - s0) * w1 + (s2 - s0) * w2 + (s3 - s0) * w3) * kInvWeightScale;
    }
};

} // namespace abd::dsp
