#pragma once
// MidiStrummer.h — RT-safe MIDI Chord Strummer (Guitar / Harp staggered note-on).
// Zero heap allocations, bounded 64-slot queue, sample-accurate timing.

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace abd::midi_fx
{

class MidiStrummer
{
public:
    static constexpr std::size_t kMaxPending = 64;

    enum class Direction : std::uint8_t
    {
        kDown = 0,
        kUp = 1,
        kAlternate = 2
    };

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        clusterWindowSamples_ = std::max(1, static_cast<int>(std::lround(sampleRate_ * 0.015)));
        updateSpreadSamples();
        reset();
    }

    void reset() noexcept
    {
        for (auto& s : slots_) s.active = false;
        pendingCount_ = 0;
        clusterSamplesLeft_ = 0;
        clusterIndex_ = 0;
        altUp_ = false;
    }

    void setParameters(bool enabled, Direction dir, float spreadMs, float velDecayPct) noexcept
    {
        enabled_ = enabled;
        direction_ = dir;
        spreadMs_ = std::clamp(spreadMs, 5.0f, 80.0f);
        velDecayPct_ = std::clamp(velDecayPct, -50.0f, 50.0f);
        updateSpreadSamples();
    }

    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }
    [[nodiscard]] bool hasPending() const noexcept { return pendingCount_ > 0; }

    template <typename EmitFn>
    void noteOn(int midiNote, float velocity01, EmitFn&& emit) noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        const float vel = std::clamp(velocity01, 0.01f, 1.0f);
        if (!enabled_)
        {
            emit(note, vel, true);
            return;
        }

        if (clusterSamplesLeft_ <= 0)
        {
            clusterIndex_ = 0;
            clusterSamplesLeft_ = clusterWindowSamples_;
            if (direction_ == Direction::kAlternate) altUp_ = !altUp_;
            lastDelaySamples_[note] = 0;
            emit(note, vel, true);
            ++clusterIndex_;
            return;
        }

        const int idx = clusterIndex_++;
        const int delaySamples = std::max(1, idx * spreadSamples_);
        const float decayMul = std::clamp(1.0f + (velDecayPct_ * 0.01f) * static_cast<float>(idx) * 0.25f, 0.15f, 1.0f);
        const float scaledVel = std::clamp(vel * decayMul, 0.01f, 1.0f);
        lastDelaySamples_[note] = delaySamples;
        schedule(delaySamples, note, scaledVel, true);
    }

    template <typename EmitFn>
    void noteOff(int midiNote, EmitFn&& emit) noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        const int d = lastDelaySamples_[note];
        lastDelaySamples_[note] = 0;
        if (d > 0)
            schedule(d, note, 0.0f, false);
        else
            emit(note, 0.0f, false);
    }

    template <typename EmitFn>
    void process(int numSamples, EmitFn&& emit) noexcept
    {
        if (numSamples <= 0) return;
        if (clusterSamplesLeft_ > 0)
            clusterSamplesLeft_ = std::max(0, clusterSamplesLeft_ - numSamples);
        if (pendingCount_ == 0) return;
        for (auto& s : slots_)
        {
            if (!s.active) continue;
            s.samplesRemaining -= numSamples;
            if (s.samplesRemaining <= 0)
            {
                s.active = false;
                if (pendingCount_ > 0) --pendingCount_;
                emit(s.note, s.velocity01, s.isNoteOn);
            }
        }
    }

private:
    struct Slot
    {
        bool active { false };
        bool isNoteOn { false };
        int note { 60 };
        float velocity01 { 0.8f };
        int samplesRemaining { 0 };
    };

    void updateSpreadSamples() noexcept
    {
        spreadSamples_ = std::max(1, static_cast<int>(std::lround(sampleRate_ * (static_cast<double>(spreadMs_) * 0.001))));
    }

    void schedule(int delaySamples, int note, float vel, bool isOn) noexcept
    {
        for (auto& s : slots_)
        {
            if (!s.active)
            {
                s.active = true;
                s.isNoteOn = isOn;
                s.note = note;
                s.velocity01 = vel;
                s.samplesRemaining = std::max(1, delaySamples);
                ++pendingCount_;
                return;
            }
        }
    }

    std::array<Slot, kMaxPending> slots_ {};
    std::array<int, 128> lastDelaySamples_ {};
    double sampleRate_ { 44100.0 };
    float spreadMs_ { 24.0f };
    float velDecayPct_ { -10.0f };
    int spreadSamples_ { 1058 };
    int clusterWindowSamples_ { 661 };
    int clusterSamplesLeft_ { 0 };
    int clusterIndex_ { 0 };
    std::size_t pendingCount_ { 0 };
    Direction direction_ { Direction::kDown };
    bool altUp_ { false };
    bool enabled_ { false };
};

} // namespace abd::midi_fx
