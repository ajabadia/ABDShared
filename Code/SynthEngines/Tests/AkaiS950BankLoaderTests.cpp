/*
  AkaiS950BankLoaderTests.cpp — bloque data-only `akaiS950` en un .abdbank.

  El JSON es sintético y no contiene bytes, curvas ni presets de la ROM. El
  banco no trae ZIP: las ondas ya están en el pool, igual que en la ruta real
  de mount/load del host.
*/
#include "AkaiS950BankLoader.h"
#include "SynthCore/MiniJsonParser.h"

#include <cstdio>
#include <string>

namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveAsset;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;
using abd::synth::json::Parser;
using Profile = abd::synth::akai_s950::AkaiS950SoundEngine;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

WaveHandle addConstantWave(RomplerWavePool& pool, const char* waveId, float value)
{
    WaveAsset asset;
    asset.waveId = waveId;
    asset.name = waveId;
    asset.sampleRate = 44100.0;
    asset.isLooping = true;
    asset.loopEnd = 1024;
    asset.sampleDataL.assign(2048, value);
    asset.sampleDataR.assign(2048, value);
    return pool.registerOrAcquire(std::move(asset));
}
} // namespace

int main()
{
    std::printf("Akai S950 bank loader tests\n");

    RomplerWavePool pool;
    const auto soft = addConstantWave(pool, "s950_soft", 0.25f);
    const auto loud = addConstantWave(pool, "s950_loud", -0.25f);
    RomplerBankIndex bank;
    Profile engine;
    engine.attachWavePool(&pool);

    const std::string metaJson = "{\"akaiS950\":"
        "{\"engineTypeId\":\"akai_s950_synth\",\"schemaVersion\":1,\"keygroups\":["
        "{\"index\":0,\"lowKey\":48,\"highKey\":71,\"velocitySwitch\":96,\"flags\":9,"
        "\"softWaveId\":\"s950_soft\",\"loudWaveId\":\"s950_loud\","
        "\"softFineCents\":625,\"loudFineCents\":-625,\"softTranspose\":2,"
        "\"loudTranspose\":-2,\"softFilter\":60,\"loudFilter\":85,"
        "\"softLoudness\":10,\"loudLoudness\":-10,"
        "\"params\":{\"vcaAttack\":99,\"vcaDecay\":99,\"vcaSustain\":99,\"vcaRelease\":99,"
        "\"warpDepth\":-12,\"oneShot\":1}},"
        "{\"index\":1,\"lowKey\":72,\"highKey\":84,\"velocitySwitch\":128,"
        "\"softWaveId\":\"s950_soft\",\"loudWaveId\":\"NO_SUCH_WAVE\"}]}}";

    JsonValue root;
    Parser parser(metaJson);
    check(parser.parse(root), "Synthetic akaiS950 block is valid JSON");

    const JsonValue* meta = root.find("akaiS950");
    abd::synth::akai_s950::AkaiS950LoadReport report {};
    const bool ok = meta != nullptr &&
        abd::synth::akai_s950::AkaiS950BankLoader::apply(*meta, bank, pool, engine, &report);
    check(ok && report.ok, "Loader accepts a schemaVersion 1 block");
    check(report.keygroupsLoaded == 2, "Both keygroups are applied");
    check(report.wavesResolved == 3 && report.wavesMissing == 1,
          "Missing waves are counted, never invented");

    check(engine.zoneParam(0, abd::synth::akai_s950::ParamId::VcaAttack) == 99.0f &&
          engine.zoneParam(0, abd::synth::akai_s950::ParamId::WarpDepth) == -12.0f,
          "Keygroup params reach the 38-field table");
    check(engine.findZoneForNote(60, 64) == 0 && engine.findZoneForNote(60, 100) == 0,
          "Both velocity halves still resolve to keygroup 0");
    check(engine.findZoneForNote(80, 64) == 1, "Second keygroup keeps its own range");
    check(engine.getZoneWaveHandle(0, false) == soft && engine.getZoneWaveHandle(0, true) == loud,
          "Soft and loud waves are stored independently");

    engine.prepare(44100.0, 128);
    engine.noteOn(60, 0.20f, 0.0f);
    float l[128] {}, r[128] {};
    (void)engine.renderBlock(l, r, 128);
    check(engine.getActiveVoiceCount() == 1, "Loaded keygroup can trigger a voice");

    const std::string badJson =
        "{\"engineTypeId\":\"akai_s950_synth\",\"schemaVersion\":2,\"keygroups\":[]}";
    JsonValue bad;
    Parser badParser(badJson);
    check(badParser.parse(bad), "Unsupported block is valid JSON");
    abd::synth::akai_s950::AkaiS950LoadReport badReport {};
    check(!abd::synth::akai_s950::AkaiS950BankLoader::apply(bad, bank, pool, engine, &badReport) &&
          badReport.error != nullptr, "Unknown schemaVersion is rejected");

    engine.releaseActiveWaves();
    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
