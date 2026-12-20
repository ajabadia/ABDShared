#pragma once
// MidiFxChain.h — Unified RT-safe MIDI FX chain (0% CPU passthrough when bypassed).
// Order: Scale/Harmonizer -> Velocity Shaper -> Strummer -> Note Repeat -> Chase Delay -> Humanizer.

#include "MidiChaseDelay.h"
#include "MidiHumanizer.h"
#include "MidiNoteRepeat.h"
#include "MidiScaleHarmonizer.h"
#include "MidiStrummer.h"
#include "MidiVelocityShaper.h"

namespace abd::midi_fx
{

class MidiFxChain
{
public:
    void prepare(double sampleRate) noexcept
    {
        strummer_.prepare(sampleRate);
        noteRepeat_.prepare(sampleRate);
        chase_.prepare(sampleRate);
        humanizer_.prepare(sampleRate);
    }

    void reset() noexcept
    {
        scale_.reset();
        velocity_.reset();
        strummer_.reset();
        noteRepeat_.reset();
        chase_.reset();
        humanizer_.reset();
    }

    void setBypassChase(bool bypass) noexcept { bypassChase_ = bypass; }
    [[nodiscard]] bool isChaseBypassed() const noexcept { return bypassChase_; }

    [[nodiscard]] bool isAnyActive() const noexcept
    {
        return scale_.isEnabled() || velocity_.isEnabled() || strummer_.isEnabled()
            || noteRepeat_.isEnabled() || (!bypassChase_ && chase_.isEnabled()) || humanizer_.isEnabled();
    }

    [[nodiscard]] bool hasPending() const noexcept
    {
        return strummer_.hasPending() || noteRepeat_.hasActive()
            || (!bypassChase_ && chase_.hasPending()) || humanizer_.hasPending();
    }

    MidiScaleHarmonizer& scale() noexcept { return scale_; }
    MidiVelocityShaper& velocity() noexcept { return velocity_; }
    MidiStrummer& strummer() noexcept { return strummer_; }
    MidiNoteRepeat& noteRepeat() noexcept { return noteRepeat_; }
    MidiChaseDelay& chase() noexcept { return chase_; }
    MidiHumanizer& humanizer() noexcept { return humanizer_; }

    template <typename EmitFn>
    void noteOn(int midiNote, float velocity01, EmitFn&& emit) noexcept
    {
        if (!isAnyActive())
        {
            emit(midiNote, velocity01, true);
            return;
        }
        scale_.noteOn(midiNote, velocity01, [&](int n1, float v1, bool on1) {
            if (!on1) return;
            const float v2 = velocity_.processVelocity(v1);
            strummer_.noteOn(n1, v2, [&](int n2, float v2s, bool on2) {
                if (on2) dispatchPostStrum(n2, v2s, true, emit);
            });
        });
    }

    template <typename EmitFn>
    void noteOff(int midiNote, EmitFn&& emit) noexcept
    {
        if (!isAnyActive() && !hasPending())
        {
            emit(midiNote, 0.0f, false);
            return;
        }
        scale_.noteOff(midiNote, [&](int n1, float, bool) {
            strummer_.noteOff(n1, [&](int n2, float, bool) {
                dispatchPostStrum(n2, 0.0f, false, emit);
            });
        });
    }

    template <typename EmitFn>
    void process(int numSamples, EmitFn&& emit) noexcept
    {
        if (numSamples <= 0 || !hasPending()) return;
        strummer_.process(numSamples, [&](int n, float v, bool on) {
            dispatchPostStrum(n, v, on, emit);
        });
        noteRepeat_.process(numSamples, [&](int n, float v, bool on) {
            dispatchPostRepeat(n, v, on, emit);
        });
        if (!bypassChase_)
        {
            chase_.process(numSamples, [&](const MidiChaseDelay::Event& ev) {
                humanizerNote(ev.note, ev.velocity01, ev.isNoteOn, emit);
            });
        }
        humanizer_.process(numSamples, emit);
    }

private:
    template <typename EmitFn>
    void dispatchPostStrum(int note, float vel01, bool isOn, EmitFn&& emit) noexcept
    {
        if (isOn)
            noteRepeat_.noteOn(note, vel01, [&](int n, float v, bool on) { dispatchPostRepeat(n, v, on, emit); });
        else
            noteRepeat_.noteOff(note, [&](int n, float v, bool on) { dispatchPostRepeat(n, v, on, emit); });
    }

    template <typename EmitFn>
    void dispatchPostRepeat(int note, float vel01, bool isOn, EmitFn&& emit) noexcept
    {
        humanizerNote(note, vel01, isOn, emit);
        if (!bypassChase_ && chase_.isEnabled())
        {
            if (isOn) chase_.noteOn(note, vel01);
            else chase_.noteOff(note);
        }
    }

    template <typename EmitFn>
    void humanizerNote(int note, float vel01, bool isOn, EmitFn&& emit) noexcept
    {
        if (isOn) humanizer_.noteOn(note, vel01, emit);
        else humanizer_.noteOff(note, emit);
    }

    MidiScaleHarmonizer scale_ {};
    MidiVelocityShaper velocity_ {};
    MidiStrummer strummer_ {};
    MidiNoteRepeat noteRepeat_ {};
    MidiChaseDelay chase_ {};
    MidiHumanizer humanizer_ {};
    bool bypassChase_ { false };
};

} // namespace abd::midi_fx
