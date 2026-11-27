/*
  ==============================================================================

    AkaiS56Curves.h
    Unico punto de conversion parametro -> dominio fisico del port S5000/S6000.

    UBICACION CANONICA: ABDShared/Code/SynthEngines/AkaiS56/.

    QUE ES. Aqui se decide cuantos herzios es "Cutoff Freq 70", cuantos
    segundos es "AMP ATTACK 35" y como un byte Q14 se convierte en [0..1].
    Ningun otro fichero del motor debe repetir estas leyes: si una curva suena
    mal, se corrige AQUI y el cambio llega a la WebUI, al presete y al DSP.

    QUE NO ES. No contiene ni una tabla, ni un byte, ni un punto medido de la
    ROM. El OS 2.14 es el control x86; el bucle sample-a-sample no esta en ese
    bin. Lo que aqui se llama "derivada" es una fórmula NUESTRA con una
    tolerancia declarada, no una curva del fabricante. Lo que no se ha medido
    se dice "sin medir" y se devuelve como optional VACIO, nunca como 0: un 0
    silencioso seria indistinguible de un parametro real a cero. El unico
    dato marcado como medido es el rango de nota raiz, que viene del editor,
    no de la ROM.

    CONTRATO. Sin heap, sin estado global, noexcept, C++20. Las lecturas se
    hacen en tiempo de configuracion; el hilo de audio solo recibe el valor ya
    convertido.

  ==============================================================================
*/
#pragma once

#include <cstddef>
#include <cstdint>
#include <optional>

namespace abd::synth::akai_s56
{

/** Escala interna observada en el OS: 0x4000 = 1.0 (Q14). */
constexpr int kQ14One = 16384;
constexpr float kQ14OneF = static_cast<float>(kQ14One);

/** Curvas con nombre estable. El enum, no una cadena, es la clave del host. */
enum class CurveId
{
    CutoffHz,          // 20 .. 20000 Hz
    Resonance,         // 0.7 .. 20 (Q normalizado)
    EnvelopeTime,      // 0.001 .. 20 s (AMP/FILT/AUX)
    LfoRateHz,         // 0.05 .. 20 Hz (LFO 1/2)
    ReverbDecaySeconds,// 0.2 .. 12 s
    DelaySeconds,      // 0.001 .. 2 s
    ModFxRateHz,       // 0.1 .. 12 Hz
    Linear01,          // 0 .. 1 (sustain, envios FX, niveles)
    BipolarCents,      // -50 .. +50 cents (fine tune)
    BipolarPan,        // -1 .. +1 (reverb pan)
    BipolarSt,         // -2 .. +2 semitonos (pitch bend)
    RootNote,          // 21 .. 127 MIDI
    LoopFrames,        // 0 .. 65535 frames
    Count              // centinela: nunca es una curva valida
};

/** Forma declarada de una curva. No es una medicion. */
struct CurveInfo
{
    CurveId id;
    const char* key;
    const char* unit;
    float xLo;         // extremo inferior del parametro normalizado
    float xHi;         // extremo superior
    float domainLo;
    float domainHi;
    bool measured;     // siempre false: la ROM no aporta puntos de curva
    const char* source;
    const char* tolerance;
    const char* akaiEndpoint;
};

const CurveInfo& curveInfo(CurveId id) noexcept;
int curveCount() noexcept; // numero de curvas validas (sin el centinela)

/** Resultado de leer una curva. `value` vacio = sin medir / fuera de rango. */
struct CurveReading
{
    std::optional<float> value;
    bool measured = false;
    const char* tolerance = "sin medir";
};

//------------------------------------------------------------------------------
// Conversiones de escala. Todas centralizadas aqui para que percent, byte MIDI
// y Q14 no se interpreten de tres maneras distintas en tres modulos.
//------------------------------------------------------------------------------
int normalizedToQ14(float x) noexcept;             // x en [0,1] -> 0..0x4000
float q14ToNormalized(int q14) noexcept;           // 0..0x4000 -> [0,1]
int percentToQ14(int percent) noexcept;            // 0..100 -> 0..0x4000
int wireByteToQ14(int byte) noexcept;              // 0..127 -> 0..0x4000
int bipolarWireByteToQ14(int byte) noexcept;       // 64 = centro = 0.5

//------------------------------------------------------------------------------
// Lectura de curvas. `x` y `q14` son el parametro normalizado; las variantes
// bipolar interpretan el centro 0.5 como el cero fisico de la curva.
//------------------------------------------------------------------------------
CurveReading readNormalized(CurveId id, float x) noexcept;
CurveReading readQ14(CurveId id, int q14) noexcept;
CurveReading readBipolarQ14(CurveId id, int q14) noexcept;

// Leyes matematicas propias, expuestas para el arnes de equivalencia.
float expCurve(float x, float base, float lnRatio) noexcept; // base*exp(x*lnRatio)
float powCurve(float x, float offset, float gamma, float span) noexcept;
float symBipolar(float x, float lo, float hi) noexcept;

} // namespace abd::synth::akai_s56
