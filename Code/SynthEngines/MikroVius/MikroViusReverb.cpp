#include "MikroViusReverb.h"

#include "MikroViusTuning.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{

inline float clamp01(float x) noexcept
{
    return (x < 0.0f) ? 0.0f : ((x > 1.0f) ? 1.0f : x);
}

constexpr int kBaseLens[MikroViusReverb::kLines] = { 1433, 1789, 2053, 2591, 3169, 3793, 4201, 4877 } ;
constexpr int kApLens[MikroViusReverb::kAllpasses] = { 347, 613, 919, 1201 } ;
// Difusion de entrada fija. Antes escalaba con el tamaño de la sala
// (0.9 + 0.9 * size) y eso duplicaba el efecto de las lineas FDN: los allpasses
// largos se clavaban en kApCapacity y el barrido de salas dejaba de ser
// monotono. El tamaño ya lo marcan las longitudes de la red.
constexpr float kApScale = tuning::kApScale; // el punto con el que se calibro la cola
constexpr float kApGain = tuning::kApGain;
constexpr float kTwoPi = 6.2831853071795864769f;

} // namespace

void MikroViusReverb::prepare(double sampleRate) noexcept
{
    sampleRate_ = std::clamp(sampleRate > 1000.0 ? sampleRate : 48000.0, 8000.0, 384000.0);
    const float srScale = static_cast<float>(sampleRate_ / 48000.0);
    lineCap_ = std::max(4928, static_cast<int>(std::ceil(4877.0f * srScale)) + 64);
    apCap_ = std::max(1408, static_cast<int>(std::ceil(1201.0f * kApScale * srScale)) + 64);
    lineBuf_.assign(static_cast<std::size_t>(kLines * lineCap_), 0.0f);
    apBufL_.assign(static_cast<std::size_t>(kAllpasses * apCap_), 0.0f);
    apBufR_.assign(static_cast<std::size_t>(kAllpasses * apCap_), 0.0f);

    for (int i = 0; i < kAllpasses; ++i)
    {
        const int len = static_cast<int>(std::lround(static_cast<float>(kApLens[i]) * kApScale * srScale));
        apLens_[i] = std::clamp(len, 32, apCap_);
        apGain_[i] = kApGain;
    }
    updateLengths();
    reset();
}

void MikroViusReverb::reset() noexcept
{
    std::fill(lineBuf_.begin(), lineBuf_.end(), 0.0f);
    std::fill(apBufL_.begin(), apBufL_.end(), 0.0f);
    std::fill(apBufR_.begin(), apBufR_.end(), 0.0f);
    pos_.fill(0);
    apPos_.fill(0);
    dampState_.fill(0.0f);
    dampState2_.fill(0.0f);
    hpLoopState_ = 0.0f;
}

void MikroViusReverb::setSizeNorm(float norm) noexcept
{
    sizeNorm_ = clamp01(norm);
    updateLengths();
}

void MikroViusReverb::updateLengths() noexcept
{
    if (lineCap_ <= 0)
        return;
    const float scale = 0.3f + sizeNorm_ * 0.7f;
    const float srScale = static_cast<float>(sampleRate_ / 48000.0);
    for (int i = 0; i < kLines; ++i)
    {
        const int len = static_cast<int>(std::lround(static_cast<float>(kBaseLens[i]) * scale * srScale));
        lens_[i] = std::clamp(len, 64, lineCap_);
        pos_[i] = std::min(pos_[i], lens_[i] - 1);
    }
}

void MikroViusReverb::process(const float* inL, const float* inR,
                              float* outL, float* outR, int numSamples) noexcept
{
    if (numSamples <= 0 || lineCap_ <= 0 || apCap_ <= 0)
        return;

    // T60 ajustado a los puntos medidos contra Osirus/Ostirus. La ley sola se
    // queda corta arriba: la red entrega ~0.6 de lo que pide. El segundo tramo
    // es exponencial desde el byte 96 y vale cero en la rodilla, asi que de 16
    // a 96 no cambia nada.
    float t60 = tuning::kDecayBaseSec + tuning::kDecayGain * std::pow(decayNorm_, tuning::kDecayExp);
    const float bytes = decayNorm_ * 127.0f;
    if (bytes > static_cast<float>(tuning::kDecayKneeByte))
        t60 += tuning::kDecayTopGain *
               (std::exp(tuning::kDecayTopRate *
                         (bytes - static_cast<float>(tuning::kDecayKneeByte))) - 1.0f);
    // Tercer tramo, desde el byte 120 (ver kDecayTop2Gain): sin el, el 127 se
    // queda en 41 s con el lazo abierto.
    if (bytes > static_cast<float>(tuning::kDecayTop2KneeByte))
        t60 += tuning::kDecayTop2Gain *
               (std::exp(tuning::kDecayTop2Rate *
                         (bytes - static_cast<float>(tuning::kDecayTop2KneeByte))) - 1.0f);
    // El tramo alto lleva su correccion en dB del propio T60 (decayT60TrimDb):
    // positiva alarga la cola, negativa la acorta.
    const float trimDb = tuning::decayT60TrimDb(bytes);
    if (trimDb != 0.0f)
        t60 *= std::pow(10.0f, trimDb / 20.0f);
    // Modos 3 y 4 (Rev+Fb1 y Rev+Fb2): lazo con umbral en el byte 115. Por debajo
    // del nodo el ratio de T60 vale 1 y la cola no se toca. Por encima se suma el
    // exceso de la tabla (nodos 96/104/112/120) sobre la base de Decay 96, y ese
    // exceso se apaga de Decay 96 a 127 (ver reverbLoopDecayFade); del byte 120 al
    // 127 la pendiente se mezcla hacia el techo de 238 s. La forma esta medida
    // contra las dos referencias en MikroViusTuning.h. La pendiente se acota al
    // techo, asi que fb sigue < 1.
    if (loopNorm_ > 0.0f)
    {
        const float fbBytes = loopNorm_ * 127.0f;
        if (fbBytes > tuning::kReverbLoopNodeByte)
        {
            const float loopScale = tuning::reverbLoopT60Scale(fbBytes, loopRoom_);
            const float scaled = t60 + (loopScale - 1.0f) *
                tuning::kReverbLoopExcessRefT60Sec * tuning::reverbLoopDecayFade(bytes);
            // El techo depende de la sala (ver kReverbLoopCeilRoomScale) y de la cola
            // base que pide el Decay (ver kReverbLoopCeilDecayRefSec). Aqui t60 es
            // todavia esa cola base: el lazo se aplica despues. Por debajo de la
            // cola del Decay 96 el factor vale 1.
            const float decayScale = std::min(
                tuning::kReverbLoopCeilDecayMaxScale,
                std::max(1.0f, t60 / tuning::kReverbLoopCeilDecayRefSec));
            const float ceilT60 = tuning::reverbLoopT60CeilSec(loopRoom_) * decayScale;
            float slope = 1.0f / scaled;
            if (fbBytes > tuning::kReverbLoopRampByte)
            {
                const float u = (fbBytes - tuning::kReverbLoopRampByte) /
                                (127.0f - tuning::kReverbLoopRampByte);
                slope = (1.0f - u) * slope + u / ceilT60;
            }
            // Techo del lazo: la cola mas larga es la del 127.
            slope = std::max(slope, 1.0f / ceilT60);
            t60 = 1.0f / slope;
        }
    }
    // El amortiguado es una inclinacion de agudos por pasada, no un paso bajo
    // en la cola: el paso bajo por pasada mataba todo lo que hubiera por encima
    // de ~2 kHz (la cola quedaba 50 dB mas oscura que la de referencia).
    // El filtro y el peso son fijos; la forma del byte 119 y su perdida extra
    // dependen del Decay y del byte 115 (ver dampingMixNorm y dampingExtraT60Sec
    // en MikroViusTuning.h).
    const float dampMix = std::min(1.0f, dampNorm_ * tuning::kDampMixTop);
    // El amortiguado es de dos poleas (hp2 en el bucle): una sola no separa la
    // perdida de 3 kHz de la de 12 kHz como las referencias.
    const float dampLp = tuning::kDampLp;

    float fb[kLines];
    float inj[kLines];
    // Inyeccion normalizada por el tamaño: con lineas mas largas entran menos
    // ecos por segundo, asi que se inyecta algo mas para que el nivel de la
    // cola no baile al cambiar de sala. Referencia: la sala con la que se
    // calibro (escala 0.475).
    const float injRef = std::sqrt((0.3f + sizeNorm_ * 0.7f) / tuning::kInjRefSize);
    // La red se parte en dos grupos para que la cola caiga en dos tramos, como la
    // de Osirus/Ostirus: cuatro lineas cortas que mandan en el primer medio segundo
    // y cuatro largas que mandan a partir de ~1 s. Cada numero de abajo se midio
    // contra esas dos referencias en modo 2 y Decay 64; sensibilidad aproximada en
    // dB por unidad (ventanas tras el note-off: w1 0.55-0.70, w2 0.70-1.00,
    // w3 1.00-1.50, w4 1.50-2.50):
    //   0.48 -> fast T60. De 0.55 a 0.48: w1 -0.3, w2 -0.5, w3 -0.8, w4 -1.0.
    //           Es el mando de la pendiente del primer tramo; el cuerpo no se mueve.
    //   1.00 -> slow T60. De 1.00 a 1.25: w1 +1.5, w2 +2.1, w3 +3.5, w4 +5.9.
    //           Mueve sobre todo el tramo largo (w3/w4) y algo w2. Con 1.25 el
    //           modo 2 sobraba 5.81 dB en w4; con 1.00 el error es -0.88.
    //   3.2  -> inyeccion de las rapidas. De 2.2 a 3.2 (y de 3 a 4 lineas):
    //           w1 +2.0, w2 +1.5, w3 +0.2. Es el unico mando que sube w1 sin
    //           tocar el cuerpo (la inyeccion entra antes de la red, no en seco).
    //   0.55 -> inyeccion de las lentas. De 0.72 a 0.55: w1 -1.3, w2 -1.5, w3 -1.8,
    //           w4 -2.1. Sirve para que alargar el T60 lento no infle w2: compensa
    //           en la misma proporcion en todas las ventanas.
    // Estado alcanzado con estos valores (modo 2, Decay 64): w1 -1.5, w2 +2.1,
    // w3 -1.5 y w4 -0.3 dB respecto a Osirus; cuerpo -0.4.
    for (int i = 0; i < kLines; ++i)
    {
        const float seconds = static_cast<float>(lens_[i]) / static_cast<float>(sampleRate_);
        const bool fast = (i < 4);
        const float t60Line = t60 * (fast ? tuning::kFastT60 : tuning::kSlowT60);
        fb[i] = std::pow(10.0f, -3.0f * seconds / t60Line);
        // Perdida extra del byte 119 (dampingExtraT60Sec): va en la misma unidad
        // que fb, dB por pasada sobre los segundos de cada linea.
        if (dampExtraT60Sec_ > 0.0f)
            fb[i] *= std::pow(10.0f, -3.0f * seconds / dampExtraT60Sec_);
        inj[i] = tuning::kInjBase * injRef * (fast ? tuning::kFastInj : tuning::kSlowInj);
    }

    // Paso alto en el BUCLE de la red (sobre la suma de la realimentacion): sin
    // el, el modo de continua de la matriz se carga con material de grave
    // sostenido (CreameryBC: filtro 1 en 36, saturacion y nota larga) y la cola
    // se queda ahi. En el bucle mide mejor que en la entrada; antes se hundia
    // con HyperSaw y el shimmer realimentado, pero el shimmer ya va acotado
    // (ver el paso bajo y el tanh en MikroViusFxSpace.cpp).
    // El paso alto del bucle no se quita: sin el, el modo de continua de la
    // matriz vuelve. Su corte es bajo y FIJO (kReverbHpHz): con el corte alto o
    // movido por el Decay quitaba el grave de la cola en cada pasada y acortaba
    // la cola de forma que no se podia compensar con el lazo.
    const float hpfHz = tuning::kReverbHpHz;
    const float hpA = 1.0f - std::exp(-kTwoPi * hpfHz / static_cast<float>(sampleRate_));

    for (int s = 0; s < numSamples; ++s)
    {
        const float xL = inL[s];
        const float xR = inR[s];
        // Difusion a la entrada: reparte la inyeccion en el tiempo (carga lenta).
        float dL = xL, dR = xR;
        for (int i = 0; i < kAllpasses; ++i)
        {
            const int p = apPos_[i];
            const float g = apGain_[i];
            const std::size_t idx = static_cast<std::size_t>(i * apCap_ + p);
            const float zl = apBufL_[idx];
            const float zr = apBufR_[idx];
            apBufL_[idx] = dL + g * zl;
            apBufR_[idx] = dR + g * zr;
            dL = zl - g * dL;
            dR = zr - g * dR;
            apPos_[i] = (p + 1 < apLens_[i]) ? (p + 1) : 0;
        }
        const float input = 0.5f * (dL + dR);

        float out[kLines];
        float fbin[kLines];
        float sum = 0.0f;
        for (int i = 0; i < kLines; ++i)
        {
            const float y = lineBuf_[static_cast<std::size_t>(i * lineCap_ + pos_[i])];
            // Amortiguado: mezcla de la señal con su paso bajo de dos poleas.
            // La mezcla (y no la resta del paso alto) es lo que garantiza que la
            // ganancia del lazo no pase de 1: restarle al lazo un paso alto de
            // dos poleas da ganancia >1 en las frecuencias donde el filtro gira
            // la fase y el lazo se va.
            dampState_[i] += dampLp * (y - dampState_[i]);
            dampState2_[i] += dampLp * (dampState_[i] - dampState2_[i]);
            out[i] = y;
            fbin[i] = y + dampMix * (dampState2_[i] - y);
            sum += fbin[i];
        }

        // La matriz Householder tiene autovalor +1 en la direccion de todos-uno,
        // o sea un modo de continua que ninguna realimentacion apaga: con una
        // entrada con grave sostenido (CreameryBC: filtro 1 en 36, saturacion y
        // nota larga) se carga hasta +34 dB sobre Osirus y la cola se queda ahi.
        // Se filtra la SUMA que vuelve al bucle (ver hpA arriba): asi el modo no
        // circula, y el grave de la entrada no se recorta antes de inyectarse.
        hpLoopState_ += hpA * (sum - hpLoopState_);
        const float sumHp = sum - hpLoopState_;
        float evenSum = 0.0f, oddSum = 0.0f;
        for (int i = 0; i < kLines; ++i)
        {
            const float mixed = 0.25f * sumHp - fbin[i];
            const float inject = (i == 0) ? dL : ((i == 1) ? dR : input);
            const float wr = mixed * fb[i] + inject * inj[i];
            const int p = pos_[i];
            lineBuf_[static_cast<std::size_t>(i * lineCap_ + p)] = wr;
            pos_[i] = (p + 1 < lens_[i]) ? (p + 1) : 0;
            if ((i & 1) == 0) evenSum += out[i];
            else oddSum += out[i];
        }
        const float rawL = evenSum * 0.25f;
        const float rawR = oddSum * 0.25f;
        const float mid = 0.5f * (rawL + rawR);
        const float side = 0.5f * (rawL - rawR);
        const float wetL = mid + tuning::kReverbStereoWidth * side;
        const float wetR = mid - tuning::kReverbStereoWidth * side;

        outL[s] = xL * (1.0f - mix_) + wetL * mix_;
        outR[s] = xR * (1.0f - mix_) + wetR * mix_;
    }

}

} // namespace abd::mikrovius::detail
