#include "SynthEngines/ISoundEngine.h"
#include "SynthEngines/TrDrums/Tr808SoundEngine.h"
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
} // namespace

int main()
{
    std::printf("=== ABDShared Tr808SoundEngine Unit Tests ===\n");
    abd::engines::Tr808SoundEngine engine;

    // 1. Identidad y descriptor
    check(std::string(engine.getEngineTypeId()) == "tr808_synth", "Engine typeId is tr808_synth");
    check(std::string(engine.getEngineDisplayName()) == "TR-808 Rhythm Composer", "Display name matches spec");
    check(engine.supportsDrumMode() && engine.isActiveStateDrumMode(), "Drum machine reports drum mode");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");

    // 2. Prepare, reset y auto-sleep
    engine.prepare(44100.0, 256);
    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(abd::testsupport::idleBlockWritesExactSilence(engine, 256),
          "Idle early-out returns false and writes exact silence to both buffers");
    check(abd::testsupport::noteAfterIdleMatchesReset(engine, 44100.0, 0, 36, 0.9f, 256),
          "Kick after idle is identical to a clean reset");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");

    // 3. Kits de fabrica
    check(engine.getFactoryPresetCount() == 3, "Exposes 3 factory kits");
    check(std::string(engine.getFactoryPresetName(1)) == "808 Boomy Sub", "Kit 1 is 808 Boomy Sub");
    check(engine.loadFactoryPreset(1) && std::string(engine.getCurrentPresetName()) == "808 Boomy Sub",
          "Loading a kit changes the identity");
    float bdDecay = 0.0f;
    check(engine.getParamByKey("bd.decay", bdDecay) && std::fabs(bdDecay - 1.10f) < 0.01f,
          "Boomy Sub kit sets the extended kick decay");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(3), "Out-of-range kits are rejected");

    // 4. Voz de bombo audible
    engine.loadFactoryPreset(0);
    engine.reset();
    engine.noteOn(36, 0.9f, 0.0f);
    const bool active = engine.renderBlock(left.data(), right.data(), 256);
    check(active && blockPeak(left) > 1e-4f && allFinite(left) && allFinite(right),
          "Kick note renders finite audible audio");

    // 5. Parametros por clave
    float snappy = 0.0f, unknown = 0.0f;
    check(engine.setParamByKey("sd.snappy", 0.42f), "Dotted keys are accepted");
    check(engine.getParamByKey("sd.snappy", snappy) && std::fabs(snappy - 0.42f) < 0.01f,
          "Param set/get round-trips");
    check(!engine.setParamByKey("no_such_parameter", 0.5f) && !engine.getParamByKey("no_such_parameter", unknown),
          "Unknown parameter is rejected");

    // 6. Entradas de modulacion semanticas
    std::size_t controlCount = 0;
    const auto* controls = engine.getControlInputDescriptors(controlCount);
    check(controls != nullptr && controlCount == 4, "Exposes 4 semantic modulation control inputs");

    // 6b. Modulacion en tiempo real y contexto de transporte (instancia aparte:
    // no altera el estado que consume la seccion de JSON)
    abd::engines::Tr808SoundEngine mod;
    mod.prepare(44100.0, 256);
    check(abd::testsupport::panOffsetHardPans(mod, 36, 0.9f, 256),
          "setControlInputs PanOffset hard-pans the rendered audio");
    check(abd::testsupport::transportTuningDelta(mod, 36, 0.9f, 256) > 0.01f,
          "setTransportContext tuning changes the rendered audio");

    // 7. Estado JSON
    check(engine.setParamByKey("cutoffHz", 9000.0f) && engine.setParamByKey("pan", -0.3f), "Mix keys are writable");
    const std::string json = engine.serializeStateJson();
    check(json.find("\"typeId\":\"tr808_synth\"") != std::string::npos, "JSON state declares the engine typeId");

    abd::engines::Tr808SoundEngine restored;
    restored.prepare(44100.0, 256);
    float restoredCutoff = 0.0f, restoredPan = 0.0f;
    const bool roundTrip = restored.deserializeStateJson(json)
        && restored.getParamByKey("cutoffHz", restoredCutoff)
        && restored.getParamByKey("pan", restoredPan);
    check(roundTrip && std::fabs(restoredCutoff - 9000.0f) < 0.5f && std::fabs(restoredPan + 0.3f) < 0.01f,
          "JSON roundtrip preserves engine parameters");
    check(!restored.deserializeStateJson("not json"), "Malformed JSON is rejected");

    // 8. allNotesOff vuelve al silencio
    engine.allNotesOff();
    check(!engine.renderBlock(left.data(), right.data(), 256), "allNotesOff silences the voices");

    std::printf("\nResult: %d passed, %d failed\n", gPassed, gFailed);
    return (gFailed == 0) ? 0 : 1;
}
