#pragma once

#include "DspCore/DspFilterTpt.h"
#include "DspCore/DspMoogLadder.h"
#include "DspEffects/DspVirusSaturation.h"
#include "MikroViusParamMapper.h"
#include "MikroViusPatch.h"
#include "MikroViusTables.h"
#include "SynthCore/LinearSmoother.h"

#include <array>
#include <cstdint>

namespace abd::mikrovius
{

struct ControlOffsets
{
    float cutoff { 0.0f };       // [-1..1] -> +/- 64 steps
    float resonance { 0.0f };    // [-1..1] -> +/- 64 steps
    float filterEnv { 0.0f };    // [-1..1] -> +/- 64 steps
    float ampAttack { 0.0f };    // [-1..1] -> +/- 48 steps
    float ampDecay { 0.0f };     // [-1..1] -> +/- 48 steps
    float ampSustain { 0.0f };   // [-1..1] -> +/- 64 steps
    float ampRelease { 0.0f };   // [-1..1] -> +/- 48 steps
    float lfoDepth { 0.0f };     // [-1..1] -> +/- 64 steps
    float volume { 0.0f };       // [-1..1] -> +/- 12 dB
    float pan { 0.0f };          // [-1..1] -> +/- 1.0
    float glide { 0.0f };        // [-1..1] -> +/- 48 steps
    float pitchBend { 0.0f };    // [-1..1]
    float modWheel { 0.0f };     // [0..1]
    float aftertouch { 0.0f };   // [0..1]
    // MPE: per-note expression of this voice. Zero in normal mode, so the
    // master-channel path renders exactly as before.
    float mpePitchBend { 0.0f }; // [-1..1] share of the bend range
    float mpePressure { 0.0f };  // [0..1] pressure of this note
    double bpm { 120.0 };
};

struct EnvelopeState
{
    enum class Stage : std::uint8_t { Idle = 0, Attack, Decay, Sustain, Release };

    Stage stage { Stage::Idle };
    float level { 0.0f };
    float prevLevel { 0.0f };
    float attackFrames { 0.0f };
    float attackStart { 0.0f };
    float attackLen { 0.0f };

    void trigger(bool resetLevel) noexcept
    {
        if (resetLevel)
            level = 0.0f;
        prevLevel = level;
        attackStart = level;
        attackFrames = 0.0f;
        stage = Stage::Attack;
    }

    void release() noexcept
    {
        if (stage != Stage::Idle)
            stage = Stage::Release;
    }

    void reset() noexcept
    {
        stage = Stage::Idle;
        level = 0.0f;
        prevLevel = 0.0f;
        attackFrames = 0.0f;
        attackStart = 0.0f;
        attackLen = 0.0f;
    }
};

struct LfoState
{
    float phase { 0.0f };
    float out { 0.0f };
    float shValue { 0.0f };
    float shNext { 0.0f };
    std::uint32_t rng { 0x12345678u };
    bool done { false };

    void reset(float initialPhase, std::uint32_t seed) noexcept
    {
        phase = initialPhase;
        out = 0.0f;
        shValue = 0.0f;
        shNext = 0.0f;
        rng = seed ? seed : 0x9E3779B9u;
        done = false;
    }
};

struct MikroViusVoice
{
    bool active { false };
    bool gate { false };
    bool sustained { false };
    int midiNote { 60 };
    int channel { 0 };           // 0 = master/global, 1..15 = MPE member
    float velocity01 { 0.8f };
    std::uint32_t age { 0 };

    int unisonIndex { 0 };
    int unisonCount { 1 };

    float currentPitchNote { 60.0f };
    float targetPitchNote { 60.0f };
    float noteTimeSec { 0.0f };

    double ph1 { 0.0 };
    double ph2 { 0.0 };
    double ph3 { 0.0 };
    double phSub { 0.0 };

    float noiseLp { 0.0f };
    float noiseHp { 0.0f };
    float oscLp { 0.0f };
    float oscLp2 { 0.0f };
    std::uint32_t rng { 0x6D2B79F5u };

    // Canonical ABDShared::DspCore filters + ADR-002 per-sample smoothers
    abd::dsp::FilterTpt f1 {};
    abd::dsp::FilterTpt f2a {};
    abd::dsp::FilterTpt f2b {};
    abd::dsp::MoogLadderVCF ladder {};

    abd::synth::LinearSmoother<float> cut1Smoother { 1000.0f };
    abd::synth::LinearSmoother<float> cut2Smoother { 1000.0f };
    abd::synth::LinearSmoother<float> res1Smoother { 0.0f };
    abd::synth::LinearSmoother<float> res2Smoother { 0.0f };
    bool snapFilterSmoothers { true };

    abd::dsp::DspVirusSaturation::State satState {};

    EnvelopeState ampEnv {};
    EnvelopeState filtEnv {};
    std::array<LfoState, 3> lfos {};

    float lastGainL { 0.0f };
    float lastGainR { 0.0f };
    bool firstBlock { true };
    double voiceSampleRate { 44100.0 };

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;
    void startNote(int note, float vel01, int uniIdx, int uniCount, float startNotePitch,
                   bool legato, const MikroViusPatch& patch, std::uint32_t seed, std::uint32_t ageStamp) noexcept;

    // Renders `numSamples` (<= 128) and accumulates into outL / outR.
    // Returns false if the voice finished and went idle.
    bool processBlock(float* outL, float* outR, int numSamples, float sampleRate,
                      const MikroViusPatch& patch, const ControlOffsets& ctrl,
                      const MikroViusSharedTables& tables) noexcept;
};

} // namespace abd::mikrovius
