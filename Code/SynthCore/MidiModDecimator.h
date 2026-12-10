#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <limits>

namespace abd::synth
{

/**
 * @brief Zero-allocation adaptive MIDI modulation decimator (CC ~35 Hz / NRPN ~18 Hz).
 * Compresses repeated NRPN updates on the same (port, channel, msb, lsb) address from
 * 3 CC messages (9 bytes) down to CC6 (+ CC38 for 14-bit).
 */
class MidiModDecimator
{
public:
    static constexpr std::size_t kMaxPorts = 32;
    static constexpr std::size_t kMaxChannels = 16;
    static constexpr std::size_t kMaxSlots = 64;
    static constexpr double kCcRateHz = 35.0;
    static constexpr double kNrpnRateHz = 18.0;
    static constexpr double kNrpnRefreshSec = 0.50;

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        ccIntervalSamples_ = std::max<std::uint32_t>(1u, static_cast<std::uint32_t>(std::lround(sampleRate_ / kCcRateHz)));
        nrpnIntervalSamples_ = std::max<std::uint32_t>(1u, static_cast<std::uint32_t>(std::lround(sampleRate_ / kNrpnRateHz)));
        nrpnRefreshSamples_ = std::max<std::uint32_t>(1u, static_cast<std::uint32_t>(std::lround(sampleRate_ * kNrpnRefreshSec)));
        reset();
    }

    void reset() noexcept
    {
        for (auto& s : slots_) s = SlotState {};
        for (auto& p : nrpnCache_)
            for (auto& c : p)
                c = NrpnCache {};
    }

    void advanceBlock(int numSamples) noexcept
    {
        if (numSamples <= 0)
            return;
        const auto dt = static_cast<std::uint32_t>(numSamples);
        for (auto& s : slots_)
            s.samplesSinceEmit = saturateAdd(s.samplesSinceEmit, dt);
        for (auto& p : nrpnCache_)
            for (auto& c : p)
                c.samplesSinceAddr = saturateAdd(c.samplesSinceAddr, dt);
    }

    void invalidateNrpnCache(std::uint8_t portIdx, std::uint8_t ch1to16) noexcept
    {
        if (portIdx >= kMaxPorts)
            return;
        const std::size_t ch = static_cast<std::size_t>(std::clamp<int>(ch1to16, 1, 16) - 1);
        nrpnCache_[portIdx][ch] = NrpnCache {};
    }

    template <typename EmitCcFn>
    bool submitCc(std::size_t slotId,
                  std::uint8_t portIdx,
                  std::uint8_t ch1to16,
                  std::uint8_t cc,
                  float norm01,
                  EmitCcFn&& emitCc,
                  std::int32_t sampleOffset = 0) noexcept
    {
        if (slotId >= kMaxSlots)
            return false;

        auto& slot = slots_[slotId];
        if (slot.hasEmitted && slot.samplesSinceEmit < ccIntervalSamples_)
            return false;

        const std::uint8_t byteVal = quantize7Bit(norm01);
        if (slot.hasEmitted && slot.lastByte == static_cast<int>(byteVal))
            return false;

        emitCc(portIdx, ch1to16, static_cast<std::uint8_t>(cc & 0x7Fu), byteVal, sampleOffset);
        slot.lastByte = static_cast<int>(byteVal);
        slot.samplesSinceEmit = 0;
        slot.hasEmitted = true;
        return true;
    }

    template <typename EmitCcFn>
    int submitNrpn(std::size_t slotId,
                   std::uint8_t portIdx,
                   std::uint8_t ch1to16,
                   std::uint8_t msb,
                   std::uint8_t lsb,
                   float norm01,
                   EmitCcFn&& emitCc,
                   std::int32_t sampleOffset = 0,
                   bool is14Bit = false) noexcept
    {
        if (slotId >= kMaxSlots || portIdx >= kMaxPorts)
            return 0;

        auto& slot = slots_[slotId];
        if (slot.hasEmitted && slot.samplesSinceEmit < nrpnIntervalSamples_)
            return 0;

        const int qVal = is14Bit ? static_cast<int>(quantize14Bit(norm01)) : static_cast<int>(quantize7Bit(norm01));
        if (slot.hasEmitted && slot.lastByte == qVal)
            return 0;

        const std::uint8_t m7 = static_cast<std::uint8_t>(msb & 0x7Fu);
        const std::uint8_t l7 = static_cast<std::uint8_t>(lsb & 0x7Fu);
        const std::size_t chIdx = static_cast<std::size_t>(std::clamp<int>(ch1to16, 1, 16) - 1);
        auto& cache = nrpnCache_[portIdx][chIdx];
        const bool needAddress = !cache.valid || cache.msb != m7 || cache.lsb != l7 || cache.samplesSinceAddr >= nrpnRefreshSamples_;

        int emittedMessages = 0;
        if (needAddress)
        {
            emitCc(portIdx, ch1to16, 99u, m7, sampleOffset);
            emitCc(portIdx, ch1to16, 98u, l7, sampleOffset);
            cache.msb = m7;
            cache.lsb = l7;
            cache.samplesSinceAddr = 0;
            cache.valid = true;
            emittedMessages += 2;
        }

        if (is14Bit)
        {
            const std::uint8_t dMsb = static_cast<std::uint8_t>((qVal >> 7) & 0x7F);
            const std::uint8_t dLsb = static_cast<std::uint8_t>(qVal & 0x7F);
            emitCc(portIdx, ch1to16, 6u, dMsb, sampleOffset);
            emitCc(portIdx, ch1to16, 38u, dLsb, sampleOffset);
            emittedMessages += 2;
        }
        else
        {
            emitCc(portIdx, ch1to16, 6u, static_cast<std::uint8_t>(qVal & 0x7F), sampleOffset);
            emittedMessages += 1;
        }

        slot.lastByte = qVal;
        slot.samplesSinceEmit = 0;
        slot.hasEmitted = true;
        return emittedMessages;
    }

private:
    struct SlotState
    {
        int lastByte { -1 };
        std::uint32_t samplesSinceEmit { 0 };
        bool hasEmitted { false };
    };

    struct NrpnCache
    {
        std::uint8_t msb { 0 };
        std::uint8_t lsb { 0 };
        std::uint32_t samplesSinceAddr { 0 };
        bool valid { false };
    };

    static std::uint8_t quantize7Bit(float norm01) noexcept
    {
        return static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(std::clamp(norm01, 0.0f, 1.0f) * 127.0f)), 0, 127));
    }

    static std::uint16_t quantize14Bit(float norm01) noexcept
    {
        return static_cast<std::uint16_t>(std::clamp(static_cast<int>(std::lround(std::clamp(norm01, 0.0f, 1.0f) * 16383.0f)), 0, 16383));
    }

    static std::uint32_t saturateAdd(std::uint32_t a, std::uint32_t b) noexcept
    {
        const auto maxU = std::numeric_limits<std::uint32_t>::max();
        return (b > maxU - a) ? maxU : (a + b);
    }

    double sampleRate_ { 44100.0 };
    std::uint32_t ccIntervalSamples_ { 1260 };
    std::uint32_t nrpnIntervalSamples_ { 2450 };
    std::uint32_t nrpnRefreshSamples_ { 22050 };
    std::array<SlotState, kMaxSlots> slots_ {};
    std::array<std::array<NrpnCache, kMaxChannels>, kMaxPorts> nrpnCache_ {};
};

} // namespace abd::synth
