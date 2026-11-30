/*
  RolandS7xxCore.h — tipos, tabla de 40 parametros, curvas fisicas y estructuras
  de voz/zona para el motor clean-room Roland S-7xx / S-5xx.
*/
#pragma once

#include "RolandS7xxFilter.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace abd::synth::roland_s7xx
{

inline constexpr int kZoneCount = 64;
inline constexpr int kSmtLayers = 4;
inline constexpr int kMaxVoices = 32;
inline constexpr std::uint64_t kQ32One = std::uint64_t{ 1 } << 32;

enum class HardwareGen : int { S7xx16Bit = 0, S5xx12Bit = 1 };

enum class ParamId : int
{
    PatchLevel, PatchPan, OctaveShift, CoarseTune, FineTune, AnalogFeel, Priority,
    PartialLevel, PartialPan,
    FilterMode, Cutoff, Resonance, CutoffKeyFollow,
    TvfVelSens, TvfEnvDepth,
    TvfT1, TvfL1, TvfT2, TvfL2, TvfT3, TvfL3, TvfT4, TvfL4,
    TvaVelSens, TvaLevelKeyFollow,
    TvaT1, TvaL1, TvaT2, TvaL2, TvaT3, TvaL3, TvaT4,
    LfoWaveform, LfoRate, LfoDelay, LfoKeySync,
    LfoPitchDepth, LfoTvfDepth, LfoTvaDepth, LfoPanDepth,
    HardwareMode,
    Count
};

inline constexpr int kParamCount = static_cast<int>(ParamId::Count);

struct ParamInfo { const char* key; float lo; float hi; float def; };

inline constexpr ParamInfo kParamInfo[kParamCount] = {
    { "patchLevel", 0.0f, 127.0f, 127.0f },
    { "patchPan", -64.0f, 63.0f, 0.0f },
    { "octaveShift", -2.0f, 2.0f, 0.0f },
    { "coarseTune", -48.0f, 48.0f, 0.0f },
    { "fineTune", -50.0f, 50.0f, 0.0f },
    { "analogFeel", 0.0f, 127.0f, 0.0f },
    { "priority", 0.0f, 1.0f, 1.0f },
    { "partialLevel", 0.0f, 127.0f, 127.0f },
    { "partialPan", -64.0f, 63.0f, 0.0f },
    { "filterMode", 0.0f, 3.0f, 1.0f },
    { "cutoff", 0.0f, 127.0f, 127.0f },
    { "resonance", 0.0f, 127.0f, 0.0f },
    { "cutoffKeyFollow", 0.0f, 200.0f, 100.0f },
    { "tvfVelSens", -64.0f, 63.0f, 0.0f },
    { "tvfEnvDepth", -64.0f, 63.0f, 0.0f },
    { "tvfT1", 0.0f, 127.0f, 127.0f }, { "tvfL1", 0.0f, 127.0f, 127.0f },
    { "tvfT2", 0.0f, 127.0f, 80.0f },  { "tvfL2", 0.0f, 127.0f, 100.0f },
    { "tvfT3", 0.0f, 127.0f, 60.0f },  { "tvfL3", 0.0f, 127.0f, 80.0f },
    { "tvfT4", 0.0f, 127.0f, 70.0f },  { "tvfL4", 0.0f, 127.0f, 0.0f },
    { "tvaVelSens", -64.0f, 63.0f, 32.0f },
    { "tvaLevelKeyFollow", -100.0f, 100.0f, 0.0f },
    { "tvaT1", 0.0f, 127.0f, 127.0f }, { "tvaL1", 0.0f, 127.0f, 127.0f },
    { "tvaT2", 0.0f, 127.0f, 80.0f },  { "tvaL2", 0.0f, 127.0f, 110.0f },
    { "tvaT3", 0.0f, 127.0f, 60.0f },  { "tvaL3", 0.0f, 127.0f, 100.0f },
    { "tvaT4", 0.0f, 127.0f, 75.0f },
    { "lfoWaveform", 0.0f, 7.0f, 0.0f },
    { "lfoRate", 0.0f, 127.0f, 45.0f },
    { "lfoDelay", 0.0f, 127.0f, 0.0f },
    { "lfoKeySync", 0.0f, 1.0f, 0.0f },
    { "lfoPitchDepth", -64.0f, 63.0f, 0.0f },
    { "lfoTvfDepth", -64.0f, 63.0f, 0.0f },
    { "lfoTvaDepth", -64.0f, 63.0f, 0.0f },
    { "lfoPanDepth", -64.0f, 63.0f, 0.0f },
    { "hardwareMode", 0.0f, 1.0f, 0.0f },
};

inline int hzToTvf(float hz) noexcept
{
    if (!(hz > 20.0f)) return 0;
    if (hz >= 20000.0f) return 127;
    return std::clamp(static_cast<int>(std::lround(127.0f * std::log(hz / 20.0f) / std::log(1000.0f))), 0, 127);
}

inline float tvfToHz(int tvf) noexcept
{
    const float norm = static_cast<float>(std::clamp(tvf, 0, 127)) / 127.0f;
    return 20.0f * std::pow(1000.0f, norm);
}

inline int msToRate(float ms) noexcept
{
    if (!(ms > 4.0f)) return 127;
    const float rate = 127.0f - 12.0f * std::log2(ms / 4.0f);
    return std::clamp(static_cast<int>(std::lround(rate)), 0, 127);
}

inline float rateToMs(int rate) noexcept
{
    const float clamped = static_cast<float>(std::clamp(rate, 0, 127));
    return 4.0f * std::pow(2.0f, (127.0f - clamped) / 12.0f);
}

struct SmtLayer
{
    abd::rompler::WaveHandle wave { abd::rompler::kInvalidWaveHandle };
    int velLow { 1 };
    int velHigh { 127 };
    int fadeLow { 0 };
    int fadeHigh { 0 };
    float pan { 0.0f };   // -1..+1
    float level { 1.0f }; // 0..1
};

struct Zone
{
    int lowNote { 0 };
    int highNote { -1 };
    int rootKey { 60 };
    float fineCents { 0.0f };
    int loopStart { 0 };
    int loopEnd { 0 };
    bool loopEnable { false };
    std::array<SmtLayer, kSmtLayers> smt {};
};

struct Env4T4L
{
    enum class Stage { Idle, T1, T2, T3, Sustain, T4 };
    Stage stage { Stage::Idle };
    float level { 0.0f };
    float startLevel { 0.0f };
    float targetLevel { 0.0f };
    float phase { 0.0f };
    float durSec { 0.01f };

    void trigger(float l1, float t1Sec) noexcept
    {
        stage = Stage::T1;
        level = 0.0f;
        startLevel = 0.0f;
        targetLevel = l1;
        phase = 0.0f;
        durSec = std::max(0.001f, t1Sec);
    }

    void release(float t4Sec, float l4) noexcept
    {
        if (stage == Stage::Idle) return;
        stage = Stage::T4;
        startLevel = level;
        targetLevel = l4;
        phase = 0.0f;
        durSec = std::max(0.002f, t4Sec);
    }

    float step(float dt, float l2, float t2Sec, float l3, float t3Sec) noexcept;
};

struct Voice
{
    bool active { false };
    bool releasing { false };
    int note { 60 };
    float velocity { 1.0f };
    int zoneIndex { -1 };
    std::uint64_t age { 0 };
    float analogDriftCents { 0.0f };
    std::array<std::uint64_t, kSmtLayers> phaseQ32 {};
    std::array<float, kSmtLayers> layerGain {};
    Env4T4L tvaEnv {};
    Env4T4L tvfEnv {};
    RolandS7xxFilter filterL {};
    RolandS7xxFilter filterR {};
};

[[nodiscard]] int paramIndex(std::string_view key) noexcept;
void fillDefaultParams(std::array<float, kParamCount>& out) noexcept;

} // namespace abd::synth::roland_s7xx
