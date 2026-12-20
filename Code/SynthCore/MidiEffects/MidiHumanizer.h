#pragma once
// MidiHumanizer.h — RT-safe deterministic micro-timing & velocity humanizer.
// Zero heap allocations, Xorshift32 PRNG, bounded 64-slot delay queue.

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace abd::midi_fx
{

class MidiHumanizer
{
public:
    static constexpr std::size_t kMaxPending = 64;

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        reset();
    }

    void reset() noexcept
    {
        for (auto& s : slots_) s.active = false;
        lastDelaySamples_.fill(0);
        pendingCount_ = 0;
    }

    void setParameters(bool enabled, float timingMs, int velJitterMidi) noexcept
    {
        enabled_ = enabled;
        timingMs_ = std::clamp(timingMs, 0.0f, 25.0f);
        velJitter_ = std::clamp(velJitterMidi, 0, 25);
    }

    void setSeed(std::uint32_t seed) noexcept { rng_ = seed != 0u ? seed : 0x6D2B79F5u; }
    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }
    [[nodiscard]] bool hasPending() const noexcept { return pendingCount_ > 0; }

    template <typename EmitFn>
    void noteOn(int midiNote, float velocity01, EmitFn&& emit) noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        const float baseVel = std::clamp(velocity01, 0.01f, 1.0f);
        if (!enabled_ || (timingMs_ <= 0.1f && velJitter_ == 0))
        {
            lastDelaySamples_[note] = 0;
            emit(note, baseVel, true);
            return;
        }

        const float rVel = nextSignedUnit();
        const float velOffset = rVel * (static_cast<float>(velJitter_) / 127.0f);
        const float outVel = std::clamp(baseVel + velOffset, 1.0f / 127.0f, 1.0f);

        const int maxDelaySamples = static_cast<int>(std::lround(sampleRate_ * (static_cast<double>(timingMs_) * 0.001)));
        const int delaySamples = maxDelaySamples > 0
            ? static_cast<int>(std::lround(nextUnit() * static_cast<float>(maxDelaySamples)))
            : 0;
        lastDelaySamples_[note] = delaySamples;

        if (delaySamples <= 0)
            emit(note, outVel, true);
        else
            schedule(delaySamples, note, outVel, true);
    }

    template <typename EmitFn>
    void noteOff(int midiNote, EmitFn&& emit) noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        const int delaySamples = lastDelaySamples_[note];
        lastDelaySamples_[note] = 0;
        if (delaySamples > 0)
            schedule(delaySamples, note, 0.0f, false);
        else
            emit(note, 0.0f, false);
    }

    template <typename EmitFn>
    void process(int numSamples, EmitFn&& emit) noexcept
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

    [[nodiscard]] float nextUnit() noexcept
    {
        std::uint32_t x = rng_;
        x ^= x << 13;
        x ^= x >> 17;
        x ^= x << 5;
        rng_ = x;
        return static_cast<float>(x & 0x00FFFFFFu) / static_cast<float>(0x01000000u);
    }

    [[nodiscard]] float nextSignedUnit() noexcept { return nextUnit() * 2.0f - 1.0f; }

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
    float timingMs_ { 8.0f };
    int velJitter_ { 8 };
    std::size_t pendingCount_ { 0 };
    std::uint32_t rng_ { 0x6D2B79F5u };
    bool enabled_ { false };
};

} // namespace abd::midi_fx
