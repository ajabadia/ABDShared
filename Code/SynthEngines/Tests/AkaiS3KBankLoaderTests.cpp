/*
  AkaiS3KBankLoaderTests.cpp — bloque data-only `akaiS3K` en un .abdbank.

  El JSON es sintético y no contiene bytes, curvas ni presets de la ROM. El
  banco no trae ZIP: las ondas ya están en el pool, igual que en la ruta real
  de mount/load del host.
*/
#include "AkaiS3KBankLoader.h"
#include "SynthCore/MiniJsonParser.h"

#include <cmath>
#include <cstdio>
#include <string>
#include <utility>

namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveAsset;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;
using abd::synth::json::Parser;
using Profile = abd::synth::akai_s3k::AkaiS3KSoundEngine;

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
    return pool.registerOrAcquire(std::move(asset));
}
} // namespace

int main()
{
    std::printf("Akai S3K bank loader tests\n");

    RomplerWavePool pool;
    const auto wave = addConstantWave(pool, "s3k_wave", 0.25f);
    RomplerBankIndex bank;
    Profile engine;
    engine.attachWavePool(&pool);

    const std::string metaJson = R"json({"akaiS3K":{
      "engineTypeId":"akai_s3k_synth","schemaVersion":1,
      "stateJson":"{\"version\":1,\"engine\":\"akai_s3k_synth\",\"preset\":\"s3k_test\",\"kg0.lowKey\":0,\"kg0.highKey\":127,\"kg0.z0.velLow\":0,\"kg0.z0.velHigh\":127,\"kg0.z0.rootKey\":60}",
      "zones":[
        {"group":0,"index":0,"lowKey":48,"highKey":72,"waveId":"s3k_wave"},
        {"group":0,"index":1,"lowKey":73,"highKey":84,"waveId":"NO_SUCH_WAVE"}
      ]}})json";

    JsonValue root;
    Parser parser(metaJson);
    check(parser.parse(root), "Synthetic akaiS3K block is valid JSON");

    const JsonValue* meta = root.find("akaiS3K");
    abd::synth::akai_s3k::AkaiS3KLoadReport report {};
    const bool ok = meta != nullptr &&
        abd::synth::akai_s3k::AkaiS3KBankLoader::apply(*meta, bank, pool, engine, &report);
    check(ok && report.ok, "Loader accepts a schemaVersion 1 block");
    check(report.zonesLoaded == 2 && report.keygroupsLoaded == 1, "Both zones are applied in one keygroup");
    check(report.wavesResolved == 1 && report.wavesMissing == 1,
          "Missing waves are counted, never invented");
    check(engine.keygroup(0).lowKey == 48 && engine.keygroup(0).highKey == 72,
          "Bank range overrides the stateJson fallback");
    check(engine.getKeygroupWaveHandle(0, 0) == wave, "Resolved wave reaches zone 0");
    check(engine.getKeygroupWaveHandle(0, 1) == abd::rompler::kInvalidWaveHandle,
          "Unresolved zone stays invalid");

    engine.prepare(44100.0, 128);
    engine.noteOn(60, 0.9f, 0.0f);
    float l[128] {}, r[128] {};
    bool active = false;
    for (int b = 0; b < 4; ++b)
        active = engine.renderBlock(l, r, 128) || active;
    check(active && engine.getActiveVoiceCount() == 1, "Loaded keygroup can trigger a voice");

    const std::string badJson = R"json({"engineTypeId":"akai_s3k_synth","schemaVersion":2,"zones":[]})json";
    JsonValue bad;
    Parser badParser(badJson);
    check(badParser.parse(bad), "Unsupported block is valid JSON");
    abd::synth::akai_s3k::AkaiS3KLoadReport badReport {};
    check(!abd::synth::akai_s3k::AkaiS3KBankLoader::apply(bad, bank, pool, engine, &badReport) &&
          badReport.error != nullptr, "Unknown schemaVersion is rejected");

    engine.releaseActiveWaves();
    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
