#include "RolandS7xxSoundEngine.h"

#include <cassert>
#include <cmath>
#include <vector>

using namespace abd::synth::roland_s7xx;

int main()
{
    RolandS7xxSoundEngine engine;
    engine.prepare(44100.0, 128);

    // 1. Canonical physical parameter aliases
    assert(engine.setParamByKey("cutoffHz", 1995.26f));
    float readHz = 0.0f;
    assert(engine.getParamByKey("cutoffHz", readHz));
    assert(std::abs(readHz - 1995.26f) < 120.0f);

    assert(engine.setParamByKey("p1.amp.t1Ms", 64.0f));
    float readMs = 0.0f;
    assert(engine.getParamByKey("p1.amp.t1Ms", readMs));
    assert(std::abs(readMs - 64.0f) < 6.0f);

    // 2. State JSON round-trip
    assert(engine.setParamByKey("analogFeel", 32.0f));
    const auto state = engine.serializeStateJson();
    RolandS7xxSoundEngine engine2;
    assert(engine2.deserializeStateJson(state));
    float af = 0.0f;
    assert(engine2.getParamByKey("analogFeel", af));
    assert(std::abs(af - 32.0f) < 0.1f);

    // 3. Render with synthetic wave in RomplerWavePool
    abd::rompler::RomplerWavePool pool;
    abd::rompler::WaveAsset wave;
    wave.bankId = "roland-s7xx-test";
    wave.waveId = "test_sine";
    wave.name = "Test Sine";
    wave.sampleRate = 44100.0;
    wave.rootKey = 60;
    wave.sampleDataL.resize(1024);
    for (int i = 0; i < 1024; ++i)
        wave.sampleDataL[static_cast<std::size_t>(i)] = std::sin(2.0f * 3.14159265f * static_cast<float>(i) / 64.0f);
    const auto h = pool.registerOrAcquire(std::move(wave));
    assert(h != abd::rompler::kInvalidWaveHandle);

    engine.attachWavePool(&pool);
    engine.setZoneRange(0, 0, 127, 60);
    SmtLayer layer;
    layer.wave = h;
    layer.velLow = 1;
    layer.velHigh = 127;
    assert(engine.setZoneSmtLayer(0, 0, layer));

    engine.noteOn(60, 0.9f);
    std::vector<float> outL(128, 0.0f), outR(128, 0.0f);
    assert(engine.renderBlock(outL.data(), outR.data(), 128));

    float peak = 0.0f;
    for (float s : outL) peak = std::max(peak, std::abs(s));
    assert(peak > 0.01f);

    return 0;
}
