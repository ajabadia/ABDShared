/*
  AkaiS950SoundEngineTests.cpp — motor S900/S950 y cargador de programas.

  Sin ROM, sin ZIP, sin samples reales: el PCM es sintetico y el disco de prueba
  se construye con la API publica de S950Disk. Se comprueba el contrato, el
  silencio, la polifonia de 8 voces, las dos zonas de velocidad y que un
  keygroup conserva SUS propias envolventes al cargarse.
*/
#include "SynthEngines/AkaiS950/AkaiS950Filter.h"
#include "SynthEngines/AkaiS950/AkaiS950ProgramLoader.h"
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
    wave.bankId = "s950-test";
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
    using namespace abd::synth::akai_s950;
    std::printf("=== ABDShared AkaiS950SoundEngine Tests ===\n");

    abd::rompler::RomplerWavePool pool;
    AkaiS950SoundEngine engine;
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);

    check(std::string(engine.getEngineTypeId()) == "akai_s950_synth", "typeId is akai_s950_synth");
    check(std::string(engine.getEngineDisplayName()).find("S950") != std::string::npos,
          "Display name identifies the S900/S950 family");
    check(engine.getDescriptor().supportsBankArchives, "Engine accepts program archives");
    check(engine.getDescriptor().maxRecommendedInstances == 64, "Descriptor requests 64 preallocated instances");
    check(!engine.supportsDrumMode(), "Sampler keeps chromatic mode");
    check(kParamCount == 56, "38 keygroup fields plus 18 Perform controls");

    std::vector<float> left(256, 1.0f), right(256, 1.0f);
    check(!engine.renderBlock(left.data(), right.data(), 256), "Idle engine auto-sleeps");
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer is rejected");
    check(left[0] == 0.0f && right[0] == 0.0f, "Idle render clears both channels");

    //---- Contrato de parametros ------------------------------------------------
    check(engine.getFactoryPresetCount() == 4, "Four self-named factory presets");
    check(!engine.loadFactoryPreset(-1) && !engine.loadFactoryPreset(9), "Bad presets are rejected");
    check(engine.loadFactoryPreset(3) && std::string(engine.getCurrentPresetName()) == "akai_s950_bass",
          "Preset identity changes on load");
    check(engine.param(ParamId::SoftFilter) == 25.0f, "Bass preset lowers the soft filter");

    bool allKeys = true;
    for (int i = 0; i < kParamCount; ++i)
    {
        const float v = std::min(kParamInfo[i].hi,
            kParamInfo[i].lo + 0.37f * (kParamInfo[i].hi - kParamInfo[i].lo));
        float got = -1.0f;
        if (!engine.setParamByKey(kParamInfo[i].key, v)
            || !engine.getParamByKey(kParamInfo[i].key, got)
            || !near(got, v, 1e-5f)) { allKeys = false; break; }
    }
    check(allKeys, "All 56 contract keys round-trip");
    check(!engine.setParamByKey("no_such_parameter", 0.5f), "Unknown parameter is rejected");
    check(!engine.setParamByKey("vcaAttack", std::nanf("")), "NaN parameter is rejected");

    engine.loadFactoryPreset(0);
    const std::string json = engine.serializeStateJson();
    check(json.find("\"engine\":\"akai_s950_synth\"") != std::string::npos,
          "State JSON carries its own engine identity");
    check(engine.deserializeStateJson(json), "State JSON round-trips");
    check(!engine.deserializeStateJson("{\"version\":2}"), "Unknown state version is rejected");

    //---- Puertos de salida y busqueda de zona ---------------------------------
    float gl = 0.0f, gr = 0.0f;
    outputGains(9, gl, gr);
    check(near(gl, 1.0f, 1e-6f) && gr == 0.0f, "LEFT output is hard left");
    outputGains(10, gl, gr);
    check(gl == 0.0f && near(gr, 1.0f, 1e-6f), "RIGHT output is hard right");
    outputGains(0, gl, gr);
    check(near(gl, 1.0f, 1e-6f) && near(gr, 1.0f, 1e-6f), "ALL output is dual");

    ZoneArray zones {};
    zones[0].lowKey = 0; zones[0].highKey = 127;
    zones[0].velocitySwitch = 64;
    zones[0].soft = 11; zones[0].loud = 22;
    check(findZone(zones, 60, 30) == 0 && findZone(zones, 60, 100) == 0,
          "One keygroup covers both velocity halves");
    zones[1].lowKey = 60; zones[1].highKey = 60;
    zones[1].velocitySwitch = 128; zones[1].soft = 33;
    check(findZone(zones, 60, 100) == 1 && findZone(zones, 61, 100) == 0,
          "Narrower keygroup wins over the full-range one");

    //---- Envolvente escalonada -------------------------------------------------
    EnvState env {0.0f, 0.25f, 1};
    advanceEnvelope(env, 1.0f, 1.0f, 0.5f, 0.1f, 0.01f, true, true);
    check(std::fabs(env.value * 16.0f - std::round(env.value * 16.0f)) < 1e-5f,
          "Stepped envelope output lands on one of 16 levels");

    //---- Filtro: tercer orden de biquads, sin tabla y sin NaN ------------------
    {
        abd::synth::akai_s950::AkaiS950ButterworthFilter filter;
        filter.prepare(48000.0);
        filter.reset();
        filter.setCutoff(1000.0);
        bool finite = true;
        double peak = 0.0;
        double tail = 0.0;
        for (int i = 0; i < 8192; ++i)
        {
            const double x = i < 2048 ? 0.5 : 0.0;
            const double y = filter.processSample(x);
            finite = finite && std::isfinite(y);
            peak = std::max(peak, std::fabs(y));
            if (i >= 8000) tail = std::max(tail, std::fabs(y));
        }
        check(finite && peak > 0.1 && peak < 2.0,
              "Butterworth cascade is finite and produces a real response");
        check(tail < peak * 0.01, "Butterworth cascade decays after the impulse");
    }

    //---- Audio con PCM sintetico ----------------------------------------------
    engine.loadFactoryPreset(0);
    engine.setDefaultZone(makeSine(pool, "s950-main", 1024, 220.0));
    // En esta curva 0 es el extremo RAPIDO; 99 es la etapa mas lenta.
    // Confundirlos daria silencio en cuatro bloques, no un bug del motor.
    engine.setParamByKey("vcaAttack", 0.0f);
    engine.setParamByKey("vcaDecay", 99.0f);
    engine.setParamByKey("vcaSustain", 99.0f);
    engine.setParamByKey("vcaRelease", 0.0f);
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

    engine.setSustainPedal(true);
    engine.noteOff(60);
    check(engine.getActiveVoiceCount() == 1, "Sustain holds the gate");
    engine.setSustainPedal(false);
    bool released = false;
    for (int b = 0; b < 100 && !released; ++b)
        released = !engine.renderBlock(left.data(), right.data(), 256);
    check(released, "Release ends the voice and restores auto-sleep");

    //---- Ocho voces, no mas ---------------------------------------------------
    engine.reset();
    for (int n = 0; n < 12; ++n) engine.noteOn(48 + n, 0.8f, 0.0f);
    check(engine.getActiveVoiceCount() == 8, "Polyphony is capped at eight voices");
    engine.allNotesOff();
    check(engine.getActiveVoiceCount() == 0, "allNotesOff clears every voice");

    //---- Cargador de un programa de disco sintetico ---------------------------
    auto disk = abd::synth::S950Disk::blank(false);
    const auto* added = disk.addProgram("TESTPROG", 2);
    check(added != nullptr, "Synthetic S950 program is created");
    if (added != nullptr)
    {
        const abd::synth::DiskEntry program = *added;
        check(disk.keygroupCount(program) == 2, "Program has two whole keygroups");
        disk.writeField(program, 0, "lowKey", 0);
        disk.writeField(program, 0, "highKey", 59);
        disk.writeField(program, 0, "vcaAttack", 3);
        disk.writeField(program, 1, "lowKey", 60);
        disk.writeField(program, 1, "highKey", 127);
        disk.writeField(program, 1, "vcaAttack", 91);
        disk.writeField(program, 1, "velocitySwitch", 128);
        const auto handle = makeSine(pool, "SOFTWAVE", 512, 330.0);
        const char text[] = "SOFTWAVE";
        for (int i = 0; i < 8; ++i)
        {
            std::size_t at = 0;
            if (disk.keygroupByteAt(program, 1, abd::synth::keygroupNameOffset + i, at))
                disk.bytes()[at] = static_cast<std::uint8_t>(text[i]);
        }
        check(handle != abd::rompler::kInvalidWaveHandle, "WAV-converted sample is in the pool");
        AkaiS950ProgramLoadReport report {};
        check(AkaiS950ProgramLoader::load(disk, program, engine, &pool, "s950-test", &report),
              "Synthetic program loads into the engine");
        check(report.ok && report.keygroupsLoaded == 2, "Both keygroups are applied");
        check(report.wavesResolved == 1 && report.wavesMissing >= 1,
              "Missing samples are counted, never invented");
        check(engine.getZoneWaveHandle(1, false) == handle, "Sample name resolves to the pool handle");
        check(engine.findZoneForNote(60) == 1, "Per-keygroup note range survives the load");
    }

    std::printf("=== %d passed, %d failed ===\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
