#include "../Eos/EmuEosSoundEngine.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cmath>
#include <iostream>
#include <utility>
#include <string_view>
#include <vector>

namespace
{
int checks = 0;
int failures = 0;

void check(bool ok, std::string_view label)
{
    ++checks;
    if (!ok)
    {
        ++failures;
        std::cerr << "FAIL: " << label << '\n';
    }
}

std::vector<float> makeSineWave(int frames = 4096)
{
    std::vector<float> wave(static_cast<std::size_t>(frames));
    for (int i = 0; i < frames; ++i)
        wave[static_cast<std::size_t>(i)] = 0.25f * static_cast<float>(
            std::sin(2.0 * 3.141592653589793 * 220.0 * i / 44100.0));
    return wave;
}
} // namespace

int main()
{
    abd::rompler::RomplerWavePool pool;
    abd::rompler::WaveAsset asset;
    asset.waveId = "eos_test_sine";
    asset.name = "EOS test sine";
    asset.sampleRate = 44100.0;
    asset.rootKey = 60;
    asset.sampleDataL = makeSineWave();
    asset.loopStart = 128;
    asset.loopEnd = static_cast<int>(asset.sampleDataL.size()) - 1;
    const auto handle = pool.registerOrAcquire(std::move(asset));
    check(handle != abd::rompler::kInvalidWaveHandle, "addWave");

    abd::eos::EmuEosSoundEngine engine;
    check(std::string_view(engine.getEngineTypeId()) == "eos_synth", "eos typeId");
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);
    engine.reset();
    engine.loadFactoryPreset(0);

    check(engine.setSampleHandle(7, handle), "setSampleHandle");
    abd::eos::EmuEosSoundEngine::E5P1ZoneFields zone;
    zone.keyLow = 48;
    zone.keyHigh = 72;
    zone.velLow = 1;
    zone.velHigh = 127;
    zone.rootKey = 60;
    zone.sampleIndex = 7;
    zone.coarseTune = 0;
    zone.volumeDb = -3;
    zone.fineTuneCents = -4.5f;
    zone.pan50 = 12.0f;
    zone.loop = true;
    zone.loopStart = 128;
    zone.loopEnd = 4095;
    check(engine.applyE5P1Zone(0, zone), "applyE5P1Zone");
    check(engine.getZoneWaveHandle(0) == handle, "zone sample resolved");
    check(!engine.applyE5P1Zone(-1, zone), "invalid zone rejected");

    check(engine.setCord(1, 2, 8, 0.4f), "setCord");
    check(std::fabs(engine.getCordAmount(1) - 0.4f) < 1.0e-6f, "getCordAmount");
    check(engine.getCordAmount(999) == 0.0f, "invalid cord rejected");

    float value = 0.0f;
    check(engine.setParamByKey("filterCutoffHz", 6400.0f), "set filterCutoffHz");
    check(engine.getParamByKey("filterCutoffHz", value) && std::fabs(value - 6400.0f) < 0.01f,
          "get filterCutoffHz");
    check(engine.setParamByKey("ampA1Rate", 48.0f), "set ampA1Rate");
    check(engine.getParamByKey("ampA1Rate", value) && std::fabs(value - 48.0f) < 0.01f,
          "get ampA1Rate");
    check(!engine.setParamByKey("notAParam", 1.0f), "unknown param rejected");

    std::size_t controlCount = 0;
    check(engine.getControlInputDescriptors(controlCount) != nullptr && controlCount == 7,
          "control descriptors");
    std::array<float, 8> controls { 0.0f, 0.25f, -0.1f, 0.0f, 0.5f, 0.2f, -0.3f, 0.4f };
    engine.setControlInputs(controls.data(), controls.size());
    engine.clearControlInputs();

    engine.noteOn(60, 0.8f, 0.0f);
    check(engine.getActiveVoiceCount() == 1, "noteOn allocates a voice");
    engine.noteOn(100, 0.8f, 0.0f);
    check(engine.getActiveVoiceCount() == 1, "out-of-zone note ignored");

    std::array<float, 256> outL {};
    std::array<float, 256> outR {};
    check(engine.renderBlock(outL.data(), outR.data(), static_cast<int>(outL.size())), "renderBlock");
    bool nonSilent = false;
    for (std::size_t i = 0; i < outL.size(); ++i)
        if (std::fabs(outL[i]) > 1.0e-7f || std::fabs(outR[i]) > 1.0e-7f) nonSilent = true;
    check(nonSilent, "renderBlock produces audio");

    engine.noteOff(60);
    engine.setSustainPedal(false);
    engine.allNotesOff();
    check(engine.getActiveVoiceCount() == 0, "allNotesOff releases voices");

    engine.releaseActiveWaves();
    check(engine.getZoneWaveHandle(0) == abd::rompler::kInvalidWaveHandle, "releaseActiveWaves clears zones");

    std::cout << "EmuEosSoundEngineTests: " << checks << " checks, " << failures << " failures\n";
    return failures == 0 ? 0 : 1;
}
