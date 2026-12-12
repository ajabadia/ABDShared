#pragma once

namespace abd::mikrovius::detail
{

// Correccion de nivel de la distorsion por intensidad, en dB. Se midio contra
// Osirus y Ostirus en los nodos 0/16/32/48/64/96/127 de la intensidad para cada
// tipo; entre nodos se interpola en linea recta. El tipo 0 (sin distorsion) y los
// tipos 12+ no usan la tabla.
inline constexpr float kDistCorrNodes[7] = { 0.0f, 0.126f, 0.252f, 0.378f, 0.504f, 0.756f, 1.0f };

inline constexpr float kDistCorrTable[6][7] = {
    { 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f },
    { 0.0f, -0.31f, -0.45f, -0.45f, -0.68f, -1.46f, -1.98f },
    { 0.0f, -1.42f, -1.16f, -0.81f, -0.61f, -0.21f, 0.49f },
    { 0.0f, 1.31f, 0.84f, 0.54f, 0.24f, -0.43f, -0.51f },
    { 0.0f, 1.87f, 1.00f, 0.20f, -0.46f, -1.76f, -2.38f },
    { 0.0f, 0.0f, 0.0f, 0.0f, -0.91f, -1.37f, -0.64f },
};

// Desviacion en dB para un tipo (1..5) e intensidad normalizada (0..1).
inline float distCorrectionDb(int distType, float distInt) noexcept
{
    if (distType < 1 || distType > 5)
        return 0.0f;

    const float* c = kDistCorrTable[distType];
    int k = 0;
    while (k < 5 && distInt > kDistCorrNodes[k + 1])
        ++k;

    return c[k] + (c[k + 1] - c[k])
        * ((distInt - kDistCorrNodes[k]) / (kDistCorrNodes[k + 1] - kDistCorrNodes[k]));
}

} // namespace abd::mikrovius::detail
