/*
  AkaiS56EquivalenceTests.cpp — Fase 0.5 del port S5000/S6000.

  Aqui NO se lee la ROM. El oraculo es una referencia matematica INDEPENDIENTE,
  escrita en este fichero con std::exp/std::pow, y las curvas bajo prueba son
  las de AkaiS56Curves.cpp (que usa exp2 deterministico del proyecto). Si algun
  dia se mide el hardware, este arnes es donde se cambia la referencia: la
  tolerancia del contrato es el limite, no el punto de partida.
*/
#include "AkaiS56/AkaiS56Curves.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <limits>
#include <string>
#include <vector>

namespace
{
using abd::synth::akai_s56::CurveId;
using abd::synth::akai_s56::curveCount;
using abd::synth::akai_s56::curveInfo;
using abd::synth::akai_s56::readBipolarQ14;
using abd::synth::akai_s56::readNormalized;
using abd::synth::akai_s56::readQ14;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

void checkNear(float got, float want, float relTol, const char* msg)
{
    const float denom = std::max(1.0e-9f, std::abs(want));
    char buf[256];
    std::snprintf(buf, sizeof(buf), "%s (got %.7g, want %.7g)", msg, got, want);
    check(std::abs(got - want) / denom <= relTol, buf);
}

struct Stats
{
    float maxRel = 0.0f;
    double sumRel = 0.0;
    int n = 0;
    std::vector<float> errors;
};

/** Barrido 0..100 contra un oraculo exponencial independiente. */
Stats compareExp(CurveId id, float base, float lnRatio, float tolerance,
                 const char* label)
{
    Stats s;
    for (int i = 0; i <= 100; ++i)
    {
        const float x = static_cast<float>(i) / 100.0f;
        const auto r = readNormalized(id, x);
        if (!r.value.has_value())
        {
            check(false, "lectura vacia en el barrido de equivalencia");
            return s;
        }
        const float ref = base * std::exp(x * lnRatio);
        const float rel = std::abs(*r.value - ref) / std::abs(ref);
        s.maxRel = std::max(s.maxRel, rel);
        s.sumRel += rel;
        s.errors.push_back(rel);
        ++s.n;
    }
    std::sort(s.errors.begin(), s.errors.end());
    const float p95 = s.errors[static_cast<std::size_t>(0.95 * (s.n - 1))];
    const float mean = static_cast<float>(s.sumRel / static_cast<double>(s.n));

    char buf[320];
    std::snprintf(buf, sizeof(buf),
                  "%s: max %.3e, media %.3e, p95 %.3e (tol %.3e)",
                  label, s.maxRel, mean, p95, tolerance);
    check(s.maxRel <= tolerance, buf);
    return s;
}

void testScale()
{
    using namespace abd::synth::akai_s56;
    check(kQ14One == 0x4000, "Q14: 0x4000 = 1.0");
    check(percentToQ14(0) == 0, "0% -> Q14 0");
    check(percentToQ14(50) == 8192, "50% -> Q14 8192");
    check(percentToQ14(100) == kQ14One, "100% -> Q14 16384");
    check(wireByteToQ14(0) == 0, "byte 0 -> Q14 0");
    check(wireByteToQ14(127) == kQ14One, "byte 127 -> Q14 16384");
    check(bipolarWireByteToQ14(64) == 8192, "byte bipolar 64 -> centro Q14");
    check(bipolarWireByteToQ14(0) == 0, "byte bipolar 0 -> extremo bajo");
    check(bipolarWireByteToQ14(127) == kQ14One, "byte bipolar 127 -> extremo alto");
    check(q14ToNormalized(0) == 0.0f, "Q14 0 -> normalizado 0");
    check(q14ToNormalized(8192) == 0.5f, "Q14 8192 -> normalizado 0.5");
    check(q14ToNormalized(kQ14One) == 1.0f, "Q14 16384 -> normalizado 1");
    check(normalizedToQ14(q14ToNormalized(12345)) == 12345,
          "ida/vuelta normalizado <-> Q14 sin perdida");
}

void testUnknownIsNotZero()
{
    using namespace abd::synth::akai_s56;
    const auto unknown = readNormalized(CurveId::Count, 0.5f);
    check(!unknown.value.has_value(), "centinela Count no devuelve valor");
    check(std::string(unknown.tolerance) == "sin medir",
          "centinela declara tolerancia 'sin medir'");

    const auto below = readNormalized(CurveId::CutoffHz, -0.01f);
    check(!below.value.has_value(), "valor fuera de rango no se convierte en 0");
    const auto nan = readNormalized(CurveId::CutoffHz,
                                    std::numeric_limits<float>::quiet_NaN());
    check(!nan.value.has_value(), "NaN no se convierte en 0");
    check(!readQ14(CurveId::CutoffHz, -1).value.has_value(),
          "Q14 negativo no se convierte en 0");
    check(!readQ14(CurveId::CutoffHz, kQ14One + 1).value.has_value(),
          "Q14 fuera de rango no se convierte en 0");
    check(std::string(curveInfo(CurveId::Count).key) == "unknown",
          "curveInfo del centinela es 'unknown'");
}

void testCurveTable()
{
    for (int i = 0; i < curveCount(); ++i)
    {
        const auto id = static_cast<CurveId>(i);
        const auto& info = curveInfo(id);
        if (info.id != id || info.key[0] == 0 || info.tolerance[0] == 0)
        {
            check(false, "tabla de curvas incompleta");
            continue;
        }
        const auto reading = readNormalized(id, 0.5f);
        check(reading.value.has_value(), "curva derivada consultable a 0.5");
        check(reading.tolerance[0] != 0, "curva derivada con tolerancia declarada");
        check(reading.measured == (id == CurveId::RootNote),
              "solo la nota raiz se marca como medida (dato del editor)");
    }
}

void testEndpoints()
{
    checkNear(*readNormalized(CurveId::CutoffHz, 0.0f).value, 20.0f, 0.001f,
              "cutoff x=0 -> 20 Hz");
    checkNear(*readNormalized(CurveId::CutoffHz, 1.0f).value, 20000.0f, 0.001f,
              "cutoff x=1 -> 20000 Hz");
    checkNear(*readNormalized(CurveId::EnvelopeTime, 0.0f).value, 0.001f, 0.001f,
              "envolvente x=0 -> 1 ms");
    checkNear(*readNormalized(CurveId::EnvelopeTime, 1.0f).value, 20.0f, 0.001f,
              "envolvente x=1 -> 20 s");
    checkNear(*readNormalized(CurveId::Resonance, 0.0f).value, 0.7f, 0.001f,
              "resonancia x=0 -> 0.7");
    checkNear(*readNormalized(CurveId::Resonance, 1.0f).value, 20.0f, 0.001f,
              "resonancia x=1 -> 20");
    checkNear(*readNormalized(CurveId::RootNote, 0.0f).value, 21.0f, 0.001f,
              "nota raiz x=0 -> 21");
    checkNear(*readNormalized(CurveId::RootNote, 1.0f).value, 127.0f, 0.001f,
              "nota raiz x=1 -> 127");
    checkNear(*readNormalized(CurveId::LoopFrames, 1.0f).value, 65535.0f, 0.001f,
              "bucle x=1 -> 65535 frames");
}

void testBipolarCurves()
{
    checkNear(*readBipolarQ14(CurveId::BipolarCents, 8192).value, 0.0f, 1.0e-6f,
              "fine tune en el centro -> 0 cents");
    checkNear(*readBipolarQ14(CurveId::BipolarCents, 0).value, -50.0f, 0.001f,
              "fine tune abajo -> -50 cents");
    checkNear(*readBipolarQ14(CurveId::BipolarCents, 16384).value, 50.0f, 0.001f,
              "fine tune arriba -> +50 cents");
    checkNear(*readBipolarQ14(CurveId::BipolarPan, 8192).value, 0.0f, 1.0e-6f,
              "pan en el centro -> 0");
    checkNear(*readBipolarQ14(CurveId::BipolarSt, 16384).value, 2.0f, 0.001f,
              "pitch bend arriba -> +2 semitonos");
}

void testEquivalence()
{
    // Oraculo offline: mismos p0/lnRatio del contrato, evaluados con std::exp
    // en vez del exp2 deterministico que usa el motor.
    compareExp(CurveId::CutoffHz, 20.0f, 6.907755278982137f, 0.03f,
               "cutoff");
    compareExp(CurveId::EnvelopeTime, 0.001f, 9.903487552536127f, 0.01f,
               "envolvente");
    compareExp(CurveId::LfoRateHz, 0.05f, 5.991464547107982f, 0.01f,
               "LFO rate");
    compareExp(CurveId::ReverbDecaySeconds, 0.2f, 4.0943445622221f, 0.01f,
               "reverb decay");
    compareExp(CurveId::DelaySeconds, 0.001f, 7.600902459542082f, 0.01f,
               "delay time");
    compareExp(CurveId::ModFxRateHz, 0.1f, 4.787491742782046f, 0.01f,
               "mod fx rate");

    bool resonanceOk = true;
    for (int i = 0; i <= 100; ++i)
    {
        const float x = static_cast<float>(i) / 100.0f;
        const float ref = 0.7f + 19.3f * x * x;
        const float got = *readNormalized(CurveId::Resonance, x).value;
        resonanceOk = resonanceOk && std::abs(got - ref) / ref <= 0.01f;
    }
    check(resonanceOk, "resonancia: max error relativo <= 1% frente al oraculo");
}
} // namespace

int main()
{
    std::printf("=== ABDShared Akai S56 Curves / Fase 0.5 ===\n");
    testScale();
    testUnknownIsNotZero();
    testCurveTable();
    testEndpoints();
    testBipolarCurves();
    testEquivalence();
    std::printf("=== %d passed, %d failed ===\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
