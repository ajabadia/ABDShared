/*
  AkaiS56FxProfileTests.cpp — Fase 3 del port S5000/S6000.

  No se lee la ROM: los nombres son especificacion funcional y los numeros se
  comprueban contra las reglas declaradas en AkaiS56FxProfile.h. Un id que no
  existe debe devolver nullptr, nunca un perfil inventado en silencio.
*/
#include "DspEffects/profiles/AkaiS56FxProfile.h"

#include <cstdio>

namespace
{
using Profile = abd::dsp::AkaiS56FxProfile;
using ModFamily = Profile::ModFamily;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

bool in01(float v) noexcept { return v >= 0.0f && v <= 1.0f; }
}

static_assert(Profile::kMeasuredHardware == false);
static_assert(Profile::kTolerance > 0.0f);
static_assert(Profile::findReverb(-1) == nullptr);
static_assert(Profile::findReverb(Profile::kNumReverbVariants) == nullptr);
static_assert(Profile::findMod(-1) == nullptr);
static_assert(Profile::findMod(Profile::kNumModVariants) == nullptr);
static_assert(Profile::findDelay(-1) == nullptr);
static_assert(Profile::findDelay(Profile::kNumDelayVariants) == nullptr);
static_assert(Profile::findReverb(0)->sizeNorm < Profile::findReverb(10)->sizeNorm);

int main()
{
    std::printf("Akai S56 FX profile tests\n");

    check(Profile::kNumReverbVariants == 11, "Eleven reverb variants are catalogued");
    check(Profile::kNumModVariants == 17, "Seventeen modulation variants are catalogued");
    check(Profile::kNumDelayVariants == 3, "Three delay variants are catalogued");

    //---- Reverb ---------------------------------------------------------------
    bool reverbIds = true;
    bool reverbRanges = true;
    bool reverbNames = true;
    bool sizeMonotonic = true;
    for (int i = 0; i < Profile::kNumReverbVariants; ++i)
    {
        const auto* v = Profile::findReverb(i);
        if (!v || v->id != i) { reverbIds = false; continue; }
        reverbRanges = reverbRanges && in01(v->sizeNorm) && in01(v->decayNorm)
                    && in01(v->dampingNorm) && in01(v->preDelayNorm) && in01(v->levelNorm)
                    && v->panNorm >= -1.0f && v->panNorm <= 1.0f;
        reverbNames = reverbNames && v->name && v->name[0] != '\0';
        if (i > 0 && v->sizeNorm <= Profile::findReverb(i - 1)->sizeNorm) sizeMonotonic = false;
    }
    check(reverbIds, "Every reverb id resolves to its own row");
    check(reverbRanges, "All reverb fields stay in the engine domain");
    check(reverbNames, "All reverb variants are named");
    check(sizeMonotonic, "Room size grows from tight room to space hall");

    //---- Modulacion -----------------------------------------------------------
    int chorus = 0, flange = 0, phase = 0;
    bool modIds = true;
    bool modRanges = true;
    bool modStages = true;
    for (int i = 0; i < Profile::kNumModVariants; ++i)
    {
        const auto* v = Profile::findMod(i);
        if (!v || v->id != i) { modIds = false; continue; }
        modRanges = modRanges && in01(v->rateNorm) && in01(v->depthNorm)
                 && in01(v->feedbackNorm) && in01(v->baseDelayNorm) && in01(v->phaseNorm)
                 && v->name && v->name[0] != '\0';
        if (v->family == ModFamily::Chorus) ++chorus;
        else if (v->family == ModFamily::Flange) ++flange;
        else if (v->family == ModFamily::Phase) ++phase;
        else modStages = false;

        if (v->family == ModFamily::Phase)
            modStages = modStages && (v->stages == 4 || v->stages == 6);
        else
            modStages = modStages && v->stages == 0;
    }
    check(modIds, "Every modulation id resolves to its own row");
    check(modRanges, "All modulation fields stay in the engine domain");
    check(chorus == 6 && flange == 4 && phase == 7, "Chorus/flange/phase catalogues are complete");
    check(modStages, "Stage counts apply only to phase variants");
    check(Profile::findMod(1)->rateNorm > Profile::findMod(0)->rateNorm,
          "Fast chorus is faster than chorus 1");
    check(Profile::findMod(8)->depthNorm > Profile::findMod(7)->depthNorm,
          "Deep flange is deeper than mild flange");
    check(Profile::findMod(16)->stages == 6 && Profile::findMod(16)->phaseNorm == 1.0f,
          "Bi-phase uses both phase branches");

    //---- Retardo --------------------------------------------------------------
    bool delayIds = true;
    bool delayRanges = true;
    for (int i = 0; i < Profile::kNumDelayVariants; ++i)
    {
        const auto* v = Profile::findDelay(i);
        if (!v || v->id != i) { delayIds = false; continue; }
        delayRanges = delayRanges && in01(v->timeNorm) && in01(v->feedbackNorm)
                   && in01(v->hiCutNorm) && in01(v->levelNorm)
                   && (v->mode == 0 || v->mode == 1 || v->mode == 3)
                   && v->chainReverbUnit >= -1 && v->chainReverbUnit < Profile::kNumReverbVariants
                   && v->name && v->name[0] != '\0';
    }
    check(delayIds, "Every delay id resolves to its own row");
    check(delayRanges, "All delay fields stay in the engine domain");
    check(Profile::findDelay(0)->tape && !Profile::findDelay(1)->tape,
          "Only tape echo selects the tape engine");
    check(Profile::findDelay(2)->chainReverbUnit >= 0,
          "Mod/echo + reverb chains into a reverb unit");

    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
