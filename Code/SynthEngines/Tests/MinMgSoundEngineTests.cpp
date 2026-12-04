#include "SynthEngines/ISoundEngine.h"
#include "SynthEngines/MinMg/MinMgSoundEngine.h"
#include "EngineProbe.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

namespace
{
int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

using abd::testsupport::blockPeak;
using abd::testsupport::allFinite;
using abd::testsupport::allZero;
} // namespace

int main()
{
    std::printf("=== ABDShared MinMgSoundEngine Unit Tests ===\n");
    abd::engines::MinMgSoundEngine engine;

    // 1. Identidad y descriptor
    check(std::string(engine.getEngineTypeId()) == "minimoog_synth", "Engine typeId is minimoog_synth");
    check(std::string(engine.getEngineDisplayName()) == "MinMg Analog Mono", "Display name matches spec");
    check(!engine.supportsDrumMode(), "Analog mono engine keeps chromatic mode");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");

    // 2. Prepare, reset y auto-sleep
    engine.prepare(44100.0, 256);
    engine.reset();
    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");

    // El early-out de reposo debe devolver false Y dejar los dos buffers a cero
    // en todas las muestras (no solo en la primera). El helper pre-rellena con 1.0f,
    // asi que ademas prueba que el motor borra lo que hubiera antes.
    check(abd::testsupport::idleBlockWritesExactSilence(engine, 256),
          "Idle early-out returns false and writes exact silence to both buffers");

    // Y no deja residuo: la primera nota tras el reposo suena audible, finita e
    // identica a la de un motor recien preparado y reseteado.
    abd::engines::MinMgSoundEngine fresh;
    fresh.prepare(44100.0, 256);
    std::vector<float> referenceLeft(256, 0.0f), referenceRight(256, 0.0f);
    engine.noteOn(60, 0.85f, 0.0f);
    const bool wokeUp = engine.renderBlock(left.data(), right.data(), 256);
    fresh.reset();
    fresh.noteOn(60, 0.85f, 0.0f);
    (void)fresh.renderBlock(referenceLeft.data(), referenceRight.data(), 256);
    float drift = 0.0f;
    for (std::size_t i = 0; i < left.size(); ++i)
        drift = std::max(drift, std::fabs(left[i] - referenceLeft[i]) + std::fabs(right[i] - referenceRight[i]));
    check(wokeUp && blockPeak(left) > 1e-4f && blockPeak(right) > 1e-4f
              && allFinite(left) && allFinite(right) && drift == 0.0f,
          "First note after idle is audible, finite and identical to a clean reset");

    // 2b. Retrigger de one-shot con la tecla mantenida (decayMode). El host puede
    // reenviar noteOn sin note-off; cuando las dos envolventes ya estan en reposo el
    // motor no debe quedarse mudo hasta el siguiente note-off.
    abd::engines::MinMgSoundEngine oneShot;
    oneShot.prepare(44100.0, 256);
    check(oneShot.setParamByKey("decay", 1.0f) && oneShot.setParamByKey("ampDecay", 0.02f)
              && oneShot.setParamByKey("ampRelease", 0.02f)
              && oneShot.setParamByKey("filterDecay", 0.02f)
              && oneShot.setParamByKey("filterRelease", 0.02f),
          "Decay-mode one-shot patch accepts short envelope times");

    oneShot.noteOn(64, 0.9f, 0.0f);
    bool oneShotStopped = false;
    bool oneShotSilent = false;
    bool oneShotReportsSilence = false;
    for (int block = 0; block < 200 && !oneShotStopped; ++block)
    {
        if (oneShot.renderBlock(left.data(), right.data(), 256)) continue;
        oneShotStopped = true;
        oneShotSilent = allZero(left) && allZero(right);
        oneShotReportsSilence = !oneShot.hasActiveNote();
    }
    check(oneShotStopped && oneShotSilent && oneShotReportsSilence,
          "Held-key one-shot decays to exact silence and stops reporting an active note");
    check(oneShot.activeNoteCount() == 1 && oneShot.currentNote() == 64,
          "Decayed one-shot keeps the key held and the current note");

    // 2c. Mismo gesto sin note-off: el noteOn repetido debe volver a disparar.
    oneShot.noteOn(64, 0.9f, 0.0f);
    const bool retriggered = oneShot.renderBlock(left.data(), right.data(), 256);
    check(retriggered && oneShot.hasActiveNote() && oneShot.activeNoteCount() == 1
              && blockPeak(left) > 1e-4f && allFinite(left) && allFinite(right),
          "Repeated noteOn without note-off retriggers the decayed one-shot");

    // 2d. Coherencia en el otro sentido: mientras una nota sostenida suena,
    // renderBlock() y hasActiveNote() van juntos bloque a bloque.
    abd::engines::MinMgSoundEngine sustained;
    sustained.prepare(44100.0, 256);
    sustained.noteOn(60, 0.85f, 0.0f);
    bool sustainedCoherent = true;
    for (int block = 0; block < 12; ++block)
    {
        const bool produced = sustained.renderBlock(left.data(), right.data(), 256);
        sustainedCoherent = sustainedCoherent && produced && sustained.hasActiveNote();
    }
    check(sustainedCoherent, "Held note keeps renderBlock() and hasActiveNote() true together");

    // 3. Presets de fabrica
    check(engine.getFactoryPresetCount() == 4, "Exposes 4 factory presets");
    check(std::string(engine.getFactoryPresetName(1)) == "MinMg Bass", "Preset 1 is MinMg Bass");
    check(engine.loadFactoryPreset(1) && std::string(engine.getCurrentPresetName()) == "MinMg Bass",
          "Loading a preset changes the identity");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(4), "Out-of-range presets are rejected");

    // 4. Nota audible y relevo hasta el silencio
    engine.loadFactoryPreset(0);
    engine.reset();
    engine.noteOn(60, 0.85f, 0.0f);
    const bool active = engine.renderBlock(left.data(), right.data(), 256);
    check(active && blockPeak(left) > 1e-4f && allFinite(left) && allFinite(right),
          "noteOn renders finite audible audio");

    engine.noteOff(60);
    bool idleAfterRelease = false;
    for (int block = 0; block < 900 && !idleAfterRelease; ++block)
        idleAfterRelease = !engine.renderBlock(left.data(), right.data(), 256);
    check(idleAfterRelease, "Release stage restores 0% CPU auto-sleep");

    // 5. Parametros por clave
    float cutoff = 0.0f, osc2Coarse = 0.0f, unknown = 0.0f;
    check(engine.setParamByKey("cutoff", 4200.0f) && engine.setParamByKey("osc2Coarse", -12.0f),
          "Physical keys are accepted");
    check(engine.getParamByKey("cutoff", cutoff) && engine.getParamByKey("osc2Coarse", osc2Coarse)
          && std::fabs(cutoff - 4200.0f) < 0.5f && std::fabs(osc2Coarse + 12.0f) < 0.01f,
          "Param set/get round-trips in physical units");
    check(!engine.setParamByKey("no_such_parameter", 0.5f) && !engine.getParamByKey("no_such_parameter", unknown),
          "Unknown parameter is rejected");

    // 6. Entradas de modulacion semanticas
    std::size_t controlCount = 0;
    const auto* controls = engine.getControlInputDescriptors(controlCount);
    check(controls != nullptr && controlCount == 10, "Exposes 10 semantic modulation control inputs");

    // 6b. Modulacion en tiempo real y contexto de transporte (instancia aparte:
    // no altera el estado que consume la seccion de JSON)
    abd::engines::MinMgSoundEngine mod;
    mod.prepare(44100.0, 256);
    check(abd::testsupport::panOffsetHardPans(mod, 60, 0.85f, 256),
          "setControlInputs PanOffset hard-pans the rendered audio");
    check(abd::testsupport::transportTuningDelta(mod, 60, 0.85f, 256) > 0.01f,
          "setTransportContext tuning changes the rendered audio");

    // 7. Estado JSON
    check(engine.setParamByKey("pan", -0.4f), "Pan is writable");
    const std::string json = engine.serializeStateJson();
    check(json.find("\"typeId\":\"minimoog_synth\"") != std::string::npos, "JSON state declares the engine typeId");

    abd::engines::MinMgSoundEngine restored;
    restored.prepare(44100.0, 256);
    float restoredCutoff = 0.0f, restoredPan = 0.0f;
    const bool roundTrip = restored.deserializeStateJson(json)
        && restored.getParamByKey("cutoff", restoredCutoff)
        && restored.getParamByKey("pan", restoredPan);
    check(roundTrip && std::fabs(restoredCutoff - 4200.0f) < 0.5f && std::fabs(restoredPan + 0.4f) < 0.01f,
          "JSON roundtrip preserves engine parameters");
    check(!restored.deserializeStateJson("{\"version\":99}"), "Unknown JSON version is rejected");

    std::printf("\nResult: %d passed, %d failed\n", gPassed, gFailed);
    return (gFailed == 0) ? 0 : 1;
}
