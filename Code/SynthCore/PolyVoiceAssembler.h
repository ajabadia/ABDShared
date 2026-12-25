#pragma once

#include "DspCore/DspMath.h"
#include "DspCore/LegoConcepts.h"
#include "SynthCore/LinearSmoother.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>

namespace abd::synth
{

enum class AssemblerPolyMode : std::uint8_t
{
    Poly1 = 0,
    Poly2 = 1,
    Unison = 2
};

template <typename VoiceT, std::size_t MaxVoices = 8>
class PolyVoiceAssembler
{
public:
    static constexpr std::size_t kMaxVoices = MaxVoices;

    struct SlotState
    {
        int midiNote { -1 };
        bool keyHeld { false };
        bool latched { false };
        std::uint32_t triggerStamp { 0 };
        float lastSample { 0.0f };
        float stealAmp { 0.0f };
        int stealRemain { 0 };
        float pitchOffsetCents { 0.0f };
        float cutoffOffsetNorm { 0.0f };
        float vcaGain { 1.0f };
        float thermalCents { 0.0f };
        float thermalTargetCents { 0.0f };
    };

    PolyVoiceAssembler() noexcept { reseedDispersion(106u, 0.0f, 0.0f, 0.0f); }

    void prepare(abd::dsp::PhaseReal sampleRate, int maxBlockSize = 256) noexcept
    {
        sampleRate_ = (sampleRate > static_cast<abd::dsp::PhaseReal>(1000.0))
                          ? sampleRate
                          : static_cast<abd::dsp::PhaseReal>(44100.0);
        maxBlockSize_ = std::max(1, maxBlockSize);
        stealRampSamples_ = std::max(16, static_cast<int>(sampleRate_ * static_cast<abd::dsp::PhaseReal>(0.0015)));
        gainSmoother_.reset(static_cast<double>(sampleRate_), 0.005);
        pitchBendSmoother_.reset(static_cast<double>(sampleRate_), 0.004);
        for (auto& v : voices_) v.prepare(sampleRate_, maxBlockSize_);
        reset();
    }

    void reset() noexcept
    {
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            voices_[i].reset();
            slots_[i].midiNote = -1;
            slots_[i].keyHeld = false;
            slots_[i].latched = false;
            slots_[i].triggerStamp = 0;
            slots_[i].lastSample = 0.0f;
            slots_[i].stealAmp = 0.0f;
            slots_[i].stealRemain = 0;
        }
        roundRobin_ = 0;
        stampCounter_ = 0;
        sustainDown_ = false;
        gainSmoother_.setCurrentAndTargetValue(masterGain_);
        pitchBendSmoother_.setCurrentAndTargetValue(pitchBendSemitones_);
    }

    void setPolyMode(AssemblerPolyMode mode) noexcept { polyMode_ = mode; }
    [[nodiscard]] AssemblerPolyMode getPolyMode() const noexcept { return polyMode_; }
    void setMasterGain(float gain) noexcept { masterGain_ = std::clamp(gain, 0.0f, 2.0f); gainSmoother_.setTargetValue(masterGain_); }
    void setPitchBendSemitones(float semitones) noexcept { pitchBendSemitones_ = std::clamp(semitones, -24.0f, 24.0f); pitchBendSmoother_.setTargetValue(pitchBendSemitones_); }
    void setUnisonDetuneCents(float cents) noexcept { unisonDetuneCents_ = std::clamp(cents, 0.0f, 50.0f); }

    void reseedDispersion(std::uint32_t seed, float pitchSpreadCents = 4.0f,
                          float cutoffSpreadNorm = 0.03f, float vcaSpreadRatio = 0.024f) noexcept
    {
        std::uint32_t s = (seed != 0u) ? seed : 106u;
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            slots_[i].pitchOffsetCents = nextBipolar(s) * pitchSpreadCents;
            slots_[i].cutoffOffsetNorm = nextBipolar(s) * cutoffSpreadNorm;
            slots_[i].vcaGain = 1.0f + nextBipolar(s) * vcaSpreadRatio;
            slots_[i].thermalCents = 0.0f;
            slots_[i].thermalTargetCents = 0.0f;
        }
        thermalSeed_ = (s != 0u) ? (s ^ 0x9E3779B9u) : 0x106A55E5u;
    }

    void stepThermalDrift(float maxDriftCents = 2.0f, float migrationRate = 0.002f) noexcept
    {
        for (auto& sl : slots_)
        {
            if (std::abs(sl.thermalCents - sl.thermalTargetCents) < 0.05f)
                sl.thermalTargetCents = nextBipolar(thermalSeed_) * maxDriftCents;
            sl.thermalCents += migrationRate * (sl.thermalTargetCents - sl.thermalCents);
        }
    }

    void setSustainPedal(bool down) noexcept
    {
        if (sustainDown_ == down) return;
        sustainDown_ = down;
        if (!down)
        {
            for (std::size_t i = 0; i < MaxVoices; ++i)
            {
                if (slots_[i].latched && !slots_[i].keyHeld)
                {
                    slots_[i].latched = false;
                    voices_[i].noteOff();
                }
            }
        }
    }

    void noteOn(int midiNote, float velocity01) noexcept
    {
        const float vel = std::clamp(velocity01, 0.0f, 1.0f);
        if (polyMode_ == AssemblerPolyMode::Unison)
        {
            for (std::size_t i = 0; i < MaxVoices; ++i) triggerSlot(i, midiNote, vel);
            return;
        }
        const std::size_t chosen = selectStealSlot(midiNote);
        const bool isRetrigger = voices_[chosen].isActive() && slots_[chosen].midiNote == midiNote;
        triggerSlot(chosen, midiNote, vel);
        if (!isRetrigger) roundRobin_ = (chosen + 1) % MaxVoices;
    }

    void noteOff(int midiNote) noexcept
    {
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            if (slots_[i].midiNote == midiNote && slots_[i].keyHeld)
            {
                slots_[i].keyHeld = false;
                if (sustainDown_) slots_[i].latched = true;
                else voices_[i].noteOff();
            }
        }
    }

    void allNotesOff() noexcept
    {
        sustainDown_ = false;
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            slots_[i].keyHeld = false;
            slots_[i].latched = false;
            if (voices_[i].isActive()) voices_[i].noteOff();
        }
    }

    [[nodiscard]] std::size_t getActiveVoiceCount() const noexcept
    {
        std::size_t n = 0;
        for (const auto& v : voices_) if (v.isActive()) ++n;
        return n;
    }

    [[nodiscard]] float voicePitchRatio(std::size_t slot, int midiNote) const noexcept
    {
        if (slot >= MaxVoices) return 1.0f;
        const float oct = static_cast<float>(midiNote - 60) / 12.0f;
        const float cents = slots_[slot].thermalCents + oct * slots_[slot].pitchOffsetCents + unisonOffsetCents(slot);
        return abd::dsp::exp2(cents / 1200.0f);
    }

    [[nodiscard]] float voiceCutoffOffsetNorm(std::size_t slot) const noexcept { return (slot < MaxVoices) ? slots_[slot].cutoffOffsetNorm : 0.0f; }
    [[nodiscard]] float voiceVcaGain(std::size_t slot) const noexcept { return (slot < MaxVoices) ? slots_[slot].vcaGain : 1.0f; }
    [[nodiscard]] const VoiceT& voiceAt(std::size_t slot) const noexcept { return voices_[slot]; }

    template <typename PatchT>
    [[nodiscard]] bool renderBlock(const PatchT& patch, float* outL, float* outR, int numSamples) noexcept
    {
        static_assert(abd::dsp::PolyVoiceBlueprint<VoiceT, PatchT>,
                      "VoiceT must satisfy abd::dsp::PolyVoiceBlueprint<VoiceT, PatchT>");
        if (numSamples <= 0 || !outL || !outR) return false;
        if (!hasAnyActivity())
        {
            std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
            std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
            return false;
        }
        for (int s = 0; s < numSamples; ++s)
        {
            const float gain = gainSmoother_.getNextValue();
            const float bendRatio = abd::dsp::exp2(pitchBendSmoother_.getNextValue() / 12.0f);
            float mix = 0.0f;
            for (std::size_t i = 0; i < MaxVoices; ++i)
            {
                auto& sl = slots_[i];
                if (voices_[i].isActive())
                {
                    const float pRatio = bendRatio * voicePitchRatio(i, sl.midiNote);
                    const float y = voices_[i].renderSample(patch, pRatio) * sl.vcaGain;
                    sl.lastSample = y;
                    mix += y;
                }
                else
                {
                    sl.lastSample = 0.0f;
                }
                if (sl.stealRemain > 0)
                {
                    const float frac = static_cast<float>(sl.stealRemain) / static_cast<float>(stealRampSamples_);
                    mix += sl.stealAmp * frac;
                    --sl.stealRemain;
                }
            }
            const float out = mix * gain;
            outL[s] = out;
            outR[s] = out;
        }
        return true;
    }

private:
    static float nextBipolar(std::uint32_t& state) noexcept
    {
        state = state * 1664525u + 1013904223u;
        return static_cast<float>(state >> 8) * (2.0f / 16777215.0f) - 1.0f;
    }

    float unisonOffsetCents(std::size_t slot) const noexcept
    {
        if (polyMode_ != AssemblerPolyMode::Unison || MaxVoices <= 1 || unisonDetuneCents_ <= 0.0f) return 0.0f;
        const float norm = (static_cast<float>(slot) / static_cast<float>(MaxVoices - 1)) * 2.0f - 1.0f;
        return norm * unisonDetuneCents_;
    }

    bool hasAnyActivity() const noexcept
    {
        for (std::size_t i = 0; i < MaxVoices; ++i)
            if (voices_[i].isActive() || slots_[i].stealRemain > 0) return true;
        return false;
    }

    void triggerSlot(std::size_t idx, int midiNote, float vel01) noexcept
    {
        auto& sl = slots_[idx];
        if (voices_[idx].isActive())
        {
            sl.stealAmp = sl.lastSample;
            sl.stealRemain = stealRampSamples_;
        }
        voices_[idx].reset();
        sl.midiNote = midiNote;
        sl.keyHeld = true;
        sl.latched = false;
        sl.triggerStamp = ++stampCounter_;
        voices_[idx].noteOn(midiNote, vel01);
    }

    std::size_t selectStealSlot(int incomingNote) const noexcept
    {
        // 1. Repeated-note protection (Poly2 or active same-note)
        for (std::size_t i = 0; i < MaxVoices; ++i)
            if (voices_[i].isActive() && slots_[i].midiNote == incomingNote) return i;
        // 2. Free voice from round-robin cursor
        for (std::size_t off = 0; off < MaxVoices; ++off)
        {
            const std::size_t idx = (roundRobin_ + off) % MaxVoices;
            if (!voices_[idx].isActive()) return idx;
        }
        // 3. Latched by sustain pedal with key released
        for (std::size_t i = 0; i < MaxVoices; ++i)
            if (voices_[i].isActive() && slots_[i].latched && !slots_[i].keyHeld) return i;
        // 4. Releasing voice closest to silence
        std::size_t bestIdx = MaxVoices;
        float lowestAmp = 9999.0f;
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            if (voices_[i].isActive() && (voices_[i].isReleasing() || !slots_[i].keyHeld))
            {
                const float lvl = voices_[i].getEnvelopeLevel();
                if (lvl < lowestAmp) { lowestAmp = lvl; bestIdx = i; }
            }
        }
        if (bestIdx < MaxVoices) return bestIdx;
        // 5. FIFO oldest held note
        std::uint32_t oldest = 0xFFFFFFFFu;
        bestIdx = 0;
        for (std::size_t i = 0; i < MaxVoices; ++i)
        {
            if (slots_[i].triggerStamp < oldest) { oldest = slots_[i].triggerStamp; bestIdx = i; }
        }
        return bestIdx;
    }

    std::array<VoiceT, MaxVoices> voices_ {};
    std::array<SlotState, MaxVoices> slots_ {};
    abd::dsp::PhaseReal sampleRate_ { static_cast<abd::dsp::PhaseReal>(44100.0) };
    int maxBlockSize_ { 256 };
    int stealRampSamples_ { 64 };
    AssemblerPolyMode polyMode_ { AssemblerPolyMode::Poly1 };
    std::size_t roundRobin_ { 0 };
    std::uint32_t stampCounter_ { 0 };
    std::uint32_t thermalSeed_ { 0x106A55E5u };
    bool sustainDown_ { false };
    float masterGain_ { 0.8f };
    float pitchBendSemitones_ { 0.0f };
    float unisonDetuneCents_ { 12.0f };
    LinearSmoother<float> gainSmoother_ { 0.8f };
    LinearSmoother<float> pitchBendSmoother_ { 0.0f };
};

} // namespace abd::synth
