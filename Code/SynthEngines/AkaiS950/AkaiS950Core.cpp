/*
  AkaiS950Core.cpp — primitivas del motor S950.

  Curvas: solo AkaiS950Curves. Formato: solo S950PatchFields. Aqui no hay
  constantes de conversion duplicadas ni puntos medidos. Las envolventes del
  S950 son ESCALONADAS (`stepped`): 16 niveles, decision propia documentada en
  el plan, no un inventario de la ROM.
*/
#include "AkaiS950Core.h"

#include "SynthCore/S950PatchFields.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s950
{
namespace
{
constexpr float kPi = 3.14159265358979323846f;
constexpr float kMinEnv = 0.0005f;
constexpr int kEnvSteps = 16;
} // namespace

int paramIndex(std::string_view key) noexcept
{
    for (int i = 0; i < kParamCount; ++i)
        if (key == kParamInfo[i].key)
            return i;
    return -1;
}

float paramValue(const ParamArray& params, ParamId id) noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return std::clamp(params[i], kParamInfo[i].lo, kParamInfo[i].hi);
}

int effectivePanel(const ParamArray& params, ParamId field, ParamId trim) noexcept
{
    const auto fi = static_cast<std::size_t>(field);
    const int base = static_cast<int>(std::lround(paramValue(params, field)));
    const int offset = static_cast<int>(std::lround(paramValue(params, trim)));
    const int lo = static_cast<int>(kParamInfo[fi].lo);
    const int hi = static_cast<int>(kParamInfo[fi].hi);
    return std::clamp(base + offset, lo, hi);
}

int findZone(const ZoneArray& zones, int note, int velocity) noexcept
{
    const int vel = std::clamp(velocity, 0, 127);
    int best = -1;
    int bestSpan = 128;
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& zone = zones[static_cast<std::size_t>(i)];
        if (zone.highKey < zone.lowKey || note < zone.lowKey || note > zone.highKey)
            continue;

        const bool loud = zone.velocitySwitch < 128 && vel >= zone.velocitySwitch;
        const auto handle = loud ? zone.loud : zone.soft;
        if (handle == abd::rompler::kInvalidWaveHandle)
            continue;

        const int span = zone.highKey - zone.lowKey;
        if (span < bestSpan)
        {
            best = i;
            bestSpan = span;
        }
    }
    return best;
}

float lfoValue(int shape, double phase) noexcept
{
    const double p = phase - std::floor(phase);
    switch (shape)
    {
        case 1: return static_cast<float>(1.0 - 4.0 * std::abs(p - 0.5)); // triangulo
        case 2: return p < 0.5 ? 1.0f : -1.0f;
        case 3: return static_cast<float>(2.0 * p - 1.0);
        case 0:
        default: return static_cast<float>(std::sin(p * 2.0 * kPi));
    }
}

void outputGains(int port, float& left, float& right) noexcept
{
    // La tabla `outputPorts` es la fuente: ALL y MONO1..8 son duales, LEFT y
    // RIGHT son duros.inventar panes intermedios seria crear salidas que la
    // maquina no tiene.
    const int p = std::clamp(port, 0, abd::synth::outputPortCount - 1);
    left  = abd::synth::outputPorts[static_cast<std::size_t>(p)].left;
    right = abd::synth::outputPorts[static_cast<std::size_t>(p)].right;
}

float advancePcm(const abd::rompler::WaveAsset& wave, std::uint64_t& phaseQ32,
                 std::uint64_t increment, bool looping, int loopStart, int loopEnd) noexcept
{
    const float* data = wave.dataL();
    const int frames = wave.frameCount();
    if (data == nullptr || frames < 2)
        return 0.0f;

    if (looping)
    {
        loopStart = std::clamp(loopStart, 0, frames - 2);
        loopEnd = std::clamp(loopEnd, loopStart + 1, frames - 1);
    }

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
    const int next = indexOf(phaseQ32 + kQ32One);
    const float frac = static_cast<float>((phaseQ32 & 0xffffffffull) /
                                          static_cast<double>(kQ32One));
    const float out = data[static_cast<std::size_t>(idx)] +
        frac * (data[static_cast<std::size_t>(next)] - data[static_cast<std::size_t>(idx)]);

    phaseQ32 += increment;
    if (looping && loopEnd >= 0)
    {
        const auto endQ32 = static_cast<std::uint64_t>(loopEnd) << 32;
        const auto startQ32 = static_cast<std::uint64_t>(loopStart) << 32;
        if (phaseQ32 >= endQ32)
            phaseQ32 = startQ32 + (phaseQ32 - endQ32);
    }
    return out;
}

void advanceEnvelope(EnvState& env, float attackS, float decayS, float sustain,
                     float releaseS, float dt, bool gate, bool stepped) noexcept
{
    if (env.stage == 0)
        return;
    env.elapsed += dt;

    // S950: los niveles se oyen por escalones. Cuantificar SOLO la salida
    // conserva los tiempos y evita un ruido de zoom en el ataque.
    const auto quantise = [stepped](float v) noexcept -> float
    {
        if (!stepped) return std::clamp(v, 0.0f, 1.0f);
        const float q = std::floor(std::clamp(v, 0.0f, 1.0f) * kEnvSteps) / kEnvSteps;
        return q;
    };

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
        env.value = quantise(env.elapsed / attack);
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
        env.value = quantise(target + (env.value - target) * std::exp(-dt / tau));
        if (env.elapsed >= std::max(kMinEnv, decayS))
        {
            env.stage = 3;
            env.elapsed = 0.0f;
        }
    }
    else
    {
        env.value = quantise(sustain);
    }
}

} // namespace abd::synth::akai_s950
