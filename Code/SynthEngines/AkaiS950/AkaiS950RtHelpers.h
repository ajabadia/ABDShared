/*
  AkaiS950RtHelpers.h — primitivas compartidas por las dos unidades de tiempo real.

  No hay estado ni tabla: solo aritmetica inline. Sirve para que el bucle de audio
  y la gestion de eventos hablen el mismo lenguaje sin duplicar reglas.
*/
#pragma once

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s950::detail
{

inline constexpr int kEnvSteps = 16;

inline float clip01(float x) noexcept
{
    return std::clamp(x, 0.0f, 1.0f);
}

inline float quantise(float x) noexcept
{
    // Envolvente escalonada del S950: 16 niveles. Es una decision de modelo,
    // declarada; no un punto medido ni un dato copiado de la ROM.
    return std::floor(clip01(x) * static_cast<float>(kEnvSteps))
        / static_cast<float>(kEnvSteps);
}

inline int velocityTo127(float v) noexcept
{
    return std::clamp(static_cast<int>(std::lround(clip01(v) * 127.0f)), 0, 127);
}

} // namespace abd::synth::akai_s950::detail
