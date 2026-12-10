#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::synth
{

/**
 * @brief Sample-accurate 24 PPQ MIDI Clock emitter (0xFA Start, 0xFB Continue, 0xFC Stop, 0xF8 Clock).
 * Zero allocations, JUCE-free, queue-agnostic via EmitFn(uint8_t statusByte, int32_t sampleOffset).
 */
class MidiClockEmitter
{
public:
    static constexpr int kPpq = 24;

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        recalcInterval();
    }

    void reset() noexcept
    {
        running_ = false;
        sampleCountdown_ = 0.0;
    }

    void setBpm(double bpm) noexcept
    {
        const double clamped = std::clamp(bpm, 20.0, 300.0);
        if (std::abs(clamped - bpm_) > 1e-4)
        {
            bpm_ = clamped;
            recalcInterval();
        }
    }

    [[nodiscard]] double getBpm() const noexcept { return bpm_; }
    void setEnabled(bool enabled) noexcept { enabled_ = enabled; }
    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }
    [[nodiscard]] bool isRunning() const noexcept { return running_; }

    template <typename EmitFn>
    void emitStart(EmitFn&& emit, std::int32_t sampleOffset = 0) noexcept
    {
        running_ = true;
        sampleCountdown_ = 0.0;
        if (enabled_)
            emit(static_cast<std::uint8_t>(0xFAu), std::max<std::int32_t>(0, sampleOffset));
    }

    template <typename EmitFn>
    void emitContinue(EmitFn&& emit, std::int32_t sampleOffset = 0) noexcept
    {
        running_ = true;
        if (enabled_)
            emit(static_cast<std::uint8_t>(0xFBu), std::max<std::int32_t>(0, sampleOffset));
    }

    template <typename EmitFn>
    void emitStop(EmitFn&& emit, std::int32_t sampleOffset = 0) noexcept
    {
        running_ = false;
        sampleCountdown_ = 0.0;
        if (enabled_)
            emit(static_cast<std::uint8_t>(0xFCu), std::max<std::int32_t>(0, sampleOffset));
    }

    template <typename EmitFn>
    void processBlock(int numSamples, EmitFn&& emit, std::int32_t baseSampleOffset = 0) noexcept
    {
        if (!enabled_ || !running_ || numSamples <= 0)
            return;

        const double blockSamples = static_cast<double>(numSamples);
        while (sampleCountdown_ < blockSamples)
        {
            const std::int32_t offset = std::clamp(
                static_cast<std::int32_t>(std::floor(sampleCountdown_)),
                0,
                std::max<std::int32_t>(0, numSamples - 1));
            emit(static_cast<std::uint8_t>(0xF8u), std::max<std::int32_t>(0, baseSampleOffset + offset));
            sampleCountdown_ += samplesPerPulse_;
        }
        sampleCountdown_ -= blockSamples;
    }

private:
    void recalcInterval() noexcept
    {
        const double pulsesPerSecond = (bpm_ / 60.0) * static_cast<double>(kPpq);
        samplesPerPulse_ = std::max(1.0, sampleRate_ / pulsesPerSecond);
    }

    double sampleRate_ { 44100.0 };
    double bpm_ { 120.0 };
    double samplesPerPulse_ { 918.75 };
    double sampleCountdown_ { 0.0 };
    bool running_ { false };
    bool enabled_ { true };
};

} // namespace abd::synth
