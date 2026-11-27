/*
  AkaiS56Curves.cpp — implementacion de las curvas derivadas del port Akai.

  Los numeros de abajo son NUESTROS: zonas funcionales razonables, elegidas
  antes de mirar la ROM y validadas contra un oraculo offline independiente en
  Tests/AkaiS56EquivalenceTests.cpp. `measured` queda en false salvo en la nota
  raiz (dato de formato del editor): nadie ha medido aqui el hardware, y decir
  lo contrario seria inventar una fuente.
*/
#include "AkaiS56Curves.h"

#include "DspCore/DspMath.h"

#include <cmath>

namespace abd::synth::akai_s56
{
namespace
{
constexpr float kLog2E = 1.4426950408889634f;

// Constantes del contrato akai_s5000_parameter_spec.json (ln del ratio).
constexpr float kCutoffBase = 20.0f;
constexpr float kCutoffLn = 6.907755278982137f;       // ln(20000/20)
constexpr float kEnvBase = 0.001f;
constexpr float kEnvLn = 9.903487552536127f;          // ln(20/0.001)
constexpr float kLfoBase = 0.05f;
constexpr float kLfoLn = 5.991464547107982f;          // ln(20/0.05)
constexpr float kReverbBase = 0.2f;
constexpr float kReverbLn = 4.0943445622221f;         // ln(12/0.2)
constexpr float kDelayBase = 0.001f;
constexpr float kDelayLn = 7.600902459542082f;        // ln(2/0.001)
constexpr float kModFxBase = 0.1f;
constexpr float kModFxLn = 4.787491742782046f;        // ln(12/0.1)

constexpr CurveInfo kUnknown{
    CurveId::Count, "unknown", "", 0.0f, 1.0f, 0.0f, 0.0f, false,
    "sin medir", "sin medir", "sin medir"
};

constexpr CurveInfo kCurves[] = {
    {CurveId::CutoffHz, "cutoffFreq", "Hz", 0.0f, 1.0f, 20.0f, 20000.0f, false,
     "derivada", "<= 1/24 octava (~3%), media < 1%", "sin medir"},
    {CurveId::Resonance, "resonance", "normalized", 0.0f, 1.0f, 0.7f, 20.0f, false,
     "derivada", "<= 5% o +/- 0.3 dB", "sin medir"},
    {CurveId::EnvelopeTime, "envelopeTime", "s", 0.0f, 1.0f, 0.001f, 20.0f, false,
     "derivada", "<= 10% (<= 15% en etapas largas)", "sin medir"},
    {CurveId::LfoRateHz, "lfoRate", "Hz", 0.0f, 1.0f, 0.05f, 20.0f, false,
     "derivada", "<= 3%", "sin medir"},
    {CurveId::ReverbDecaySeconds, "reverbDecay", "s", 0.0f, 1.0f, 0.2f, 12.0f, false,
     "derivada", "<= 10%", "sin medir"},
    {CurveId::DelaySeconds, "delayTime", "s", 0.0f, 1.0f, 0.001f, 2.0f, false,
     "derivada", "<= 5%", "sin medir"},
    {CurveId::ModFxRateHz, "modFxRate", "Hz", 0.0f, 1.0f, 0.1f, 12.0f, false,
     "derivada", "sin medir", "sin medir"},
    {CurveId::Linear01, "linear01", "normalized", 0.0f, 1.0f, 0.0f, 1.0f, false,
     "derivada", "<= 2%", "sin medir"},
    {CurveId::BipolarCents, "fineTune", "cents", 0.0f, 1.0f, -50.0f, 50.0f, false,
     "derivada", "sin medir", "sin medir"},
    {CurveId::BipolarPan, "reverbPan", "pan", 0.0f, 1.0f, -1.0f, 1.0f, false,
     "OS", "sin medir", "sin medir"},
    {CurveId::BipolarSt, "pitchBend", "st", 0.0f, 1.0f, -2.0f, 2.0f, false,
     "manual", "sin medir", "sin medir"},
    {CurveId::RootNote, "rootNote", "midi_note", 0.0f, 1.0f, 21.0f, 127.0f, true,
     "editor", "exacto", "21..127 (A0..G9)"},
    {CurveId::LoopFrames, "loopFrames", "frames", 0.0f, 1.0f, 0.0f, 65535.0f, false,
     "editor", "exacto en frames", "15 frames de guarda"}
};

static_assert(sizeof(kCurves) / sizeof(kCurves[0]) ==
              static_cast<std::size_t>(CurveId::Count),
              "La tabla de curvas y el enum deben avanzar juntos");

float clamp01(float x) noexcept
{
    if (!(x > 0.0f)) return 0.0f; // atrapa NaN y negativos
    if (x > 1.0f) return 1.0f;
    return x;
}

CurveReading derived(float value, const char* tolerance) noexcept
{
    return CurveReading{value, false, tolerance};
}
} // namespace

//==============================================================================
const CurveInfo& curveInfo(CurveId id) noexcept
{
    const int index = static_cast<int>(id);
    if (index < 0 || index >= static_cast<int>(CurveId::Count))
        return kUnknown;
    return kCurves[index];
}

int curveCount() noexcept
{
    return static_cast<int>(CurveId::Count);
}

//==============================================================================
int normalizedToQ14(float x) noexcept
{
    const float v = clamp01(x);
    return static_cast<int>(v * kQ14OneF + 0.5f);
}

float q14ToNormalized(int q14) noexcept
{
    if (q14 <= 0) return 0.0f;
    if (q14 >= kQ14One) return 1.0f;
    return static_cast<float>(q14) / kQ14OneF;
}

int percentToQ14(int percent) noexcept
{
    if (percent <= 0) return 0;
    if (percent >= 100) return kQ14One;
    return static_cast<int>((static_cast<float>(percent) * kQ14OneF / 100.0f) + 0.5f);
}

int wireByteToQ14(int byte) noexcept
{
    if (byte <= 0) return 0;
    if (byte >= 127) return kQ14One;
    return static_cast<int>((static_cast<float>(byte) * kQ14OneF / 127.0f) + 0.5f);
}

int bipolarWireByteToQ14(int byte) noexcept
{
    if (byte <= 0) return 0;
    if (byte >= 127) return kQ14One;
    // 64 es el centro exacto, no el 50% de 0..127. El rango util es 1..126 y
    // se mapea a [-1,+1] antes de llevarlo a [0,1] para las curvas.
    const float bipolar = static_cast<float>(byte - 64) / 63.0f;
    return normalizedToQ14((bipolar + 1.0f) * 0.5f);
}

//==============================================================================
float expCurve(float x, float base, float lnRatio) noexcept
{
    // exp(x*ln r) se calcula con exp2 deterministico del proyecto para que el
    // resultado no cambie entre MSVC, GCC y Emscripten.
    return base * abd::dsp::exp2(x * lnRatio * kLog2E);
}

float powCurve(float x, float offset, float gamma, float span) noexcept
{
    const float v = clamp01(x);
    return offset + span * std::pow(v, gamma);
}

float symBipolar(float x, float lo, float hi) noexcept
{
    return lo + (hi - lo) * clamp01(x);
}

//==============================================================================
CurveReading readNormalized(CurveId id, float x) noexcept
{
    // NaN, inf y fuera de [0,1] NO se convierten en cero: se devuelve vacio.
    if (!(x >= 0.0f && x <= 1.0f))
        return CurveReading{};

    const float v = x;
    switch (id)
    {
        case CurveId::CutoffHz:
            return derived(expCurve(v, kCutoffBase, kCutoffLn),
                           "<= 1/24 octava (~3%), media < 1%");
        case CurveId::Resonance:
            return derived(powCurve(v, 0.7f, 2.0f, 19.3f), "<= 5% o +/- 0.3 dB");
        case CurveId::EnvelopeTime:
            return derived(expCurve(v, kEnvBase, kEnvLn),
                           "<= 10% (<= 15% en etapas largas)");
        case CurveId::LfoRateHz:
            return derived(expCurve(v, kLfoBase, kLfoLn), "<= 3%");
        case CurveId::ReverbDecaySeconds:
            return derived(expCurve(v, kReverbBase, kReverbLn), "<= 10%");
        case CurveId::DelaySeconds:
            return derived(expCurve(v, kDelayBase, kDelayLn), "<= 5%");
        case CurveId::ModFxRateHz:
            return derived(expCurve(v, kModFxBase, kModFxLn), "sin medir");
        case CurveId::Linear01:
            return derived(v, "<= 2%");
        case CurveId::BipolarCents:
            return derived(symBipolar(v, -50.0f, 50.0f), "sin medir");
        case CurveId::BipolarPan:
            return derived(symBipolar(v, -1.0f, 1.0f), "sin medir");
        case CurveId::BipolarSt:
            return derived(symBipolar(v, -2.0f, 2.0f), "sin medir");
        case CurveId::RootNote:
            // Unico dato confirmado por el editor, no por la ROM: por eso
            // `measured` es true aqui y false en el resto de curvas.
            return CurveReading{21.0f + v * 106.0f, true, "exacto"};
        case CurveId::LoopFrames:
            return derived(v * 65535.0f, "exacto en frames");
        case CurveId::Count:
        default:
            return CurveReading{};
    }
}

CurveReading readQ14(CurveId id, int q14) noexcept
{
    if (q14 < 0 || q14 > kQ14One)
        return CurveReading{};
    return readNormalized(id, q14ToNormalized(q14));
}

CurveReading readBipolarQ14(CurveId id, int q14) noexcept
{
    // 0x2000 es el centro: el cero fisico de la curva bipolar. El resto del
    // mapeo es identico al de una curva unipolar en [0,1].
    return readQ14(id, q14);
}
} // namespace abd::synth::akai_s56
