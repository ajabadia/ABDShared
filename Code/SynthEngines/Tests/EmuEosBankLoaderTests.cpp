/*
  EmuEosBankLoaderTests.cpp — ida y vuelta del bloque data-only `eos`.

  El banco sintético no se lee de ROM: es un JSON escrito a mano con zonas
  E5P1 ya decodificadas y ondas registradas en el pool. Comprueba que el
  cargador respeta la procedencia no medida, aplica el estado por claves
  reales del contrato y resuelve cada zona al handle correcto.
*/
#include "../Eos/EmuEosBankLoader.h"
#include "SynthCore/MiniJsonParser.h"

#include <cmath>
#include <cstdio>
#include <string>
#include <string_view>

namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveAsset;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;
using abd::synth::json::Parser;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

WaveHandle addWave(RomplerWavePool& pool, const char* id, float value)
{
    WaveAsset asset;
    asset.waveId = id;
    asset.name = id;
    asset.sampleRate = 44100.0;
    asset.rootKey = 60;
    asset.isLooping = true;
    asset.loopStart = 32;
    asset.loopEnd = 1024;
    asset.sampleDataL.assign(2048, value);
    asset.sampleDataR.assign(2048, value);
    return pool.registerOrAcquire(std::move(asset));
}

std::string makeBlock(bool measured, std::string_view tolerance, bool badWave = false)
{
    std::string out = "{\"engineTypeId\":\"eos_synth\",\"schemaVersion\":1,";
    out += "\"measuredHardware\":" + std::string(measured ? "true" : "false");
    out += ",\"tolerance\":\"" + std::string(tolerance) + "\"";
    out += ",\"stateJson\":\"{\\\"filterCutoffHz\\\":6400,\\\"ampA1Rate\\\":48}\"";
    out += ",\"cords\":[";
    out += "{\"slot\":0,\"source\":2,\"destination\":8,\"amount\":0.25},";
    out += "{\"slot\":23,\"source\":200,\"destination\":11,\"amount\":2.0},";
    out += "{\"slot\":24,\"source\":2,\"destination\":8,\"amount\":0.5}]";
    out += ",\"zones\":[";
    out += "{\"index\":0,\"waveId\":\"eos_w0\",\"lowKey\":24,\"highKey\":47,\"lowVel\":1,";
    out += "\"highVel\":127,\"rootKey\":36,\"coarseTune\":1,\"volumeDb\":-6,";
    out += "\"fineTuneCents\":-4.5,\"pan50\":12,\"loop\":true,\"loopStart\":32,\"loopEnd\":1023},";
    out += "{\"index\":1,\"waveId\":\"" + std::string(badWave ? "missing_wave" : "eos_w1") + "\",";
    out += "\"lowKey\":48,\"highKey\":72,\"rootKey\":60}]}";
    return out;
}
} // namespace

int main()
{
    std::printf("E-mu EOS bank loader tests\n");

    RomplerWavePool pool;
    const auto w0 = addWave(pool, "eos_w0", 0.25f);
    const auto w1 = addWave(pool, "eos_w1", -0.25f);
    RomplerBankIndex bank; // sin ZIP: acquireWaveOnDemand reusa las ondas del pool

    abd::eos::EmuEosSoundEngine engine;
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);
    engine.reset();

    JsonValue root;
    const std::string blockJson = makeBlock(false, "sin medir");
    Parser parser(blockJson);
    std::string parseErr;
    check(parser.parse(root, &parseErr) && parseErr.empty(), "Synthetic eos block is valid JSON");
    abd::eos::EmuEosLoadReport report {};
    const bool ok = abd::eos::EmuEosBankLoader::apply(root, bank, pool, engine, &report);
    check(ok && report.ok, "Loader accepts derived provenance");
    check(report.zonesLoaded == 2 && report.zonesSkipped == 0, "Both E5P1 zones are loaded");
    check(report.cordsLoaded == 2 && report.cordsSkipped == 1, "24-slot cord matrix counts invalid slots");
    const auto cord0 = engine.getCord(0);
    check(cord0.source == abd::eos::kSourceVelocity &&
          cord0.destination == abd::eos::kDestFilterFreq &&
          std::fabs(cord0.amount - 0.25f) < 1.0e-6f,
          "Declared cord reaches its own slot");
    const auto cord23 = engine.getCord(23);
    check(cord23.source == 200 && std::fabs(cord23.amount - 1.0f) < 1.0e-6f,
          "Undeclared source is stored but its amount is clamped");
    check(engine.getZoneWaveHandle(0) == w0, "Zone 0 resolves its own wave handle");
    check(engine.getZoneWaveHandle(1) == w1, "Zone 1 resolves its own wave handle");

    float value = 0.0f;
    check(engine.getParamByKey("filterCutoffHz", value) && std::fabs(value - 6400.0f) < 0.01f,
          "stateJson reaches real EOS cutoff key");
    check(engine.getParamByKey("ampA1Rate", value) && std::fabs(value - 48.0f) < 0.01f,
          "stateJson reaches real EOS rate key");
    engine.setCurrentPresetName("E5P1 Import");
    check(std::string_view(engine.getCurrentPresetName()) == "E5P1 Import", "Preset name is settable");
    engine.noteOn(36, 0.8f);
    float l[256] {}, r[256] {};
    (void)engine.renderBlock(l, r, 256);
    check(engine.getActiveVoiceCount() == 1, "Loaded zone responds to a note");
    engine.allNotesOff();

    JsonValue missing;
    const std::string missingJson = makeBlock(false, "sin medir", true);
    Parser missingParser(missingJson);
    check(missingParser.parse(missing), "Block with missing wave is valid JSON");
    abd::eos::EmuEosLoadReport missingReport {};
    check(abd::eos::EmuEosBankLoader::apply(missing, bank, pool, engine, &missingReport)
          && missingReport.ok && missingReport.zonesSkipped == 1 && missingReport.zonesLoaded == 1,
          "Unresolved wave is counted, not silently mapped");

    JsonValue measured;
    const std::string measuredJson = makeBlock(true, "sin medir");
    Parser measuredParser(measuredJson);
    check(measuredParser.parse(measured), "Measured block is valid JSON");
    abd::eos::EmuEosLoadReport measuredReport {};
    check(!abd::eos::EmuEosBankLoader::apply(measured, bank, pool, engine, &measuredReport)
          && measuredReport.error != nullptr,
          "measuredHardware=true is rejected");

    JsonValue tolerance;
    const std::string toleranceJson = makeBlock(false, "+-1%");
    Parser toleranceParser(toleranceJson);
    check(toleranceParser.parse(tolerance), "Wrong-tolerance block is valid JSON");
    abd::eos::EmuEosLoadReport toleranceReport {};
    check(!abd::eos::EmuEosBankLoader::apply(tolerance, bank, pool, engine, &toleranceReport)
          && toleranceReport.error != nullptr,
          "Non-'sin medir' tolerance is rejected");

    engine.releaseActiveWaves();
    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
