#pragma once

#include "DspCore/DspFilterFamily.h"
#include "DspCore/DspMoogLadder.h"
#include "DspEffects/DspStereoDelay.h"
#include "MikroViusPatch.h"
#include "MikroViusTables.h"

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::mikrovius
{

/**
 * @brief Stateless parameter converters mapping Access Virus 0..127 patch bytes
 * onto canonical ABDShared DSP module parameter contracts (DspCore / DspEffects).
 */
struct MikroViusParamMapper
{
    static constexpr float kDelayBeats[20] = {
        0.0f, 0.0625f, 0.125f, 0.25f, 0.5f, 1.0f, 2.0f, 0.1875f, 0.375f, 0.75f,
        1.5f, 0.16667f, 0.33333f, 0.66667f, 1.33333f, 2.66667f, 3.0f, 4.0f, 8.0f, 16.0f
    };

    [[nodiscard]] static abd::dsp::FilterMode toTptFilterMode(int virusMode) noexcept
    {
        switch (virusMode & 3)
        {
        case 1:  return abd::dsp::FilterMode::HighPass;
        case 2:
        case 3:  return abd::dsp::FilterMode::BandPass; // BandStop uses BandPass tap: x - k * bp
        case 0:
        default: return abd::dsp::FilterMode::LowPass;
        }
    }

    [[nodiscard]] static int toLadderPoleMode(int virusMode) noexcept
    {
        // Virus Filter1 modes 4..7 = Analog 1P, Analog 2P, Analog 3P, Analog 4P
        switch (virusMode)
        {
        case 4:  return 2; // 1-pole (6 dB)
        case 5:  return 1; // 2-pole (12 dB)
        case 6:  return 3; // 3-pole (18 dB)
        case 7:
        default: return 0; // 4-pole (24 dB)
        }
    }

    [[nodiscard]] static double toTptResonance01(float reso0to127) noexcept
    {
        return std::clamp(static_cast<double>(reso0to127) / 127.0, 0.0, 0.99);
    }

    [[nodiscard]] static float toLadderResonance01(float reso0to127) noexcept
    {
        return std::clamp(reso0to127 / 127.0f, 0.0f, 1.0f);
    }

    [[nodiscard]] static float toDelayTimeNorm(std::uint8_t timeByte, std::uint8_t clockByte, double bpm) noexcept
    {
        float delayMs = 20.0f + (static_cast<float>(timeByte) / 127.0f) * 500.0f;
        if (clockByte >= 1 && clockByte <= 19)
        {
            const double safeBpm = std::clamp(bpm, 30.0, 300.0);
            delayMs = static_cast<float>(kDelayBeats[clockByte] * (60000.0 / safeBpm));
        }
        // Invert DspStereoDelay upper-region linear curve (>= 190.23 ms) or quadratic lower curve
        delayMs = std::clamp(delayMs, 5.0f, 513.4f);
        if (delayMs >= 190.23f)
            return std::clamp(0.50f + (delayMs - 190.23f) / 646.4f, 0.50f, 1.0f);
        return std::clamp(std::sqrt(std::max(0.0f, (delayMs - 5.0f) / 185.23f)) * 0.50f, 0.0f, 0.50f);
    }

    [[nodiscard]] static int toDelayMode(std::uint8_t shapeByte) noexcept
    {
        switch (shapeByte & 3)
        {
        case 1:  return abd::dsp::DspStereoDelay::kCross;
        case 2:  return abd::dsp::DspStereoDelay::kPingPong;
        case 3:  return abd::dsp::DspStereoDelay::kMono;
        case 0:
        default: return abd::dsp::DspStereoDelay::kStereo;
        }
    }

    [[nodiscard]] static float toEqShelfFreqHz(std::uint8_t byteVal, float minHz, float maxHz) noexcept
    {
        const float t = std::clamp(static_cast<float>(byteVal) / 127.0f, 0.0f, 1.0f);
        return minHz * std::exp2(t * std::log2(maxHz / minHz));
    }

    [[nodiscard]] static float toEqGainDb(std::uint8_t byteVal) noexcept
    {
        return std::clamp((static_cast<float>(byteVal) - 64.0f) * (12.0f / 64.0f), -12.0f, 12.0f);
    }
};

} // namespace abd::mikrovius
