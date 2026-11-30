/*
  AkaiS3KEngineTests.cpp — esqueleto del motor S3000XL.

  Sin ROM, sin ZIP, sin samples reales: el PCM es sintetico. Se comprueba la
  identidad del motor, el contrato de claves, el estado JSON, la geometria de
  keygroups/zonas, el `std::nullopt` de las curvas no medidas y un bloque finito.
*/
#include "SynthEngines/AkaiS3K/AkaiS3KCore.h"
#include "SynthEngines/AkaiS3K/AkaiS3KSoundEngine.h"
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
    wave.bankId = "s3k-test";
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
    using namespace abd::synth::akai_s3k;
    std::printf("=== ABDShared AkaiS3KEngine Tests ===\n");

    check(!kMeasuredHardware, "Contract declares no hardware measurement");
    bool allUnmeasured = true;
    for (int i = 0; i < curveCount(); ++i)
        allUnmeasured = allUnmeasured
            && !physicalValue(static_cast<CurveId>(i), 50).has_value();
    check(allUnmeasured, "Every unmeasured curve returns nullopt, never zero");
    check(std::isfinite(filterHz(70)) && filterHz(0) < filterHz(99),
          "Own filter law is finite and monotone");
    check(near(fineCents(0), -50.0f, 1e-5f) && near(fineCents(99), 50.0f, 1e-5f),
          "Own fine-tune law spans the declared cents domain");

    check(kDerivedFromExternalObservation && !kDerivedIsOwnMeasurement,
          "Derived laws declare external observation, never own measurement");
    const auto filterReading = derivedReading(DerivedId::FilterCornerHz, 70);
    check(filterReading.value.has_value() && !filterReading.measured
          && std::string(filterReading.tolerance).find("sin medicion propia") != std::string::npos,
          "Derived reading carries an explicit non-measured tolerance");
    check(derivedCount() > 20 && derivedFilterHz(0) < derivedFilterHz(70)
          && derivedFilterHz(70) < derivedFilterHz(99),
          "Derived filter law is populated and monotone");
    check(derivedEnvSeconds(0, 0, 0) < derivedEnvSeconds(0, 0, 99)
          && derivedLfoHz(0) < derivedLfoHz(99),
          "Derived envelope and LFO laws are monotone");
    check(fxPanelFromByte(204) == 205 && fxPanelFromByte(999) == 205
          && fxBusFromProgramSelector(3) == kFxBusRv3
          && fxBusFromKeygroupSelector(0) == -1
          && fxBusFromKeygroupSelector(2) == kFxBusFx1,
          "FX selector mapping is bounded and structure-only");

    AkaiS3KFilter2 filter2;
    filter2.prepare(44100.0);
    filter2.set(AkaiS3KFilter2::kModeLpLp, 1000.0f, 0.1f);
    float filtered = 1.0f;
    for (int i = 0; i < 64; ++i) filtered = filter2.process(filtered);
    check(std::isfinite(filtered) && filtered > 0.0f && filtered < 1.0f,
          "Filter 2 attenuates a constant input without instability");
    filter2.set(AkaiS3KFilter2::kModeBypass, 1000.0f, 0.1f);
    check(filter2.process(0.5f) == 0.5f, "Filter 2 bypass is transparent");

    abd::rompler::RomplerWavePool pool;
    AkaiS3KSoundEngine engine;
    engine.loadFactoryPreset(0);
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);

    check(std::string(engine.getEngineTypeId()) == "akai_s3k_synth", "typeId is akai_s3k_synth");
    check(std::string(engine.getEngineDisplayName()).find("S3000") != std::string::npos,
          "Display name identifies the S3000 family");
    check(engine.getDescriptor().supportsBankArchives, "Engine accepts bank archives");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 instances");
    check(!engine.supportsDrumMode(), "Sampler keeps chromatic mode");
    check(kGlobalParamCount == 43, "Contract exposes 43 global templates");
    check(kKeygroupCount == 99 && kZonesPerKeygroup == 4 && kMaxVoices == 32,
          "Hierarchy is 99 groups, 4 zones, 32 voices");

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
    check(allKeys, "All 43 contract keys round-trip");
    check(!engine.setParamByKey("no_such_parameter", 0.5f), "Unknown parameter is rejected");
    check(!engine.setParamByKey("filter1Cutoff", std::nanf("")), "NaN parameter is rejected");

    engine.setParamByKey("kg0.lowKey", 0.0f);
    engine.setParamByKey("kg0.highKey", 127.0f);
    engine.setParamByKey("kg0.z0.velLow", 0.0f);
    engine.setParamByKey("kg0.z0.velHigh", 127.0f);
    engine.setParamByKey("kg0.z0.rootKey", 60.0f);
    engine.setParamByKey("kg0.z0.start", 0.0f);
    engine.setParamByKey("kg0.z0.end", 1023.0f);
    engine.setParamByKey("kg0.z0.loopStart", 0.0f);
    engine.setParamByKey("kg0.z0.loopEnd", 1023.0f);
    float got = -1.0f;
    check(engine.getParamByKey("kg0.z0.loopEnd", got) && near(got, 1023.0f, 1e-6f),
          "Indexed zone keys round-trip");
    check(!engine.getParamByKey("kg99.z3.noField", got), "Unknown indexed key is rejected");
    engine.setParamByKey("kg0.z0.filterEnvDepth", 60.0f);
    engine.setParamByKey("kg0.z0.lfoToPitch", -12.0f);
    engine.setParamByKey("kg0.z0.lfoToFilter", 45.0f);
    check(engine.getParamByKey("kg0.z0.filterEnvDepth", got) && near(got, 60.0f, 1e-6f)
          && engine.getParamByKey("kg0.z0.lfoToPitch", got) && near(got, -12.0f, 1e-6f)
          && engine.getParamByKey("kg0.z0.lfoToFilter", got) && near(got, 45.0f, 1e-6f),
          "Zone modulation depths round-trip in the declared cents domains");

    engine.setParamByKey("fxSend", 0.6f);
    engine.setParamByKey("fxBus", 1);
    check(engine.getParamByKey("partReverbSend", got) && near(got, 0.6f, 1e-5f),
          "Program FX1 bus feeds the host reverb send");
    engine.setParamByKey("fxBus", 2);
    check(engine.getParamByKey("partChorusSend", got) && near(got, 0.6f, 1e-5f),
          "Program FX2 bus feeds the host chorus send");
    engine.setParamByKey("kg0.fxBus", 5);
    engine.setParamByKey("kg0.fxSend", 0.3f);
    check(engine.getParamByKey("partReverbSend", got) && near(got, 0.3f, 1e-5f),
          "Keygroup RV4 override folds into the host reverb send");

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
    outputGains(0, gl, gr);
    check(near(gl, 1.0f, 1e-6f) && near(gr, 1.0f, 1e-6f), "ALL output is dual");

    const std::string json = engine.serializeStateJson();
    check(json.find("\"engine\":\"akai_s3k_synth\"") != std::string::npos,
          "State JSON carries its own engine identity");
    check(engine.deserializeStateJson(json), "State JSON round-trips");
    check(!engine.deserializeStateJson("{\"version\":2}"), "Unknown state version is rejected");

    engine.loadFactoryPreset(0);
    check(engine.setKeygroupWaveHandle(0, 0, makeSine(pool, "s3k-main", 1024, 220.0)),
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

    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
