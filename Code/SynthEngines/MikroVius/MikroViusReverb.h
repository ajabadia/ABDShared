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
    void setDampingNorm(float norm) noexcept { dampNorm_ = norm < 0.0f ? 0.0f : (norm > 1.0f ? 1.0f : norm); }
    void setMixNorm(float norm) noexcept { mix_ = norm < 0.0f ? 0.0f : (norm > 1.0f ? 1.0f : norm); }

    void process(const float* inL, const float* inR,
                 float* outL, float* outR, int numSamples) noexcept;

private:
    void updateLengths() noexcept;

    double sampleRate_ { 48000.0 };
    float sizeNorm_ { 0.5f };
    float decayNorm_ { 0.5f };
    float dampNorm_ { 0.5f };
    float mix_ { 1.0f };

    int lineCap_ { 0 };
    int apCap_ { 0 };

    std::vector<float> lineBuf_;
    std::array<int, kLines> lens_ {};
    std::array<int, kLines> pos_ {};
    std::array<float, kLines> dampState_ {};
    float hpStateL_ { 0.0f };
    float hpStateR_ { 0.0f };

    std::vector<float> apBufL_;
    std::vector<float> apBufR_;
    std::array<int, kAllpasses> apLens_ {};
    std::array<int, kAllpasses> apPos_ {};
    std::array<float, kAllpasses> apGain_ {};
};

} // namespace abd::mikrovius::detail
