#include "MikroViusCore.h"

#include <algorithm>

namespace abd::mikrovius
{

void MikroViusCore::pushMonoNote(int note) noexcept
{
    removeMonoNote(note);
    if (monoStackSize_ < kMonoStackCap)
    {
        monoStack_[static_cast<std::size_t>(monoStackSize_++)] = note;
    }
    else
    {
        for (int i = 1; i < kMonoStackCap; ++i)
            monoStack_[static_cast<std::size_t>(i - 1)] = monoStack_[static_cast<std::size_t>(i)];
        monoStack_[kMonoStackCap - 1] = note;
    }
}

void MikroViusCore::removeMonoNote(int note) noexcept
{
    int write = 0;
    for (int i = 0; i < monoStackSize_; ++i)
    {
        if (monoStack_[static_cast<std::size_t>(i)] != note)
            monoStack_[static_cast<std::size_t>(write++)] = monoStack_[static_cast<std::size_t>(i)];
    }
    monoStackSize_ = write;
}

void MikroViusCore::setSustainPedal(bool down) noexcept
{
    if (sustainDown_ == down)
        return;
    sustainDown_ = down;
    if (!down)
    {
        for (int i = 0; i < maxVoices_; ++i)
        {
            auto& v = voices_[static_cast<std::size_t>(i)];
            if (v.active && v.sustained)
            {
                v.sustained = false;
                v.gate = false;
                v.ampEnv.release();
                v.filtEnv.release();
            }
        }
    }
}

void MikroViusCore::syncArpFromPatch() noexcept
{
    const auto& b = patch_.bytes;
    const int arpMode = b[param::kArpMode];
    if (arpMode <= 0)
    {
        if (arpWasEnabled_)
        {
            arp_.allNotesOff();
            for (int i = 0; i < maxVoices_; ++i)
            {
                auto& v = voices_[static_cast<std::size_t>(i)];
                if (v.active && v.gate)
                {
                    v.gate = false;
                    v.sustained = false;
                    v.ampEnv.release();
                    v.filtEnv.release();
                }
            }
        }
        arp_.setEnabled(false);
        arpWasEnabled_ = false;
        return;
    }

    using abd::synth::GrooveArpMotif;
    using abd::synth::GrooveLatchMode;
    GrooveArpMotif motif = GrooveArpMotif::Up;
    switch (arpMode)
    {
    case 1:  motif = GrooveArpMotif::Up; break;
    case 2:  motif = GrooveArpMotif::Down; break;
    case 3:  motif = GrooveArpMotif::Alt1Inclusive; break;
    case 4:  motif = GrooveArpMotif::AsPlayed; break;
    case 5:  motif = GrooveArpMotif::Random; break;
    case 6:  motif = GrooveArpMotif::ChordTrigger; break;
    default: motif = GrooveArpMotif::Up; break;
    }

    arp_.setEnabled(true);
    arpWasEnabled_ = true;
    arp_.setMotif(motif);

    const int patIdx = b[param::kArpPattern] & 63;
    if (patIdx != lastArpPattern_)
    {
        arp_.loadVirusPattern(patIdx);
        lastArpPattern_ = patIdx;
    }

    arp_.setOctaveRange(1 + (b[param::kArpOctaves] & 3));
    arp_.setLatchMode(b[param::kArpHold] > 0 ? GrooveLatchMode::HoldAccumulate : GrooveLatchMode::Off);
    arp_.setGateTime(0.15f + (static_cast<float>(b[param::kArpNoteLength]) / 127.0f) * 0.85f);
    arp_.setSwingPercent((static_cast<float>(b[param::kArpSwing]) / 127.0f) * 75.0f);
    arp_.setSyncResolution(std::clamp(static_cast<int>(b[param::kArpClock]), 0, 15));
    arp_.setTempoBPM(static_cast<float>(std::clamp(ctrl_.bpm, 30.0, 300.0)));
}

int MikroViusCore::memberSlot(int channel) noexcept
{
    return (channel <= 0) ? 0 : std::clamp(channel - 1, 0, 15);
}

void MikroViusCore::setChannelPitchBend(int channel, float normalized) noexcept
{
    if (channel < 2 || channel > 16)
        return;
    mpeActive_ = true;
    chanBend_[static_cast<std::size_t>(memberSlot(channel))] = std::clamp(normalized, -1.0f, 1.0f);
}

void MikroViusCore::setChannelPressure(int channel, float pressure01) noexcept
{
    if (channel < 2 || channel > 16)
        return;
    mpeActive_ = true;
    chanPress_[static_cast<std::size_t>(memberSlot(channel))] = std::clamp(pressure01, 0.0f, 1.0f);
}

void MikroViusCore::noteOn(int midiNote, float velocity01, int channel) noexcept
{
    if (midiNote < 0 || midiNote > 127)
        return;
    if (channel >= 2)
        mpeActive_ = true;

    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    if (vel <= 0.0f)
    {
        noteOff(midiNote);
        return;
    }

    if (!prepared_)
        prepare(sampleRate_, kControlBlockFrames);

    fx_.wake();

    if (arp_.isEnabled())
    {
        arp_.noteOn(midiNote, vel);
        return;
    }

    triggerVoiceNoteOn(midiNote, vel, channel);
}

void MikroViusCore::triggerVoiceNoteOn(int midiNote, float vel, int channel) noexcept
{
    const int keyMode = patch_.bytes[param::kKeyMode];
    const int chanSlot = memberSlot(channel);
    const bool isMono = keyMode >= 1 && keyMode <= 4;

    int uniCount = 1;
    const int uniByte = patch_.bytes[param::kUnison];
    if (uniByte > 0)
    {
        // El byte cuenta el par de unison: 1 ya son 2 voces y 2 son 3. Medido en
        // el patch limpio con detune 127 (voces incoherentes, +3 dB por doblar):
        // byte 1 +2.9 dB en Osirus y +2.8 en Ostirus, byte 2 +4.4 y +4.7, byte 3
        // +5.7 y +6.4, byte 4 +6.9 y +7.4. Osirus encaja con voces = byte + 1.
        // Antes el byte 2 daba 2 voces, lo mismo que el 1, y hacia arriba MV iba
        // una voz corto.
        uniCount = std::clamp(uniByte + 1, 2, 16);
        uniCount = std::min(uniCount, maxVoices_);
    }

    if (isMono)
    {
        const bool hadHeld = monoStackSize_ > 0;
        const bool legatoMode = (keyMode == 2 || keyMode == 4);
        const bool isLegato = legatoMode && hadHeld;
        pushMonoNote(midiNote);

        for (int u = 0; u < uniCount; ++u)
        {
            const int slot = u % maxVoices_;
            auto& v = voices_[static_cast<std::size_t>(slot)];
            const float startPitch = hadHeld ? v.currentPitchNote : lastMonoPitch_;
            rngSeed_ ^= (rngSeed_ << 13);
            rngSeed_ ^= (rngSeed_ >> 17);
            rngSeed_ ^= (rngSeed_ << 5);
            v.startNote(midiNote, vel, u, uniCount, startPitch, isLegato, patch_, rngSeed_, ageCounter_++);
            v.channel = chanSlot;
        }
        lastMonoPitch_ = static_cast<float>(midiNote);
        return;
    }

    for (int u = 0; u < uniCount; ++u)
    {
        const int slot = allocateVoiceSlot();
        auto& v = voices_[static_cast<std::size_t>(slot)];
        rngSeed_ ^= (rngSeed_ << 13);
        rngSeed_ ^= (rngSeed_ >> 17);
        rngSeed_ ^= (rngSeed_ << 5);
        v.startNote(midiNote, vel, u, uniCount, lastMonoPitch_, false, patch_, rngSeed_, ageCounter_++);
        v.channel = chanSlot;
    }
    lastMonoPitch_ = static_cast<float>(midiNote);
}

void MikroViusCore::noteOff(int midiNote, int channel) noexcept
{
    if (midiNote < 0 || midiNote > 127)
        return;

    if (arp_.isEnabled())
    {
        arp_.noteOff(midiNote);
        return;
    }

    triggerVoiceNoteOff(midiNote, channel);
}

void MikroViusCore::triggerVoiceNoteOff(int midiNote, int channel) noexcept
{
    const int keyMode = patch_.bytes[param::kKeyMode];
    const int chanSlot = memberSlot(channel);
    const bool isMono = keyMode >= 1 && keyMode <= 4;
    if (isMono)
    {
        removeMonoNote(midiNote);
        if (monoStackSize_ > 0)
        {
            const int prevNote = monoStack_[static_cast<std::size_t>(monoStackSize_ - 1)];
            const bool legato = (keyMode == 2 || keyMode == 4);
            for (int i = 0; i < maxVoices_; ++i)
            {
                auto& v = voices_[static_cast<std::size_t>(i)];
                if (v.active && v.gate)
                {
                    v.midiNote = prevNote;
                    v.targetPitchNote = static_cast<float>(prevNote);
                    if (!legato)
                    {
                        v.ampEnv.trigger(false);
                        v.filtEnv.trigger(false);
                    }
                }
            }
            return;
        }
    }

    for (int i = 0; i < maxVoices_; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        const bool sameChannel = (channel < 2) || (v.channel == chanSlot);
        if (v.active && v.gate && sameChannel && (isMono || v.midiNote == midiNote))
        {
            if (sustainDown_)
            {
                v.sustained = true;
            }
            else
            {
                v.gate = false;
                v.ampEnv.release();
                v.filtEnv.release();
            }
        }
    }
}

void MikroViusCore::allNotesOff() noexcept
{
    sustainDown_ = false;
    monoStackSize_ = 0;
    arp_.allNotesOff();
    for (int i = 0; i < maxVoices_; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (v.active)
        {
            v.gate = false;
            v.sustained = false;
            v.ampEnv.release();
            v.filtEnv.release();
        }
    }
}

} // namespace abd::mikrovius
