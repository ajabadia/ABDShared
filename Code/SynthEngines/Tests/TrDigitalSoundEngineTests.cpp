#include "SynthEngines/ISoundEngine.h"
#include "SynthEngines/TrDrums/TrDigitalSoundEngine.h"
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
    std::printf("=== ABDShared TrDigitalSoundEngine Unit Tests ===\n");
    abd::engines::TrDigitalSoundEngine engine;
    engine.prepare(44100.0, 256);

    // 1. Identidad y descriptor
    check(std::string(engine.getEngineTypeId()) == "tr_digital_synth", "Engine typeId is tr_digital_synth");
    check(std::string(engine.getEngineDisplayName()) == "TR Digital (707/727/505/626 + P4)",
          "Display name matches spec");
    check(engine.supportsDrumMode() && engine.isActiveStateDrumMode(), "Drum machine reports drum mode");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");

    // 2. Auto-sleep y rechazo de buffers nulos
    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(abd::testsupport::idleBlockWritesExactSilence(engine, 256),
          "Idle early-out returns false and writes exact silence to both buffers");
    check(abd::testsupport::noteAfterIdleMatchesReset(engine, 44100.0, 0, 36, 0.9f, 256),
          "Kick pad after idle is identical to a clean reset");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");

    // 3. Kits de fabrica (4 modelos PCM + P4)
    check(engine.getFactoryPresetCount() == 10, "Exposes 10 factory kits");
    check(std::string(engine.getFactoryPresetName(0)) == "TR-707 Kit", "Kit 0 is TR-707 Kit");
    check(std::string(engine.getFactoryPresetName(4)) == "SP-12 Kit", "Kit 4 is the first P4 machine");
    check(engine.loadFactoryPreset(4) && std::string(engine.getCurrentPresetName()) == "SP-12 Kit",
          "Loading a kit changes the identity");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(10), "Out-of-range kits are rejected");

    // 4. Pad PCM audible
    engine.loadFactoryPreset(0);
    engine.reset();
    engine.noteOn(36, 0.9f, 0.0f);
    check(engine.activeVoiceCount() > 0, "Kick note allocates a PCM voice");
    float peak = 0.0f;
    bool producedAny = false;
    for (int block = 0; block < 4; ++block)
    {
        producedAny = engine.renderBlock(left.data(), right.data(), 256) || producedAny;
        peak = std::max(peak, blockPeak(left));
    }
    check(producedAny && peak > 1e-4f && allFinite(left) && allFinite(right),
          "Kick pad renders finite audible audio");

    // 5. Parametros por clave (modelo, nivel de pad y afinacion de pad)
    float model = -1.0f, padLevel = 0.0f, padTune = 0.0f, unknown = 0.0f;
    check(engine.setParamByKey("machineModel", 4.0f), "Machine model is writable");
    check(engine.getParamByKey("machineModel", model) && std::fabs(model - 4.0f) < 0.01f,
          "Machine model round-trips");
    check(engine.setParamByKey("padLevel3", 0.5f) && engine.getParamByKey("padLevel3", padLevel)
          && std::fabs(padLevel - 0.5f) < 0.01f, "Pad level key round-trips");
    check(engine.setParamByKey("padTune3", 2.0f) && engine.getParamByKey("padTune3", padTune)
          && std::fabs(padTune - 2.0f) < 0.01f, "Pad tune key round-trips");
    check(!engine.setParamByKey("no_such_parameter", 0.5f) && !engine.getParamByKey("no_such_parameter", unknown),
          "Unknown parameter is rejected");

    // 6. Entradas de modulacion semanticas
    std::size_t controlCount = 0;
    const auto* controls = engine.getControlInputDescriptors(controlCount);
    check(controls != nullptr && controlCount == 4, "Exposes 4 semantic modulation control inputs");

    // 6b. Modulacion, transporte y mute group de charles (instancia aparte:
    // no altera el estado que consume la seccion de JSON)
    abd::engines::TrDigitalSoundEngine mod;
    mod.prepare(44100.0, 256);
    mod.loadFactoryPreset(0);
    check(abd::testsupport::panOffsetHardPans(mod, 36, 0.9f, 256),
          "setControlInputs PanOffset hard-pans the rendered audio");
    check(abd::testsupport::transportTuningDelta(mod, 36, 0.9f, 256) > 0.01f,
          "setTransportContext tuning changes the rendered audio");

    // Closed hat = pad 11 (nota 42), open hat = pad 12 (nota 46): mismo mute group
    mod.reset();
    mod.noteOn(36, 0.9f, 0.0f); // pad 0, sin mute group
    mod.noteOn(38, 0.9f, 0.0f); // pad 2, sin mute group
    const int independentVoices = mod.activeVoiceCount();
    mod.reset();
    mod.noteOn(42, 0.9f, 0.0f);
    const int afterClosedHat = mod.activeVoiceCount();
    mod.noteOn(46, 0.9f, 0.0f);
    check(independentVoices == 2, "Independent pads keep two PCM voices alive");
    check(afterClosedHat == 1 && mod.activeVoiceCount() == 1,
          "Open hat chokes the closed hat through the hat mute group");

    // 6c. Banco PCM compartido e inmutable (sin tabla por instancia)
    abd::trdrums::TrDigitalPcmBanks bankA;
    abd::trdrums::TrDigitalPcmBanks bankB;
    bankA.prepare(44100.0);
    bankB.prepare(44100.0);
    check(bankA.padData(0, 0) != nullptr && bankA.padData(0, 0) == bankB.padData(0, 0)
          && bankA.padData(9, 15) == bankB.padData(9, 15),
          "PCM bank table is shared between instances of the same sample rate");
    abd::trdrums::TrDigitalPcmBanks bank48;
    bank48.prepare(48000.0);
    check(bank48.padData(0, 0) != nullptr && bank48.padData(0, 0) != bankA.padData(0, 0),
          "A different sample rate keeps its own immutable PCM bank");
    check(std::fabs(bankA.padData(0, 0)[64]) > 0.0f,
          "Shared PCM bank is populated from the ROM for the kick pad");

    // 7. Estado JSON
    check(engine.setParamByKey("cutoffHz", 9000.0f) && engine.setParamByKey("level", 0.6f),
          "Mix keys are writable");
    const std::string json = engine.serializeStateJson();
    check(json.find("\"typeId\":\"tr_digital_synth\"") != std::string::npos,
          "JSON state declares the engine typeId");

    abd::engines::TrDigitalSoundEngine restored;
    restored.prepare(44100.0, 256);
    float restoredCutoff = 0.0f, restoredLevel = 0.0f;
    const bool roundTrip = restored.deserializeStateJson(json)
        && restored.getParamByKey("cutoffHz", restoredCutoff)
        && restored.getParamByKey("level", restoredLevel);
    check(roundTrip && std::fabs(restoredCutoff - 9000.0f) < 0.5f && std::fabs(restoredLevel - 0.6f) < 0.01f,
          "JSON roundtrip preserves engine parameters");
    check(!restored.deserializeStateJson("not json"), "Malformed JSON is rejected");

    // 8. allNotesOff libera las voces
    engine.allNotesOff();
    check(engine.activeVoiceCount() == 0, "allNotesOff frees the PCM voices");

    std::printf("\nResult: %d passed, %d failed\n", gPassed, gFailed);
    return (gFailed == 0) ? 0 : 1;
}
