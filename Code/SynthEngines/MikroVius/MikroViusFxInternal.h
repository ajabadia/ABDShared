#pragma once

#include "MikroViusFx.h"
#include "MikroViusParamMapper.h"

#include "DspCore/DspMath.h"
#include "DspCore/DspSafety.h"
#include "DspEffects/DspFdnReverb.h"
#include "DspEffects/DspOversamplingDistortion.h"
#include "DspEffects/DspPhaser.h"
#include "DspEffects/DspStereoChorus.h"
#include "DspEffects/DspStereoDelay.h"
#include "DspEffects/DspVirusSaturation.h"
#include "DspEffects/DspVocoder.h"
#include "DspEffects/ShelfFilter.h"

#include <algorithm>
#include <array>
#include <cstdint>

namespace abd::mikrovius
{

inline constexpr float kFxTwoPi = 6.2831853071795864769f;
inline constexpr int kFxScratchFrames = 128;
inline constexpr std::uint32_t kShimSize = 4096u;
inline constexpr std::uint32_t kShimMask = kShimSize - 1u;

namespace detail
{

struct FxSpaceBundle
{
    abd::dsp::DspStereoDelay delay {};
    abd::dsp::DspFdnReverb reverb {};
    float delayModPhase { 0.0f };

    std::array<float, kShimSize> shimBufL {};
    std::uint32_t shimWrite { 0 };
    float shimPhaseA { 0.0f };
    float shimLfoPhase { 0.0f };

    std::array<float, kFxScratchFrames> inL {};
    std::array<float, kFxScratchFrames> inR {};
    std::array<float, kFxScratchFrames> wetL {};
    std::array<float, kFxScratchFrames> wetR {};
};

struct SpaceParams
{
    bool delayOn { false };
    bool reverbOn { false };
    bool shimOn { false };
    float send { 0.0f };
    float baseDelayNorm { 0.0f };
    float delayModDepth { 0.0f };
    float delayModHz { 0.0f };
    float shimAmt { 0.0f };
    float shimLayers { 0.35f };
    float shimModDepth { 0.0f };
};

[[nodiscard]] SpaceParams prepareDelayOrReverb(
    FxSpaceBundle& spBuf, const MikroViusPatch& patch,
    double bpm, const MikroViusSharedTables& tables) noexcept;

void processDelayOrReverbShimmer(
    FxSpaceBundle& spBuf, float* chL, float* chR, int n,
    float invFs, const SpaceParams& sp) noexcept;

} // namespace detail

struct MikroViusFx::FxBundle
{
    abd::dsp::DspOversamplingDistortion dist {};
    abd::dsp::DspVirusSaturation::State masterDistState {};
    abd::dsp::DspStereoChorus chorus {};
    abd::dsp::DspPhaser phaser {};
    abd::dsp::DspVocoderBank<32> vocoder {};
    abd::dsp::ShelfFilter eqLow {};
    abd::dsp::ShelfFilter eqHigh {};
    std::array<std::array<float, 2>, 2> eqMidZ {};
    std::array<std::array<float, 2>, 2> boostZ {};
    detail::FxSpaceBundle space {};
};

} // namespace abd::mikrovius
