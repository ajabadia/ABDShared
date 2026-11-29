#include "EmuEosRealtimeRouter.h"

#include <algorithm>
#include <cmath>

namespace abd::eos
{
namespace
{

float inputAt(const float* values, std::size_t id, std::size_t count) noexcept
{
    if (values == nullptr || id >= count) return 0.0f;
    return std::clamp(values[id], -1.0f, 1.0f);
}

} // namespace

EosRealtimeMod routeEosRealtimeInputs(const float* valuesById, std::size_t count) noexcept
{
    EosRealtimeMod out {};
    const float cutoff = inputAt(valuesById, kRtCutoff, count);
    const float resonance = inputAt(valuesById, kRtResonance, count);
    const float attack = inputAt(valuesById, kRtAmpAttack, count);
    const float level = inputAt(valuesById, kRtVoiceLevel, count);
    const float pitch = inputAt(valuesById, kRtFinePitch, count);
    const float pan = inputAt(valuesById, kRtPan, count);
    const float lfo = inputAt(valuesById, kRtLfoDepth, count);

    // Leyes propias: offsets bipolares, sin curvas ni coeficientes medidos.
    out.cutoffStops = cutoff * 2.0f;
    out.resonance = resonance * 0.25f;
    out.attackScale = std::exp2(-attack);
    out.levelGain = std::clamp(1.0f + 0.15f * level, 0.55f, 1.45f);
    out.fineCents = pitch * 100.0f;
    out.pan50 = pan * 50.0f;
    out.lfoDepthScale = std::clamp(1.0f + lfo, 0.0f, 2.0f);
    return out;
}

} // namespace abd::eos
