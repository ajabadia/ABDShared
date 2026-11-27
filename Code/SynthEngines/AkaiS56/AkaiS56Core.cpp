/*
  AkaiS56Core.cpp — primitivas de tiempo real del port S5000/S6000.

  Todas las curvas se leen de AkaiS56Curves; aqui no hay constantes de escala
  duplicadas. Un `optional` vacio se sustituye por el extremo INFERIOR de la
  curva (el mas corto/lento), nunca por cero: cero seria silencio o division
  por cero, no un valor "sin medir".
*/
#include "AkaiS56Core.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s56
{
namespace
{
constexpr float kPi = 3.14159265358979323846f;
constexpr float kMinEnv = 0.0005f;
} // namespace

int paramIndex(std::string_view key) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        if (key == kParamInfo[i].key)
            return i;
    return -1;
}

float envTime(float param01) noexcept
{
    const auto reading = readNormalized(CurveId::EnvelopeTime, param01);
    return reading.value.value_or(curveInfo(CurveId::EnvelopeTime).domainLo);
}

float lfoRateHz(float param01, double bpm, bool sync) noexcept
{
    const auto reading = readNormalized(CurveId::LfoRateHz, param01);
    const float free = reading.value.value_or(curveInfo(CurveId::LfoRateHz).domainLo);
    if (!sync || bpm <= 0.0)
        return free;
    // Sincronizacion propia: el LFO da un numero entero de ciclos por pulso.
    const float beatHz = static_cast<float>(bpm) / 60.0f;
    const int cycles = std::max(1, static_cast<int>(std::lround(free / beatHz)));
    return static_cast<float>(cycles) * beatHz;
}

float lfoValue(LfoWave wave, double phase) noexcept
{
    const double p = phase - std::floor(phase);
    switch (wave)
    {
        case LfoWave::Triangle:
            return static_cast<float>(4.0 * std::abs(p - 0.5) - 1.0);
        case LfoWave::Square:
        case LfoWave::SquarePlus:
        case LfoWave::SquareMinus:
        {
            const float s = p < 0.5 ? 1.0f : -1.0f;
            if (wave == LfoWave::SquarePlus) return (s + 1.0f) * 0.5f;
            if (wave == LfoWave::SquareMinus) return (s - 1.0f) * 0.5f;
            return s;
        }
        case LfoWave::SawUp:
            return static_cast<float>(2.0 * p - 1.0);
        case LfoWave::SawDown:
            return static_cast<float>(1.0 - 2.0 * p);
        case LfoWave::Random:
        {
            const std::uint64_t step = static_cast<std::uint64_t>(p * 1024.0);
            std::uint64_t h = step * 6364136223846793005ull + 1442695040888963407ull;
            h ^= h >> 33;
            return static_cast<float>(static_cast<double>(static_cast<std::int64_t>(h)) / 9.2233720368547758e18);
        }
        case LfoWave::Sine:
        default:
            return std::sin(static_cast<float>(p * 2.0 * kPi));
    }
}

int loopEndFrames(const abd::rompler::WaveAsset& wave, int requestedEnd) noexcept
{
    const int frames = wave.frameCount();
    if (frames <= kLoopGuardFrames + 2)
        return -1; // sin sitio para el bucle: el sampler dispara one-shot
    const int limit = frames - kLoopGuardFrames - 1;
    return std::clamp(requestedEnd, 1, limit);
}

float advancePcm(const abd::rompler::WaveAsset& wave, std::uint64_t& phaseQ32,
                 std::uint64_t incQ32, bool looping, int loopStart, int loopEnd) noexcept
{
    const float* data = wave.dataL();
    const int frames = wave.frameCount();
    if (data == nullptr || frames < 2)
        return 0.0f;

    if (looping && loopEnd >= 0)
        loopStart = std::clamp(loopStart, 0, std::max(0, loopEnd - 1));

    auto indexOf = [&](std::uint64_t p) noexcept -> int
    {
        int idx = static_cast<int>(p >> 32);
        if (looping && loopEnd >= 0)
        {
            if (idx < loopStart || idx > loopEnd)
                idx = loopStart;
        }
        else
        {
            idx = std::clamp(idx, 0, frames - 1);
        }
        return idx;
    };

    const int idx = indexOf(phaseQ32);
    const int next = indexOf(phaseQ32 + (std::uint64_t{ 1 } << 32));
    const float frac = static_cast<float>((phaseQ32 & 0xffffffffull) / static_cast<double>(kQ32One));
    const float s0 = data[static_cast<std::size_t>(idx)];
    const float s1 = data[static_cast<std::size_t>(next)];
    const float out = s0 + frac * (s1 - s0);

    phaseQ32 += incQ32;
    if (looping && loopEnd >= 0)
    {
        const std::uint64_t endQ32 = static_cast<std::uint64_t>(loopEnd) << 32;
        const std::uint64_t startQ32 = static_cast<std::uint64_t>(loopStart) << 32;
        if (phaseQ32 >= endQ32)
            phaseQ32 = startQ32 + (phaseQ32 - endQ32);
    }
    return out;
}

void advanceEnvelope(EnvState& env, float attackS, float decayS, float sustain,
                     float releaseS, float dt, bool gate) noexcept
{
    if (env.stage == 0)
        return;
    env.elapsed += dt;

    if (!gate || env.stage == 4)
    {
        env.stage = 4;
        const float tau = std::max(kMinEnv, releaseS * 0.35f);
        env.value *= std::exp(-dt / tau);
        if (env.value <= kMinEnv)
        {
            env.value = 0.0f;
            env.stage = 0;
        }
        return;
    }

    if (env.stage == 1)
    {
        const float attack = std::max(kMinEnv, attackS);
        env.value = std::clamp(env.elapsed / attack, 0.0f, 1.0f);
        if (env.elapsed >= attack)
        {
            env.stage = 2;
            env.elapsed = 0.0f;
        }
    }
    else if (env.stage == 2)
    {
        const float target = std::clamp(sustain, 0.0f, 1.0f);
        const float tau = std::max(kMinEnv, decayS * 0.35f);
        env.value = target + (env.value - target) * std::exp(-dt / tau);
        if (env.elapsed >= std::max(kMinEnv, decayS))
        {
            env.stage = 3;
            env.elapsed = 0.0f;
        }
    }
    else
    {
        env.value = std::clamp(sustain, 0.0f, 1.0f);
    }
}

} // namespace abd::synth::akai_s56
