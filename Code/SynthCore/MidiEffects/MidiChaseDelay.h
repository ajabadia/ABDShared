#pragma once
// MidiChaseDelay.h — Extensible RT-safe MIDI Chase Play / Note Echo processor.
// Zero heap allocations, fixed 64-slot static queue, safe for audio-thread process().

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace abd::midi_fx
{

class MidiChaseDelay
{
public:
    static constexpr std::size_t kMaxPendingEvents = 64;

    enum class Mode : std::uint8_t
    {
        kUpperUpper = 0,
        kUpperLower = 1,
        kUpperLowerUpper = 2
    };

    enum class TargetLayer : std::uint8_t
    {
        kUpper = 0,
        kLower = 1,
        kBoth = 2
    };

    struct Event
    {
        int note { 60 };
        float velocity01 { 0.8f };
        bool isNoteOn { false };
        TargetLayer layer { TargetLayer::kUpper };
    };

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        updateDelaySamples();
        reset();
    }

    void reset() noexcept
    {
        for (auto& s : slots_) s.active = false;
        pendingCount_ = 0;
    }

    void setParameters(bool enabled, Mode mode, float delayMs, float level01) noexcept
    {
        enabled_ = enabled;
        mode_ = mode;
        delayMs_ = std::clamp(delayMs, 5.0f, 2000.0f);
        level01_ = std::clamp(level01, 0.0f, 1.0f);
        updateDelaySamples();
    }

    void noteOn(int midiNote, float velocity01) noexcept
    {
        if (!enabled_ || level01_ <= 0.001f) return;
        const int note = std::clamp(midiNote, 0, 127);
        const float vel1 = std::clamp(velocity01 * level01_, 0.01f, 1.0f);
        const TargetLayer firstLayer = (mode_ == Mode::kUpperUpper) ? TargetLayer::kUpper : TargetLayer::kLower;
        schedule(delaySamples_, note, vel1, true, firstLayer);
        if (mode_ == Mode::kUpperLowerUpper)
        {
            const float vel2 = std::clamp(vel1 * level01_, 0.01f, 1.0f);
            schedule(delaySamples_ * 2, note, vel2, true, TargetLayer::kUpper);
        }
    }

    void noteOff(int midiNote) noexcept
    {
        if (!enabled_ || level01_ <= 0.001f) return;
        const int note = std::clamp(midiNote, 0, 127);
        const TargetLayer firstLayer = (mode_ == Mode::kUpperUpper) ? TargetLayer::kUpper : TargetLayer::kLower;
        schedule(delaySamples_, note, 0.0f, false, firstLayer);
        if (mode_ == Mode::kUpperLowerUpper)
            schedule(delaySamples_ * 2, note, 0.0f, false, TargetLayer::kUpper);
    }

    [[nodiscard]] bool hasPending() const noexcept { return pendingCount_ > 0; }
    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }

    template <typename Callback>
    void process(int numSamples, Callback&& onEvent) noexcept
    {
        if (numSamples <= 0 || pendingCount_ == 0) return;
        for (auto& s : slots_)
        {
            if (!s.active) continue;
            s.samplesRemaining -= numSamples;
            if (s.samplesRemaining <= 0)
            {
                s.active = false;
                if (pendingCount_ > 0) --pendingCount_;
                onEvent(s.ev);
            }
        }
    }

private:
    struct Slot
    {
        bool active { false };
        int samplesRemaining { 0 };
        Event ev {};
    };

    void updateDelaySamples() noexcept
    {
        delaySamples_ = std::max(1, static_cast<int>(std::lround(sampleRate_ * (static_cast<double>(delayMs_) * 0.001))));
    }

    void schedule(int delaySamples, int note, float vel, bool isOn, TargetLayer layer) noexcept
    {
        for (auto& s : slots_)
        {
            if (!s.active)
            {
                s.active = true;
                s.samplesRemaining = std::max(1, delaySamples);
                s.ev = Event { note, vel, isOn, layer };
                ++pendingCount_;
                return;
            }
        }
    }

    std::array<Slot, kMaxPendingEvents> slots_ {};
    double sampleRate_ { 44100.0 };
    float delayMs_ { 120.0f };
    float level01_ { 0.5f };
    int delaySamples_ { 5292 };
    std::size_t pendingCount_ { 0 };
    Mode mode_ { Mode::kUpperLower };
    bool enabled_ { false };
};

} // namespace abd::midi_fx
