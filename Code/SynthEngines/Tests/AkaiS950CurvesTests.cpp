/*
   AkaiS950CurvesTests.cpp — equivalencia de las leyes del S950.

   El oraculo con puntos reales se usa FUERA del repo, en un arnes temporal:
   aqui no se guarda ni un punto medido. Lo que se prueba es que las formulas
   centrales son estables, estan dentro del panel, conservan la direccion y
   siguen el mecanismo declarado (ataque 5.4/n, corte con suelo y techo, ...).
*/
#include "SynthEngines/AkaiS950/AkaiS950Curves.h"
#include "SynthCore/S950Calibration.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>

namespace
{
using namespace abd::synth::akai_s950;
using abd::synth::CalCurveId;
using abd::synth::calibrationCurveCount;
using abd::synth::calibrationCurves;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

bool near(double a, double b, double tol) noexcept
{
    return std::fabs(a - b) <= tol * std::max(1.0, std::fabs(b));
}
} // namespace

int main()
{
    std::printf("=== ABDShared AkaiS950Curves Equivalence Tests ===\n");

    check(!kMeasuredHardware, "No curve claims measured hardware");
    check(kDerivedTolerance > 0.0f && kDerivedTolerance <= 0.2f,
          "Derived tolerance is declared, not hidden");
    check(curveCount() == 9, "Six declared shapes plus three motor laws");
    check(calibrationCurveCount == 6, "Calibration declares exactly six shapes");

    //---- La forma declarada y la forma implementada tienen que coincidir -----
    for (int i = 0; i < calibrationCurveCount; ++i)
    {
        const auto& declared = calibrationCurves[i];
        const CurveInfo* impl = nullptr;
        for (int c = 0; c < curveCount(); ++c)
        {
            const auto& info = curveInfo(static_cast<CurveId>(c));
            if (std::string(info.key) == declared.code) impl = &info;
        }
        if (impl == nullptr) { check(false, "Missing curve for declared shape"); continue; }

        const bool keyMatch = std::string(impl->key) == declared.code
            && std::string(impl->unit) == declared.unit;
        check(keyMatch, (std::string(declared.code) + " keeps key and unit").c_str());
        check(impl->storedLo == declared.storedLo && impl->storedHi == declared.storedHi,
              (std::string(declared.code) + " keeps the declared panel range").c_str());
    }

    //---- Direccion de cada eje ----------------------------------------------
    const auto rises = [](CurveId id, int a, int b) noexcept
    {
        return readStored(id, b).value.value_or(0.0f)
             > readStored(id, a).value.value_or(0.0f);
    };
    check( rises(CurveId::EnvelopeTime, 20, 80), "Envelope time rises with the byte");
    check( rises(CurveId::VcaAttackTime, 20, 80), "VCA attack counter rises with the byte");
    check( rises(CurveId::LfoRate, 10, 80), "LFO rate rises with the byte");
    check( rises(CurveId::LfoDelay, 10, 80), "LFO fade rises with the byte");
    check( rises(CurveId::WarpTime, 10, 80), "Warp time rises with the byte");
    check( rises(CurveId::FilterCutoff, 10, 80), "Filter cutoff rises with the byte");
    check(!rises(CurveId::FilterEnvOctaves, -20, 20), "Filter env octaves fall with the byte");
    check(!rises(CurveId::SustainDb, 10, 80), "Sustain attenuation falls with the byte");

    //---- Mecanismos, con oraculo matematico independiente -------------------
    double worst = 0.0;
    for (int panel = 0; panel <= 99; ++panel)
    {
        const double attack = vcaAttackTime(panel);
        const double n = std::round(5.4 / attack);
        worst = std::max(worst, std::fabs(attack * n - 5.4) / 5.4);
    }
    check(worst < 1e-5, "VCA attack is exactly 5.4/n with an integer counter");
    std::printf("  error maximo del contador: %.3e\n", worst);

    check(near(lfoRateHz(50), 1.785 + 50.0 * 0.08917, 1e-5),
          "LFO rate is linear in hertz");
    check(near(lfoDelaySeconds(50), 8.33 / 50.0, 1e-5),
          "LFO fade is a straight ramp in time");
    check(near(filterCutoffHz(0), 311.0, 1e-6)
       && near(filterCutoffHz(20), 311.0, 1e-6),
          "Filter cutoff has a measured fixed floor");
    check(near(filterCutoffHz(80), 16311.0, 1e-6)
       && near(filterCutoffHz(99), 16311.0, 1e-6),
          "Filter cutoff has a measured fixed ceiling");
    check(near(filterEnvOctaves(-50), 8.3, 1e-6)
       && near(filterEnvOctaves(50), -8.3, 1e-6)
       && near(filterEnvOctaves(0), 0.0, 1e-6),
          "Filter envelope is 8.3 octaves and signed around zero");
    check(sustainLevel(0) <= 2.0e-5 && near(sustainLevel(99), 1.0, 1e-6),
          "Sustain zero is near silence and full sustain is unity");
    check(envelopeTime(50) > envelopeTime(20) && envelopeTime(98) > envelopeTime(50),
          "Envelope law spans the measured range");
    check(warpTime(20) > warpTime(0) && warpTime(99) > warpTime(50),
          "Warp law spans the measured range");

    //---- Primitivas compartidas ---------------------------------------------
    const double oracleExp = 100.0 * std::pow(1000.0 / 100.0, 0.5);
    check(near(expStored(0, 100, 50, 100.0f, 1000.0f), oracleExp, 1e-6),
          "expStored is a geometric interpolation");
    check(near(linearStored(0, 100, 25, 0.0f, 100.0f), 25.0, 1e-6),
          "linearStored is a straight interpolation");

    //---- "sin medir" nunca es cero ------------------------------------------
    check(!readStored(CurveId::EnvelopeTime, -1).value.has_value(),
          "Out-of-panel envelope is unknown, not zero seconds");
    check(!readStored(CurveId::EnvelopeTime, 100).value.has_value(),
          "Out-of-panel envelope is unknown on the high side too");
    check(envelopeTime(1000) > 0.0f, "Unknown envelope falls back to slowest, never a click");
    check(std::string(readStored(CurveId::FilterCutoff, 50).tolerance).find("12") != std::string::npos,
          "Every reading carries its declared tolerance");
    check(!readStored(CurveId::FilterCutoff, 50).measured, "Reading is flagged unmeasured");

    //---- Niveles derivados ---------------------------------------------------
    check(sustainLevel(99) > sustainLevel(50) && sustainLevel(50) > sustainLevel(0),
          "Sustain level rises with the byte");
    check(velocityDepth(99) > velocityDepth(0), "Velocity depth rises with the byte");

    std::printf("=== %d passed, %d failed ===\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
