#pragma once
// Sys1mEngine.h — 4-voice polyphonic / unison / mono-legato ACB engine for ABDRSYS1M.
// Pure C++20 (0% JUCE, 0 heap allocation, RT-safe, WASM-safe).

#include "Sys1mAmpFx.h"
#include "Sys1mCddBridge.h"
#include "Sys1mModulators.h"
#include "Sys1mPatch.h"
#include "Sys1mVoice.h"

#include <SynthCore/EngineTypes.h>

#include <array>
#include <cstddef>
#include <cstdint>

namespace abd::sys1m::dsp
{

class Sys1mEngine
{
public:
    static constexpr std::size_t kMaxVoices = 4;

    void prepare(abd::synth::PhaseReal sampleRate, int maxBlockSize = 256) noexcept;
    void reset() noexcept;

    void setPatch(const Sys1mPatch& patch) noexcept { patch_ = patch; }
    [[nodiscard]] Sys1mPatch& patch() noexcept { return patch_; }
    [[nodiscard]] const Sys1mPatch& patch() const noexcept { return patch_; }

    void noteOn(int midiNote, float velocity01) noexcept;
    void noteOff(int midiNote) noexcept;
    void allNotesOff() noexcept;
    void setPitchBend(float normMinus1To1) noexcept { pitchBend_ = std::clamp(normMinus1To1, -1.0f, 1.0f); }
    void setSustainPedal(bool down) noexcept;

    void handleMidiMessage(const uint8_t* data, std::size_t size) noexcept;
    int applyMidiCc(uint8_t cc, uint8_t value) noexcept { return applyWireCcToPatch(patch_, cc, value); }

    void renderBlock(float* outL, float* outR, int numSamples) noexcept;
    void renderBypassedBlock(float* outL, float* outR, int numSamples) noexcept;

    [[nodiscard]] int activeVoiceCount() const noexcept;

private:
    struct HeldKey { int note{-1}; float vel{0.0f}; };

    void pushHeldKey(int note, float vel) noexcept;
    void eraseHeldKey(int note) noexcept;
    std::size_t allocPolyVoice(int midiNote) noexcept;

    abd::synth::PhaseReal sampleRate_{48000.0};
    Sys1mPatch patch_{};
    Sys1mLfo sharedLfo_;
    Sys1mAmpFx ampFx_;
    std::array<Sys1mVoice, kMaxVoices> voices_;
    std::array<bool, kMaxVoices> keyHeld_{};
    std::array<bool, kMaxVoices> sustained_{};
    std::array<HeldKey, 16> heldStack_{};
    int heldCount_{0};
    uint32_t stampCounter_{0};
    std::size_t roundRobin_{0};
    float pitchBend_{0.0f};
    bool sustainDown_{false};
};

} // namespace abd::sys1m::dsp
