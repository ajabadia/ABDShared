#pragma once

#include "MikroViusFx.h"
#include "MikroViusParamMapper.h"

#include "DspCore/DspMath.h"
#include "DspCore/DspSafety.h"
#include "MikroViusReverb.h"
#include "DspEffects/DspOversamplingDistortion.h"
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
    MikroViusReverb reverb {};
    float delayModPhase { 0.0f };

    std::array<float, kShimSize> shimBufL {};
    std::uint32_t shimWrite { 0 };
    float shimPhaseA { 0.0f };
    float shimLfoPhase { 0.0f };
    float shimFbLp { 0.0f };
    float shimFbHp { 0.0f };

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
    // Send del delay: ley propia, llega al tope en el byte 96 (no en el 127).
    float delaySend { 0.0f };
    float wetScale { 1.0f };
    // Ganancia del seco con el reverb y con el delay: el Send lo baja en el tramo
    // alto y lo deja en cero en el 127 (ver kFxDryZeroByte).
    float dryGain { 1.0f };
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

// Estante de un polo: ganancia `gainLin` en el continuo, plano en agudos y
// 6 dB/oct entre medias. El estante de dos polos de ShelfFilter caia 12 dB/oct
// y dejaba el segundo armonico sin tocar, a diferencia de la referencia.
struct OnePoleShelf
{
    float lowpass { 0.0f };

    void reset() noexcept { lowpass = 0.0f; }

    [[nodiscard]] float process(float x, float a, float gainLin) noexcept
    {
        lowpass += a * (x - lowpass);
        return x + (gainLin - 1.0f) * lowpass;
    }
};

// Etapas del phaser: el modo es el indice (0..5) y da 1..6 etapas. El array de
// estado se dimensiona con esto, asi que el clamp de modos y el buffer quedan
// atados por el static_assert de abajo.
inline constexpr int kPhaserMaxModeIndex = 5;
inline constexpr int kFxMaxStages = kPhaserMaxModeIndex + 1;
static_assert(kFxMaxStages == 6, "phaser: 6 etapas maximas (modos 1..6)");

// Frecuencia de la etapa k (0..n-1) del phaser: reparto geometrico centrado en
// baseHz. Con n impar la etapa central vale exactamente baseHz; con n par el
// centro geometrico de las dos centrales lo vale. Entre etapas consecutivas el
// cociente es 2^(1/n).
[[nodiscard]] inline float phaserStageFreqHz(float baseHz, int k, int n) noexcept
{
    const float ctr = 0.5f * static_cast<float>(n - 1);
    return baseHz * abd::dsp::exp2((static_cast<float>(k) - ctr) / static_cast<float>(n));
}

struct VirusPhaserState
{
    std::array<std::array<float, 2 * kFxMaxStages>, 2> apZ {};
    std::array<float, 2> fbState {};
    float lfoPhase { 0.0f };

    void reset() noexcept
    {
        for (auto& ch : apZ) ch.fill(0.0f);
        fbState.fill(0.0f);
        lfoPhase = 0.0f;
    }
};

void processVirusPhaser(
    VirusPhaserState& st, float* chL, float* chR, int n,
    const std::array<std::uint8_t, kPatchSize>& b, float fs, float invFs,
    const MikroViusSharedTables& tables) noexcept;

} // namespace detail

struct MikroViusFx::FxBundle
{
    abd::dsp::DspOversamplingDistortion dist {};
    abd::dsp::DspVirusSaturation::State masterDistState {};
    abd::dsp::DspStereoChorus chorus {};
    detail::VirusPhaserState phaser {};
    abd::dsp::DspVocoderBank<32> vocoder {};
    abd::dsp::ShelfFilter eqHigh {};
    std::array<detail::OnePoleShelf, 2> eqLowShelf {};
    std::array<std::array<float, 2>, 2> eqMidZ {};
    std::array<std::array<float, 2>, 2> boostZ {};
    std::array<float, 2> chorusLpZ {}; // paso bajo del extra del chorus (byte 109)
    detail::FxSpaceBundle space {};
};

} // namespace abd::mikrovius
