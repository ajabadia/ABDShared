#pragma once

#include <cstdint>

namespace abd::eos
{
/**
 * @brief Matriz de cords documentada en EOS 4.0 (manual, páginas 255 y 262).
 *
 * Los identificadores son una convención propia del corte, asignada en el
 * orden en que el manual enumera fuentes y destinos. NO son ids de hardware,
 * no se copiaron tablas de ningún volcado y nada está medido. Los ids 2..4 y
 * 8..12 conservan la asignación del corte anterior para no romper bancos.
 *
 * Una fuente declarada sin señal disponible en el corte devuelve 0: eso
 * significa "sin señal", declarado explícitamente, no una medición de hardware.
 * Lo que no está en estos enum se ignora, sin asignarle significado. Sin heap.
 */
enum EosCordSource : int
{
    kSourceOff = 0,
    kSourceVelocity = 2,
    kSourceKey = 3,
    kSourceInvVelocity = 4,
    kSourceCrossfadeRandom = 5,
    kSourceReleaseVelocity = 6,
    kSourceGate = 7,
    kSourcePitchWheel = 8,
    kSourceModWheel = 9,
    kSourcePressure = 10,
    kSourcePedal = 11,
    kSourceMidiA = 12,
    kSourceMidiB = 13,
    kSourceMidiC = 14,
    kSourceMidiD = 15,
    kSourceMidiE = 16,
    kSourceMidiF = 17,
    kSourceMidiG = 18,
    kSourceMidiH = 19,
    kSourceFootSwitch1 = 20,
    kSourceFootSwitch2 = 21,
    kSourceMidiVolume = 22,
    kSourceMidiPan = 23,
    kSourceKeyGlide = 24,
    kSourceVolumeEnvelope = 25,
    kSourceFilterEnvelope = 26,
    kSourceAuxEnvelope = 27,
    kSourceLfo1 = 28,
    kSourceLfo2 = 29,
    kSourceWhiteNoise = 30,
    kSourcePinkNoise = 31,
    kSourceRandom1 = 32,
    kSourceRandom2 = 33,
    kSourceLag0In = 34,
    kSourceLag1In = 35,
    kSourceClockDivisor = 36,
    kSourceDcOffset = 37,
    kSourceSummingAmp = 38,
    kSourceSwitch = 39,
    kSourceAbsoluteValue = 40,
    kSourceDiode = 41,
    kSourceFlipFlop = 42,
    kSourceQuantizer = 43,
    kSourceGain4x = 44,
};

enum EosCordDestination : int
{
    kDestOff = 0,
    kDestFilterFreq = 8,
    kDestFilterRes = 9,
    kDestPitch = 10,
    kDestLevel = 11,
    kDestPan = 12,
    kDestKeySustain = 13,
    kDestFinePitch = 14,
    kDestCoarsePitch = 15,
    kDestGlide = 16,
    kDestChorusAmount = 17,
    kDestChorusPositionItd = 18,
    kDestSampleStart = 19,
    kDestSampleLoop = 20,
    kDestSampleRetrigger = 21,
    kDestVolEnvRates = 22,
    kDestVolEnvAttack = 23,
    kDestVolEnvDecay = 24,
    kDestVolEnvRelease = 25,
    kDestFiltEnvRates = 26,
    kDestFiltEnvAttack = 27,
    kDestFiltEnvDecay = 28,
    kDestFiltEnvRelease = 29,
    kDestFiltEnvTrigger = 30,
    kDestAuxEnvRates = 31,
    kDestAuxEnvAttack = 32,
    kDestAuxEnvDecay = 33,
    kDestAuxEnvRelease = 34,
    kDestAuxEnvTrigger = 35,
    kDestLfo1Rate = 36,
    kDestLfo2Rate = 37,
    kDestLfo1Trigger = 38,
    kDestLfo2Trigger = 39,
    kDestLag0In = 40,
    kDestLag1In = 41,
    kDestSummingAmp = 42,
    kDestSwitch = 43,
    kDestAbsoluteValue = 44,
    kDestDiode = 45,
    kDestFlipFlop = 46,
    kDestQuantizer = 47,
    kDestGain4x = 48,
    kDestCordAmount = 49,
};

/** Último destino documentado; `documented` se indexa por id. */
constexpr int kMaxDocumentedCordDestination = kDestCordAmount;

struct EosCord
{
    int source { 0 };
    int destination { 0 };
    float amount { 0.0f };
};

struct EosModResult
{
    float cutoffStops { 0.0f };
    float resonance { 0.0f };
    float pitchCents { 0.0f };
    float levelDb { 0.0f };
    float pan { 0.0f };
    /** Acumulado por id de destino documentado. Cero = sin cord, no medido.
     *  El motor sólo consume los cinco campos superiores; el resto queda
     *  expuesto como matriz derivada, sin afirmar efecto de hardware. */
    float documented[kMaxDocumentedCordDestination + 1] {};
};

[[nodiscard]] EosModResult routeEosCords(const EosCord* cords, int count,
                                         int velocity, int note) noexcept;

} // namespace abd::eos
