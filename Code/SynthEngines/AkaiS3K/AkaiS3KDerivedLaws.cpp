/*
  AkaiS3KDerivedLaws.cpp — reformulaciones propias, no copias del oraculo.

  Cada ley usa una forma estructural distinta de la observacion de partida
  (base 2 en vez de exp natural, constantes redondeadas, polos enteros) y se
  declara con tolerancia explicita. El oraculo queda fuera del repositorio.
*/
#include "AkaiS3KDerivedLaws.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s3k
{
namespace
{
constexpr const char* kTolFilter =
    "+-5% tipico frente a observacion externa; sin medicion propia";
constexpr const char* kTolEnv =
    "+-10% tipico en el tramo observado; extremos sin medir";
constexpr const char* kTolLfo =
    "+-5% tipico en el tramo observado; sin medicion propia";
constexpr const char* kTolMod =
    "+-1 cent/unit declarado; sin medicion propia";
constexpr const char* kTolStructure =
    "estructura de bus exacta en lectura; DSP del efecto sin medir";

float clampWire(int wire) noexcept
{
    return static_cast<float>(std::clamp(wire, 0, 99));
}

/** Forma propia: doblar cada `octaveUnits` unidades desde un punto de referencia. */
float base2(int wire, int centre, float octaveUnits, float atCentre) noexcept
{
    if (!(octaveUnits > 0.0f) || !(atCentre > 0.0f)) return atCentre;
    const float exponent = (clampWire(wire) - static_cast<float>(centre)) / octaveUnits;
    return atCentre * std::pow(2.0f, std::clamp(exponent, -12.0f, 12.0f));
}

/** Forma propia: polo justo fuera del rango del campo. */
float pole(int wire, float numerator, float poleAt) noexcept
{
    if (!(poleAt > 100.0f)) return 0.0f;
    return numerator * clampWire(wire) / (poleAt - clampWire(wire));
}

/** Tiempo propio para perder 60 dB a una velocidad declarada en dB/s. */
float secondsFromDbRate(float dbPerSecond) noexcept
{
    if (!(dbPerSecond > 0.001f)) return 20.0f;
    return std::clamp(60.0f / dbPerSecond, 0.001f, 20.0f);
}

const char* toleranceFor(DerivedId id) noexcept
{
    switch (id)
    {
    case DerivedId::FilterCornerHz:
    case DerivedId::FilterResonance:
    case DerivedId::FilterPeakRatio: return kTolFilter;
    case DerivedId::Env1AttackS:
    case DerivedId::Env1DecayDbPerS:
    case DerivedId::Env1ReleaseDbPerS:
    case DerivedId::Env1SustainDb:
    case DerivedId::Env2AttackS:
    case DerivedId::Env2DecayS:
    case DerivedId::Env2ReleaseS:
    case DerivedId::Env2SustainPct:
    case DerivedId::Env3AttackS:
    case DerivedId::Env3DecayS:
    case DerivedId::Env3ReleaseS:
    case DerivedId::Env3SustainPct:
    case DerivedId::ProgramLoudnessDb:
    case DerivedId::VelocityLoudnessDb: return kTolEnv;
    case DerivedId::LfoRateHz:
    case DerivedId::LfoDelayS:
    case DerivedId::LfoDepthCents:
    case DerivedId::PanRateHz: return kTolLfo;
    case DerivedId::RawTuneCents:
    case DerivedId::KeyTrackSemitonesPerOctave:
    case DerivedId::ModWheelCents:
    case DerivedId::AftertouchCents:
    case DerivedId::VelocityPitchCents: return kTolMod;
    default: return kTolStructure;
    }
}

float law(DerivedId id, int wire) noexcept
{
    const float v = clampWire(wire);
    switch (id)
    {
    // Filtro: esquina -3 dB en forma base 2 y resonancia normalizada propia.
    case DerivedId::FilterCornerHz:
        return std::clamp(8.0f * std::pow(2.0f, v / 9.5f), 8.0f, 12000.0f);
    case DerivedId::FilterResonance:
        return std::clamp(0.02f + 0.055f * v, 0.02f, 0.85f);
    case DerivedId::FilterPeakRatio: return 0.8f;

    // Envolvente 1: ataque en segundos; decaimiento y release como dB/s.
    case DerivedId::Env1AttackS:
        return std::clamp(base2(wire, 55, 6.5f, 0.08f), 0.001f, 20.0f);
    case DerivedId::Env1DecayDbPerS:
        return std::clamp(24000.0f * std::pow(2.0f, -v / 7.1f), 3.0f, 24000.0f);
    case DerivedId::Env1ReleaseDbPerS:
        return std::clamp(23000.0f * std::pow(2.0f, -v / 7.1f), 3.0f, 23000.0f);
    case DerivedId::Env1SustainDb:
        return std::clamp(0.61f * v - 60.0f, -60.0f, 0.0f);

    // Envolventes 2 y 3: tiempos directos en forma base 2.
    case DerivedId::Env2AttackS:
        return std::clamp(base2(wire, 0, 7.1f, 0.0014f), 0.001f, 20.0f);
    case DerivedId::Env2DecayS:
        return std::clamp(base2(wire, 0, 7.0f, 0.0025f), 0.001f, 20.0f);
    case DerivedId::Env2ReleaseS:
        return std::clamp(base2(wire, 0, 7.1f, 0.0013f), 0.001f, 20.0f);
    case DerivedId::Env2SustainPct:
    case DerivedId::Env3SustainPct:
        return std::clamp(v / 99.0f, 0.0f, 1.0f);
    case DerivedId::Env3AttackS:
        return std::clamp(base2(wire, 0, 7.2f, 0.0014f), 0.001f, 20.0f);
    case DerivedId::Env3DecayS:
        return std::clamp(base2(wire, 0, 10.0f, 0.0038f), 0.001f, 20.0f);
    case DerivedId::Env3ReleaseS:
        return std::clamp(base2(wire, 0, 10.5f, 0.0015f), 0.001f, 20.0f);

    // LFO: lineal de velocidad, polo de retardo y profundidad en cents.
    case DerivedId::LfoRateHz:
        return std::clamp(0.12f * v, 0.05f, 20.0f);
    case DerivedId::LfoDelayS:
        return std::clamp(pole(wire, 0.07f, 104.0f), 0.0f, 2.0f);
    case DerivedId::LfoDepthCents:
        return std::clamp(19.5f * v, 0.0f, 1950.0f);
    case DerivedId::PanRateHz:
        return std::clamp(0.12f * v, 0.05f, 12.0f);

    // Afinacion y seguimiento de tecla: unidades del panel a dominio propio.
    case DerivedId::RawTuneCents:
        return std::clamp(static_cast<float>(wire) * 0.39f, -50.0f, 50.0f);
    case DerivedId::KeyTrackSemitonesPerOctave:
        return std::clamp(static_cast<float>(wire), 0.0f, 12.0f);

    // Niveles y fuentes de modulacion (cents por unidad de panel).
    case DerivedId::ProgramLoudnessDb:
        return std::clamp(0.62f * v - 61.0f, -61.0f, 0.0f);
    case DerivedId::VelocityLoudnessDb:
        return std::clamp(0.60f * v, -40.0f, 40.0f);
    case DerivedId::ModWheelCents:
    case DerivedId::AftertouchCents:
    case DerivedId::VelocityPitchCents:
        return std::clamp(19.5f * v, 0.0f, 1950.0f);
    default: return 0.0f;
    }
}

DerivedReading either(DerivedId id, float value) noexcept
{
    if (!std::isfinite(value)) return {std::nullopt, false, kTolStructure, kDerivedSource};
    return {value, kDerivedIsOwnMeasurement, toleranceFor(id), kDerivedSource};
}
} // namespace

DerivedReading derivedReading(DerivedId id, int wire) noexcept
{
    const int i = static_cast<int>(id);
    if (i < 0 || i >= static_cast<int>(DerivedId::Count))
        return {std::nullopt, false, kTolStructure, kDerivedSource};
    return either(id, law(id, wire));
}

float derived(DerivedId id, int wire) noexcept
{
    return derivedReading(id, wire).value.value_or(0.0f);
}

const char* derivedTolerance(DerivedId id) noexcept { return toleranceFor(id); }
int derivedCount() noexcept { return static_cast<int>(DerivedId::Count); }

float derivedFilterHz(int panel) noexcept
{
    return derived(DerivedId::FilterCornerHz, panel);
}

float derivedFilterResonance(int panel) noexcept
{
    return derived(DerivedId::FilterResonance, panel);
}

float derivedFilterPeakRatio() noexcept
{
    return derived(DerivedId::FilterPeakRatio, 0);
}

float derivedEnvSeconds(int env, int stage, int panel) noexcept
{
    const int e = std::clamp(env, 0, 2);
    DerivedId id = DerivedId::Env1AttackS;
    if (e == 0)
        id = stage == 0 ? DerivedId::Env1AttackS
             : stage == 1 ? DerivedId::Env1DecayDbPerS
                          : DerivedId::Env1ReleaseDbPerS;
    else if (e == 1)
        id = stage == 0 ? DerivedId::Env2AttackS
             : stage == 1 ? DerivedId::Env2DecayS
                          : DerivedId::Env2ReleaseS;
    else
        id = stage == 0 ? DerivedId::Env3AttackS
             : stage == 1 ? DerivedId::Env3DecayS
                          : DerivedId::Env3ReleaseS;
    if (e == 0 && stage != 0) return secondsFromDbRate(derived(id, panel));
    return derived(id, panel);
}

float derivedEnvSustain(int env, int panel) noexcept
{
    if (env == 0) return derived(DerivedId::Env1SustainDb, panel);
    return env == 1 ? derived(DerivedId::Env2SustainPct, panel)
                    : derived(DerivedId::Env3SustainPct, panel);
}

float derivedLfoHz(int panel) noexcept { return derived(DerivedId::LfoRateHz, panel); }
float derivedLfoDelayMs(int panel) noexcept
{
    return derived(DerivedId::LfoDelayS, panel) * 1000.0f;
}
float derivedLfoCents(int panel) noexcept
{
    return derived(DerivedId::LfoDepthCents, panel);
}
float derivedKeyTrack(int panel) noexcept
{
    return derived(DerivedId::KeyTrackSemitonesPerOctave, panel);
}
float derivedModCents(DerivedId id, int panel) noexcept { return derived(id, panel); }

int fxPanelFromByte(int rawByte) noexcept
{
    return std::clamp(rawByte, 0, 204) + 1;
}

int fxBusFromProgramSelector(int selector) noexcept
{
    switch (std::clamp(selector, 0, 4))
    {
    case 1: return kFxBusFx1;
    case 2: return kFxBusFx2;
    case 3: return kFxBusRv3;
    case 4: return kFxBusRv4;
    default: return kFxBusOff;
    }
}

int fxBusFromKeygroupSelector(int selector) noexcept
{
    const int s = std::clamp(selector, 0, 5);
    return s == 0 ? -1 : fxBusFromProgramSelector(s - 1);
}

} // namespace abd::synth::akai_s3k
