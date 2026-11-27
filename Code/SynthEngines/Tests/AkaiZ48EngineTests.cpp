/*
  AkaiZ48EngineTests.cpp — motor Z48 sin ROM, sin ZIP y sin samples reales.

  Comprueba identidad, CDD, geometria, nullopt de curvas no medidas, stretch
  propio y un bloque de audio finito. Ningun dato del oraculo entra en el test.
*/
#include "SynthEngines/AkaiZ48/AkaiZ48Core.h"
#include "SynthEngines/AkaiZ48/AkaiZ48SoundEngine.h"
#include "SynthEngines/AkaiZ48/AkaiZ48TimeStretch.h"
#include "SynthEngines/StructuredRompler/RomplerWavePool.h"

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

bool near(float a, float b, float tol) noexcept
{
    return std::fabs(a - b) <= tol * std::max(1.0f, std::fabs(b));
}

abd::rompler::WaveHandle makeSine(abd::rompler::RomplerWavePool& pool,
                                  const char* waveId, int frames, double hz)
{
    abd::rompler::WaveAsset wave;
    wave.bankId = "z48-test";
    wave.waveId = waveId;
    wave.name = waveId;
    wave.sampleRate = 44100.0;
    wave.rootKey = 60;
    wave.isLooping = true;
    wave.loopStart = 0;
    wave.loopEnd = frames - 1;
    wave.sampleDataL.resize(static_cast<std::size_t>(frames));
    for (int i = 0; i < frames; ++i)
        wave.sampleDataL[static_cast<std::size_t>(i)] = static_cast<float>(
            0.6 * std::sin(6.283185307179586 * hz * static_cast<double>(i) / 44100.0));
    return pool.registerOrAcquire(std::move(wave));
}
} // namespace

int main()
{
    using namespace abd::synth::akai_z48;
    std::printf("=== ABDShared AkaiZ48Engine Tests ===\n");

    check(!kMeasuredHardware, "Contract declares no hardware measurement");
    bool allUnmeasured = true;
    for (int i = 0; i < curveCount(); ++i)
        allUnmeasured = allUnmeasured
            && !physicalValue(static_cast<CurveId>(i), 50).has_value();
    check(allUnmeasured, "Every unmeasured curve returns nullopt, never zero");
    check(std::isfinite(filterHz(70)) && filterHz(0) < filterHz(99),
          "Own filter law is finite and monotone");
    check(stretchRatio(0) < stretchRatio(50) && stretchRatio(50) < stretchRatio(99),
          "Own stretch law is monotone across the panel");

    abd::rompler::RomplerWavePool pool;
    AkaiZ48SoundEngine engine;
    engine.loadFactoryPreset(0);
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);

    check(std::string(engine.getEngineTypeId()) == "akai_z48_synth",
          "typeId is akai_z48_synth");
    check(std::string(engine.getEngineDisplayName()).find("Z4/Z8") != std::string::npos,
          "Display name identifies the Z4/Z8 family");
    check(engine.getDescriptor().supportsBankArchives, "Engine accepts bank archives");
    check(engine.getDescriptor().maxRecommendedInstances == 64,
          "Descriptor requests 64 instances");
    check(!engine.supportsDrumMode(), "Sampler keeps chromatic mode");
    check(kKeygroupCount == 128 && kZonesPerKeygroup == 4 && kMaxVoices == 64
          && kLoopCount == 8 && kEnvelopeCount == 3 && kLfoCount == 2
          && kFilterCount == 3 && kModSlotCount == 8,
          "Z48 hierarchy constants match the documented engine");

    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(!engine.renderBlock(left.data(), right.data(), 256), "Idle engine auto-sleeps");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");
    check(left[0] == 0.0f && right[0] == 0.0f, "Idle render clears both channels");

    bool allKeys = true;
    for (int i = 0; i < kGlobalParamCount; ++i)
    {
        const float v = kGlobalParamInfo[i].lo
            + 0.37f * (kGlobalParamInfo[i].hi - kGlobalParamInfo[i].lo);
        float got = -1.0f;
        if (!engine.setParamByKey(kGlobalParamInfo[i].key, v)
            || !engine.getParamByKey(kGlobalParamInfo[i].key, got)
            || !near(got, v, 1e-4f)) { allKeys = false; break; }
    }
    check(allKeys, "All contract global keys round-trip");
    check(!engine.setParamByKey("no_such_parameter", 0.5f), "Unknown parameter is rejected");
    check(!engine.setParamByKey("filter1Cutoff", std::nanf("")), "NaN parameter is rejected");

    engine.setParamByKey("kg0.lowKey", 0.0f);
    engine.setParamByKey("kg0.highKey", 127.0f);
    engine.setParamByKey("kg0.z0.loop3Start", 1234.0f);
    engine.setParamByKey("kg0.z0.sampleBits", 24.0f);
    engine.setParamByKey("kg0.z0.sampleRate", 48000.0f);
    float got = -1.0f;
    check(engine.getParamByKey("kg0.z0.loop3Start", got) && near(got, 1234.0f, 1e-6f),
          "Extended eight-loop keys round-trip");
    check(engine.getParamByKey("kg0.z0.sampleBits", got) && near(got, 24.0f, 1e-6f),
          "Sample metadata keys round-trip");
    check(!engine.getParamByKey("kg127.z3.noField", got), "Unknown indexed key is rejected");

    // Aliases del host: comparten dominio con el CDD, no crean parametros nuevos.
    check(engine.setParamByKey("level", 0.5f)
          && engine.getParamByKey("level", got) && near(got, 0.5f, 1e-4f),
          "Host `level` alias round-trips normalized");
    check(engine.setParamByKey("partPan", 1.0f)
          && engine.getParamByKey("partPan", got) && near(got, 1.0f, 1e-4f),
          "Host `partPan` alias keeps the -1..1 domain");
    check(engine.setParamByKey("cutoffHz", 1000.0f)
          && engine.getParamByKey("cutoffHz", got) && got > 0.0f,
          "Host `cutoffHz` alias maps through the own filter law");
    check(engine.setParamByKey("partReverbSend", 0.5f)
          && engine.getParamByKey("partReverbSend", got) && near(got, 0.5f, 1e-4f),
          "Host reverb send alias round-trips normalized");
    check(engine.setParamByKey("partChorusSend", 0.25f)
          && engine.getParamByKey("partChorusSend", got) && near(got, 0.25f, 1e-4f),
          "Host chorus send alias round-trips normalized");
    check(engine.setParamByKey("kg0.tune", 50.0f)
          && engine.getParamByKey("kg0.tune", got) && near(got, 50.0f, 1e-4f),
          "Panel-domain keygroup tune alias round-trips");

    KeygroupArray groups {};
    groups[0].configured = true;
    groups[1].configured = true;
    groups[0].lowKey = 0; groups[0].highKey = 127;
    groups[0].zones[0].configured = true;
    groups[0].zones[0].handle = 11;
    groups[1].lowKey = 60; groups[1].highKey = 60;
    groups[1].zones[0].configured = true;
    groups[1].zones[0].handle = 22;
    check(findKeygroup(groups, 60, 100) == 1 && findKeygroup(groups, 61, 100) == 0,
          "Narrower keygroup wins over the full-range one");
    check(findZone(groups[0], 100) == 0, "One configured velocity zone is selected");

    float gl = 0.0f, gr = 0.0f;
    outputGains(9, gl, gr);
    check(near(gl, 1.0f, 1e-6f) && gr == 0.0f, "LEFT output is hard left");
    outputGains(15, gl, gr);
    check(near(gl, 1.0f, 1e-6f) && near(gr, 1.0f, 1e-6f),
          "Extra Z48 port maps to the stereo rack, not a silent channel");

    const std::string json = engine.serializeStateJson();
    check(json.find("\"engine\":\"akai_z48_synth\"") != std::string::npos,
          "State JSON carries its own engine identity");
    check(engine.deserializeStateJson(json), "State JSON round-trips");
    check(!engine.deserializeStateJson("{\"version\":2}"), "Unknown state version is rejected");

    AkaiZ48TimeStretch stretch;
    stretch.prepare(44100.0);
    check(near(stretch.ratioForTempo(120, 60), 2.0f, 1e-6f),
          "BPM Stretch owns the original/target ratio");
    check(near(stretch.effectiveRatio(0, 99, 2, 120, 60), 1.0f, 1e-6f),
          "Stretch mode off is a neutral copy");

    engine.setParamByKey("stretchMode", 1.0f);
    engine.setParamByKey("stretchAmount", 99.0f);
    engine.setParamByKey("stretchQuality", 2.0f);
    abd::rompler::WaveAsset source {};
    source.waveId = "z48-source";
    source.name = "z48-source";
    source.sampleRate = 44100.0;
    source.isLooping = true;
    source.loopStart = 0;
    source.loopEnd = 511;
    source.sampleDataL.resize(512);
    for (int i = 0; i < 512; ++i)
        source.sampleDataL[static_cast<std::size_t>(i)] = static_cast<float>(
            0.5 * std::sin(6.283185307179586 * 220.0 * i / 44100.0));
    abd::rompler::WaveAsset stretched {};
    check(engine.makeStretchedWave(source, stretched)
          && stretched.frameCount() > source.frameCount() * 3,
          "Own time stretch expands the sample without ROM data");
    bool finiteStretch = true;
    for (const float value : stretched.sampleDataL)
        finiteStretch = finiteStretch && std::isfinite(value);
    check(finiteStretch, "Stretched PCM stays finite");

    engine.loadFactoryPreset(0);
    check(engine.setKeygroupWaveHandle(0, 0, makeSine(pool, "z48-main", 1024, 220.0)),
          "Zone accepts a synthetic PCM handle");
    engine.setKeygroupRange(0, 0, 127);
    engine.setParamByKey("env1Attack", 0.0f);
    engine.setParamByKey("env1Decay", 0.0f);
    engine.setParamByKey("env1Sustain", 99.0f);
    engine.setParamByKey("env1Release", 0.0f);
    engine.setParamByKey("filter1Cutoff", 99.0f);
    engine.noteOn(60, 0.9f, 0.0f);
    check(engine.getActiveVoiceCount() == 1, "noteOn allocates one voice");
    bool active = false, finite = true;
    float peak = 0.0f;
    for (int b = 0; b < 4; ++b)
    {
        active = engine.renderBlock(left.data(), right.data(), 256) || active;
        for (int s = 0; s < 256; ++s)
        {
            finite = finite && std::isfinite(left[static_cast<std::size_t>(s)])
                            && std::isfinite(right[static_cast<std::size_t>(s)]);
            peak = std::max(peak, std::fabs(left[static_cast<std::size_t>(s)]));
        }
    }
    check(active && finite && peak > 0.001f, "PCM renders finite audible audio");
    engine.allNotesOff();
    check(engine.getActiveVoiceCount() == 0, "allNotesOff releases every voice");

    // Politica declarada: reloj a 96 kHz => 32 voces, selector bajo => 32.
    engine.setParamByKey("polyphony", 63.0f);
    engine.setParamByKey("resampleRate", 44100.0f);
    engine.prepare(44100.0, 256);
    check(engine.getMaxPolyphony() == 64, "44.1 kHz clock allows 64 voices");
    engine.setParamByKey("resampleRate", 96000.0f);
    engine.prepare(96000.0, 256);
    check(engine.getMaxPolyphony() == 32, "96 kHz clock caps effective polyphony at 32");
    engine.setParamByKey("resampleRate", 44100.0f);
    engine.setParamByKey("polyphony", 0.0f);
    engine.prepare(44100.0, 256);
    check(engine.getMaxPolyphony() == 32, "Low polyphony selector keeps 32 voices");

    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
