/*
  AkaiS3KCurves.h — unico punto de conversion panel -> dominio fisico del S3000XL.

  UBICACION CANONICA: ABDShared/Code/SynthEngines/AkaiS3K/.

  QUE ES. aqui se declaran las leyes que el motor S3K usara para filtro,
  envolventes, LFO, afinacion, loudness y pan. Ningun otro fichero del motor
  repite una ley ni guarda un punto del oraculo.

  QUE NO ES. no contiene puntos medidos, tablas de ROM, coeficientes copiados ni
  desensamblado. `measured = false` y `readStored()` devuelve `std::nullopt`
  mientras no exista una ley propia contrastada en dos observaciones
  independientes. `nullopt` significa "no lo sabemos", nunca cero.

  CONTRATO. sin heap, sin estado global, noexcept, C++20.
*/
#pragma once

#include <optional>

namespace abd::synth::akai_s3k
{

/** El contrato publico declara estas curvas como no medidas. */
inline constexpr bool kMeasuredHardware = false;
inline constexpr const char* kDeclaredTolerance = "sin medir";

enum class CurveId
{
    FilterFrequency,
    FilterResonance,
    EnvelopeTime,
    LfoRate,
    TuningFine,
    LoudnessDb,
    PanPosition,
    Count
};

struct CurveInfo
{
    CurveId id;
    const char* key;
    const char* unit;
    int storedLo;
    int storedHi;
    float domainLo;
    float domainHi;
    const char* tolerance;
    const char* source;
};

const CurveInfo& curveInfo(CurveId id) noexcept;
int curveCount() noexcept;

struct CurveReading
{
    std::optional<float> value;
    bool measured = kMeasuredHardware;
    const char* tolerance = kDeclaredTolerance;
};

/** Solo devuelve un valor cuando la medicion existe. Hoy: nunca. */
CurveReading readStored(CurveId id, int stored) noexcept;
std::optional<float> physicalValue(CurveId id, int stored) noexcept;

/** Leyes propias, genericas y sin puntos copiados. Se usan en preparacion, no por muestra. */
float ownLinear(int lo, int hi, int stored, float start, float end) noexcept;
float ownExponential(int lo, int hi, int stored, float start, float end) noexcept;
float ownBipolar(int lo, int hi, int stored, float extent) noexcept;
float ownDbGain(float db) noexcept;

/** Atajos derivados, declarados como `sin medir` en el contrato. */
float filterHz(int storedPanel) noexcept;
float envelopeSeconds(int storedPanel) noexcept;
float lfoHz(int storedPanel) noexcept;
float fineCents(int storedPanel) noexcept;

} // namespace abd::synth::akai_s3k
