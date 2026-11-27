/*
  AkaiS56BankLoaderTests.cpp — Fase 4 del port S5000/S6000.

  El banco sintético no se lee de la ROM: es un JSON escrito a mano con dos
  zonas y dos ondas constantes. Comprueba que el cargador respeta la guarda de
  15 frames, aplica el estado de 46 parámetros y selecciona la zona por
  velocidad, sin asignaciones en el hilo de audio.
*/
#include "AkaiS56BankLoader.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cstdio>
#include <string>

namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::WaveAsset;
using abd::rompler::WaveHandle;
using abd::rompler::RomplerWavePool;
using abd::synth::json::JsonValue;
using abd::synth::json::Parser;
using Profile = abd::synth::akai_s56::AkaiS56SoundEngine;

int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

std::string escapeJson(std::string_view text)
{
    std::string out;
    for (char c : text)
    {
        if (c == '"' || c == '\\') out.push_back('\\');
        out.push_back(c);
    }
    return out;
}

std::string makeMeta(int guard, std::string state)
{
    std::string out = "{\"engineTypeId\":\"akai_s56_synth\",\"schemaVersion\":1,";
    out += "\"loopGuardFrames\":" + std::to_string(guard);
    out += ",\"stateJson\":\"" + escapeJson(state) + "\"";
    out += ",\"zones\":[";
    out += "{\"index\":0,\"waveId\":\"w_pos\",\"lowKey\":60,\"highKey\":60,\"rootKey\":60,";
    out += "\"lowVel\":1,\"highVel\":63,\"fineCents\":0,\"loopStart\":0,";
    out += "\"loopEnd\":1023,\"playbackMode\":1,\"muteGroup\":0},";
    out += "{\"index\":1,\"waveId\":\"w_neg\",\"lowKey\":60,\"highKey\":60,\"rootKey\":60,";
    out += "\"lowVel\":64,\"highVel\":127,\"fineCents\":0,\"loopStart\":0,";
    out += "\"loopEnd\":1023,\"playbackMode\":1,\"muteGroup\":0}]}";
    return out;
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
    std::printf("Akai S56 bank loader tests\n");

    RomplerWavePool pool;
    const auto pos = addConstantWave(pool, "w_pos", 0.35f);
    const auto neg = addConstantWave(pool, "w_neg", -0.35f);

    RomplerBankIndex bank; // sin ZIP: acquireWaveOnDemand reusa las ondas del pool
    Profile engine;
    engine.attachWavePool(&pool);

    const std::string metaJson = std::string("{\"bankName\":\"Synthetic\",\"akaiS56\":") +
        makeMeta(15, "{\"version\":1,\"ampAttack\":0,\"ampDecay\":0,\"ampSustain\":100,\"ampRelease\":0,\"cutoffFreq\":100}") + "}";
    JsonValue root;
    Parser parser(metaJson);
    check(parser.parse(root), "Synthetic akaiS56 block is valid JSON");

    const JsonValue* meta = root.find("akaiS56");
    abd::synth::akai_s56::AkaiS56LoadReport report {};
    const bool ok = meta != nullptr && abd::synth::akai_s56::AkaiS56BankLoader::apply(*meta, bank, pool, engine, &report);
    check(ok && report.ok, "Loader accepts guard=15 and a valid stateJson");
    check(report.zonesLoaded == 2 && report.zonesSkipped == 0, "Both velocity zones are loaded");
    check(engine.getZoneWaveHandle(0, false) == pos, "Zone 0 uses the positive wave");
    check(engine.getZoneWaveHandle(1, false) == neg, "Zone 1 uses the negative wave");
    check(engine.param(abd::synth::akai_s56::ParamId::AmpSustain) == 100.0f,
          "stateJson reaches the 46-parameter table");

    engine.prepare(44100.0, 256);
    float l[256] {}, r[256] {};
    engine.noteOn(60, 0.20f);
    (void)engine.renderBlock(l, r, 256);
    check(engine.getActiveVoiceCount() == 1 && l[128] > 0.0f,
          "Low velocity selects the positive zone");
    engine.allNotesOff();
    engine.noteOff(60);

    float l2[256] {}, r2[256] {};
    engine.noteOn(60, 0.80f);
    (void)engine.renderBlock(l2, r2, 256);
    check(l2[128] < 0.0f, "High velocity selects the negative zone");

    const std::string badJson = makeMeta(14, "{\"version\":1}");
    JsonValue bad;
    Parser badParser(badJson);
    check(badParser.parse(bad), "Bad-guard block is valid JSON");
    abd::synth::akai_s56::AkaiS56LoadReport badReport {};
    bool rejected = !abd::synth::akai_s56::AkaiS56BankLoader::apply(bad, bank, pool, engine, &badReport);
    check(rejected && badReport.error != nullptr, "A 14-frame guard is rejected, never rounded");

    engine.releaseActiveWaves();
    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
