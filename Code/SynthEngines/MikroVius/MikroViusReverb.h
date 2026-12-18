#pragma once

#include <array>
#include <vector>

namespace abd::mikrovius::detail
{

// Red de retardo con realimentacion (FDN 8x8, matriz Householder) y difusion
// allpass de 4 etapas. Sustituye a abd::dsp::DspFdnReverb en MikroVius: aquel
// motor escribe la inyeccion de entrada en el cursor y, en la misma muestra,
// la sobrescribe con la realimentacion, de modo que la red no recibe señal y
// su salida wet queda practicamente a cero (la cola desaparecia).
class MikroViusReverb
{
public:
    static constexpr int kLines = 8;
    static constexpr int kAllpasses = 4;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void setSizeNorm(float norm) noexcept;
    void setDecayNorm(float norm) noexcept { decayNorm_ = norm < 0.0f ? 0.0f : (norm > 1.0f ? 1.0f : norm); }
    void setDampingNorm(float norm) noexcept { dampNorm_ = norm < 0.0f ? 0.0f : (norm > 2.0f ? 2.0f : norm); }
    void setDampingExtraT60(float sec) noexcept { dampExtraT60Sec_ = sec > 0.0f ? sec : 0.0f; }
    void setMixNorm(float norm) noexcept { mix_ = norm < 0.0f ? 0.0f : (norm > 1.0f ? 1.0f : norm); }
    // Lazo de Rev+Fb (modos 3 y 4). Recibe el byte 115 normalizado (0..1): por
    // debajo del umbral la ganancia del lazo vale 1 y la cola no cambia; por
    // encima gana dB por segundo y la cola se sostiene. 0 (lo normal en el modo 2)
    // lo apaga. La ley y sus constantes estan en MikroViusTuning.h.
    void setLoopNorm(float norm, int room = 3) noexcept
    {
        loopNorm_ = norm < 0.0f ? 0.0f : (norm > 1.0f ? 1.0f : norm);
        loopRoom_ = (room < 0) ? 0 : ((room > 3) ? 3 : room);
    }

    void process(const float* inL, const float* inR,
                 float* outL, float* outR, int numSamples) noexcept;

private:
    void updateLengths() noexcept;

    double sampleRate_ { 48000.0 };
    float sizeNorm_ { 0.5f };
    float decayNorm_ { 0.5f };
    float dampNorm_ { 0.5f };
    float dampExtraT60Sec_ { 0.0f };
    float mix_ { 1.0f };

    int lineCap_ { 0 };
    int apCap_ { 0 };

    std::vector<float> lineBuf_;
    std::array<int, kLines> lens_ {};
    std::array<int, kLines> pos_ {};
    // Amortiguado de dos poleas: la segunda guarda el estado del paso bajo que
    // se aplica a lo que quita la primera (ver kDampLp). Una sola polea no da la
    // inclinacion que piden las referencias entre 3 y 12 kHz.
    std::array<float, kLines> dampState_ {};
    std::array<float, kLines> dampState2_ {};
    // Paso alto del bucle (quita el modo de continua de la matriz).
    float hpLoopState_ { 0.0f };

    // Lazo de Rev+Fb (modos 3 y 4), byte 115 normalizado, y sala (0..3): la
    // ganancia del lazo depende del tamano (ver kReverbLoopRoomScale).
    float loopNorm_ { 0.0f };
    int loopRoom_ { 3 };

    std::vector<float> apBufL_;
    std::vector<float> apBufR_;
    std::array<int, kAllpasses> apLens_ {};
    std::array<int, kAllpasses> apPos_ {};
    std::array<float, kAllpasses> apGain_ {};
};

} // namespace abd::mikrovius::detail
