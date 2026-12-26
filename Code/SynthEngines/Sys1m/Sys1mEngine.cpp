#include "Sys1mEngine.h"

#include <algorithm>

namespace abd::sys1m::dsp
{

void Sys1mEngine::prepare(abd::synth::PhaseReal sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > static_cast<abd::synth::PhaseReal>(1000.0))
                      ? sampleRate : static_cast<abd::synth::PhaseReal>(48000.0);
    sharedLfo_.prepare(sampleRate_);
    ampFx_.prepare(sampleRate_, maxBlockSize);
    for (std::size_t i = 0; i < kMaxVoices; ++i)
        voices_[i].prepare(sampleRate_, static_cast<int>(i));
    reset();
}

void Sys1mEngine::reset() noexcept
{
    sharedLfo_.reset();
    ampFx_.reset();
    for (auto& v : voices_) v.reset();
    keyHeld_.fill(false);
    sustained_.fill(false);
    heldCount_ = 0;
    stampCounter_ = 0;
    roundRobin_ = 0;
    pitchBend_ = 0.0f;
    sustainDown_ = false;
}

void Sys1mEngine::pushHeldKey(int note, float vel) noexcept
{
    eraseHeldKey(note);
    if (heldCount_ < static_cast<int>(heldStack_.size()))
        heldStack_[static_cast<std::size_t>(heldCount_++)] = { note, vel };
}

void Sys1mEngine::eraseHeldKey(int note) noexcept
{
    for (int i = 0; i < heldCount_; ++i)
    {
        if (heldStack_[static_cast<std::size_t>(i)].note == note)
        {
            for (int j = i; j + 1 < heldCount_; ++j)
                heldStack_[static_cast<std::size_t>(j)] = heldStack_[static_cast<std::size_t>(j + 1)];
            --heldCount_;
            --i;
        }
    }
}

std::size_t Sys1mEngine::allocPolyVoice(int midiNote) noexcept
{
    for (std::size_t i = 0; i < kMaxVoices; ++i)
    {
        if (voices_[i].note() == midiNote && voices_[i].isActive())
            return i;
    }
    for (std::size_t k = 0; k < kMaxVoices; ++k)
    {
        const std::size_t idx = (roundRobin_ + k) % kMaxVoices;
        if (!voices_[idx].isActive())
        {
            roundRobin_ = (idx + 1) % kMaxVoices;
            return idx;
        }
    }
    std::size_t oldest = 0;
    for (std::size_t i = 1; i < kMaxVoices; ++i)
    {
        if (voices_[i].stamp() < voices_[oldest].stamp())
            oldest = i;
    }
    roundRobin_ = (oldest + 1) % kMaxVoices;
    return oldest;
}

void Sys1mEngine::noteOn(int midiNote, float velocity01) noexcept
{
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    ++stampCounter_;
    if (patch_.voiceMode == 1) // Mono
    {
        const bool wasHeld = (heldCount_ > 0);
        pushHeldKey(midiNote, vel);
        keyHeld_[0] = true;
        sustained_[0] = false;
        const bool legatoTrig = patch_.legato && wasHeld && voices_[0].isActive();
        voices_[0].noteOn(midiNote, vel, legatoTrig, patch_, stampCounter_, 0.0f);
        if (!legatoTrig)
            sharedLfo_.trigger(patch_.lfoKeyTrig);
        return;
    }
    if (patch_.voiceMode == 2) // Unison (4 stacked voices with subtle dispersion)
    {
        static constexpr std::array<float, kMaxVoices> kUniCents{ -5.5f, -1.8f, 1.8f, 5.5f };
        const bool wasHeld = (heldCount_ > 0);
        pushHeldKey(midiNote, vel);
        const bool legatoTrig = patch_.legato && wasHeld && voices_[0].isActive();
        for (std::size_t i = 0; i < kMaxVoices; ++i)
        {
            keyHeld_[i] = true;
            sustained_[i] = false;
            voices_[i].noteOn(midiNote, vel * 0.65f, legatoTrig, patch_, stampCounter_, kUniCents[i]);
        }
        if (!legatoTrig)
            sharedLfo_.trigger(patch_.lfoKeyTrig);
        return;
    }

    // Poly (4 voices)
    static constexpr std::array<float, kMaxVoices> kPolyDisp{ -1.2f, 0.8f, -0.5f, 1.1f };
    const std::size_t slot = allocPolyVoice(midiNote);
    const bool retriggerSame = (voices_[slot].isActive() && voices_[slot].note() == midiNote);
    keyHeld_[slot] = true;
    sustained_[slot] = false;
    if (voices_[slot].isActive() && !retriggerSame)
        voices_[slot].scheduleSteal(midiNote, vel, kPolyDisp[slot]);
    else
        voices_[slot].noteOn(midiNote, vel, false, patch_, stampCounter_, kPolyDisp[slot]);
    sharedLfo_.trigger(patch_.lfoKeyTrig);
}

void Sys1mEngine::noteOff(int midiNote) noexcept
{
    if (patch_.voiceMode == 1 || patch_.voiceMode == 2)
    {
        eraseHeldKey(midiNote);
        if (heldCount_ > 0)
        {
            const auto& prev = heldStack_[static_cast<std::size_t>(heldCount_ - 1)];
            const std::size_t nV = (patch_.voiceMode == 1) ? 1 : kMaxVoices;
            for (std::size_t i = 0; i < nV; ++i)
                voices_[i].noteOn(prev.note, prev.vel, true, patch_, stampCounter_, 0.0f);
            return;
        }
        const std::size_t nV = (patch_.voiceMode == 1) ? 1 : kMaxVoices;
        for (std::size_t i = 0; i < nV; ++i)
        {
            keyHeld_[i] = false;
            if (sustainDown_) sustained_[i] = true;
            else voices_[i].noteOff();
        }
        return;
    }

    for (std::size_t i = 0; i < kMaxVoices; ++i)
    {
        if (voices_[i].note() == midiNote && keyHeld_[i])
        {
            keyHeld_[i] = false;
            if (sustainDown_) sustained_[i] = true;
            else voices_[i].noteOff();
        }
    }
}

void Sys1mEngine::allNotesOff() noexcept
{
    sustainDown_ = false;
    heldCount_ = 0;
    for (std::size_t i = 0; i < kMaxVoices; ++i)
    {
        keyHeld_[i] = false;
        sustained_[i] = false;
        if (voices_[i].isActive())
            voices_[i].noteOff();
    }
}

void Sys1mEngine::setSustainPedal(bool down) noexcept
{
    if (sustainDown_ == down) return;
    sustainDown_ = down;
    if (!down)
    {
        for (std::size_t i = 0; i < kMaxVoices; ++i)
        {
            if (sustained_[i] && !keyHeld_[i])
            {
                sustained_[i] = false;
                voices_[i].noteOff();
            }
        }
    }
}

void Sys1mEngine::handleMidiMessage(const uint8_t* data, std::size_t size) noexcept
{
    if (data == nullptr || size == 0) return;
    const uint8_t status = static_cast<uint8_t>(data[0] & 0xF0u);
    if (status == 0x90u && size >= 3)
    {
        const int note = data[1] & 0x7Fu;
        const int vel = data[2] & 0x7Fu;
        if (vel == 0) noteOff(note);
        else noteOn(note, static_cast<float>(vel) / 127.0f);
    }
    else if (status == 0x80u && size >= 3)
    {
        noteOff(data[1] & 0x7Fu);
    }
    else if (status == 0xB0u && size >= 3)
    {
        const uint8_t cc = data[1] & 0x7Fu;
        const uint8_t val = data[2] & 0x7Fu;
        if (cc == 64) setSustainPedal(val >= 64);
        else if (cc == 120 || cc == 123) allNotesOff();
        else (void)applyMidiCc(cc, val);
    }
    else if (status == 0xE0u && size >= 3)
    {
        const int raw = (data[1] & 0x7Fu) | ((data[2] & 0x7Fu) << 7);
        setPitchBend(static_cast<float>(raw - 8192) / 8192.0f);
    }
}

void Sys1mEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return;
    const float pbSt = pitchBend_ * static_cast<float>(std::clamp(patch_.bendRangeSt, 0, 24));
    for (int i = 0; i < numSamples; ++i)
    {
        const float lfo = sharedLfo_.nextSample(patch_.lfoWave, patch_.lfoRateHz, patch_.lfoFadeSec, patch_.tempoSync, patch_.tempoBpm);
        float sumL = 0.0f, sumR = 0.0f;
        for (std::size_t v = 0; v < kMaxVoices; ++v)
        {
            if (voices_[v].isActive())
            {
                float vL = 0.0f, vR = 0.0f;
                voices_[v].renderSample(patch_, pbSt, lfo, vL, vR);
                sumL += vL;
                sumR += vR;
            }
        }
        outL[i] = sumL;
        outR[i] = sumR;
    }
    ampFx_.setParams(patch_);
    ampFx_.processBlock(outL, outR, numSamples);
}

void Sys1mEngine::renderBypassedBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return;
    allNotesOff();
    std::fill_n(outL, numSamples, 0.0f);
    std::fill_n(outR, numSamples, 0.0f);
    ampFx_.setParams(patch_);
    ampFx_.processBlock(outL, outR, numSamples);
}

int Sys1mEngine::activeVoiceCount() const noexcept
{
    int n = 0;
    for (const auto& v : voices_)
        if (v.isActive()) ++n;
    return n;
}

} // namespace abd::sys1m::dsp
