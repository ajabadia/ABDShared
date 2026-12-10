#pragma once

#include "MikroViusVoice.h"
#include "DspCore/DspMath.h"

namespace abd::mikrovius::detail
{

inline constexpr float kTwoPi = 6.2831853071795864769f;
inline constexpr float kPi = 3.14159265358979323846f;
inline constexpr float kInvLn2 = 1.4426950408889634f;

struct VoiceModResult
{
    bool ampIdle { false };
    float aEnvLvl { 0.0f };
    float fEnvLvl { 0.0f };
    float lfo1 { 0.0f };
    float lfo2 { 0.0f };
    float lfo3 { 0.0f };
    float modCut1 { 0.0f };
    float modCut2 { 0.0f };
    float modReso1 { 0.0f };
    float modReso2 { 0.0f };
    float modFenv1 { 0.0f };
    float modFenv2 { 0.0f };
    float modPitch1 { 0.0f };
    float modPitch2 { 0.0f };
    float modShape1 { 0.0f };
    float modShape2 { 0.0f };
    float modPw1 { 0.0f };
    float modPw2 { 0.0f };
    float modFm { 0.0f };
    float modPan { 0.0f };
    float modOscBal { 0.0f };
    float modAmp { 0.0f };
    float modFilterBal { 0.0f };
    float modSubVol { 0.0f };
    float modNoiseVol { 0.0f };
    float modRingVol { 0.0f };
    float modOsc3Pitch { 0.0f };
    float modDetune2 { 0.0f };
};

[[nodiscard]] inline float nextRandBipolar(std::uint32_t& state) noexcept
{
    state ^= state << 13;
    state ^= state >> 17;
    state ^= state << 5;
    return static_cast<float>(static_cast<std::int32_t>(state)) * (1.0f / 2147483648.0f);
}

[[nodiscard]] VoiceModResult evaluateVoiceModulation(
    MikroViusVoice& voice, float blockSec, const MikroViusPatch& patch,
    const ControlOffsets& ctrl, const MikroViusSharedTables& tables) noexcept;

void renderVoiceBlock(
    MikroViusVoice& voice, float* outL, float* outR, int numSamples, float fs,
    float invFs, float blockSec, const MikroViusPatch& patch,
    const ControlOffsets& ctrl, const MikroViusSharedTables& tables,
    const VoiceModResult& mod) noexcept;

} // namespace abd::mikrovius::detail
