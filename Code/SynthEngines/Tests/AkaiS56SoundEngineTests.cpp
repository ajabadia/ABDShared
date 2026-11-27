/*
  AkaiS56SoundEngineTests.cpp — Fase 1 del port S5000/S6000.

  Comprueba identidad, contrato de 46 parametros, curvas centralizadas, zonas,
  bucle con guarda, envolventes, LFO sync, sustain y silencio. No lee la ROM.
*/
#include "SynthEngines/AkaiS56/AkaiS56SoundEngine.h"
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

abd::rompler::WaveHandle makeSine(abd::rompler::RomplerWavePool& pool, int frames, double hz)
{
    abd::rompler::WaveAsset wave;
    wave.bankId = "akai-s56-test";
    wave.waveId = "sine-" + std::to_string(frames);
    wave.name = "Test Sine " + std::to_string(frames);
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
    using namespace abd::synth::akai_s56;
    std::printf("=== ABDShared AkaiS56SoundEngine Unit Tests ===\n");

    abd::rompler::RomplerWavePool pool;
    AkaiS56SoundEngine engine;
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);

    check(std::string(engine.getEngineTypeId()) == "akai_s56_synth", "typeId is akai_s56_synth");
    check(std::string(engine.getEngineDisplayName()).find("Akai") != std::string::npos,
          "Display name identifies the Akai sampler");
    check(engine.getDescriptor().supportsBankArchives, "Engine accepts .abdbank PCM archives");
    check(!engine.supportsDrumMode(), "Sampler keeps chromatic mode");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");
    check(kParamCount == 46, "Contract has 46 parameters in one table");

    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(!engine.renderBlock(left.data(), right.data(), 256), "Idle engine auto-sleeps");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");
    check(left[0] == 0.0f && right[0] == 0.0f, "Idle render clears both channels");

    //---- Presets y contrato -----------------------------------------------------
    check(engine.getFactoryPresetCount() == 4, "Four self-named factory presets");
    check(std::string(engine.getFactoryPresetName(0)) == "akai_s56_init", "Preset 0 is akai_s56_init");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(9), "Out-of-range presets are rejected");
    check(engine.loadFactoryPreset(3) && std::string(engine.getCurrentPresetName()) == "akai_s56_bass",
          "Loading a preset changes the identity");
    check(engine.param(ParamId::CutoffFreq) == 30.0f, "Bass preset lowers cutoff");

    bool allRoundTrip = true;
    for (int i = 0; i < kParamCount; ++i)
    {
        const float v = std::min(kParamInfo[i].hi, kParamInfo[i].lo + 0.37f * (kParamInfo[i].hi - kParamInfo[i].lo));
        if (!engine.setParamByKey(kParamInfo[i].key, v)) { allRoundTrip = false; break; }
        float got = -1.0f;
        if (!engine.getParamByKey(kParamInfo[i].key, got) || !near(got, v, 1e-5f)) { allRoundTrip = false; break; }
    }
    check(allRoundTrip, "All 46 contract keys round-trip through set/get");
    check(!engine.setParamByKey("no_such_parameter", 0.5f), "Unknown parameter is rejected");
    check(!engine.setParamByKey("cutoffFreq", std::nanf("")), "NaN parameter is rejected");
    check(engine.setParamByKey("cutoffFreq", 500.0f)
          && near(engine.param(ParamId::CutoffFreq), 100.0f, 1e-6f), "Parameter is clamped to contract range");

    engine.loadFactoryPreset(0);
    float hz = 0.0f;
    (void)engine.getParamByKey("cutoffHz", hz);
    const float expectedHz = readNormalized(CurveId::CutoffHz, 0.70f).value.value_or(0.0f);
    check(near(hz, expectedHz, 1e-5f), "cutoffHz uses the centralized derived curve");
    check(envTime(0.0f) < envTime(0.5f) && envTime(0.5f) < envTime(1.0f),
          "Envelope time curve is strictly increasing");
    const float beatHz = lfoRateHz(0.5f, 120.0, true);
    check(near(beatHz / 2.0f, std::round(beatHz / 2.0f), 1e-6f), "Sync quantizes LFO to the beat");

    //---- Zonas y PCM ------------------------------------------------------------
    const auto handle = makeSine(pool, 1024, 220.0);
    check(handle != abd::rompler::kInvalidWaveHandle, "Synthetic PCM wave is registered");
    engine.setDefaultZone(handle);
    check(engine.getZoneWaveHandle(0, false) == handle, "Default zone holds the primary wave");
    check(engine.getZoneWaveHandle(1, false) == abd::rompler::kInvalidWaveHandle, "Unconfigured zones stay empty");
    engine.setZoneRange(1, 60, 72, 72);
    engine.setZoneWaveHandle(1, false, handle);
    check(engine.getZoneWaveHandle(1, false) == handle, "Keygroup 1 accepts a wave");
    engine.setZoneShape(1, 12.5f, 64, 900, 1);
    engine.setZoneRange(1, 60, 72, 72);

    engine.setParamByKey("ampAttack", 1.0f);
    engine.setParamByKey("ampDecay", 1.0f);
    engine.setParamByKey("ampRelease", 1.0f);
    engine.setParamByKey("filtRelease", 1.0f);
    engine.setParamByKey("auxRelease", 1.0f);
    engine.noteOn(60, 0.9f, 0.0f);
    check(engine.getActiveVoiceCount() == 1, "noteOn allocates one voice");

    bool active = false;
    bool finite = true;
    float peak = 0.0f;
    for (int block = 0; block < 4; ++block)
    {
        active = engine.renderBlock(left.data(), right.data(), 256) || active;
        for (int s = 0; s < 256; ++s)
        {
            finite = finite && std::isfinite(left[static_cast<std::size_t>(s)])
                            && std::isfinite(right[static_cast<std::size_t>(s)]);
            peak = std::max(peak, std::fabs(left[static_cast<std::size_t>(s)]));
        }
    }
    check(active && finite && peak > 0.001f, "PCM playback renders finite audible audio");

    engine.setSustainPedal(true);
    engine.noteOff(60);
    check(engine.getActiveVoiceCount() == 1, "Sustain pedal holds the gate after noteOff");
    engine.setSustainPedal(false);
    bool released = false;
    for (int block = 0; block < 80 && !released; ++block)
        released = !engine.renderBlock(left.data(), right.data(), 256);
    check(released, "Release stage ends the voice and restores auto-sleep");

    //---- Zona específica y one-shot --------------------------------------------
    const auto oneShotHandle = makeSine(pool, 512, 220.0);
    engine.setZoneRange(2, 80, 80, 80);
    engine.setZoneWaveHandle(2, false, oneShotHandle);
    engine.setZoneShape(2, 0.0f, 0, 511, 0);
    engine.noteOn(80, 0.8f, 0.0f);
    bool oneShotEnded = false;
    for (int block = 0; block < 12 && !oneShotEnded; ++block)
        oneShotEnded = !engine.renderBlock(left.data(), right.data(), 256);
    bool tailSilent = true;
    if (oneShotEnded)
    {
        (void)engine.renderBlock(left.data(), right.data(), 256);
        for (int s = 0; s < 256; ++s)
            tailSilent = tailSilent && left[static_cast<std::size_t>(s)] == 0.0f
                                    && right[static_cast<std::size_t>(s)] == 0.0f;
    }
    check(oneShotEnded, "One-shot stops at PCM end and narrow zone wins over default");
    check(tailSilent, "One-shot tail is exact silence");

    for (int note = 0; note < 100; ++note)
        engine.noteOn(note % 128, 0.5f, 0.0f);
    check(engine.getActiveVoiceCount() <= AkaiS56SoundEngine::kMaxVoices,
          "Voice pool never exceeds 64 preallocated voices");
    engine.allNotesOff();
    check(engine.getActiveVoiceCount() == 0, "allNotesOff frees the pool");

    //---- Estado y modulacion ----------------------------------------------------
    engine.setParamByKey("cutoffFreq", 42.0f);
    engine.setParamByKey("level", 0.8f);
    engine.setParamByKey("pan", -0.25f);
    const std::string json = engine.serializeStateJson();
    check(json.find("\"cutoffFreq\":42") != std::string::npos, "JSON contains the contract key");
    engine.loadFactoryPreset(0);
    check(engine.deserializeStateJson(json), "JSON state is accepted");
    float restored = -1.0f;
    (void)engine.getParamByKey("cutoffFreq", restored);
    check(near(restored, 42.0f, 1e-5f), "JSON restores parameter values");
    check(!engine.deserializeStateJson("{\"version\":99}"), "Unknown JSON version is rejected");

    std::size_t controlCount = 0;
    const auto* controls = engine.getControlInputDescriptors(controlCount);
    check(controls != nullptr && controlCount == 8, "Eight semantic control inputs are published");
    const float values[8] = { 0.1f, -0.1f, 0.2f, 0.0f, 0.3f, 0.0f, 0.0f, 0.0f };
    engine.setControlInputs(values, 8);
    engine.noteOn(60, 0.7f, 0.0f);
    check(engine.renderBlock(left.data(), right.data(), 256), "Modulated block still renders");
    engine.clearControlInputs();
    engine.allNotesOff();

    //---- Guarda de bucle y envolventes -----------------------------------------
    const auto& waveAsset = *pool.get(handle);
    check(loopEndFrames(waveAsset, 1023) == 1008, "Loop end is clamped 15 frames before EOF");
    const auto shortHandle = makeSine(pool, 16, 220.0);
    check(loopEndFrames(*pool.get(shortHandle), 15) == -1, "Too-short sample disables looping");

    EnvState env { 1.0f, 0.0f, 3 };
    advanceEnvelope(env, 0.01f, 0.01f, 0.5f, 0.01f, 0.01f, false);
    check(env.stage == 4 && env.value < 1.0f, "Releasing an envelope enters the release stage");
    for (int i = 0; i < 100; ++i)
        advanceEnvelope(env, 0.01f, 0.01f, 0.5f, 0.01f, 0.01f, false);
    check(env.stage == 0 && env.value == 0.0f, "Envelope finishes at exact silence");

    engine.reset();
    check(engine.getActiveVoiceCount() == 0, "reset() leaves the engine silent");

    std::printf("Result: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
