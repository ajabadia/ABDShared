#include "SynthEngines/ISoundEngine.h"
#include "SynthEngines/TrDrums/Tr909SoundEngine.h"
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
    std::printf("=== ABDShared Tr909SoundEngine Unit Tests ===\n");
    abd::engines::Tr909SoundEngine engine;

    // 1. Identidad y descriptor
    check(std::string(engine.getEngineTypeId()) == "tr909_synth", "Engine typeId is tr909_synth");
    check(std::string(engine.getEngineDisplayName()) == "TR-909 Rhythm Composer", "Display name matches spec");
    check(engine.supportsDrumMode() && engine.isActiveStateDrumMode(), "Drum machine reports drum mode");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");

    // 2. Prepare, reset y auto-sleep
    engine.prepare(44100.0, 256);
    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(abd::testsupport::idleBlockWritesExactSilence(engine, 256),
          "Idle early-out returns false and writes exact silence to both buffers");
    // Tom grave (nota 41): voz de resonadores sin PRNG, a diferencia del bombo, que
    // dispara un click de ruido nuevo en cada golpe.
    check(abd::testsupport::noteAfterIdleMatchesReset(engine, 44100.0, 0, 41, 0.9f, 256),
          "Low tom after idle is identical to a clean reset");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");

    // 3. Kits de fabrica
    check(engine.getFactoryPresetCount() == 3, "Exposes 3 factory kits");
    check(std::string(engine.getFactoryPresetName(1)) == "909 Hard Techno Kick", "Kit 1 is 909 Hard Techno Kick");
    check(engine.loadFactoryPreset(1) && std::string(engine.getCurrentPresetName()) == "909 Hard Techno Kick",
          "Loading a kit changes the identity");
    float bdAttack = 0.0f;
    check(engine.getParamByKey("bd.attack", bdAttack) && std::fabs(bdAttack - 1.25f) < 0.01f,
          "Hard Techno kit sets the punchy kick attack");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(3), "Out-of-range kits are rejected");

    // 4. Voz de bombo audible
    engine.loadFactoryPreset(0);
    engine.reset();
    engine.noteOn(36, 0.9f, 0.0f);
    const bool active = engine.renderBlock(left.data(), right.data(), 256);
    check(active && blockPeak(left) > 1e-4f && allFinite(left) && allFinite(right),
          "Kick note renders finite audible audio");

    // 5. Parametros por clave
    float sdDecay = 0.0f, unknown = 0.0f;
    check(engine.setParamByKey("sd.decay", 0.33f), "Dotted keys are accepted");
    check(engine.getParamByKey("sd.decay", sdDecay) && std::fabs(sdDecay - 0.33f) < 0.01f,
          "Param set/get round-trips");
    check(!engine.setParamByKey("no_such_parameter", 0.5f) && !engine.getParamByKey("no_such_parameter", unknown),
          "Unknown parameter is rejected");

    // 6. Entradas de modulacion semanticas
    std::size_t controlCount = 0;
    const auto* controls = engine.getControlInputDescriptors(controlCount);
    check(controls != nullptr && controlCount == 4, "Exposes 4 semantic modulation control inputs");

    // 6b. Modulacion en tiempo real y contexto de transporte (instancia aparte:
    // no altera el estado que consume la seccion de JSON)
    abd::engines::Tr909SoundEngine mod;
    mod.prepare(44100.0, 256);
    check(abd::testsupport::panOffsetHardPans(mod, 36, 0.9f, 256),
          "setControlInputs PanOffset hard-pans the rendered audio");
    check(abd::testsupport::transportTuningDelta(mod, 36, 0.9f, 256) > 0.01f,
          "setTransportContext tuning changes the rendered audio");

    // 7. Estado JSON
    check(engine.setParamByKey("cutoffHz", 12000.0f) && engine.setParamByKey("pan", 0.25f), "Mix keys are writable");
    const std::string json = engine.serializeStateJson();
    check(json.find("\"typeId\":\"tr909_synth\"") != std::string::npos, "JSON state declares the engine typeId");

    abd::engines::Tr909SoundEngine restored;
    restored.prepare(44100.0, 256);
    float restoredCutoff = 0.0f, restoredPan = 0.0f;
    const bool roundTrip = restored.deserializeStateJson(json)
        && restored.getParamByKey("cutoffHz", restoredCutoff)
        && restored.getParamByKey("pan", restoredPan);
    check(roundTrip && std::fabs(restoredCutoff - 12000.0f) < 0.5f && std::fabs(restoredPan - 0.25f) < 0.01f,
          "JSON roundtrip preserves engine parameters");
    check(!restored.deserializeStateJson("not json"), "Malformed JSON is rejected");

    // 8. allNotesOff vuelve al silencio
    engine.allNotesOff();
    check(!engine.renderBlock(left.data(), right.data(), 256), "allNotesOff silences the voices");

    // 9. reset() deja el nucleo en un estado reproducible: dos motores con
    // historiales distintos deben coincidir muestra a muestra al repetir el mismo
    // guion despues del reset. Cubre las voces con PRNG (click del bombo, ruido de
    // la caja y de las palmas) y los filtros de estado (charles, crash, ride).
    auto playHistory = [](abd::engines::Tr909SoundEngine& e, const std::vector<int>& notes)
    {
        abd::testsupport::StereoBlock block(256);
        for (const int note : notes)
        {
            e.noteOn(note, 0.9f, 0.0f);
            for (int i = 0; i < 6; ++i) (void)e.renderBlock(block.left.data(), block.right.data(), 256);
        }
    };
    auto renderScript = [](abd::engines::Tr909SoundEngine& e)
    {
        std::vector<float> out;
        abd::testsupport::StereoBlock block(256);
        const int script[] = { 36, 38, 39, 42, 46, 49, 51 }; // bombo, caja, palmas, charles, open hat, crash, ride
        for (const int note : script)
        {
            e.noteOn(note, 0.9f, 0.0f);
            for (int i = 0; i < 8; ++i)
            {
                (void)e.renderBlock(block.left.data(), block.right.data(), 256);
                out.insert(out.end(), block.left.begin(), block.left.end());
                out.insert(out.end(), block.right.begin(), block.right.end());
            }
        }
        return out;
    };

    abd::engines::Tr909SoundEngine histA;
    abd::engines::Tr909SoundEngine histB;
    histA.prepare(44100.0, 256);
    histB.prepare(44100.0, 256);
    playHistory(histA, { 36, 38, 39, 42, 46, 49, 51, 36, 38, 39 });
    playHistory(histB, { 42 });
    histA.reset();
    histB.reset();
    const std::vector<float> outA = renderScript(histA);
    const std::vector<float> outB = renderScript(histB);
    check(!outA.empty() && blockPeak(outA) > 1e-4f && outA == outB,
          "After reset(), engines with different histories render identically");

    std::printf("\nResult: %d passed, %d failed\n", gPassed, gFailed);
    return (gFailed == 0) ? 0 : 1;
}
