#include "Emulator1BankLoader.h"
#include "StructuredRompler/RomplerBankIndex.h"

#include <array>
#include <cmath>
#include <cstdio>
#include <string>

namespace
{
int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* name)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", name); }
    else { ++gFailed; std::printf("  [FAIL] %s\n", name); }
}

bool parseBlock(const std::string& json, abd::synth::json::JsonValue& out)
{
    abd::synth::json::Parser parser(json);
    return parser.parse(out) && out.isObject();
}

abd::rompler::WaveHandle addWave(abd::rompler::RomplerWavePool& pool, const char* id)
{
    abd::rompler::WaveAsset asset;
    asset.bankId = "";
    asset.waveId = id;
    asset.sampleRate = 27778.0;
    asset.rootKey = 60;
    asset.sampleDataL.resize(4000);
    for (int i = 0; i < 4000; ++i)
        asset.sampleDataL[static_cast<std::size_t>(i)] = 0.6f * std::sin(0.09f * static_cast<float>(i));
    return pool.registerOrAcquire(std::move(asset));
}

const char* kV2Block = R"({
  "engineTypeId":"emulator1_synth","schemaVersion":2,
  "measuredHardware":false,"tolerance":"sin medir","presetName":"E1 Test V2",
  "stateJson":"{\"mixLevelDb\":-6,\"voiceLevelDb\":-20,\"lfoRateHz\":7}",
  "banks":{
    "lower":{"soundType":0,"naturalRelease":true,"keysPerZone":12,"maxZones":32},
    "upper":{"soundType":0,"naturalRelease":false,"keysPerZone":25,"maxZones":32}
  },
  "zones":[
    {"index":0,"half":0,"waveId":"w_a","lowKey":0,"highKey":59,"rootKey":60,"half":0,
     "baseMidi":48,"loop":false,"loopStart":100,"loopEnd":200,"loopLength":101,"endFrame":4000,
     "flags1":0,"flags2":0,"soundType":0,"naturalRelease":true,
     "pitchTable":[{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1}]},
    {"index":1,"half":0,"waveId":"w_empty","start":0,"loopLength":0,"endFrame":0},
    {"index":2,"half":1,"waveId":"w_b","lowKey":60,"highKey":127,"rootKey":60,"half":1,
     "baseMidi":60,"loop":false,"loopStart":100,"loopEnd":200,"loopLength":101,"endFrame":4000,
     "flags1":0,"soundType":0,"naturalRelease":false,
     "pitchTable":[{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},{"timer":608,"vcf":1},
       {"timer":608,"vcf":1}]}
  ]
})";

const char* kV1Block = R"({
  "engineTypeId":"emulator1_synth","schemaVersion":1,
  "measuredHardware":false,"tolerance":"sin medir","presetName":"E1 Test V1",
  "zones":[{"index":0,"waveId":"w_a","lowKey":0,"highKey":127,"rootKey":60,
    "coarseTune":0,"fineTuneCents":5,"volumeDb":0,"flags1":7,
    "loop":true,"loopRelease":false,"loopStart":100,"loopEnd":200}]
})";

const char* kV2GuardBadMeasured = R"({"engineTypeId":"emulator1_synth","schemaVersion":2,
  "measuredHardware":true,"tolerance":"sin medir","zones":[]})";
const char* kV2GuardBadTolerance = R"({"engineTypeId":"emulator1_synth","schemaVersion":2,
  "measuredHardware":false,"tolerance":"medido","zones":[]})";
const char* kBadSchema = R"({"engineTypeId":"emulator1_synth","schemaVersion":3,
  "measuredHardware":false,"tolerance":"sin medir","zones":[]})";
}

int main()
{
    std::printf("=== ABDShared Emulator1BankLoader Tests ===\n");
    using abd::emulator1::Emulator1BankLoader;
    using abd::emulator1::Emulator1LoadReport;
    using abd::emulator1::Emulator1SoundEngine;
    using abd::rompler::RomplerBankIndex;
    using abd::rompler::RomplerWavePool;

    // 1. v2 manifest: banks, zones, empty skip, legacy alias precedence
    {
        RomplerWavePool pool;
        (void)addWave(pool, "w_a");
        (void)addWave(pool, "w_b");
        RomplerBankIndex bank;
        Emulator1SoundEngine eng;
        eng.attachWavePool(&pool);
        eng.prepare(44100.0, 256);
        abd::synth::json::JsonValue meta;
        const bool jsonOk = parseBlock(kV2Block, meta);
        Emulator1LoadReport rep {};
        const bool ok = Emulator1BankLoader::apply(meta, bank, pool, eng, &rep);
        float lvl = 0.0f, rate = 0.0f, depth = 0.0f;
        (void)eng.getParamByKey("mixLevelDb", lvl);
        (void)eng.getParamByKey("vibratoRateHz", rate);
        (void)eng.getParamByKey("vibratoDepth", depth);
        check(jsonOk && ok && rep.ok && rep.zonesLoaded == 2 && rep.zonesSkipped == 1 &&
              rep.zonesSkippedEmpty == 1 && rep.banksLoaded == 2 && !rep.legacySchema,
              "1. v2 manifest loads both banks and skips empty zone without compacting keys");
        check(std::abs(lvl + 6.0f) < 0.01f && std::abs(rate - 7.0f) < 0.01f && depth == 0.0f,
              "2. v2 stateJson reads new keys and legacy alias only when new key is absent");
        eng.noteOn(48, 0.9f);
        eng.noteOn(72, 0.9f);
        const int active = eng.getActiveVoiceCount();
        std::array<float, 256> l {}, r {};
        const bool rendered = eng.renderBlock(l.data(), r.data(), 256);
        bool nonSilent = false;
        for (int i = 0; i < 256; ++i) if (std::abs(l[i]) + std::abs(r[i]) > 1e-5f) nonSilent = true;
        check(active == 2 && rendered && nonSilent, "3. v2 loaded zones mount waves and render audio");
        eng.releaseActiveWaves();
    }

    // 2. v1 manifest compatibility: default flags1=0, soundType=0, naturalRelease=false, derived table
    {
        RomplerWavePool pool;
        (void)addWave(pool, "w_a");
        RomplerBankIndex bank;
        Emulator1SoundEngine eng;
        eng.attachWavePool(&pool);
        eng.prepare(44100.0, 256);
        abd::synth::json::JsonValue meta;
        const bool jsonOk = parseBlock(kV1Block, meta);
        Emulator1LoadReport rep {};
        const bool ok = Emulator1BankLoader::apply(meta, bank, pool, eng, &rep);
        eng.noteOn(60, 0.9f);
        std::array<float, 512> l {}, r {};
        const bool rendered = eng.renderBlock(l.data(), r.data(), 512);
        const float cutoff = eng.getLastCutoffHz();
        check(jsonOk && ok && rep.ok && rep.legacySchema && rep.zonesLoaded == 1 &&
              rep.banksLoaded == 0 && rep.zonesSkippedEmpty == 0,
              "4. v1 manifest still loads as legacy schema");
        check(rendered && std::abs(cutoff - 12000.0f) < 1.0f,
              "5. v1 synthesizes flags1=0 and a derived 25-entry pitch table from rootKey");
        eng.releaseActiveWaves();
    }

    // 3. Clean-room guards fail closed
    {
        RomplerWavePool pool;
        RomplerBankIndex bank;
        Emulator1SoundEngine eng;
        abd::synth::json::JsonValue m1, m2, m3;
        const bool p1 = parseBlock(kV2GuardBadMeasured, m1);
        const bool p2 = parseBlock(kV2GuardBadTolerance, m2);
        const bool p3 = parseBlock(kBadSchema, m3);
        Emulator1LoadReport r1 {}, r2 {}, r3 {};
        const bool a1 = Emulator1BankLoader::apply(m1, bank, pool, eng, &r1);
        const bool a2 = Emulator1BankLoader::apply(m2, bank, pool, eng, &r2);
        const bool a3 = Emulator1BankLoader::apply(m3, bank, pool, eng, &r3);
        check(p1 && p2 && p3 && !a1 && !a2 && !a3 && !r1.ok && !r2.ok && !r3.ok,
              "6. BankLoader rejects measuredHardware=true, wrong tolerance and unknown schema");
    }

    std::printf("Summary: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
