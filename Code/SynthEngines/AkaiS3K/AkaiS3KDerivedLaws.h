/*
  AkaiS3KDerivedLaws.h — leyes propias derivadas del S3000XL.

  QUE ES. reformulaciones propias (base 2 y lineales, constantes redondeadas)
  de comportamiento observado en un oraculo externo en temp. Ningun punto, tabla,
  curva, coeficiente publicado ni desensamblado se copia a este repositorio.

  QUE NO ES. medicion propia. `readStored()` de AkaiS3KCurves sigue devolviendo
  std::nullopt: aqui solo hay estimacion derivada con tolerancia explicita.

  CONTRATO. sin heap, sin estado global, noexcept, C++20, <300 lineas.
*/
#pragma once

#include <optional>

namespace abd::synth::akai_s3k
{

inline constexpr bool kDerivedFromExternalObservation = true;
inline constexpr bool kDerivedIsOwnMeasurement = false;
inline constexpr const char* kDerivedSource =
    "reformulacion propia de observacion externa; sin medicion propia";

enum class DerivedId : int
{
    FilterCornerHz,
    FilterResonance,
    FilterPeakRatio,
    Env1AttackS,
    Env1DecayDbPerS,
    Env1ReleaseDbPerS,
    Env1SustainDb,
    Env2AttackS,
    Env2DecayS,
    Env2ReleaseS,
    Env2SustainPct,
    Env3AttackS,
    Env3DecayS,
    Env3ReleaseS,
    Env3SustainPct,
    LfoRateHz,
    LfoDelayS,
    LfoDepthCents,
    PanRateHz,
    RawTuneCents,
    KeyTrackSemitonesPerOctave,
    ProgramLoudnessDb,
    VelocityLoudnessDb,
    ModWheelCents,
    AftertouchCents,
    VelocityPitchCents,
    Count
};

struct DerivedReading
{
    std::optional<float> value;
    bool measured = kDerivedIsOwnMeasurement;
    const char* tolerance = "sin medir";
    const char* source = kDerivedSource;
};

/** Estimacion derivada con procedencia; nunca afirma medicion propia. */
DerivedReading derivedReading(DerivedId id, int wire) noexcept;

/** Valor finito para el motor; la lectura declarada esta en derivedReading(). */
float derived(DerivedId id, int wire) noexcept;

const char* derivedTolerance(DerivedId id) noexcept;
int derivedCount() noexcept;

// Atajos usados por el motor; todos derivados, ninguno medido.
float derivedFilterHz(int panel) noexcept;
float derivedFilterResonance(int panel) noexcept;
float derivedFilterPeakRatio() noexcept;
float derivedEnvSeconds(int env, int stage, int panel) noexcept;
float derivedEnvSustain(int env, int panel) noexcept;
float derivedLfoHz(int panel) noexcept;
float derivedLfoDelayMs(int panel) noexcept;
float derivedLfoCents(int panel) noexcept;
float derivedKeyTrack(int panel) noexcept;
float derivedModCents(DerivedId id, int panel) noexcept;

// Estructura FX derivada: Selector de bus y rango del panel (no DSP).
constexpr int kFxBusOff = 0;
constexpr int kFxBusFx1 = 1;
constexpr int kFxBusFx2 = 2;
constexpr int kFxBusRv3 = 3;
constexpr int kFxBusRv4 = 4;
int fxPanelFromByte(int rawByte) noexcept; // byte 0..204 -> panel 1..205
int fxBusFromProgramSelector(int selector) noexcept;
int fxBusFromKeygroupSelector(int selector) noexcept; // 0 = PRG (heredar)

} // namespace abd::synth::akai_s3k
