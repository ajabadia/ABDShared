#pragma once

// Numeros afinados contra Osirus/Ostirus con renders medidos. Viven aqui para
// que la prueba MikroViusTuningTest los fije: si alguien cambia uno, el
// static_assert del test falla al compilar y no se mueve en silencio.
// Cada valor tiene su justificacion en los comentarios de MikroViusReverb.cpp
// y MikroViusFxSpace.cpp.
namespace abd::mikrovius::tuning
{

// Reverb: ley de T60, t60 = kDecayBaseSec + kDecayGain * d^kDecayExp.
// Calibrada en Decay 32, 64 y 127 (0.24 s, 2.35 s, 43 s en el mando del patch).
// Ajuste contra Osirus y Ostirus en los bytes 16, 32 y 48 (0.50, 0.83 y
// 1.34 s). Con 0.15/48/4.5 la curva se aplanaba antes del 32: daba 0.53 en el
// 32 y 0.68 en el 48. Con estos valores la ley pasa por los tres y mejora
// tambien el 64 (2.02 contra 1.77) y el 96 (3.85 contra 4.14). El tope del
// mando baja (6.2 s medidos en el 127 contra colas que no se acaban).
inline constexpr float kDecayBaseSec = 0.010f;
inline constexpr float kDecayGain = 6.02f;
inline constexpr float kDecayExp = 1.285f;
// Segundo tramo del Decay: exponencial desde el byte 80, con valor cero en la
// rodilla: 0.054 * (e^(0.145 * (byte - 80)) - 1). Ajustado para que 96, 104, 112
// y 120 caigan en Ostirus (4.09, 5.63, 8.95 y 20.39 s medidos en modo 4 con el
// damping de fabrica fuera). La rodilla en el 80 deja los bytes 16 a 80 iguales
// (en la rodilla el tramo vale 0) y la exponencial sigue la subida de las
// referencias, x1.6 del 104 al 112 y x2.25 del 112 al 120, que un tramo de
// potencia desde el 64 no alcanza. En el 112 la ley pide 10.7 s, en el 120 23.4
// y en el 127 54.9; en 127 no hay T60 de referencia (ver docs seccion 6).
inline constexpr int kDecayKneeByte = 80;
inline constexpr float kDecayTopGain = 0.054f;
inline constexpr float kDecayTopRate = 0.145f;

// Reverb: damping por el byte 119, con la forma de Ostirus: el mando de fabrica
// (64) amortigua MENOS (0) y la cola se acorta hacia los dos extremos. En el
// 127 el amortiguado es el mayor (0.15) y la cola la mas corta; en el 0 queda en
// 0.015. El peso baja respecto a 0.25/0.05 porque en Decay 112 los extremos se
// comian 1.2 y 3.2 s (Ostirus pierde 0.04 y 1.6). Antes el amortiguado subia con
// el byte de forma monótona, asi que la cola solo podia acortarse a la derecha.
inline constexpr int kDampingPeakByte = 64;
inline constexpr float kDampingHigh = 0.15f;
inline constexpr float kDampingLow = 0.015f;

// Reverb: la red conservaba un modo de continua/subgrave que se comia la cola
// medida (T60 1.435 s con Decay 64 contra 1.916 de la calibracion) y hacia
// crecer CreameryBC. Con el paso alto de entrada hay que alargar el T60 de las
// lineas para devolver el T60 medido a su banda: 1.916/1.435.
inline constexpr float kReverbDecayComp = 1.47f;

// Reverb: red de dos grupos (cuatro lineas rapidas, cuatro lentas).
inline constexpr float kFastT60 = 0.48f;
// Lento a 1.00 tras medir: con 1.25 el tramo largo sobraba 5.81 dB en la
// ventana 1.50-2.50 y el error crecia con el tiempo; con 1.00 queda en -0.88.
inline constexpr float kSlowT60 = 1.00f;
inline constexpr float kFastInj = 3.2f;
inline constexpr float kSlowInj = 0.55f;
inline constexpr float kInjBase = 0.575f;
// Tamano de sala con el que se calibro la inyeccion (modo 2, sala 1).
inline constexpr float kInjRefSize = 0.475f;

// Reverb: difusion de entrada fija (no depende del tamano).
inline constexpr float kApScale = 1.125f;
inline constexpr float kApGain = 0.72f;

// Reverb: tamano por sala del mando Depth (modos 2 a 4).
inline constexpr float kRoomSizes[4] = { 0.25f, 0.45f, 0.72f, 0.92f };

// Osciladores: keyfollow de tono (bytes 21 y 31). Ley medida con la fundamental
// en Osirus y Ostirus: kf = (byte - 64) / 32 en todo el recorrido (96 -> x1.00,
// 119 -> x1.719, 126 -> x1.937) y los extremos exactos -2.00 y +2.00. En el 127
// la referencia da +2.00 y MV daba 1.969, 0.36 semitonos corto a una octava y
// 0.74 a dos; el 0 si coincide (x-2.00, el teclado invertido). La nota 60 es el
// pivote: el 64 no transpone.
inline constexpr float kOscKeyfollowSpan = 32.0f;
inline constexpr float kOscKeyfollowMax = 2.0f;
inline constexpr float oscKeyfollowCurve(int byte) noexcept
{
    if (byte <= 0) return -kOscKeyfollowMax;
    if (byte >= 127) return kOscKeyfollowMax;
    return (static_cast<float>(byte) - 64.0f) / kOscKeyfollowSpan;
}

// LFO 1: keyfollow (byte 72). Medido en Ostirus con la velocidad del LFO (el
// recorrido en cents no se mueve: x0.97 en la 84 y x0.95 en la 108). Por encima
// de la nota 60 la velocidad sube 2^((nota - 60)/12 * byte/127): x4 en la 84 con
// el byte a 127 y x2 con 64. Por debajo se queda en x0.5 con el byte al maximo,
// igual en 36, 40, 48 y 54, y x1.00 en la 60.
inline constexpr float kLfoKfBaseNote = 60.0f;
inline constexpr float kLfoKfOctaveSpan = 12.0f;
inline constexpr float kLfoKfLowHalf = 0.5f;

// Phaser: desfase de LFO entre canales en ciclos (sutil, mantiene correlacion
// positiva coherente con Osirus/Ostirus).
inline constexpr float kPhaserPhaseOffset = 0.048f;
// Phaser: frecuencia base en Freq 64, exponente del barrido y techo
// como fraccion de fs/2.
inline constexpr float kPhaserBaseHz = 1150.0f;
inline constexpr float kPhaserExp = 24.0f;
inline constexpr float kPhaserCeil = 0.49f;
// Phaser: factor de centro por modo (modos 1 a 6).
inline constexpr float kPhaserCenterFactor[6] = { 1.0f, 1.08f, 1.16f, 1.24f, 1.32f, 1.40f };

// Reverb: paso alto de la entrada de la red. Sin el, el modo de 120-300 Hz se
// carga con material de grave sostenido (CreameryBC: +34 dB en la cola).
inline constexpr float kReverbHpHz = 60.0f;

// Reverb y Delay: ganancias wet base y anchura estereo.
inline constexpr float kReverbWetGain = 0.112f;
inline constexpr float kMode4Wet = 1.96f;
inline constexpr float kReverbStereoWidth = 0.62f;
inline constexpr float kDelayWetGain = 1.28f;

} // namespace abd::mikrovius::tuning
