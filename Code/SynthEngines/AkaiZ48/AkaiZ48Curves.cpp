/*
  AkaiZ48Curves.cpp — leyes propias del Z4/Z8, sin puntos del oraculo.

  Las formulas de abajo son GENERICAS: una exponencial entre extremos declarados
  en el contrato y una lineal simetrica. No intentan reproducir coeficientes
  publicados ni se alimentan de tablas. Cuando una ley se valide con el oraculo,
  se sustituira aqui y `readStored()` dejara de devolver `nullopt`; el resto del
  motor no cambiara.
*/
#include "AkaiZ48Curves.h"

#include <algorithm>
#include <cmath>
#include <cstddef>

namespace abd::synth::akai_z48
{
namespace
{
constexpr CurveInfo kCurves[] = {
    {CurveId::FilterFrequency, "filterFrequency", "Hz",     0,  99,    20.0f, 20000.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::FilterResonance, "filterResonance", "norm",   0,  99,     0.7f,    20.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::EnvelopeTime,    "envelopeTime",    "s",      0,  99,   0.001f,    20.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::LfoRate,         "lfoRate",         "Hz",     0,  99,   0.05f,    30.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::TuningFine,      "tuningFine",      "cents",  0,  99,   -50.0f,    50.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::LoudnessDb,      "loudnessDb",      "dB",     0,  99,   -96.0f,     0.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::PanPosition,     "panPosition",     "pan",    0,  99,    -1.0f,     1.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::StretchRatio,    "stretchRatio",    "ratio",  0,  99,     0.25f,     4.0f, kDeclaredTolerance, "propia, sin medir"},
    {CurveId::StretchQuality,  "stretchQuality",  "index",  0,   3,     0.0f,     3.0f, kDeclaredTolerance, "propia, sin medir"},
};
static_assert(sizeof(kCurves) / sizeof(kCurves[0]) ==
              static_cast<int>(CurveId::Count), "La tabla y el enum deben avanzar juntos");
} // namespace

const CurveInfo& curveInfo(CurveId id) noexcept
{
    const int i = static_cast<int>(id);
    if (i < 0 || i >= static_cast<int>(CurveId::Count))
        return kCurves[0];
    return kCurves[static_cast<std::size_t>(i)];
}

int curveCount() noexcept { return static_cast<int>(CurveId::Count); }

CurveReading readStored(CurveId, int) noexcept
{
    // Sin dos observaciones independientes no hay lectura medible. Devolver 0
    // aqui seria afirmar una ley que el contrato declara como desconocida.
    return {std::nullopt, kMeasuredHardware, kDeclaredTolerance};
}

std::optional<float> physicalValue(CurveId id, int stored) noexcept
{
    return readStored(id, stored).value;
}

float ownLinear(int lo, int hi, int stored, float start, float end) noexcept
{
    if (hi <= lo)
        return start;
    const float t = std::clamp(static_cast<float>(stored - lo) /
                               static_cast<float>(hi - lo), 0.0f, 1.0f);
    return start + t * (end - start);
}

float ownExponential(int lo, int hi, int stored, float start, float end) noexcept
{
    if (hi <= lo || !(start > 0.0f) || !(end > 0.0f))
        return start;
    const float t = std::clamp(static_cast<float>(stored - lo) /
                               static_cast<float>(hi - lo), 0.0f, 1.0f);
    return start * std::pow(end / start, t);
}

float ownBipolar(int lo, int hi, int stored, float extent) noexcept
{
    const float centre = static_cast<float>(lo + hi) * 0.5f;
    const float span = std::max(1.0f, static_cast<float>(hi - lo) * 0.5f);
    return std::clamp(static_cast<float>(stored) - centre, -span, span) / span * extent;
}

float ownDbGain(float db) noexcept
{
    if (!std::isfinite(db))
        return 1.0f;
    return std::pow(10.0f, std::clamp(db, -96.0f, 0.0f) / 20.0f);
}

float filterHz(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::FilterFrequency);
    return ownExponential(c.storedLo, c.storedHi, storedPanel, c.domainLo, c.domainHi);
}

float envelopeSeconds(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::EnvelopeTime);
    return ownExponential(c.storedLo, c.storedHi, storedPanel, c.domainLo, c.domainHi);
}

float lfoHz(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::LfoRate);
    return ownExponential(c.storedLo, c.storedHi, storedPanel, c.domainLo, c.domainHi);
}

float fineCents(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::TuningFine);
    return ownBipolar(c.storedLo, c.storedHi, storedPanel, c.domainHi);
}

float stretchRatio(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::StretchRatio);
    return ownExponential(c.storedLo, c.storedHi, storedPanel, c.domainLo, c.domainHi);
}

float stretchQuality(int storedPanel) noexcept
{
    const auto& c = curveInfo(CurveId::StretchQuality);
    return ownLinear(c.storedLo, c.storedHi, storedPanel, c.domainLo, c.domainHi);
}

} // namespace abd::synth::akai_z48
