#pragma once

#include "DspCore/DspMath.h"
#include "StructuredRompler/RomplerTypes.h"
#include "SynthCore/EngineTypes.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <type_traits>

namespace abd::synth::mc303
{

inline constexpr int kMaxVoices = 28;
inline constexpr int kMaxSplits = 12;
inline constexpr int kFactoryVaPresetCount = 8;
inline constexpr int kMaxBlockSamples = 2048;
inline constexpr float kStealFadeMs = 5.0f;
inline constexpr float kMuteGroupFadeMs = 2.0f;
inline constexpr float kCircuitBreakerLimit = 16.0f;

enum class ControlInputId : std::uint16_t
{
    None = 0,
    CutoffOffset = 1,
    ResonanceOffset = 2,
    FilterEnvDepth = 3,
    AmpEnvAttack = 4,
    AmpEnvDecay = 5,
    AmpEnvRelease = 6,
    LfoRate = 7,
    LfoDepth = 8,
    PitchOffset = 9,
    LevelOffset = 10,
    PanOffset = 11,
    Count = 12
};

struct Mc303KeySplit
{
    std::uint8_t lowNote { 0 };
    std::uint8_t highNote { 127 };
    std::uint8_t rootKey { 60 };
    std::uint16_t waveSlot { 0 };
};
static_assert(std::is_trivially_copyable_v<Mc303KeySplit>);

struct Mc303PartialParams
{
    bool enabled { false };
    std::uint16_t waveIndex { 0 };
    std::uint8_t vaWaveform { 0 }; // 0=Saw, 1=Square, 2=Tri, 3=Sine, 4=SuperSaw, 5=Noise
    std::int8_t coarseSt { 0 };
    float fineCents { 0.0f };
    float level { 0.8f };
    float pan { 0.0f };
    std::uint8_t velLo { 1 };
    std::uint8_t velHi { 127 };
    float pitchEnvDepthSt { 0.0f };
    float pitchAttackMs { 5.0f };
    float pitchDecayMs { 100.0f };
    float cutoffOffsetSt { 0.0f };
    std::uint8_t splitCount { 0 };
    std::array<Mc303KeySplit, kMaxSplits> splits {};
};
static_assert(std::is_trivially_copyable_v<Mc303PartialParams>);

struct Mc303DrumPadParams
{
    std::uint16_t waveIndex { 0 };
    std::uint8_t rootKey { 60 };
    std::int8_t coarseSt { 0 };
    float level { 1.0f };
    float pan { 0.0f };
    float reverbSend { 0.315f };
    float chorusSend { 0.0f };
    std::uint8_t muteGroup { 0 };
    std::uint8_t triggerMode { 0 }; // 0=OneShot, 1=Gated
    float cutoffHz { 20000.0f };
    float resonance { 0.0f };
    float attackMs { 0.0f };
    float decayMs { 350.0f };
    std::uint8_t vaKind { 0 }; // Fallback synth voice: 0=Kick, 1=Snare, 2=Hat, 3=Clap, 4=Tom, 5=Perc
};
static_assert(std::is_trivially_copyable_v<Mc303DrumPadParams>);

struct Mc303PatchState
{
    std::array<Mc303PartialParams, 2> partials {};
    float partBalance { 0.0f }; // -1 (P1) .. +1 (P2)

    float tvfCutoffHz { 12000.0f };
    float tvfResonance { 0.12f };
    float tvfEnvDepth { 0.2f };
    float tvfKeyfollow { 0.5f };
    float tvfVelSens { 0.25f };
    abd::rompler::Env4T4L tvfEnv { abd::rompler::makeEnv4T4L(0.0f, 0.0f, 5.0f, 60.0f, 220.0f, 250.0f, 1.0f, 0.7f, 0.5f, 0.0f) };

    abd::rompler::Env4T4L tvaEnv { abd::rompler::makeEnv4T4L(0.0f, 0.0f, 2.0f, 40.0f, 180.0f, 180.0f, 1.0f, 0.85f, 0.75f, 0.0f) };
    float tvaVelSens { 0.5f };
    float tvaPanKeyfollow { 0.0f };
    float tonePan { 0.0f };
    float toneLevel { 0.787f };

    float lfoRateHz { 3.5f };
    float lfoDepth { 0.0f };
    float lfoDelayMs { 0.0f };
    std::uint8_t lfoWaveform { 0 }; // 0=Tri, 1=Sin, 2=Saw, 3=Sqr, 4=S&H
    bool lfoBpmSync { false };
    float lfoToTvf { 0.0f };
    float lfoToTva { 0.0f };

    bool voiceMono { false };
    bool voicePortaOn { false };
    float voicePortaTimeMs { 0.0f };
    bool voiceLegato { false };
    int voiceBendRange { 2 };
    int voiceOctaveShift { 0 };

    float fxReverbSend { 0.315f };
    float fxChorusSend { 0.0f };
    float fxDelaySend { 0.0f };
    std::uint8_t fxReverbMacro { 3 };
    float fxReverbTime { 0.5f };
    std::uint8_t fxChorusMacro { 2 };
    float fxChorusRate { 0.35f };
    float fxChorusDepth { 0.5f };
    float fxChorusFeedback { 0.25f };
    std::uint8_t fxDelayMacro { 0 };
    float fxDelayTimeMs { 250.0f };
    float fxDelayFeedback { 0.38f };
    bool fxBypassInternal { false };

    bool drumMode { false };
    std::uint8_t selectedDrumNote { 36 };
    std::array<Mc303DrumPadParams, 128> drumPads {};
};
static_assert(std::is_trivially_copyable_v<Mc303PatchState>);

struct VoiceModFrame
{
    float masterPitchSt { 0.0f };
    float modWheel01 { 0.0f };
    float cutoffScale { 1.0f };
    float resoAdd { 0.0f };
    float envDepthAdd { 0.0f };
    float effLfoHz { 3.5f };
    float lfoDepthAdd { 0.0f };
    float smoothCutoffHz { 12000.0f };
    float smoothReso { 0.12f };
    float smoothTonePan { 0.0f };
    float aftertouch01 { 0.0f };
};

[[nodiscard]] inline float flushDenormal(float x) noexcept
{
    return (x > -1e-30f && x < 1e-30f) ? 0.0f : x;
}

[[nodiscard]] inline float softClipMaster(float x) noexcept
{
    return (x >= -0.9f && x <= 0.9f) ? x : std::tanh(x);
}

[[nodiscard]] inline float sanitizeSample(float x, bool& tripped) noexcept
{
    if (!std::isfinite(x))
    {
        tripped = true;
        return 0.0f;
    }
    if (x > kCircuitBreakerLimit || x < -kCircuitBreakerLimit)
    {
        tripped = true;
        return 0.0f;
    }
    return flushDenormal(x);
}

[[nodiscard]] inline float midiNoteToHzFast(float note) noexcept
{
    return 440.0f * abd::dsp::exp2((note - 69.0f) * (1.0f / 12.0f));
}

[[nodiscard]] inline float semitonesToRatioFast(float st) noexcept
{
    return abd::dsp::exp2(st * (1.0f / 12.0f));
}

[[nodiscard]] inline float expMap(float norm01, float lo, float hi) noexcept
{
    const float t = std::clamp(norm01, 0.0f, 1.0f);
    return lo * abd::dsp::pow(hi / lo, t);
}

} // namespace abd::synth::mc303
