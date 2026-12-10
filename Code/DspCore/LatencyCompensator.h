#pragma once

#include <algorithm>
#include <array>
#include <cstddef>

namespace abd::dsp
{

/**
 * @brief RT-safe fixed-capacity delay compensator (zero heap allocations).
 */
template <std::size_t kMaxChannels = 2, std::size_t kMaxDelaySamples = 8192>
class LatencyCompensator
{
    static_assert(kMaxChannels >= 1, "kMaxChannels must be >= 1");
    static_assert(kMaxDelaySamples >= 1, "kMaxDelaySamples must be >= 1");

public:
    static constexpr std::size_t kRingSize = kMaxDelaySamples + 1;

    void prepare(std::size_t numChannels) noexcept
    {
        activeChannels_ = std::min(numChannels, kMaxChannels);
        reset();
    }

    void setDelaySamples(std::size_t samples) noexcept
    {
        delaySamples_ = std::min(samples, kMaxDelaySamples);
    }

    std::size_t getDelaySamples() const noexcept
    {
        return delaySamples_;
    }

    void reset() noexcept
    {
        for (auto& ch : buffer_)
            ch.fill(0.0f);
        writePos_.fill(0);
    }

    float processSample(std::size_t ch, float input) noexcept
    {
        if (ch >= kMaxChannels)
            return input;
        if (delaySamples_ == 0)
        {
            const std::size_t wp = writePos_[ch];
            buffer_[ch][wp] = input;
            writePos_[ch] = (wp + 1) % kRingSize;
            return input;
        }
        const std::size_t wp = writePos_[ch];
        const std::size_t rp = (wp + kRingSize - delaySamples_) % kRingSize;
        buffer_[ch][wp] = input;
        const float out = buffer_[ch][rp];
        writePos_[ch] = (wp + 1) % kRingSize;
        return out;
    }

    void processBlock(float* const* channels, std::size_t numChannels, std::size_t numSamples) noexcept
    {
        if (channels == nullptr || numSamples == 0)
            return;
        const std::size_t nCh = std::min(numChannels, activeChannels_ > 0 ? activeChannels_ : kMaxChannels);
        for (std::size_t ch = 0; ch < nCh; ++ch)
        {
            float* ptr = channels[ch];
            if (ptr == nullptr)
                continue;
            for (std::size_t s = 0; s < numSamples; ++s)
                ptr[s] = processSample(ch, ptr[s]);
        }
    }

private:
    std::array<std::array<float, kRingSize>, kMaxChannels> buffer_ {};
    std::array<std::size_t, kMaxChannels> writePos_ {};
    std::size_t activeChannels_ { kMaxChannels };
    std::size_t delaySamples_ { 0 };
};

} // namespace abd::dsp
