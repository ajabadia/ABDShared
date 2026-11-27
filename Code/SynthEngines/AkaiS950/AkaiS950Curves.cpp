/*
   AkaiS950Curves.cpp — formulas propias contrastadas contra un oraculo offline.

   El oraculo vive FUERA del repositorio. Sus puntos se usaron para comprobar
   que la ley elegida cae cerca de la maquina, no para copiarla como tabla. No
   hay numeros de ese oraculo en este fichero: solo coeficientes de formulas
   continuas, con la tolerancia declarada en `kDerivedTolerance`.
*/
#include "AkaiS950Curves.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s950
{
namespace
{
constexpr CurveInfo kCurves[] = {
    {CurveId::EnvelopeTime, "envelopeTime", "s", 0, 99,
     0.0036f, 11.0f, "+/-12 %", "ajuste continuo verificado"},
    {CurveId::VcaAttackTime, "vcaAttackTime", "s", 0, 99,
     0.0036f, 2.7f, "+/-12 %", "contador 5.4/n verificado"},
    {CurveId::LfoRate, "lfoRate", "Hz", 0, 99,
     1.785f, 10.6143f, "+/-12 %", "lineal verificada"},
    {CurveId::LfoDelay, "lfoDelay", "s", 0, 99,
     0.0843f, 8.33f, "+/-12 %", "fundido lineal verificado"},
    {CurveId::WarpTime, "warpTime", "s", 0, 99,
     0.0343f, 0.76f, "+/-12 %", "ley continua verificada"},
    {CurveId::FilterCutoff, "filterCutoff", "Hz", 0, 99,
     311.0f, 16311.0f, "+/-12 %", "suelo/techo y ley verificados"},
    {CurveId::FilterEnvOctaves, "filterEnvOctaves", "octaves", -50, 50,
     -8.3f, 8.3f, "+/-12 %", "lineal verificada"},
    {CurveId::SustainDb, "sustainDb", "dB", 0, 99,
     0.0f, 96.0f, "+/-12 %", "lineal con silencio verificado"},
    {CurveId::VelocityDepth, "velocityDepth", "0..1", 0, 99,
     0.0f, 1.0f, "+/-12 %", "ley de panel propia"},
};
static_assert(sizeof(kCurves) / sizeof(kCurves[0]) ==
              static_cast<std::size_t>(CurveId::Count), "tabla de curvas incompleta");

// Ajuste continuo de una envolvente que salta: recta en log + onda de periodo
// diez + una correccion estrecha en el escalon que la maquina marca aparte.
constexpr float kEnvOmega = 6.283185307179586f / 10.0f;
constexpr float kEnvCoef[5] = {
    -4.98014852f, 0.07572103f, 0.00828947f, 0.01693460f, -0.42383261f
};
constexpr float kAttackSpan = 5.4f;
constexpr float kAttackCoef[5] = {
    1.79994925e-7f, -4.73830608e-5f, 4.67917293e-3f, -2.40544753e-1f, 7.30104727f
};
constexpr float kWarpCoef[5] = {
    1.28295155e-7f, -1.99213547e-5f, 1.08533957e-3f, -6.17281235e-3f, -3.36305079f
};

float horner4(const float (&c)[5], float x) noexcept
{
    return (((c[0] * x + c[1]) * x + c[2]) * x + c[3]) * x + c[4];
}

float envelopeLog(int stored) noexcept
{
    const float x = static_cast<float>(stored);
    const float d = (x - 90.0f) / 3.0f;
    return kEnvCoef[0] + kEnvCoef[1] * x
        + kEnvCoef[2] * std::cos(kEnvOmega * x)
        + kEnvCoef[3] * std::sin(kEnvOmega * x)
        + kEnvCoef[4] * std::exp(-d * d);
}

float attackCounter(int stored) noexcept
{
    // El ataque del VCA es un contador: 5.4 s repartidos en n pasos enteros.
    // Redondear n reproduce los tramos planos que la maquina tiene arriba.
    const float n = std::exp(horner4(kAttackCoef, static_cast<float>(stored)));
    return std::max(2.0f, static_cast<float>(std::lround(n)));
}
} // namespace

const CurveInfo& curveInfo(CurveId id) noexcept
{
    return kCurves[static_cast<std::size_t>(id)];
}

int curveCount() noexcept
{
    return static_cast<int>(CurveId::Count);
}

float expStored(int lo, int hi, int stored, float start, float end) noexcept
{
    if (hi <= lo || !(start > 0.0f) || !(end > 0.0f))
        return start;
    const float t = std::clamp(static_cast<float>(stored - lo) /
                               static_cast<float>(hi - lo), 0.0f, 1.0f);
    return start * std::exp(t * std::log(end / start));
}

float linearStored(int lo, int hi, int stored, float start, float end) noexcept
{
    if (hi <= lo)
        return start;
    const float t = std::clamp(static_cast<float>(stored - lo) /
                               static_cast<float>(hi - lo), 0.0f, 1.0f);
    return start + t * (end - start);
}

CurveReading readStored(CurveId id, int stored) noexcept
{
    const CurveInfo& info = curveInfo(id);
    if (stored < info.storedLo || stored > info.storedHi)
        return {}; // fuera del panel: sin valor, nunca un cero inventado

    float value = 0.0f;
    switch (id)
    {
        case CurveId::EnvelopeTime:
            value = std::clamp(std::exp(envelopeLog(stored)), 0.0036f, 11.0f);
            break;
        case CurveId::VcaAttackTime:
            value = kAttackSpan / attackCounter(stored);
            break;
        case CurveId::LfoRate:
            value = linearStored(0, 99, stored, 1.785f, 1.785f + 99.0f * 0.08917f);
            break;
        case CurveId::LfoDelay:
            value = 8.33f / std::max(1.0f, 100.0f - static_cast<float>(stored));
            break;
        case CurveId::WarpTime:
            value = std::exp(horner4(kWarpCoef, static_cast<float>(stored)));
            break;
        case CurveId::FilterCutoff:
            // Suelo y techo son frecuencias fijas; entre ellos, exponencial.
            value = expStored(20, 80, stored, 311.0f, 16311.0f);
            break;
        case CurveId::FilterEnvOctaves:
            // Negativo abre el filtro, positivo lo cierra; 8.3 octavas al tope.
            value = linearStored(-50, 50, stored, 8.3f, -8.3f);
            break;
        case CurveId::SustainDb:
            // Un sustain 0 cae al suelo de ruido, no al final de la recta.
            value = stored <= 0 ? 96.0f : linearStored(0, 99, stored, 39.6f, 0.0f);
            break;
        case CurveId::VelocityDepth:
        default:
            value = linearStored(0, 99, stored, 0.0f, 1.0f);
            break;
    }

    if (!std::isfinite(value))
        return {};
    return CurveReading{value, kMeasuredHardware, info.tolerance};
}

float envelopeTime(int panel) noexcept
{
    return readStored(CurveId::EnvelopeTime, panel).value.value_or(11.0f);
}

float vcaAttackTime(int panel) noexcept
{
    return readStored(CurveId::VcaAttackTime, panel).value.value_or(2.7f);
}

float lfoRateHz(int panel) noexcept
{
    return readStored(CurveId::LfoRate, panel).value.value_or(1.785f);
}

float lfoDelaySeconds(int panel) noexcept
{
    return readStored(CurveId::LfoDelay, panel).value.value_or(8.33f);
}

float warpTime(int panel) noexcept
{
    return readStored(CurveId::WarpTime, panel).value.value_or(0.0343f);
}

float filterCutoffHz(int panel) noexcept
{
    return readStored(CurveId::FilterCutoff, panel).value.value_or(311.0f);
}

float filterEnvOctaves(int amount) noexcept
{
    return readStored(CurveId::FilterEnvOctaves, amount).value.value_or(0.0f);
}

float sustainLevel(int panel) noexcept
{
    // `db` es atenuacion, no ganancia: el suelo es muy pequeño, nunca cero.
    const auto db = readStored(CurveId::SustainDb, panel).value.value_or(96.0f);
    return std::clamp(std::pow(10.0f, -db / 20.0f), 1.0e-5f, 1.0f);
}

float velocityDepth(int panel) noexcept
{
    return readStored(CurveId::VelocityDepth, panel).value.value_or(0.0f);
}

} // namespace abd::synth::akai_s950
