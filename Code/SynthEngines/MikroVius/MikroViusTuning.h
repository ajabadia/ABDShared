#pragma once

#include <cmath>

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

// Correccion del tramo alto del T60, en dB del PROPIO T60: positiva = cola mas
// larga. Es una rampa con cuatro nodos: (64, 0), (80, -0.44), (96, +0.82) y
// (127, 0). En el 80 acorta un poco y en el 96 alarga: medido asi, MV ya es largo
// en el 72 y se queda corto del 92 en adelante.
//
// METODO (el unico que vale): nota SOSTENIDA de 3 s, init saw, modo 2, envio 127,
// sala 3, damping 39. Se descarta el primer 0.5 s tras el note-off, para que la
// cola este en regimen, y se ajusta la pendiente en bloques de 50 ms entre -5 y
// -25 dB bajo el pico de esa cola. Los dos nodos salen de un ajuste por minimos
// cuadrados de los bytes 80, 84, 88, 92, 96, 104 y 112 contra Osirus; el residuo
// maximo es 0.35 dB.
//
// Con nota corta (0.25 s) el mismo ajuste pide 3.1 dB y cambia de signo, porque
// el grupo lento de la red no llega a cargarse y la cola de referencia sale mas
// corta. Esa medida no se usa: el recorte se queda con el de nota larga.
inline constexpr float kDecayTrimPeakDb = -0.44f; // en el byte 80
inline constexpr float kDecayTrimEndDb = 0.82f;   // en el byte 96
inline constexpr float decayT60TrimDb(float bytes) noexcept
{
    if (bytes <= 64.0f || bytes >= 127.0f) return 0.0f;
    if (bytes <= 80.0f) return kDecayTrimPeakDb * (bytes - 64.0f) / 16.0f;
    if (bytes <= 96.0f)
        return kDecayTrimPeakDb + (kDecayTrimEndDb - kDecayTrimPeakDb) *
                                      (bytes - 80.0f) / 16.0f;
    return kDecayTrimEndDb * (127.0f - bytes) / 31.0f;
}
inline constexpr int kDecayKneeByte = 80;
inline constexpr float kDecayTopGain = 0.054f;
inline constexpr float kDecayTopRate = 0.145f;
// Tercer tramo del Decay, desde el byte 120: la exponencial de arriba se queda
// corta en el 127 (MV 40.9 s con el lazo abierto contra 1809 de Ostirus y 15674
// de Osirus). Medido en Decay 112/120/127 con el byte 115 en 0, sala 3, envio
// 127: MV 10.8/21.0/40.9 y Ostirus 8.6/20.9/1809. Empieza en el 120 para no
// tocar el 112 ni el 120. Con 150 el T60 interno del 127 vale 4872 s y medido
// da 2003 s, entre las dos referencias.
inline constexpr int kDecayTop2KneeByte = 120;
inline constexpr float kDecayTop2Gain = 150.0f;
inline constexpr float kDecayTop2Rate = 0.5f;
// El paso alto del bucle es fijo y bajo (kReverbHpHz): antes bajaba con el Decay
// y quitaba grave a la cola. El filtro del amortiguado y su peso tambien son
// fijos (kDampLp y kDampMixTop, medidos contra la caida de 4-12 kHz de las
// referencias); solo la forma del byte 119 y su perdida extra dependen del Decay
// y del lazo (ver mas abajo).

// Reverb: damping por el byte 119. El mando de fabrica (64) no amortigua y el
// amortiguado sube hacia los dos lados, pero la ley depende del Decay: a Decay
// 96 el 0 es mas corto que el 127 y a Decay 127 el 0 es el mas largo.
inline constexpr int kDampingPeakByte = 64;
// El byte 119 da una FORMA (norma) con el minimo en el 64 y el peso lo pone
// kDampMixTop en el bucle. La forma depende del Decay y del lazo (byte 115):
//   0 en el 64 (sin amortiguar) y 0.8621 fijo en el 39 (calibracion de las
//   tablas de wet y de la sala 2).
//   Lado alto cubico: el tope cae de 1 a kDampingHighAt127 con w_high.
//   Lado bajo: el extremo es kDampingZeroAt96 * (1 - w_low); con el lazo
//   apagado (byte 115 <= 96) el extremo es kDampingZeroOpen y la forma base no
//   depende del Decay; el acortamiento fuerte del 0 solo sale con el lazo activo.
//   w_low = sqrt(c) y w_high = c^0.29, con c = (Decay - 96) / 31 en [0, 1].
// Medido en el byte 115 = 127, sala 3, modo 3 y 4, byte 119 = 0 / 64 / 127:
//   Decay 96:  referencias 5-7 / 129-139 / 45-75 s; MV 6.2 / 219.5 / 59.7 s
//              (el 0 y el 127 usan ademas dampingExtraT60Sec).
//   Decay 127: referencias 0 el mas largo y 127 el mas corto; MV 2398 / 2398 /
//              1196 s (el 0 empata con el 64 y el 127 usa kDampingHighAt127).
// Con el lazo apagado (byte 115 = 0, Decay 96, modo 3): MV 5.18 / 5.46 / 5.07 s.
inline constexpr float kDampingHighAt127 = 0.05f;
inline constexpr float kDampingZeroAt96 = 1.47f;
inline constexpr float kDampingZeroOpen = 0.1f;
inline constexpr float kDampingMid39 = 0.8621f;
inline constexpr int kDampingLowFullByte = 39;
// Umbral del lazo (byte 115) compartido por la reverb y el damping.
inline constexpr float kReverbLoopNodeByte = 96.0f;
inline int dampingClampByte(int v) noexcept
{
    return (v < 0) ? 0 : ((v > 127) ? 127 : v);
}
inline float dampingClamp01(float v) noexcept
{
    return (v < 0.0f) ? 0.0f : ((v > 1.0f) ? 1.0f : v);
}
inline float dampingProgress96(float decayByte) noexcept
{
    return dampingClamp01((decayByte - 96.0f) / 31.0f);
}
inline float smoothingStep(float t) noexcept
{
    return t * t * (3.0f - 2.0f * t);
}
// Peso del lazo para el byte 119: 0 en el umbral del byte 115 (96) y 1 en el
// 127. El acortamiento fuerte del 0 a Decay 96 solo aparece con el lazo activo.
inline float dampingLoopWeight(int loopByte) noexcept
{
    const float u = (static_cast<float>(dampingClampByte(loopByte)) - kReverbLoopNodeByte) /
                    (127.0f - kReverbLoopNodeByte);
    return dampingClamp01(u);
}
// T60 extra del lazo a Decay 96: acorta la cola mas de lo que da el amortiguado
// solo (Osirus/Ostirus 5-7 y 45-73 s). Se expresa como TASA de perdida (1/T60
// extra) para que un T60 extra grande signifique poca perdida y la tasa tienda
// a 0 en los bytes donde no hace falta. Se apaga con el Decay alto y con el lazo
// apagado; con fade 0 no se aplica.
// Base sin perdida extra medida a Decay 96, byte 115 = 127, sala 3, modo 3,
// 240 s (bytes 16/32/39/48/96/112): 80.78 / 87.55 / 88.81 / 94.75 / 133.24 /
// 106.81 s; en el 64 da 162.92 y en el 127 85.70 s.
// Lado bajo: la tasa vale (1/6.75) * (1 - (b/39)^4)^5. Da T60 extra 7.80 s en
// el 16 (MV 7.1 s contra 7.77/6.69 de refs), 138.1 s en el 32 (MV 53.6 contra
// 55.27/53.92) y 0 en el 39 (MV 88.81 contra 84.81/93.84). Con la formula
// anterior (6.75*(1-b/39)^2) el 32 daba 0.22 s y se hundia.
// Lado alto: tabla de tasas en 64/96/112/127 = 0 / 1/436.9 / 1/118.6 / 1/146.1 s.
// Sale de la base de arriba y de las refs medias: 96 -> 102.1 s, 112 -> 56.2 s;
// el 127 sale de la base 85.70 s y de la medida de 180 s (54.01 s contra
// 45.20/72.91): T60 extra 146.1 s. Antes el cubo daba
// T60 extra 21.3 s en el 96 (MV 17.4 contra 109.08/95.16) y 0.0006 s justo
// encima del 64.
inline constexpr float kDampingExtraT60ZeroAt96 = 6.75f;
inline constexpr int kDampingExtraTopCount = 4;
inline constexpr float kDampingExtraTopBytes[kDampingExtraTopCount] = {
    64.0f, 96.0f, 112.0f, 127.0f
};
inline constexpr float kDampingExtraTopRates[kDampingExtraTopCount] = {
    0.0f, 0.002289f, 0.008432f, 1.0f / 146.06f
};
static_assert(kDampingExtraT60ZeroAt96 > 0.0f, "damping: T60 extra del 0");
static_assert(kDampingExtraTopRates[0] == 0.0f && kDampingExtraTopRates[3] > 0.0068f &&
              kDampingExtraTopRates[3] < 0.0069f,
              "damping: tasas extra del lado alto en los extremos");
// Correccion propia de la sala 2 a Decay 96 con el lazo activo: con techo 1.4
// MV da 253.0 s en el 64 y 94.1 s en el 127 (referencias 305/290 y 71.6/116.5).
// Es perdida plana: no toca el timbre.
inline constexpr float kRoom2DampExtraT60Mid = 720.0f;
inline constexpr float kRoom2DampExtraT60Top = 416.5f;
inline float room2DampingExtraT60Sec(int byte, int decayByte, int loopByte) noexcept
{
    const int c = dampingClampByte(byte);
    const float fade = (1.0f - dampingProgress96(static_cast<float>(decayByte))) *
                       dampingLoopWeight(loopByte);
    if (fade <= 0.0f)
        return 0.0f;
    if (c < kDampingPeakByte)
    {
        const float t = (c <= kDampingLowFullByte)
            ? static_cast<float>(c) / static_cast<float>(kDampingLowFullByte)
            : static_cast<float>(kDampingPeakByte - c) /
              static_cast<float>(kDampingPeakByte - kDampingLowFullByte);
        return fade * smoothingStep(t) * kRoom2DampExtraT60Mid;
    }
    const float u = static_cast<float>(c - kDampingPeakByte) / 63.0f;
    return fade * u * u * u * kRoom2DampExtraT60Top;
}
// Peso de Decay para el damping: en el 112 no vale igual en los dos lados.
// Medido en sala 3, byte 115 = 120, Decay 112: el 0 baja de 8.2 a 10.08 s y el
// 127 de 14.5 a 8.88 s, sin mover los extremos de Decay 96 y 127.
inline float dampingDecayWeightLow(int decayByte) noexcept
{
    return std::sqrt(dampingProgress96(static_cast<float>(decayByte)));
}
inline float dampingDecayWeightHigh(int decayByte) noexcept
{
    return std::pow(dampingProgress96(static_cast<float>(decayByte)), 0.29f);
}
inline float dampingMixNorm(int byte, int decayByte = 96, int loopByte = 127) noexcept
{
    const int c = dampingClampByte(byte);
    const float L = dampingLoopWeight(loopByte);
    if (c >= kDampingPeakByte)
    {
        const float u = static_cast<float>(c - kDampingPeakByte) / 63.0f;
        const float top = 1.0f - L * dampingDecayWeightHigh(decayByte) *
                                   (1.0f - kDampingHighAt127);
        return u * u * u * top;
    }
    const float zero = kDampingZeroOpen +
                       L * (kDampingZeroAt96 * (1.0f - dampingDecayWeightLow(decayByte)) -
                            kDampingZeroOpen);
    if (c <= kDampingLowFullByte)
    {
        const float t = static_cast<float>(c) / static_cast<float>(kDampingLowFullByte);
        return zero + (kDampingMid39 - zero) * smoothingStep(t);
    }
    const float t = static_cast<float>(c) / static_cast<float>(kDampingPeakByte);
    const float t2 = t * t;
    return 1.0f - t2 * t2;
}

// T60 extra del lazo por el byte 119, en segundos (0 = sin perdida extra).
// Solo actua con el lazo activo y se apaga de Decay 96 a 127.
// Tasa de perdida extra del lado alto (1/T60 extra) en el byte dado, con el
// lazo activo a Decay 96 (fade = 1). Interpola en recta entre nodos.
inline float dampingExtraTopRate(int byte) noexcept
{
    const float x = static_cast<float>(byte);
    if (x <= kDampingExtraTopBytes[0])
        return 0.0f;
    for (int i = 1; i < kDampingExtraTopCount; ++i)
    {
        if (x <= kDampingExtraTopBytes[i])
        {
            const float b0 = kDampingExtraTopBytes[i - 1];
            const float b1 = kDampingExtraTopBytes[i];
            const float u = (x - b0) / (b1 - b0);
            return kDampingExtraTopRates[i - 1] +
                   u * (kDampingExtraTopRates[i] - kDampingExtraTopRates[i - 1]);
        }
    }
    return kDampingExtraTopRates[kDampingExtraTopCount - 1];
}
inline float dampingExtraT60Sec(int byte, int decayByte = 96, int loopByte = 127,
                                int room = 3) noexcept
{
    const int c = dampingClampByte(byte);
    const float L = dampingLoopWeight(loopByte);
    float extra = 0.0f;
    if (c <= kDampingLowFullByte)
    {
        const float fade = (1.0f - dampingDecayWeightLow(decayByte)) * L;
        if (fade > 0.0f)
        {
            const float x = static_cast<float>(c) / static_cast<float>(kDampingLowFullByte);
            const float x2 = x * x;
            const float k = 1.0f - x2 * x2;
            const float shape = k * k * k * k * k;
            if (shape > 0.0f)
                extra = kDampingExtraT60ZeroAt96 / (fade * shape);
        }
    }
    else if (c > kDampingPeakByte)
    {
        const float fade = (1.0f - dampingDecayWeightHigh(decayByte)) * L;
        if (fade > 0.0f)
        {
            const float rate = dampingExtraTopRate(c);
            if (rate > 0.0f)
                extra = fade / rate;
        }
    }
    if (room == 2)
    {
        const float r2 = room2DampingExtraT60Sec(byte, decayByte, loopByte);
        if (r2 > 0.0f)
        {
            const float rate = ((extra > 0.0f) ? (1.0f / extra) : 0.0f) + (1.0f / r2);
            extra = 1.0f / rate;
        }
    }
    return extra;
}
// Perdida de agudos por pasada en el tope del mando (norma 1): mezcla de 0.68
// con el paso bajo de dos poleas. En el byte 39 la forma vale 0.8621, asi que la
// mezcla ahi es 0.586 y kDampLp = 0.70 deja la caida medida de 12 kHz y 3 kHz.
inline constexpr float kDampMixTop = 0.68f;
// Corte del filtro de agudos que hace el amortiguado (coeficiente del paso bajo
// de una polea; el amortiguado lleva dos en cascada): 0.70 son ~9.2 kHz. Un corte
// mas bajo llegaba al medio, que las referencias conservan (en ellas el 120-600
// Hz decae casi como el 600-3 kHz).
inline constexpr float kDampLp = 0.70f;

// Reverb: red de dos grupos (cuatro lineas rapidas, cuatro lentas). Los dos
// valores ya llevan dentro el 1.47 del alargamiento que antes era multiplo
// aparte: 0.48 * 1.47 y 1.00 * 1.47. Asi el T60 calibrado es un solo numero por
// grupo.
inline constexpr float kFastT60 = 0.7056f;
// Lento a 1.47 (1.00 sin el alargamiento) tras medir: con 1.25 el tramo largo
// sobraba 5.81 dB en la ventana 1.50-2.50 y el error crecia con el tiempo;
// con 1.00 queda en -0.88.
inline constexpr float kSlowT60 = 1.47f;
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

// Patch volume (byte 91): recta de 0.252 dB por unidad, medida en Osirus (de 64
// a 127 da 0.252/0.253/0.252/0.251 dB por byte). El ancla es el byte 110, donde
// MV ya estaba 1.74 dB bajo Osirus, para no mover la calibracion. Antes la ley
// era una rampa lineal (byte/127), que se quedaba corta arriba (byte 127: -4.8
// dB) y sobraba abajo (byte 32: +12.7 dB). El byte 7 (part volume) queda fuera:
// en modo single Osirus no lo aplica (de 16 a 127 su nivel no cambia).
inline constexpr float kPatchVolDbPerUnit = 0.252f;
inline constexpr int kPatchVolAnchorByte = 110;
inline constexpr float kPatchVolAnchorDb = -1.25f;
// Tramo bajo del byte 91: por debajo del byte 47.5 la recta se empina.
// El barrido del patch limpio (Rasberry) pedia 0.3555 dB mas por unidad: en el
// byte 32 queda 13.6 dB bajo el 64 (la recta sola daria 8.1), en el 20 20.9 y en
// el 0 63. Pero ese barrido no vale para todo el banco: Blkvelvt lleva la LFO1 en
// la amplitud (mod 1, destino 1, byte 193) y solo baja 8.0 dB del 64 al 32, asi
// que con la correccion entera quedaba 7.5 dB bajo Osirus. Se aplica la MITAD
// (0.1778), que reparte el error: -2.9 dB en Blkvelvt y +2.7 en Rasberry, contra
// -7.5 y 0.0. El corte es continuo: en el byte 47.5 las dos ramas dan lo mismo.
inline constexpr float kPatchVolLowBreak = 47.5f;
inline constexpr float kPatchVolLowDbPerUnit = 0.1778f;
inline constexpr float patchVolumeDb(int byte) noexcept
{
    const int v = (byte < 0) ? 0 : (byte > 127 ? 127 : byte);
    const float f = static_cast<float>(v);
    const float rect = kPatchVolAnchorDb + kPatchVolDbPerUnit *
                       (f - static_cast<float>(kPatchVolAnchorByte));
    return (f < kPatchVolLowBreak)
        ? rect - kPatchVolLowDbPerUnit * (kPatchVolLowBreak - f)
        : rect;
}

// El tramo bajo es la recta MAS un extra: la pendiente de abajo es la suma.
static_assert(kPatchVolLowDbPerUnit > 0.0f,
              "el tramo bajo del patch volume tiene que sumar un extra");
// El paso del byte 47 al 48 mezcla las dos ramas; no puede saltar.
static_assert(patchVolumeDb(48) - patchVolumeDb(47) > kPatchVolDbPerUnit &&
              patchVolumeDb(48) - patchVolumeDb(47) < 0.7f,
              "el patch volume tiene que ser continuo en el byte 47.5");
// Media correccion: (32 - 64) queda en -10.8 dB. Con la entera eran -13.6.
static_assert(patchVolumeDb(32) - patchVolumeDb(64) < -10.7f &&
              patchVolumeDb(32) - patchVolumeDb(64) > -10.95f,
              "el tramo bajo a media fuerza tiene que dar -10.8 dB entre el 32 y el 64");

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

// Filtro: pendiente de la tabla de corte, en semitonos por byte. Medida sobre
// kCutoffHz entre los bytes 8 y 120 (0.933 a 0.951): un byte sube el corte
// 0.935 semitonos de media. El keyfollow del filtro suma la nota en BYTES, asi
// que sin esta correccion el filtro se movia 6.5 % de menos que la referencia:
// la pendiente medida daba 0.935 octavas por octava contra 1.006 de Osirus, o
// sea 1.2-1.6 semitonos de menos a dos octavas del pivote. Se corrige el paso
// del keyfollow, no la tabla: la tabla byte->Hz esta a menos de 0.75 semitonos
// de Osirus en los 16 bytes medidos.
inline constexpr float kFilterKfSemiPerByte = 0.935f;
// El factor 1.064 cierra el 6.4 % que faltaba para que la pendiente del keyfollow
// llegue a 1.0 octava por octava (antes 0.935, que es lo que da la tabla sola).
inline constexpr float kFilterKfSlopeTrim = 1.064f;
inline constexpr float kFilterKfStepScale = kFilterKfSlopeTrim / kFilterKfSemiPerByte;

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

// Reverb y Delay: ganancias wet base y anchura estereo.
// Reverb: ganancia wet base de los tres modos. Lleva el tramo bajo del modo 2
// (+5.3 dB, el del Decay 40): 1.5614 -> 2.8743. Los modos 3 y 4 deshacen esa
// subida con su escala, asi que su nivel util es el producto de las dos.
inline constexpr float kReverbWetGain = 2.8743f;
// Modo 2: la ganancia del wet va recta en dB por encima del Decay 40, con
// pendiente NEGATIVA: la red ya sube sola con el Decay (+0.076 dB por byte,
// porque con T60 largo cada linea realimenta mas antes de leerse) y el wet
// subia 0.134 dB por byte contra los 0.057 de Osirus. Con -0.0148 el total queda
// en 0.057.
inline constexpr float kMode2WetKneeByte = 40.0f;
inline constexpr float kMode2WetDbPerByte = -0.0148f;
// Nivel fijo del wet del modo 2, en lineal (-21.2 dB). Con el wet aislado (modo
// 2 menos el mismo patch en modo 0, ventana 0.30-0.55 s, init saw, sala 3,
// damping 39, envio 127) MV iba entre +20.1 y +21.7 dB sobre Osirus en todo el
// recorrido del Decay. Es un desfase plano, no de pendiente, asi que va en una
// constante: no toca ni la pendiente ni los tiempos. Solo el modo 2 la usa.
inline constexpr float kMode2WetTrim = 0.0683f;
// Modo 4: la misma ley que el modo 2 menos 4.3 dB. Medido con el wet aislado
// (ventana 0.30-0.55 s tras el note-off, init saw, sala 3, damping 39, envio
// 127, byte 96): Osirus da modo 2 -25.0 y modo 4 -29.3 dB. El modo 3 no lleva
// constante: en Osirus su wet es igual al del modo 2. Antes los dos llevaban la
// ganancia vieja (0.54323 y 0.2173) y quedaban 16.8 y 14.5 dB altos.
inline constexpr float kMode4Wet = 0.61f;
// Modo 4: pendiente propia con el byte de Decay. La ley del modo 2 deja a MV con
// 0.15 dB por byte y las referencias no coinciden: medido con el wet aislado
// (envio 96, sala 3, damping 39, release 0, byte 115 en 0), de Decay 40 a 127
// Osirus sube 32.2 dB (0.370 por byte) y Ostirus 37.6 (0.432), mientras MV subia
// 21.6 (0.248). No hay una pendiente que cuadre con las dos, asi que el ajuste va
// a medias: la recta que mejor pasa por el punto medio de las dos referencias en
// los cuatro bytes medidos (40, 64, 96 y 127) es -2.02 dB en el 96 y +0.150 dB
// por byte. Deja a MV a 0.4 dB o menos del punto medio en los cuatro.
inline constexpr float kMode4WetDecayDb = -2.02f;
inline constexpr float kMode4WetDecayDbPerByte = 0.150f;
inline constexpr float kMode4WetDecayRefByte = 96.0f;
// El Send tambien baja el seco. Medido con la ventana 0.02-0.28 s (dentro de la
// nota, release 0, antes del primer eco) y el mismo patch en modo 0 para restar
// el seco, las dos referencias dan la misma ley en el delay (modo 1, byte 115 en
// 0) y en el reverb (modo 3, Decay 0, sala 0):
//   envio       96    108    118     127
//   Osirus    -0.3   -4.5  -11.0  -83.0 (sin seco)
//   Ostirus   -0.3   -4.5  -11.0  -30.1 (sin seco)
// Una sola ley para las dos etapas: 1 - t desde el nodo del 96, que vale -4.2 en
// el 108, -10.8 en el 118 y cero en el 127, a 0.3 dB de las medidas. MV iba con
// un -6 dB recto y llegaba al 118 con -5.5 (5.5 dB alto) y al 127 con -6.9 en
// vez de sin seco.
inline constexpr float kFxDryZeroByte = 127.0f;
// Ley del Send (byte 113) para el wet del reverb y del delay. Barrido con el wet
// aislado (init saw, byte 96 de Decay, envios 64..127): Osirus sube hasta el 96 y
// del 96 al 127 no sube nada, o sea que el envio llega al tope en el 96. Por eso
// el nodo del 96 vale 1.0 y la ley queda plana del 96 al 127. Con el 0.575
// anterior MV quedaba hasta 5.2 dB corto con envios medios. El 127 no se mueve y
// sigue calibrado contra Osirus; el cambio sube el wet hasta 4.8 dB en el 96 y se
// apaga hasta 0 en el 127 (3.7 dB en el 85).
// Los nodos del 32 y del 64 salen de la medida con Creamery (envio 85) y del
// barrido del reverb. El delay comparte la ley: sus envios medidos (0, 64, 96 y
// 127) caen en los mismos valores, asi que no lleva tabla propia.
inline constexpr float kFxSendNodes[5] = { 0.0f, 32.0f, 64.0f, 96.0f, 127.0f };
inline constexpr float kFxSendVals[5] = { 0.0f, 0.145f, 0.415f, 1.0f, 1.0f };
// Interpolacion recta entre nodos: los tres tramos de subida guardan la forma
// medida. 0 en el byte 0 (sin envio no hay wet) y 1.0 del 96 en adelante.
inline constexpr float fxSendGain(int sendByte) noexcept
{
    const float x = static_cast<float>(sendByte);
    for (int i = 0; i < 4; ++i)
    {
        if (x <= kFxSendNodes[i + 1])
            return kFxSendVals[i] + (kFxSendVals[i + 1] - kFxSendVals[i]) *
                                       ((x - kFxSendNodes[i]) /
                                        (kFxSendNodes[i + 1] - kFxSendNodes[i]));
    }
    return 1.0f;
}
inline constexpr float kReverbStereoWidth = 0.62f;
// Ganancia base del wet del delay, propia y ajena al Send. Medida con el Classic
// Delay (modo 1, tiempo 64, feedback 0, init saw, nota de 1 s, wet en 1.1-4.5 s)
// contra Osirus en los envios 64, 85 y 96: con 0.817 queda a 0.04-0.15 dB. Antes
// valia 1.28 e iba 3.9 dB alto con esos envios. La ley de Send no entra aqui.
inline constexpr float kDelayWetGain = 0.817f;

// Chorus: el byte 109 sube el wet y ademas inclina los agudos. La tabla de cuatro
// puntos (4700 / 30000 / 8000 / 3900) no aguanta el cambio de nota: midiendo el
// giro 8-16k contra 200-800 en Creamery y Five in1, el desvio de MV contra Osirus
// se mueve hasta 12 dB entre las notas 36, 60 y 72 en el mismo byte. Se queda en
// dos tramos: plano hasta el 96 (ahi los dos motores coinciden) y una sola recta
// hasta el 127.
inline constexpr float chorusLpCutHz(int byte) noexcept
{
    constexpr float kOpenHz = 30000.0f;
    constexpr float kEndHz = 3900.0f;
    if (byte <= 96)
    {
        return kOpenHz;
    }
    if (byte >= 127)
    {
        return kEndHz;
    }
    const float t = static_cast<float>(byte - 96) / 31.0f;
    return kOpenHz + (kEndHz - kOpenHz) * t;
}

// Unison: fase de arranque de cada voz (fraccion de ciclo). Tabla fija, no RNG
// por nota: con fases aleatorias el nivel del stack cambiaba de una nota a otra
// y no se podia fijar con un test.
//
// La tabla se calcula sumando ARMONICOS con peso 1/h (H=32), no solo la
// fundamental: con la fundamental sola, N=2 a detune 0 daba el mismo nivel que
// una voz (-3.07 dB respecto a la ley anterior).
//
// Objetivo actual, detune 0, sostenido 1.0-2.0 s, relativo a N=1: +3.6 dB en N=2,
// +4.8 en N=4 (con la ganancia por numero de voces, no con las fases) y +8.3 en
// N=8. En N=8 manda Osirus: MV crea 8 voces de verdad con el byte 97 = 7, y un
// motor con 8 voces tiene que sonar como 8. Ostirus se queda en +6.3 porque topa
// el unison en 4 voces, no porque esa sea la ley.
//
// La metrica de armonicos da 2.43 / 5.12 / 6.31 para esta tabla. Medido contra
// las referencias con el byte 97 y detune 0 (relativo al byte 97 = 0, una voz):
// MV +2.35 / +5.36 / +9.29, Osirus +2.41 / +5.88 / +8.74, Ostirus +3.71 / +7.05
// / +6.38. El byte 97 = 1 ya son DOS voces; una sola voz es el byte 97 = 0.
inline constexpr float kUnisonStartPhase[16] = {
    0.994f, 0.745f, 0.233f, 0.205f, 0.190f, 0.305f, 0.556f, 0.030f,
    0.008f, 0.592f, 0.871f, 0.638f, 0.499f, 0.492f, 0.338f, 0.307f
};

inline constexpr float unisonStartPhase(int index) noexcept
{
    return kUnisonStartPhase[index & 15];
}

// Ganancia del stack de unison por numero de voces, en dB. La tabla de fases NO
// puede fijar el nivel del stack: medido a detune 0 con las cuatro fases iguales
// (+6.48 dB) y con las de la tabla (+7.49), el N=4 solo se mueve 1.3 dB en total,
// porque el detune del byte 0 (1.2 cents) decorrelaciona las voces en pocos ms y
// el nivel queda en ~sqrt(N) mire lo que mire la fase de arranque. Osirus y
// Ostirus no dejan crecer el stack: su N=4 queda en +4.8/+4.9 dB sobre una voz,
// casi lo mismo que su N=2. Se corrige solo el N=4, para no mover N=2 ni N=8.
inline constexpr float unisonStackGainDb(int voices) noexcept
{
    return (voices == 4) ? -2.65f : 0.0f;
}

// Chorus: el byte 109 es REALIMENTACION dentro de la linea de retardo, no una
// ganancia plana. Queda demostrado con la medida: Osirus sube +13.5 dB del byte 0
// al 127 en Da Funk BC (retardo corto, sin modulacion) y solo +2.7 en CreameryBC
// (retardo largo y modulado). Una ganancia fija daria lo mismo en los dos.
// El coeficiente del lazo va como k * t^2 (t = byte/127). Con 0.9 el lazo no
// llegaba a la subida medida, asi que kK = 0.94, justo por debajo del tope del
// DSP (0.95). Con 0.94 el lazo se volvia inestable (Creamery recortaba a pico 2.0
// y perdia 12 dB de cresta), asi que el lazo se queda en 0.35, solo para dar
// caracter, y el nivel lo pone la ganancia plana de abajo.
// Ganancia PLAN A sobre el wet (no sobre el lazo): un solo numero por byte que
// reparte el error de nivel entre los dos presets.
inline constexpr float kChorusFbCoeffTop = 0.35f;

inline constexpr float chorusFeedbackCoeff(int byte) noexcept
{
    const float t = static_cast<float>(byte < 0 ? 0 : (byte > 127 ? 127 : byte)) / 127.0f;
    return kChorusFbCoeffTop * t * t;
}

// Ganancia del wet del chorus (byte 109). El nivel base es plano y el EXTRA sube
// con el byte, pero pesado por la resonancia del lazo: un retardo corto y sin
// modulacion (Da Funk BC: delay 0, depth 3) acumula energia y responde; uno largo
// y modulado (CreameryBC: delay 127, depth 41) decorrelaciona y casi no responde.
// Medido en Osirus con el byte 0 y el 127: +26.4 dB en delay 0/depth 3, +9.4 en
// delay 64/depth 64 y +10.5 en delay 127/depth 41. La forma 1/(1 + 6*d*p) con
// d y p normalizados reproduce esas tres subidas (26.1 / 9.3 / 9.2 dB) y deja a
// Creamery en +2.7 dB con el extra calibrado.
// Nivel base del wet. 4.169 (+12.4 dB) saturaba la salida (MV quedaba +2 dB de
// nivel donde Osirus da -10) y el extra del byte no se oia. 1.02 es 4.169 menos
// 12.2 dB, que es justo la diferencia medida en Creamery con el byte 0.
inline constexpr float kChorusWetGain0 = 1.02f;
// 27.5 dB en el byte 127 con retardo corto: medido, Osirus sube 21.6 dB del
// byte 0 al 127 en Da Funk y MV solo subia 1.8, porque el seco pesa mas que el
// wet y hay que mover el wet ~5.6 dB por encima del seco para que el total suba.
// En Creamery (retardo largo y modulado) el peso 1/(1+6dp) deja 9.4 dB, que es
// la subida de 8.9 que da Osirus.
inline constexpr float kChorusExtraDb = 27.5f;
inline constexpr float kChorusResoK = 6.0f;           // cuanto pesa d*p

// Extra en dB del byte 109 para un retardo y una profundidad dados.
inline constexpr float chorusExtraDb(int byte, int delayByte, int depthByte) noexcept
{
    const float t = static_cast<float>(byte < 0 ? 0 : (byte > 127 ? 127 : byte)) / 127.0f;
    const float d = static_cast<float>(delayByte < 0 ? 0 : (delayByte > 127 ? 127 : delayByte)) / 127.0f;
    const float p = static_cast<float>(depthByte < 0 ? 0 : (depthByte > 127 ? 127 : depthByte)) / 127.0f;
    return kChorusExtraDb * t * t / (1.0f + kChorusResoK * d * p);
}

// Reverb: lazo de los modos 3 y 4 (Rev+Fb1 y Rev+Fb2). Cada pasada cuesta unos
// dB, asi que la cola se acorta; como dos decaimientos en serie se combinan en
// 1/T, el ajuste va en dB por SEGUNDO y el resultado no depende del pre-delay.
// Medido en Osirus, el byte 114 casi no mueve la cola (4.91 a 4.97 s del 16 al
// 127 con fb 64 y Decay 96), y eso confirma que la perdida va por segundo.
//
// Medido en Osirus (modo 4, Decay 96, sala 0, damping 64): el T60 baja de 5.54 s
// a 5.22 (fb 32), 4.97 (64) y 4.75 (96). Con la cola de la red en 5.54 s eso son
// 0.67, 1.24 y 1.80 dB/s de perdida extra: 0.0188 dB por byte, o sea 2.38 dB/s
// con el byte en 127. Ahi la referencia no llega a decaer (140 s); MV se queda
// acotado, que es lo que interesa.
//
// El byte 115 no es una pendiente continua: la cola se queda corta mientras el
// byte sube y solo se sostiene al final del recorrido. Medido en Osirus y
// Ostirus (Decay 96, sala 3, envio 127), el T60 pasa de 5.9 s en el 96 (Ostirus
// 4.1) a 95.8 s en el 127 (Ostirus 93.0) sin punto medio: es un escalon, no una
// rampa. Por eso la ley tiene dos tramos con un nodo en el 96.
//
// La ley es una GANANCIA de lazo con umbral, no una perdida: por debajo del nodo
// del 96 la ganancia vale 1 y el byte 115 no toca la cola; por encima gana
// dB por segundo y la sostiene. La forma la piden las dos referencias medidas
// con init saw, Decay 96, sala 3, damping 39 y envio 127 (T60 en el modo 3):
//   byte 115:  64    96   104   112   120   127
//   Osirus    5.8   5.9   6.0   7.7  15.2  95.8 s
//   Ostirus   4.1   4.1   5.3   7.4  15.1  93.0 s
// Hasta el 96 las dos están planas (el 64 y el 96 valen lo mismo que el modo 2,
// o sea que ahí el lazo no hace nada). Del 96 al 120 suben rectas en dB por
// segundo: la cola pasa de 6.0 a 15.2 s, que son +6.05 dB/s de ganancia. Del 120
// al 127 el lazo casi se cierra y solo ahi aparece el salto a ~95 s.
//
// La ley es una tabla de ratios de T60, no una rampa de dB por segundo. Una
// rampa recta se quedaba corta en el 120 (MV 10.4 s contra 15.2 de las dos
// referencias) porque la cola no sube en dB/s constantes: sube poco hasta el 104,
// luego se acelera y al final salta. La tabla lleva el T60 a multiplicar sobre la
// cola base (la del lazo abierto, la misma del byte 96), con nodos en el
// 96/104/112/120. Los ratios salen de los T60 medidos en las dos referencias
// (Decay 96, sala 3, envio 127, modo 3), divididos por el T60 del 96:
//   byte 115:   96   104   112   120   127
//   Osirus     5.9   6.0   7.7  15.2  95.8 s
//   Ostirus    4.1   5.3   7.4  15.1  93.0 s
//   ratio     1.00  1.07  1.45  3.20     -
// El 127 no va en la tabla: lo fija kReverbLoopT60AtMaxSec (techo de 238 s), y
// del 120 al 127 se mezcla la pendiente 1/T hacia el.
// Nodos de la tabla de ratios de T60 (byte 115), en orden creciente.
inline constexpr float kReverbLoopRatioBytes[] = { 96.0f, 104.0f, 112.0f, 120.0f };
// Ratio de T60 en cada nodo, sobre la cola base del lazo abierto.
inline constexpr float kReverbLoopRatioVals[] = { 1.00f, 1.07f, 1.45f, 3.20f };
inline constexpr int kReverbLoopRatioCount = 4;
// Byte donde acaba la tabla y empieza el tramo que mezcla hacia el techo.
inline constexpr float kReverbLoopRampByte = 120.0f;

// La ganancia del lazo depende del tamano de sala. Medido en el byte 115 = 120
// (Decay 96, envio 127): en la sala 3 las dos referencias dan 15.2 s y en las
// salas 0, 1 y 2 dan 31-38 s, o sea unas 2.2 veces mas. El ratio se aplica sobre
// el exceso sobre 1, con una escala por sala: 2.2 abajo y 1 en la sala 3.
// Medido en el byte 120 (modo 3, Decay 96, amortiguado 39): Osirus/Ostirus dan
// 34.6/31.2 en la sala 0, 37.5/37.9 en la 1, 37.1/38.2 en la 2 y 15.2/15.1 en
// la 3. Con estas escalas MV da 32.98, 37.79, 38.02 y 14.68 s. Las salas 0 y 1
// bajaron de 3.7 y 2.9 (daban 39.27 y 42.21 s) a 2.95 y 2.55. La sala 2 con
// la escala 7.0 anterior daba 91.89 s; 2.6 daba 44.28 s y 2.0 daba 34.64 s.
// El byte 115 = 127 no depende de esta escala (lo fija el techo): con
// amortiguado 39 dan 216.92 / 234.40 / 213.61 s en las salas 0 / 1 / 2.
inline constexpr float kReverbLoopRoomScale[4] = { 2.95f, 2.55f, 2.18f, 1.0f };
// Las salas 0, 1 y 2 no siguen la curva de ratios de la sala 3 en los bytes
// intermedios: con la escala unica se quedaban cortas en el 104 y el 112. La
// escala unica solo se calibro en el 120, donde el nodo 120 conserva el valor
// de la escala general (1 + (3.20 - 1) * escala) y el 127 sigue regido por el
// techo. Cada una de las tres salas lleva su tabla de ratios efectivos; los
// nodos 104 y 112 se ajustan contra las referencias.
// Sala 2: con 2.18 en el 104 y el 112 MV daba 5.88 y 11.66 s, frente a
// 12.50/11.94 y 18.28/18.29 s; con 2.14 y 3.00 MV da 11.98 y 18.25 s.
inline constexpr float kReverbLoopRoom2RatioVals[] = {
    1.00f, 2.14f, 3.00f,
    1.0f + (kReverbLoopRatioVals[3] - 1.0f) * kReverbLoopRoomScale[2]
};
static_assert(kReverbLoopRoom2RatioVals[3] > 5.795f &&
                  kReverbLoopRoom2RatioVals[3] < 5.797f,
              "reverb: la sala 2 conserva el ratio del byte 120");
// Sala 0: con 2.95 en el 104 y el 112 MV daba 6.55 y 11.60 s, frente a
// 11.16/10.40 y 17.15/15.83 s; con 2.13 y 3.44 MV da 10.68 y 16.82 s.
inline constexpr float kReverbLoopRoom0RatioVals[] = {
    1.00f, 2.13f, 3.44f,
    1.0f + (kReverbLoopRatioVals[3] - 1.0f) * kReverbLoopRoomScale[0]
};
static_assert(kReverbLoopRoom0RatioVals[3] > 7.489f &&
                  kReverbLoopRoom0RatioVals[3] < 7.491f,
              "reverb: la sala 0 conserva el ratio del byte 120");
// Sala 1: con 2.55 en el 104 y el 112 MV daba 7.01 y 13.26 s, frente a
// 13.54/12.01 y 20.60/18.45 s; con 2.13 y 3.31 MV da 13.16 y 19.37 s.
inline constexpr float kReverbLoopRoom1RatioVals[] = {
    1.00f, 2.13f, 3.31f,
    1.0f + (kReverbLoopRatioVals[3] - 1.0f) * kReverbLoopRoomScale[1]
};
static_assert(kReverbLoopRoom1RatioVals[3] > 6.609f &&
                  kReverbLoopRoom1RatioVals[3] < 6.611f,
              "reverb: la sala 1 conserva el ratio del byte 120");

// Ratio de T60 que pide el byte 115 a partir de una tabla. Por debajo del
// primer nodo vale 1; entre nodos interpola en recta; por encima del ultimo
// nodo se queda en el ultimo ratio (el tramo del 120 al 127 lo resuelve el lazo).
inline float reverbLoopRatioAt(float fbByte, const float* vals) noexcept
{
    if (fbByte <= kReverbLoopRatioBytes[0])
        return vals[0];
    for (int i = 1; i < kReverbLoopRatioCount; ++i)
    {
        const float b1 = kReverbLoopRatioBytes[i];
        if (fbByte <= b1)
        {
            const float b0 = kReverbLoopRatioBytes[i - 1];
            const float u = (fbByte - b0) / (b1 - b0);
            return vals[i - 1] + u * (vals[i] - vals[i - 1]);
        }
    }
    return vals[kReverbLoopRatioCount - 1];
}

inline float reverbLoopT60Scale(float fbByte) noexcept
{
    return reverbLoopRatioAt(fbByte, kReverbLoopRatioVals);
}

// Ratio de T60 del byte 115 para una sala. Las salas 0, 1 y 2 llevan su tabla
// propia en los bytes intermedios; la sala 3 mantiene la tabla general y el
// exceso sobre 1 se escala por kReverbLoopRoomScale.
inline float reverbLoopT60Scale(float fbByte, int room) noexcept
{
    const int r = (room < 0) ? 0 : ((room > 3) ? 3 : room);
    if (r == 0)
        return reverbLoopRatioAt(fbByte, kReverbLoopRoom0RatioVals);
    if (r == 1)
        return reverbLoopRatioAt(fbByte, kReverbLoopRoom1RatioVals);
    if (r == 2)
        return reverbLoopRatioAt(fbByte, kReverbLoopRoom2RatioVals);
    const float base = reverbLoopT60Scale(fbByte);
    return 1.0f + (base - 1.0f) * kReverbLoopRoomScale[r];
}
// Base de T60 del Decay 96 (con el recorte del byte 96) sobre la que se mide el
// exceso del lazo. El exceso se apaga de Decay 96 a 127: a Decay 112 con byte
// 115 = 120 el lazo daba 36,4 s frente a ~17 s de las referencias.
inline constexpr float kReverbLoopExcessRefT60Sec = 5.17f;
inline float reverbLoopDecayFade(float decayByte) noexcept
{
    return 1.0f - dampingProgress96(decayByte);
}
// Techo interno base de T60 con el byte 115 al maximo, antes de la escala por
// sala. No es el T60 medido: en la salida pesan tambien el amortiguado y las
// cuatro lineas rapidas. Con el amortiguado 39 a Decay 96, la sala 3 necesita
// 0.72 de esta base para medir ~89 s (referencias 84.8 y 93.8 de Osirus y
// Ostirus).
inline constexpr float kReverbLoopT60AtMaxSec = 238.0f;
// El techo tambien escala con la cola base del Decay: con 238 s fijos, en Decay
// 127 el byte 115 daba 96 s contra ~1900 s de las referencias. El techo se
// multiplica por (cola base / cola base en Decay 96), pero solo por encima de esa
// cola: de Decay 16 al 96 el factor vale 1 y el techo no cambia. Medido con el
// factor puesto tambien por debajo, el Decay 64 bajaba a 66 s (referencias 92-99),
// o sea que ahi las referencias no escalan. La cola base es el T60 que pide la ley
// del Decay antes del lazo: en Decay 96 vale 5.17 s (0.010 + 6.02 * (96/127)^1.285
// + 0.054 * (e^(0.145 * 16) - 1), con el recorte de +0.82 dB del byte 96).
// La referencia es la cola base del Decay 120 (22.5 s), no la del 96. Medido con
// la referencia del 96, el Decay 112 subia a 126 s cuando las referencias siguen
// en 91-93 s hasta ese punto: el techo solo crece desde el 120.
inline constexpr float kReverbLoopCeilDecayRefSec = 22.5f;
// Limite de ese factor: la cola base del Decay 127 es 942 veces la del 96 y el
// lazo al maximo se iba a 3543 s (Ostirus 2400). Con el factor acotado a 40 MV
// da 2482 s en esa combinacion. Por debajo del Decay 112 el factor es menor y no
// le afecta.
inline constexpr float kReverbLoopCeilDecayMaxScale = 40.0f;
// El techo no vale igual en todas las salas: con el mismo objetivo interno la
// sala pequena mide mas cola que la grande. Medido en el byte 115 = 127, Decay
// 96, envio 127, modo 3 y amortiguado 39 (nota 60, note-off 1.5 s):
//   sala 0: referencias 228.1/205.1 s; escala 2.92 -> 216.9 s
//   sala 1: referencias 260.4/219.5 s; escala 1.4  -> 234.4 s
//   sala 3: referencias 84.8/93.8 s;  escala 0.72 -> 88.9 s
// La sala 1 con la escala 4.6 anterior daba 376.96 s. La cola medida no crece
// recta con el techo interno, asi que la escala va por sala y no interpolada
// por tamano.
// Sala 2: el techo no se toca. Con el paso alto fijo de 5 Hz el techo ya manda.
// Medido en el byte 115 = 127, Decay 96, modo 3: con escala 8.0 daba 555.8 s
// contra 218.8/244.0 de Osirus/Ostirus con amortiguado 39; con escala 1.01
// quedaba en 231.6 s a 39 pero 197.9 s a 64. Escala 1.75 con la perdida plana
// de sala 2: 296.2 s a 64 y 98.0 s a 127. Escala actual 1.4: 253.0 s a 64 y
// 94.1 s a 127 (modos 3/4). El byte 115 = 120 usa la escala de lazo
// kReverbLoopRoomScale[2] (ver arriba): con 119=39 da 38.02 s; el wet aislado
// de la calibracion del techo cambia <= 0.06 dB. No toca el timbre.
inline constexpr float kReverbLoopCeilRoomScale[4] = { 2.92f, 1.4f, 1.4f, 0.72f };

// Techo del lazo para la sala dada, en segundos internos de T60.
inline float reverbLoopT60CeilSec(int room) noexcept
{
    const int r = (room < 0) ? 0 : ((room > 3) ? 3 : room);
    return kReverbLoopT60AtMaxSec * kReverbLoopCeilRoomScale[r];
}
// Recorte del wet en el tramo alto del byte 115. Con el lazo abierto la red
// acumula energia y el wet sube. Medido con el amortiguado nuevo (byte 119 = 39)
// y el wet aislado (nota 3 s, release 0, ventana 0.30-0.55 s, Decay 96, sala 3,
// envio 127), contra Osirus. Antes de actualizar, MV quedaba 0.6-0.9 dB bajo en
// el 104-127 del modo 3 (0.17 alto en el 96) y 1.2-2.1 dB bajo en el modo 4:
//   byte 115:    96    104    112    120    127
//   modo 3      0.0   -0.6   -2.6   -6.8  -10.6 dB
//   modo 4     +3.3   +3.2   +1.6   -2.0   -5.0 dB
// En recta entre nodos y sin pasar de 0 dB.
// El modo 4 lleva tabla propia. Escalar la del 3 por 0.8584 dejaba al 4 a 0.29 dB
// de Osirus en el 127 pero 4.7 dB bajo el 3 en todo el recorrido, cuando las
// referencias solo bajan 1.6-4.2 dB del 3 al 4. La cola del 4 en MV sale 6.3 dB
// bajo la del 3 sin recorte, asi que la tabla del 4 no es proporcional: sube en
// los nodos bajos y recorta mas arriba.
inline constexpr float kReverbLoopWetMode4Dbs[] = { 3.3f, 3.2f, 1.6f, -2.0f, -5.0f };
inline constexpr float kReverbLoopWetBytes[] = { 96.0f, 104.0f, 112.0f, 120.0f, 127.0f };
inline constexpr float kReverbLoopWetDbs[] = { 0.0f, -0.6f, -2.6f, -6.8f, -10.6f };
inline constexpr int kReverbLoopWetCount = 5;

// Recorte del wet para una tabla de nodos, en dB (0 por debajo del primer nodo).
inline float reverbLoopWetTableDb(float fbByte, const float* dbs) noexcept
{
    // Por debajo del primer nodo no hay recorte; en el nodo vale dbs[0], que en el
    // modo 3 es 0 y en el 4 no (su cola ya sale baja ahi).
    if (fbByte < kReverbLoopWetBytes[0])
        return 0.0f;
    for (int i = 1; i < kReverbLoopWetCount; ++i)
    {
        const float b1 = kReverbLoopWetBytes[i];
        if (fbByte <= b1)
        {
            const float b0 = kReverbLoopWetBytes[i - 1];
            const float u = (fbByte - b0) / (b1 - b0);
            return dbs[i - 1] + u * (dbs[i] - dbs[i - 1]);
        }
    }
    return dbs[kReverbLoopWetCount - 1];
}

// Recorte del wet del modo 3 para el byte 115 dado, en dB.
inline float reverbLoopWetDb(float fbByte) noexcept
{
    return reverbLoopWetTableDb(fbByte, kReverbLoopWetDbs);
}

// Recorte del wet del modo 4 para el byte 115 dado, en dB.
inline float reverbLoopWetDbMode4(float fbByte) noexcept
{
    return reverbLoopWetTableDb(fbByte, kReverbLoopWetMode4Dbs);
}
// Los modos 3 y 4 llevan la misma perdida: lo que los distingue es cuando suena
// la primera cola (el 3 la retrasa), no cuanto dura. Medido en Osirus con fb 64
// y Decay 96, el 3 sale 4.73 s y el 4 4.97 en la sala 0, y al reves en la sala 3
// (5.16 contra 4.74): la diferencia no es estable, asi que no se modela.

// Reverb: paso alto de la entrada de la red. La matriz Householder tiene
// autovalor +1 en la direccion de todos-uno, asi que la continua no decae nunca;
// sin este filtro una entrada de grave sostenido (CreameryBC) carga ese modo y
// la cola se queda ahi. Probado en el bucle (por linea): con el preset HyperSaw
// y el shimmer realimentado el lazo se va y el render peta.
// Corte BAJO y FIJO. Antes eran 60 Hz y bajaba con el Decay: quita el grave de
// la cola en cada pasada, y como la perdida va por segundo, la sala 2 se queda
// en 73 s aunque su T60 interno pase de 1900 s (medido: techo x4 solo gana 4 s).
// Con 60 Hz la cola tambien salia 27-35 dB baja de grave contra las referencias.
inline constexpr float kReverbHpHz = 5.0f;


} // namespace abd::mikrovius::tuning
