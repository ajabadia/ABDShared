/*
   ==============================================================================

     AkaiS950Curves.h
     Unico punto de conversion parametro de panel -> dominio fisico del S950.

     UBICACION CANONICA: ABDShared/Code/SynthEngines/AkaiS950/.

     QUE ES. Aqui se decide cuantos segundos es "VCA attack 10", cuantos herzios
     es "Filter 70", cuanto tarda el LFO en entrar y como un VCF amount -50..+50
     se convierte en octavas. Ningun otro fichero del motor repite estas leyes.

     QUE NO ES. No contiene puntos medidos, tablas de la ROM ni numeros copiados
     de un proyecto ajeno. Las FORMULAS de aqui se han contrastado con un oraculo
     externo en un arnes temporal, fuera del repo: los puntos sirvieron para
     COMPROBAR la ley, no para sustituirla por una tabla. `measured` sigue siendo
     false porque este repositorio no guarda la medicion; `nullopt` sigue siendo
     "no lo sabemos", nunca cero.

     REGLA DE COSTE. Se prefiere formula aunque cueste mas que una LUT solo
     mientras el coste no se pague por muestra. Estas leyes se resuelven al
     empezar la nota o al actualizar un bloque, no dentro del bucle de PCM.

     CONTRATO. Sin heap, sin estado global, noexcept, C++20.

   ==============================================================================
 */
#pragma once

#include <cstddef>
#include <optional>

namespace abd::synth::akai_s950
{

/** Ninguna curva guarda puntos medidos en este repositorio. */
inline constexpr bool kMeasuredHardware = false;

/** Tolerancia declarada: las formulas quedan dentro del +-12 % del oraculo. */
inline constexpr float kDerivedTolerance = 0.12f;

/** Curvas declaradas en `S950Calibration.h`, mas las leyes propias del motor. */
enum class CurveId
{
    EnvelopeTime,     // 0..99 -> segundos, SUBE con el byte (mas byte = mas lento)
    VcaAttackTime,    // 0..99 -> segundos, contador 5.4/n, SUBE con el byte
    LfoRate,          // 0..99 -> Hz, SUBE con el byte
    LfoDelay,         // 0..99 -> segundos de fundido, SUBE con el byte
    WarpTime,         // 0..99 -> segundos, SUBE con el byte
    FilterCutoff,     // 0..99 -> Hz, SUBE con el byte
    FilterEnvOctaves, // -50..+50 -> octavas, BAJA con el byte
    SustainDb,        // 0..99 -> ATENUACION dB, BAJA con el byte
    VelocityDepth,    // 0..99 -> 0..1, SUBE con el byte
    Count
};

/** Forma declarada de una curva. No es una medicion. */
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
int curveCount() noexcept; // las validas, sin el centinela

struct CurveReading
{
    std::optional<float> value;
    bool measured = kMeasuredHardware;
    const char* tolerance = "sin medir";
};

/** Lectura de una curva en un valor de PANEL (ya recortado por quien llama). */
CurveReading readStored(CurveId id, int stored) noexcept;

/** Atajos de uso frecuente. Nunca devuelven cero por "sin medir". */
float envelopeTime(int panel) noexcept;
float vcaAttackTime(int panel) noexcept;
float lfoRateHz(int panel) noexcept;
float lfoDelaySeconds(int panel) noexcept;
float warpTime(int panel) noexcept;
float filterCutoffHz(int panel) noexcept;
float filterEnvOctaves(int amount) noexcept;
float sustainLevel(int panel) noexcept; // 0..1, desde la curva de dB
float velocityDepth(int panel) noexcept; // 0..1

/** Leyes expuestas para el arnes de equivalencia, escritas una sola vez. */
float expStored(int lo, int hi, int stored, float start, float end) noexcept;
float linearStored(int lo, int hi, int stored, float start, float end) noexcept;

} // namespace abd::synth::akai_s950
