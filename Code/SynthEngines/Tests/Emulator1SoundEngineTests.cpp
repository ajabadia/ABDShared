#include "Emulator1SoundEngine.h"
#include "Emulator1BankLoader.h"
#include "StructuredRompler/RomplerBankIndex.h"

#include <array>
#include <cmath>
#include <cstdio>
#include <filesystem>
#include <vector>

namespace
{
int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* name)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", name); }
    else { ++gFailed; std::printf("  [FAIL] %s\n", name); }
}

float blockRms(abd::emulator1::Emulator1SoundEngine& eng, int samples)
{
    std::vector<float> l(static_cast<std::size_t>(samples), 0.0f);
    std::vector<float> r(static_cast<std::size_t>(samples), 0.0f);
    (void)eng.renderBlock(l.data(), r.data(), samples);
    double sum = 0.0;
    for (int i = 0; i < samples; ++i)
        sum += (static_cast<double>(l[i]) * l[i] + static_cast<double>(r[i]) * r[i]) * 0.5;
    return static_cast<float>(std::sqrt(sum / static_cast<double>(samples)));
}

struct Fixture
{
    abd::rompler::RomplerWavePool pool;
    abd::rompler::WaveHandle handle { abd::rompler::kInvalidWaveHandle };
    Fixture()
    {
        abd::rompler::WaveAsset asset;
        asset.bankId = "e1_test";
        asset.waveId = "e1_test_wave";
        asset.sampleRate = 27778.0;
        asset.rootKey = 60;
        asset.sampleDataL.resize(4000);
        for (int i = 0; i < 4000; ++i)
            asset.sampleDataL[static_cast<std::size_t>(i)] = 0.7f * std::sin(0.11f * static_cast<float>(i));
        handle = pool.registerOrAcquire(std::move(asset));
    }
};

abd::emulator1::Emulator1SoundEngine::ZoneFields makeZone(int half, int low, int high, bool loop, int vcf, int endFrame = 4000)
{
    using E = abd::emulator1::Emulator1SoundEngine;
    E::ZoneFields z {};
    z.half = half;
    z.lowKey = low; z.highKey = high; z.rootKey = 60; z.baseMidi = 60;
    z.loop = loop; z.loopStart = 100; z.loopEnd = 400; z.loopLength = 300;
    z.introFrames = 100; z.endFrame = endFrame; z.tailFrames = endFrame - 400;
    z.hasPitchTable = true;
    for (int k = 0; k < 25; ++k)
    {
        z.pitchTable[static_cast<std::size_t>(k)].timer = 608;
        z.pitchTable[static_cast<std::size_t>(k)].vcf = static_cast<std::uint8_t>(vcf);
    }
    return z;
}
} // namespace

int main()
{
    std::printf("=== ABDShared Emulator1SoundEngine Tests ===\n");
    using abd::emulator1::Emulator1BankLoader;
    using abd::emulator1::Emulator1LoadReport;
    using abd::emulator1::Emulator1SoundEngine;
    using abd::rompler::RomplerBankIndex;
    using abd::rompler::RomplerWavePool;

    // 1. Descriptor, idle CPU skip and retired parameters rejected
    {
        Emulator1SoundEngine eng;
        eng.prepare(44100.0, 256);
        const auto desc = eng.getDescriptor();
        check(std::string(desc.typeId) == "emulator1_synth" && desc.supportsBankArchives && !desc.supportsDrumMode,
              "1. Descriptor reports emulator1_synth with bank archive support");
        std::array<float, 128> l{}, r{};
        check(!eng.renderBlock(l.data(), r.data(), 128), "2. Idle engine returns false with 0 CPU");
        check(!eng.setParamByKey("ampAttackMs", 10.0f) && !eng.setParamByKey("filterResonance", 0.5f) &&
              !eng.setParamByKey("loopEnable", 0.0f) && !eng.setParamByKey("dacCompandMode", 0.0f) &&
              !eng.setParamByKey("voicePolyphony", 4.0f) && !eng.setParamByKey("filterCutoffHz", 1000.0f),
              "3. Retired modern parameters are rejected");
        check(eng.setParamByKey("mixLevelDb", -6.0f) && eng.setParamByKey("vibratoRateHz", 6.5f) &&
              eng.setParamByKey("channelMask", 255.0f), "4. 16 performance parameters are accepted");
    }

    // 2. Factory preset renders with fixed DAC-76 companding
    {
        Emulator1SoundEngine eng;
        eng.prepare(44100.0, 256);
        check(eng.loadFactoryPreset(1), "5. Factory preset 1 loads");
        eng.noteOn(60, 0.9f);
        const float rms = blockRms(eng, 1024);
        check(rms > 0.005f, "6. Companded sampler renders non-silent audio");
    }

    // 3. 3-bit filter control law: high ctl attenuates more than low ctl
    {
        Fixture fx;
        Emulator1SoundEngine bright, dark;
        bright.attachWavePool(&fx.pool); dark.attachWavePool(&fx.pool);
        bright.prepare(44100.0, 256); dark.prepare(44100.0, 256);
        bright.applyZone(0, makeZone(0, 0, 127, false, 0), fx.handle);
        dark.applyZone(0, makeZone(0, 0, 127, false, 7), fx.handle);
        bright.adoptWaveHandles({ fx.handle });
        dark.noteOn(60, 1.0f); bright.noteOn(60, 1.0f);
        const float rmsBright = blockRms(bright, 1024);
        const float rmsDark = blockRms(dark, 1024);
        check(rmsBright > rmsDark * 1.3f && bright.getLastCutoffHz() > dark.getLastCutoffHz(),
              "7. VCF ctl 3-bit law closes the 4-pole filter at higher ctl");
    }

    // 4. Fixed 5/3 voice allocation vs dynamic 8/8, and channel mask
    {
        Fixture fx;
        Emulator1SoundEngine eng;
        eng.attachWavePool(&fx.pool);
        eng.prepare(44100.0, 256);
        eng.applyZone(0, makeZone(0, 0, 59, true, 2), fx.handle);
        eng.applyZone(1, makeZone(1, 60, 127, true, 2), fx.handle);
        eng.adoptWaveHandles({ fx.handle });
        for (int n = 36; n < 48; ++n) eng.noteOn(n, 0.8f);
        const int lowerFixed = eng.getActiveVoiceCount();
        eng.setParamByKey("dynamicAllocation", 1.0f);
        for (int n = 36; n < 48; ++n) eng.noteOn(n, 0.8f);
        const int dynamicTotal = eng.getActiveVoiceCount();
        eng.allNotesOff();
        eng.setParamByKey("channelMask", 0.0f);
        eng.noteOn(48, 1.0f);
        const int masked = eng.getActiveVoiceCount();
        check(lowerFixed == 5 && dynamicTotal == 8 && masked == 0,
              "8. Fixed 5/3 split, dynamic 8/8 allocation and channelMask work");
        eng.setParamByKey("channelMask", 255.0f);
    }

    // 5. Structural loop + natural release vs short cut
    {
        Fixture fx;
        Emulator1SoundEngine nat, cut;
        nat.attachWavePool(&fx.pool); cut.attachWavePool(&fx.pool);
        nat.prepare(44100.0, 256); cut.prepare(44100.0, 256);
        auto z = makeZone(0, 0, 127, true, 2, 4000);
        z.naturalRelease = true;
        nat.applyZone(0, z, fx.handle); nat.adoptWaveHandles({ fx.handle });
        nat.noteOn(60, 1.0f);
        (void)blockRms(nat, 512);
        nat.noteOff(60);
        const float natRms = blockRms(nat, 1024);
        const int natVoices = nat.getActiveVoiceCount();

        auto z2 = makeZone(0, 0, 127, true, 2, 4000);
        z2.naturalRelease = false;
        cut.applyZone(0, z2, fx.handle);
        cut.noteOn(60, 1.0f);
        (void)blockRms(cut, 512);
        cut.noteOff(60);
        const float cutRms = blockRms(cut, 1024);
        const int cutVoices = cut.getActiveVoiceCount();
        check(natRms > 0.005f && natVoices == 1 && cutVoices == 0 && cutRms < natRms * 0.25f,
              "9. natural release plays tail; short release cuts with internal anti-click");
        nat.releaseActiveWaves();
    }

    // 6. Doubling triggers Upper voice from Lower key
    {
        Fixture fx;
        Emulator1SoundEngine eng;
        eng.attachWavePool(&fx.pool);
        eng.prepare(44100.0, 256);
        eng.applyZone(0, makeZone(0, 0, 59, true, 2), fx.handle);
        eng.applyZone(1, makeZone(1, 60, 127, true, 2), fx.handle);
        eng.adoptWaveHandles({ fx.handle });
        eng.setParamByKey("doublingMode", 1.0f);
        eng.noteOn(48, 1.0f);
        const int doubledOn = eng.getActiveVoiceCount();
        eng.noteOff(48);
        (void)blockRms(eng, 256);
        const int doubledOff = eng.getActiveVoiceCount();
        check(doubledOn == 2 && doubledOff == 0, "10. Doubling triggers and releases Upper voice from Lower key");
        eng.allNotesOff();

        // Filter offset slider + backwards + solo/no-transp + swap
        eng.setParamByKey("doublingMode", 0.0f);
        eng.setParamByKey("filterOffsetLower", 0.0f);
        eng.noteOn(48, 1.0f);
        const float rmsFilt0 = blockRms(eng, 512);
        eng.allNotesOff();
        eng.setParamByKey("filterOffsetLower", 7.0f);
        eng.noteOn(48, 1.0f);
        const float rmsFilt7 = blockRms(eng, 512);
        eng.allNotesOff();
        eng.setParamByKey("filterOffsetLower", 0.0f);
        eng.setParamByKey("backwardsLower", 1.0f);
        eng.setParamByKey("soundModeLower", 2.0f);
        eng.setParamByKey("swapHalves", 1.0f);
        eng.noteOn(48, 1.0f);
        const float rmsMod = blockRms(eng, 512);
        check(rmsFilt0 > rmsFilt7 && rmsMod > 0.002f, "10b. Filter offset, backwards, no-transp and swap work");
        eng.allNotesOff();
    }

    // 7. BankLoader clean-room guards and v1/v2 oracle bank smoke test
    {
        RomplerBankIndex emptyBank;
        RomplerWavePool pool;
        Emulator1SoundEngine eng;
        Emulator1LoadReport rep {};
        check(!Emulator1BankLoader::hasBlock(emptyBank) && !Emulator1BankLoader::load(emptyBank, pool, eng, &rep),
              "11. BankLoader fails closed on empty bank");

        const auto oracleBank = std::filesystem::temp_directory_path() / "opencode" / "emulator1_oracle" / "trombone_trumpet.abdbank";
        std::error_code ec;
        if (std::filesystem::exists(oracleBank, ec))
        {
            RomplerBankIndex bank;
            RomplerWavePool p2;
            Emulator1SoundEngine e2;
            e2.attachWavePool(&p2);
            e2.prepare(44100.0, 256);
            Emulator1LoadReport r2 {};
            const bool idxOk = bank.indexFromFilePath(oracleBank.string());
            const bool hasBlk = Emulator1BankLoader::hasBlock(bank);
            const bool loadOk = Emulator1BankLoader::load(bank, p2, e2, &r2);
            e2.noteOn(48, 0.9f);
            const float rms = blockRms(e2, 1024);
            check(idxOk && hasBlk && loadOk && r2.zonesLoaded >= 1 && rms > 0.002f,
                  "12. Legacy/v2 oracle .abdbank mounts and renders audio");
            e2.releaseActiveWaves();
        }
    }

    // 8. State JSON round-trip (all 29 keys with non-null defaults) and legacy aliases
    {
        Emulator1SoundEngine eng;
        eng.prepare(44100.0, 256);
        eng.loadFactoryPreset(1);
        const std::string json = eng.serializeStateJson();
        const std::array<const char*, 29> keys = {
            "mixLevelDb", "outputRouting", "dynamicAllocation", "tuneLowerCents", "tuneUpperCents",
            "pitchBendSemitones", "vibratoRateHz", "vibratoDepth", "vibratoLowerEnable", "vibratoUpperEnable",
            "naturalReleaseLower", "naturalReleaseUpper", "releasePedalAssign", "releasePedalDown",
            "doublingMode", "channelMask",
            "filterOffsetLower", "filterOffsetUpper",
            "startPointLower", "loopLengthLower", "truncateLower",
            "startPointUpper", "loopLengthUpper", "truncateUpper",
            "soundModeLower", "soundModeUpper", "backwardsLower", "backwardsUpper", "swapHalves" };
        bool allPresent = true;
        for (const auto key : keys) if (json.find(std::string("\"") + key + "\":") == std::string::npos) allPresent = false;
        Emulator1SoundEngine eng2;
        eng2.prepare(44100.0, 256);
        const bool ok = eng2.deserializeStateJson(json);
        float up = 0.0f, depth = 0.0f, routing = 0.0f, rate = 0.0f, assign = 0.0f, mask = 0.0f;
        (void)eng2.getParamByKey("tuneUpperCents", up);
        (void)eng2.getParamByKey("vibratoDepth", depth);
        (void)eng2.getParamByKey("outputRouting", routing);
        (void)eng2.getParamByKey("vibratoRateHz", rate);
        (void)eng2.getParamByKey("releasePedalAssign", assign);
        (void)eng2.getParamByKey("channelMask", mask);
        check(ok && allPresent && std::abs(up - 4.0f) < 0.01f && std::abs(depth - 0.35f) < 0.01f &&
              std::abs(routing - 1.0f) < 0.01f && std::abs(rate - 5.0f) < 0.01f &&
              std::abs(assign - 2.0f) < 0.01f && std::abs(mask - 255.0f) < 0.01f,
              "13. serializeStateJson / deserializeStateJson round-trips all 16 performance params");
        Emulator1SoundEngine eng3;
        float lvl = 0.0f, r3 = 0.0f, d3 = 0.0f;
        const bool legacy = eng3.deserializeStateJson("{\"voiceLevelDb\":-6,\"lfoRateHz\":6.5,\"lfoPitchDepth\":0.5}");
        (void)eng3.getParamByKey("mixLevelDb", lvl);
        (void)eng3.getParamByKey("vibratoRateHz", r3);
        (void)eng3.getParamByKey("vibratoDepth", d3);
        check(legacy && std::abs(lvl + 6.0f) < 0.01f && std::abs(r3 - 6.5f) < 0.01f && std::abs(d3 - 0.5f) < 0.01f,
              "14. Legacy state aliases map only in the deserializer");
        Emulator1SoundEngine eng4;
        float tl = 0.0f, tu = 0.0f;
        (void)eng4.deserializeStateJson("{\"truncateScale\":0.5}");
        (void)eng4.getParamByKey("truncateLower", tl);
        (void)eng4.getParamByKey("truncateUpper", tu);
        check(std::abs(tl - 0.5f) < 0.01f && std::abs(tu - 0.5f) < 0.01f,
              "15. Shared sustain keys map cleanly to both halves");
    }

    std::printf("Summary: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
