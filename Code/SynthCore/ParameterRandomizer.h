#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <span>

namespace abd::synth
{

struct RandomizableParam
{
    float minValue { 0.0f };
    float maxValue { 1.0f };
    bool isDiscrete { false };
    bool frozen { false };
};

/**
 * @brief Deterministic xorshift32 parameter randomizer with per-param freeze & strength scaling.
 */
class ParameterRandomizer
{
public:
    explicit ParameterRandomizer(std::uint32_t seed = 0x5EED1234u) noexcept
        : state_(seed != 0u ? seed : 0x5EED1234u)
    {
    }

    void reseed(std::uint32_t seed) noexcept
    {
        state_ = (seed != 0u) ? seed : 0x5EED1234u;
    }

    [[nodiscard]] float nextUnit() noexcept
    {
        std::uint32_t x = state_;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        state_ = x;
        return static_cast<float>(x & 0x00FFFFFFu) / static_cast<float>(0x01000000u);
    }

    std::size_t randomize(
        std::span<const RandomizableParam> specs,
        std::span<float> values,
        float strength01) noexcept
    {
        const float k = std::clamp(std::isfinite(strength01) ? strength01 : 0.0f, 0.0f, 1.0f);
        const std::size_t n = std::min(specs.size(), values.size());
        if (k <= 0.0f)
            return 0u;

        std::size_t modified = 0u;
        for (std::size_t i = 0; i < n; ++i)
        {
            const auto& sp = specs[i];
            if (sp.frozen)
                continue;
            const float lo = std::min(sp.minValue, sp.maxValue);
            const float hi = std::max(sp.minValue, sp.maxValue);
            const float target = lo + nextUnit() * (hi - lo);
            const float cur = std::clamp(std::isfinite(values[i]) ? values[i] : lo, lo, hi);
            float blended = cur + k * (target - cur);
            if (sp.isDiscrete)
                blended = std::round(blended);
            values[i] = std::clamp(blended, lo, hi);
            ++modified;
        }
        return modified;
    }

private:
    std::uint32_t state_ { 0x5EED1234u };
};

} // namespace abd::synth
