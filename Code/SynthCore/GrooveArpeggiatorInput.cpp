#include "GrooveArpeggiator.h"

#include <algorithm>

namespace abd::synth
{

void GrooveArpeggiator::setLatchMode(GrooveLatchMode mode) noexcept
{
    if (latchMode_ != GrooveLatchMode::Off && mode == GrooveLatchMode::Off)
    {
        latchMode_ = mode;
        auto keepPhysical = [this](HeldNote* arr, int& count) {
            int write = 0;
            for (int i = 0; i < count; ++i)
            {
                const int n = arr[i].note;
                if (n >= 0 && n < 128 && physicalDown_[n])
                    arr[write++] = arr[i];
            }
            count = write;
        };
        keepPhysical(held_, heldCount_);
        keepPhysical(playOrder_, playCount_);
        rebuildPool();
        if (heldCount_ == 0)
        {
            samplesToNextStep_ = 0.0;
            poolCursor_ = 0;
            motifStep_ = 0;
            pingPongForward_ = true;
            currentPatternStep_ = 0;
        }
        return;
    }
    latchMode_ = mode;
}

namespace
{
void upsertNote(GrooveArpeggiator::HeldNote* arr, int& count, int cap, int note, float vel) noexcept
{
    for (int i = 0; i < count; ++i)
    {
        if (arr[i].note == note)
        {
            arr[i].velocity = vel;
            return;
        }
    }
    if (count < cap)
        arr[count++] = { note, vel };
}

void removeNote(GrooveArpeggiator::HeldNote* arr, int& count, int note) noexcept
{
    for (int i = 0; i < count; ++i)
    {
        if (arr[i].note == note)
        {
            arr[i] = arr[--count];
            return;
        }
    }
}
} // namespace

void GrooveArpeggiator::noteOn(int midiNote, float velocity) noexcept
{
    midiNote = std::clamp(midiNote, 0, 127);
    if (!physicalDown_[midiNote])
    {
        physicalDown_[midiNote] = true;
        ++physicallyHeldCount_;
    }
    if (latchMode_ == GrooveLatchMode::LatchReArm && physicallyHeldCount_ == 1)
    {
        heldCount_ = 0;
        playCount_ = 0;
        poolCount_ = 0;
    }

    upsertNote(held_, heldCount_, kMaxHeld, midiNote, velocity);
    upsertNote(playOrder_, playCount_, kMaxHeld, midiNote, velocity);

    if (keySync_ || heldCount_ == 1)
    {
        samplesToNextStep_ = 0.0;
        poolCursor_ = 0;
        motifStep_ = 0;
        pingPongForward_ = true;
        currentPatternStep_ = 0;
    }
    rebuildPool();
}

void GrooveArpeggiator::noteOff(int midiNote) noexcept
{
    midiNote = std::clamp(midiNote, 0, 127);
    if (physicalDown_[midiNote])
    {
        physicalDown_[midiNote] = false;
        if (physicallyHeldCount_ > 0)
            --physicallyHeldCount_;
    }

    if (latchMode_ == GrooveLatchMode::Off)
    {
        removeNote(held_, heldCount_, midiNote);
        removeNote(playOrder_, playCount_, midiNote);
        rebuildPool();
    }
}

void GrooveArpeggiator::allNotesOff() noexcept
{
    physicallyHeldCount_ = 0;
    for (bool& k : physicalDown_) k = false;
    heldCount_ = 0;
    playCount_ = 0;
    poolCount_ = 0;
    samplesToNextStep_ = 0.0;
    totalStepsExecuted_ = 0;
    currentPatternStep_ = 0;
    motifStep_ = 0;
    poolCursor_ = 0;
    pingPongForward_ = true;
}

} // namespace abd::synth
