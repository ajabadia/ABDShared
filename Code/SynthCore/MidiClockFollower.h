#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace abd::synth
{

/**
 * @brief Sample-based 24 PPQ MIDI Clock follower (0xF8, 0xFA, 0xFB, 0xFC).
 * Zero allocations, JUCE-free, reusable across the suite. Strictly < 120 lines.
 */
class MidiClockFollower
{
public:
    static constexpr int kPpq = 24;
    static constexpr int kHistory = 5;

    void prepare(double sampleRate) noexcept { sampleRate_ = sampleRate > 1000.0 ? sampleRate : 48000.0; reset(); }
    void reset() noexcept { bpm_ = 120.0; running_ = hasLock_ = havePulse_ = false; lastPulseSample_ = 0; clearHistory(); }
    void onStart() noexcept { running_ = true; }
    void onContinue() noexcept { onStart(); }
    void onStop() noexcept { running_ = false; }

    bool handleByte(std::uint8_t status, std::uint64_t sampleTime) noexcept
    {
        if (status == 0xF8u) { onClock(sampleTime); return true; }
        if (status == 0xFAu) { onStart(); return true; }
        if (status == 0xFBu) { onContinue(); return true; }
        if (status == 0xFCu) { onStop(); return true; }
        return false;
    }

    void onClock(std::uint64_t sampleTime) noexcept
    {
        if (!havePulse_) { havePulse_ = true; lastPulseSample_ = sampleTime; return; }
        const std::uint64_t delta = sampleTime > lastPulseSample_ ? sampleTime - lastPulseSample_ : 0;
        lastPulseSample_ = sampleTime;
        if (delta == 0) return;
        if (delta > static_cast<std::uint64_t>(timeoutSamples())) { clearHistory(); hasLock_ = false; return; }
        history_[static_cast<std::size_t>(historyPos_)] = static_cast<double>(delta);
        historyPos_ = (historyPos_ + 1) % kHistory;
        if (historyCount_ < kHistory) ++historyCount_;
        auto sorted = history_;
        const int n = historyCount_;
        std::sort(sorted.begin(), sorted.begin() + n);
        const double median = (n % 2 == 1) ? sorted[static_cast<std::size_t>(n / 2)]
            : 0.5 * (sorted[static_cast<std::size_t>(n / 2 - 1)] + sorted[static_cast<std::size_t>(n / 2)]);
        filteredInterval_ = filteredInterval_ > 0.0 ? 0.25 * median + 0.75 * filteredInterval_ : median;
        bpm_ = std::clamp(60.0 * sampleRate_ / (filteredInterval_ * static_cast<double>(kPpq)), 20.0, 300.0);
        if (historyCount_ >= 4) hasLock_ = true;
    }

    void advance(std::uint64_t sampleTime) noexcept
    {
        if (!havePulse_) return;
        const std::uint64_t silence = sampleTime > lastPulseSample_ ? sampleTime - lastPulseSample_ : 0;
        if (silence > timeoutSamples()) { havePulse_ = hasLock_ = false; clearHistory(); }
    }

    [[nodiscard]] bool isRunning() const noexcept { return running_; }
    [[nodiscard]] double estimatedBpm() const noexcept { return bpm_; }
    [[nodiscard]] bool hasLock() const noexcept { return hasLock_; }
    [[nodiscard]] double timeoutSamples() const noexcept { return sampleRate_ * 0.5; }

private:
    void clearHistory() noexcept { history_.fill(0.0); historyPos_ = historyCount_ = 0; filteredInterval_ = 0.0; }
    std::array<double, kHistory> history_{};
    double sampleRate_{48000.0}, bpm_{120.0}, filteredInterval_{0.0};
    std::uint64_t lastPulseSample_{0};
    int historyPos_{0}, historyCount_{0};
    bool running_{false}, hasLock_{false}, havePulse_{false};
};

} // namespace abd::synth
