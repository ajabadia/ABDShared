#pragma once
// MidiNoteRepeat.h — RT-safe tempo-synced MIDI Note Repeat / Ratchet processor.
// Zero heap allocations, bounded 16-voice held table, clean Note-Off on release.

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>

namespace abd::midi_fx
{

class MidiNoteRepeat
{
public:
    static constexpr std::size_t kMaxHeld = 16;

    enum class Rate : std::uint8_t
    {
        k1_8  = 0,
        k1_8T = 1,
        k1_16 = 2,
        k1_16T = 3,
        k1_32 = 4
    };

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        updateStepSamples();
        reset();
    }

    void reset() noexcept
    {
        for (auto& h : held_) h = Held {};
        heldCount_ = 0;
        phaseSamples_ = 0;
    }

    void setParameters(bool enabled, Rate rate, float gatePct, double bpm = 120.0) noexcept
    {
        enabled_ = enabled;
        rate_ = rate;
        gate01_ = std::clamp(gatePct * 0.01f, 0.15f, 0.95f);
        bpm_ = std::clamp(bpm, 20.0, 300.0);
        updateStepSamples();
    }

    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }
    [[nodiscard]] bool hasActive() const noexcept { return heldCount_ > 0; }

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
        for (auto& h : held_)
        {
            if (h.active && h.note == note) { h.velocity01 = vel; return; }
        }
        for (auto& h : held_)
        {
            if (!h.active)
            {
                h = { note, vel, true, true };
                ++heldCount_;
                if (heldCount_ == 1) phaseSamples_ = 0;
                emit(note, vel, true);
                return;
            }
        }
        emit(note, vel, true);
    }

    template <typename EmitFn>
    void noteOff(int midiNote, EmitFn&& emit) noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        bool found = false;
        for (auto& h : held_)
        {
            if (h.active && h.note == note)
            {
                h.active = false;
                if (heldCount_ > 0) --heldCount_;
                if (h.sounding) { h.sounding = false; emit(note, 0.0f, false); }
                found = true;
            }
        }
        if (!found && !enabled_) emit(note, 0.0f, false);
    }

    template <typename EmitFn>
    void process(int numSamples, EmitFn&& emit) noexcept
    {
        if (numSamples <= 0 || heldCount_ == 0) return;
        if (!enabled_)
        {
            for (auto& h : held_)
            {
                if (h.active)
                {
                    if (h.sounding) { h.sounding = false; emit(h.note, 0.0f, false); }
                    h.active = false;
                }
            }
            heldCount_ = 0;
            return;
        }

        const int gateSamples = std::max(1, static_cast<int>(std::lround(static_cast<double>(stepSamples_) * gate01_)));
        int remaining = numSamples;
        while (remaining > 0)
        {
            const int toGate = (phaseSamples_ < gateSamples) ? (gateSamples - phaseSamples_) : (stepSamples_ - phaseSamples_);
            const int chunk = std::min(remaining, std::max(1, toGate));
            phaseSamples_ += chunk;
            remaining -= chunk;

            if (phaseSamples_ >= gateSamples && phaseSamples_ - chunk < gateSamples)
            {
                for (auto& h : held_)
                {
                    if (h.active && h.sounding) { h.sounding = false; emit(h.note, 0.0f, false); }
                }
            }
            if (phaseSamples_ >= stepSamples_)
            {
                phaseSamples_ -= stepSamples_;
                for (auto& h : held_)
                {
                    if (h.active)
                    {
                        if (h.sounding) emit(h.note, 0.0f, false);
                        h.sounding = true;
                        emit(h.note, h.velocity01, true);
                    }
                }
            }
        }
    }

private:
    struct Held
    {
        int note { 60 };
        float velocity01 { 0.8f };
        bool active { false };
        bool sounding { false };
    };

    void updateStepSamples() noexcept
    {
        double subdiv = 4.0;
        switch (rate_)
        {
            case Rate::k1_8:   subdiv = 2.0; break;
            case Rate::k1_8T:  subdiv = 3.0; break;
            case Rate::k1_16:  subdiv = 4.0; break;
            case Rate::k1_16T: subdiv = 6.0; break;
            case Rate::k1_32:  subdiv = 8.0; break;
        }
        const double stepSec = 60.0 / (bpm_ * subdiv);
        stepSamples_ = std::max(64, static_cast<int>(std::lround(sampleRate_ * stepSec)));
    }

    std::array<Held, kMaxHeld> held_ {};
    double sampleRate_ { 44100.0 };
    double bpm_ { 120.0 };
    float gate01_ { 0.65f };
    int stepSamples_ { 5512 };
    int phaseSamples_ { 0 };
    std::size_t heldCount_ { 0 };
    Rate rate_ { Rate::k1_16 };
    bool enabled_ { false };
};

} // namespace abd::midi_fx
