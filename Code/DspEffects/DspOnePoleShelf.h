#pragma once

namespace abd::dsp
{

/**
 * First-order (6 dB/oct) low-shelf filter promoted from MikroViusFx.
 * Gain equals gainLin at DC and unity at high frequencies.
 * RT-safe, zero heap allocation.
 */
struct OnePoleShelf
{
    float lowpass { 0.0f };

    void reset() noexcept { lowpass = 0.0f; }

    [[nodiscard]] float process(float x, float a, float gainLin) noexcept
    {
        lowpass += a * (x - lowpass);
        return x + (gainLin - 1.0f) * lowpass;
    }
};

} // namespace abd::dsp
