#include "SynthEngines/Mc303/Mc303SoundEngine.h"
#include "Testing/RtAllocationGuard.h"
#include "EngineProbe.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdio>
#include <string>
#include <vector>

ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()

namespace
{
int gPassed = 0;
int gFailed = 0;

void check(bool cond, const char* msg)
{
    if (cond) { ++gPassed; std::printf("  [PASS] %s\n", msg); }
    else      { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

using abd::synth::MidiEvent;
using abd::synth::mc303::Mc303SoundEngine;
using abd::testsupport::allFinite;
using abd::testsupport::allZero;
using abd::testsupport::blockPeak;
} // namespace

int main()
{
    std::printf("=== ABDShared Mc303SoundEngine Unit Tests ===\n");
    Mc303SoundEngine engine;

    // 1. Identity & descriptor
    check(std::string(engine.getEngineTypeId()) == "mc303_synth", "Engine typeId is mc303_synth");
    check(std::string(engine.getEngineDisplayName()) == "ABDRMC-303", "Display name is ABDRMC-303");
    check(engine.supportsDrumMode(), "Supports Drum Mode");
    check(engine.getFactoryPresetCount() == 8, "Has 8 VA fallback presets");

    // 2. Prepare, idle early-out & post-idle determinism
    engine.prepare(44100.0, 256);
    engine.reset();
    std::vector<float> left(256, 0.0f), right(256, 0.0f);
    check(!engine.renderBlock(nullptr, right.data(), 256), "Null output buffer rejected");
    check(abd::testsupport::idleBlockWritesExactSilence(engine, 256), "Idle early-out returns false and zeroes buffers");
    engine.loadFactoryPreset(6);
    engine.reset();
    check(abd::testsupport::noteAfterIdleMatchesReset(engine, 44100.0, 6, 36, 0.85f, 256),
          "Post-idle note matches clean reset sample-for-sample");

    // 3. All 8 VA fallback presets produce finite audible audio
    bool allPresetsOk = true;
    for (int p = 0; p < engine.getFactoryPresetCount(); ++p)
    {
        engine.reset();
        engine.loadFactoryPreset(p);
        engine.noteOn(p >= 6 ? 36 : 60, 0.9f, 0.0f);
        const bool active = engine.renderBlock(left.data(), right.data(), 256);
        if (!active || blockPeak(left) <= 1e-4f || !allFinite(left) || !allFinite(right))
            allPresetsOk = false;
    }
    check(allPresetsOk, "All 8 VA fallback presets render finite audible audio");

    // 4. setParamByKey / getParamByKey + dynamic drum.<note>.<field>
    engine.loadFactoryPreset(0);
    float readVal = 0.0f;
    check(engine.setParamByKey("tvf.cutoff", 2400.0f) && engine.getParamByKey("tvf.cutoff", readVal) && std::fabs(readVal - 2400.0f) < 0.1f,
          "tvf.cutoff set/get roundtrip");
    check(engine.setParamByKey("drum.36.pitch", -7.0f) && engine.getParamByKey("drum.36.pitch", readVal) && std::fabs(readVal + 7.0f) < 0.01f,
          "Dynamic drum.36.pitch set/get roundtrip");

    // 5. Host modulation contract (pan_offset & masterTune)
    check(abd::testsupport::panOffsetHardPans(engine, 60, 0.85f, 256), "pan_offset +1 hard-pans right");
    check(abd::testsupport::transportTuningDelta(engine, 60, 0.85f, 256) > 0.01f, "masterTune +12st shifts pitch");

    // 6. 28-voice polyphony + voice stealing
    engine.reset();
    engine.loadFactoryPreset(0);
    for (int n = 36; n < 72; ++n) // 36 notes > 28 voices
        engine.noteOn(n, 0.8f, 0.0f);
    check(engine.getActiveVoiceCount() == 28, "Voice count capped at 28 with stealing");
    check(engine.renderBlock(left.data(), right.data(), 256) && allFinite(left) && allFinite(right),
          "36-note voice stealing renders finite audio");

    // 7. Drum muteGroup choke (open HH 46 choked by closed HH 42)
    engine.reset();
    engine.loadFactoryPreset(6);
    engine.noteOn(46, 0.9f, 0.0f);
    (void)engine.renderBlock(left.data(), right.data(), 256);
    engine.noteOn(42, 0.9f, 0.0f);
    for (int b = 0; b < 4; ++b)
        (void)engine.renderBlock(left.data(), right.data(), 256);
    check(engine.getActiveVoiceCount() == 1, "Drum muteGroup 1 chokes open hi-hat cleanly");

    // 8. Sample-accurate MIDI & NRPN + CC 121 reset
    engine.reset();
    engine.loadFactoryPreset(0);
    const std::array<MidiEvent, 5> midiEvents {{
        MidiEvent::controller(1, 99, 1, 0),
        MidiEvent::controller(1, 98, 32, 0),
        MidiEvent::controller(1, 6, 40, 64),
        MidiEvent::noteOn(1, 64, 0.85f, 128),
        MidiEvent::controller(1, 121, 0, 200),
    }};
    const bool midiRendered = engine.renderBlockWithMidi(left.data(), right.data(), 256, midiEvents.data(), midiEvents.size());
    float cutAfterNrpn = 0.0f;
    (void)engine.getParamByKey("tvf.cutoff", cutAfterNrpn);
    check(midiRendered && cutAfterNrpn < 1500.0f && allZero(std::vector<float>(left.begin(), left.begin() + 128)),
          "Sample-accurate MIDI + NRPN 1/32 updates cutoff at exact sample position");

    // 9. processBlockBypassed & JSON roundtrip
    engine.processBlockBypassed(left.data(), right.data(), 256);
    check(allZero(left) && allZero(right), "processBlockBypassed outputs exact silence");
    const std::string saved = engine.serializeStateJson();
    engine.loadFactoryPreset(1);
    check(engine.deserializeStateJson(saved) && engine.getParamByKey("tvf.cutoff", readVal) && std::fabs(readVal - cutAfterNrpn) < 1.0f,
          "JSON state serialize/deserialize roundtrip");

    // 10. FX sends = 0 match internal bypass & dropping send immediately silences tail (Tone + Drum)
    {
        std::vector<float> dryL(256, 0.0f), dryR(256, 0.0f);
        auto maxDiffVsBypass = [&](int presetIdx, int note) {
            engine.reset();
            engine.loadFactoryPreset(presetIdx);
            (void)engine.setParamByKey("fx.reverbSend", 0.0f);
            (void)engine.setParamByKey("fx.chorusSend", 0.0f);
            (void)engine.setParamByKey("fx.delaySend", 0.0f);
            engine.noteOn(note, 0.85f, 0.0f);
            (void)engine.renderBlock(left.data(), right.data(), 256);

            engine.reset();
            engine.loadFactoryPreset(presetIdx);
            (void)engine.setParamByKey("fx.bypassInternal", 1.0f);
            engine.noteOn(note, 0.85f, 0.0f);
            (void)engine.renderBlock(dryL.data(), dryR.data(), 256);

            float maxD = 0.0f;
            for (int i = 0; i < 256; ++i)
                maxD = std::max(maxD, std::max(std::fabs(left[i] - dryL[i]), std::fabs(right[i] - dryR[i])));
            return maxD;
        };
        check(maxDiffVsBypass(0, 60) < 1e-6f, "Tone mode FX sends=0 matches fx.bypassInternal sample-for-sample");
        check(maxDiffVsBypass(6, 36) < 1e-6f, "Drum mode FX sends=0 matches fx.bypassInternal sample-for-sample");

        engine.reset();
        engine.loadFactoryPreset(0);
        (void)engine.setParamByKey("fx.reverbSend", 0.8f);
        engine.noteOn(60, 0.85f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        engine.noteOff(60);
        for (int b = 0; b < 40; ++b) (void)engine.renderBlock(left.data(), right.data(), 256);
        const float tailBeforeMute = blockPeak(left);
        (void)engine.setParamByKey("fx.reverbSend", 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        check(tailBeforeMute > 1e-4f && blockPeak(left) < 1e-6f, "Dropping fx.reverbSend to 0 immediately silences reverb tail");
    }

    // 11. deserializeStateJson nested params + delay feedback=0 decay
    {
        engine.reset();
        engine.loadFactoryPreset(0);
        const bool okDeser = engine.deserializeStateJson(
            "{\"params\":{\"fx.chorusSend\":0.7,\"fx.delaySend\":0.6,\"fx.delayFeedback\":0.0,\"fx.delayTime\":25,\"drum.36.reverb\":0.0,\"drum.36.chorus\":0.5}}");
        float dRev = -1.0f, dCho = -1.0f, cSend = -1.0f, dSend = -1.0f;
        (void)engine.getParamByKey("drum.36.reverb", dRev);
        (void)engine.getParamByKey("drum.36.chorus", dCho);
        (void)engine.getParamByKey("fx.chorusSend", cSend);
        (void)engine.getParamByKey("fx.delaySend", dSend);
        check(okDeser && std::fabs(cSend - 0.7f) < 1e-3f && std::fabs(dSend - 0.6f) < 1e-3f
              && std::fabs(dRev) < 1e-4f && std::fabs(dCho - 0.5f) < 1e-3f,
              "deserializeStateJson applies nested fx.* and drum.<note>.* params");

        (void)engine.setParamByKey("fx.chorusSend", 0.0f);
        (void)engine.setParamByKey("fx.reverbSend", 0.0f);
        engine.noteOn(60, 0.9f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        engine.noteOff(60);
        for (int b = 0; b < 60; ++b) (void)engine.renderBlock(left.data(), right.data(), 256);
        check(blockPeak(left) < 1e-4f, "fx.delayFeedback=0 decays cleanly without negative-feedback ringing");
    }

    // 12. Newly wired DSP controls: panKeyfollow, lfo.bpmSync, p2 pitchEnv, drum.wave, tva.t2/l1/l2
    {
        // tva.panKeyfollow on high note 96
        engine.reset(); engine.loadFactoryPreset(0);
        (void)engine.setParamByKey("fx.reverbSend", 0.0f);
        (void)engine.setParamByKey("tva.panKeyfollow", 1.0f);
        engine.noteOn(96, 0.85f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        check(blockPeak(right) > blockPeak(left) * 2.0f, "tva.panKeyfollow +1 pans note 96 right");

        // lfo.bpmSync responds to transport BPM (60 vs 180)
        auto renderLfoBpm = [&](double bpm) {
            engine.reset(); engine.loadFactoryPreset(0);
            engine.setTransportContext({ bpm, 0.0f, 0.0f, 0.0f, 0.0f });
            (void)engine.setParamByKey("lfo.bpmSync", 1.0f);
            (void)engine.setParamByKey("lfo.depth", 1.0f);
            (void)engine.setParamByKey("lfo.rate", 2.0f);
            engine.noteOn(60, 0.85f, 0.0f);
            for (int b = 0; b < 4; ++b) (void)engine.renderBlock(left.data(), right.data(), 256);
            return left;
        };
        const auto bpm60 = renderLfoBpm(60.0), bpm180 = renderLfoBpm(180.0);
        float lfoDiff = 0.0f;
        for (int i = 0; i < 256; ++i) lfoDiff = std::max(lfoDiff, std::fabs(bpm60[i] - bpm180[i]));
        check(lfoDiff > 1e-3f, "lfo.bpmSync=1 responds to transport BPM");

        // p2.pitchAttack / p2.pitchDecay respond when P1 is off
        auto renderP2Pitch = [&](float atk, float dec) {
            engine.reset(); engine.loadFactoryPreset(0);
            (void)engine.setParamByKey("p1.on", 0.0f); (void)engine.setParamByKey("p2.on", 1.0f);
            (void)engine.setParamByKey("p2.level", 0.9f); (void)engine.setParamByKey("p2.pitchEnvDepth", 12.0f);
            (void)engine.setParamByKey("p2.pitchAttack", atk); (void)engine.setParamByKey("p2.pitchDecay", dec);
            engine.noteOn(60, 0.85f, 0.0f);
            for (int b = 0; b < 4; ++b) (void)engine.renderBlock(left.data(), right.data(), 256);
            return left;
        };
        const auto p2Fast = renderP2Pitch(1.0f, 10.0f), p2Slow = renderP2Pitch(500.0f, 2000.0f);
        float p2Diff = 0.0f;
        for (int i = 0; i < 256; ++i) p2Diff = std::max(p2Diff, std::fabs(p2Fast[i] - p2Slow[i]));
        check(p2Diff > 1e-3f, "p2.pitchAttack/pitchDecay modulate P2 audio");

        // drum.36.wave switches VA fallback timbre
        engine.reset(); engine.loadFactoryPreset(6);
        (void)engine.setParamByKey("drum.36.wave", 0.0f);
        engine.noteOn(36, 0.9f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        const auto d0 = left;
        engine.reset(); engine.loadFactoryPreset(6);
        (void)engine.setParamByKey("drum.36.wave", 2.0f);
        engine.noteOn(36, 0.9f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), 256);
        float dDiff = 0.0f;
        for (int i = 0; i < 256; ++i) dDiff = std::max(dDiff, std::fabs(left[i] - d0[i]));
        check(dDiff > 1e-3f, "drum.36.wave changes VA fallback drum audio");

        // tva.t2 / tva.l1 / tva.l2 serialize/deserialize roundtrip
        engine.loadFactoryPreset(0);
        (void)engine.setParamByKey("tva.t2", 123.0f);
        (void)engine.setParamByKey("tva.l1", 0.88f);
        (void)engine.setParamByKey("tva.l2", 0.44f);
        const std::string tvaJson = engine.serializeStateJson();
        engine.loadFactoryPreset(1);
        float t2 = 0.0f, l1 = 0.0f, l2 = 0.0f;
        check(engine.deserializeStateJson(tvaJson)
              && engine.getParamByKey("tva.t2", t2) && std::fabs(t2 - 123.0f) < 0.5f
              && engine.getParamByKey("tva.l1", l1) && std::fabs(l1 - 0.88f) < 0.01f
              && engine.getParamByKey("tva.l2", l2) && std::fabs(l2 - 0.44f) < 0.01f,
              "tva.t2/l1/l2 serializeStateJson roundtrip");
    }

    // 13. All 12 spec CCs, 13 spec NRPNs, and 6 SysEx DT1 FX addresses (RT zero-alloc)
    {
        engine.reset();
        engine.loadFactoryPreset(0);
        abd::testing::RtAllocationGuard rtMidiGuard;
        const std::array<MidiEvent, 12> ccEvents {{
            MidiEvent::controller(1, 5, 64),  MidiEvent::controller(1, 7, 100),
            MidiEvent::controller(1, 10, 96), MidiEvent::controller(1, 65, 127),
            MidiEvent::controller(1, 71, 80), MidiEvent::controller(1, 72, 60),
            MidiEvent::controller(1, 73, 40), MidiEvent::controller(1, 74, 50),
            MidiEvent::controller(1, 75, 70), MidiEvent::controller(1, 91, 90),
            MidiEvent::controller(1, 93, 55), MidiEvent::controller(1, 94, 45),
        }};
        for (const auto& ev : ccEvents) engine.processMidiEvent(ev);

        auto sendNrpn = [&](int msb, int lsb, int val) {
            engine.processMidiEvent(MidiEvent::controller(1, 99, msb));
            engine.processMidiEvent(MidiEvent::controller(1, 98, lsb));
            engine.processMidiEvent(MidiEvent::controller(1, 6, val));
        };
        sendNrpn(1, 8, 80); sendNrpn(1, 9, 90); sendNrpn(1, 10, 64);
        sendNrpn(1, 32, 70); sendNrpn(1, 33, 60);
        sendNrpn(1, 99, 50); sendNrpn(1, 100, 60); sendNrpn(1, 102, 70);
        sendNrpn(24, 36, 76); sendNrpn(26, 36, 100); sendNrpn(28, 36, 95);
        sendNrpn(29, 36, 80); sendNrpn(30, 36, 40);

        auto sendGsSysEx = [&](std::uint8_t addrC, std::uint8_t val) {
            const std::uint8_t chk = static_cast<std::uint8_t>((128u - ((0x40u + 0x01u + addrC + val) & 0x7Fu)) & 0x7Fu);
            const std::array<std::uint8_t, 11> msg {{ 0xF0u, 0x41u, 0x10u, 0x42u, 0x12u, 0x40u, 0x01u, addrC, val, chk, 0xF7u }};
            check(engine.processSysEx(msg.data(), msg.size()), "SysEx GS DT1 accepted");
        };
        sendGsSysEx(0x30u, 5); sendGsSysEx(0x34u, 100); sendGsSysEx(0x38u, 4);
        sendGsSysEx(0x50u, 6); sendGsSysEx(0x53u, 80);  sendGsSysEx(0x59u, 90);

        const auto& st = engine.getPatchState();
        check(rtMidiGuard.isZeroAlloc(), "All CC/NRPN/SysEx dispatch is 0-alloc RT-safe");
        check(st.voicePortaOn && st.voicePortaTimeMs > 2000.0f && st.tonePan > 0.4f
              && st.fxReverbSend > 0.65f && st.fxChorusSend > 0.4f && st.fxDelaySend > 0.3f
              && st.lfoDepth > 0.6f && st.drumPads[36].coarseSt == 12 && st.drumPads[36].chorusSend > 0.3f
              && st.fxReverbMacro == 5 && st.fxChorusMacro == 4 && st.fxDelayMacro == 6
              && st.fxReverbTime > 0.75f && st.fxDelayFeedback > 0.68f,
              "All spec CC, NRPN, and SysEx DT1 updates reflected in Mc303PatchState");
    }

    // 14. RtAllocationGuard: 0 heap allocations across 500 audio blocks
    engine.reset();
    engine.loadFactoryPreset(2);
    const std::array<MidiEvent, 4> rtEvents {{
        MidiEvent::noteOn(1, 48, 0.8f, 0),
        MidiEvent::noteOn(1, 55, 0.75f, 32),
        MidiEvent::controller(1, 74, 80, 64),
        MidiEvent::noteOff(1, 48, 0.0f, 192),
    }};
    {
        abd::testing::RtAllocationGuard rtGuard;
        for (int b = 0; b < 500; ++b)
        {
            const MidiEvent* evPtr = (b % 25 == 0) ? rtEvents.data() : nullptr;
            const std::size_t evCnt = (b % 25 == 0) ? rtEvents.size() : 0;
            (void)engine.renderBlockWithMidi(left.data(), right.data(), 256, evPtr, evCnt);
        }
        const auto allocs = rtGuard.allocCount();
        std::printf("  [INFO] 500 blocks RT allocCount = %llu\n", static_cast<unsigned long long>(allocs));
        check(allocs == 0, "Zero heap allocations across 500 audio blocks");
    }

    // 15. drum.<n>.* persists outside drum mode, wave clamp 0..127, bounded JSON parser
    {
        engine.reset();
        engine.loadFactoryPreset(0);   // VA tone preset, drumMode=false
        check(!engine.isActiveStateDrumMode(), "Preset 0 is tone mode (drumMode=0)");
        (void)engine.setParamByKey("drum.36.level", 0.42f);
        (void)engine.setParamByKey("drum.36.reverb", 0.31f);
        const std::string drumJson = engine.serializeStateJson();
        check(drumJson.find("\"drum.36.level\"") != std::string::npos
              && drumJson.find("\"drum.36.reverb\"") != std::string::npos,
              "drum.<n>.* serializes even when mode.drum=0");

        engine.reset();
        engine.loadFactoryPreset(0);
        float dLvl = -1.0f, dRev = -1.0f;
        check(engine.deserializeStateJson(drumJson)
              && engine.getParamByKey("drum.36.level", dLvl) && std::fabs(dLvl - 0.42f) < 0.01f
              && engine.getParamByKey("drum.36.reverb", dRev) && std::fabs(dRev - 0.31f) < 0.01f,
              "drum.<n>.* restores from JSON while still in tone mode");

        // drum.<n>.wave is a kit slot index 0..127; values above 127 are clamped
        (void)engine.setParamByKey("drum.36.wave", 200.0f);
        float wv = -1.0f;
        (void)engine.getParamByKey("drum.36.wave", wv);
        check(std::fabs(wv - 127.0f) < 0.01f, "drum.36.wave clamps to 0..127 kit slot range");

        // Bounded parser: numeric tokens are parsed with std::from_chars on the
        // string_view bounds; a trailing garbage suffix still yields the valid
        // numeric prefix (0.5), and non-numeric tokens apply nothing.
        engine.reset(); engine.loadFactoryPreset(0);
        (void)engine.setParamByKey("drum.36.level", 0.0f);
        const bool partialNum = engine.deserializeStateJson("{\"params\":{\"drum.36.level\":0.5xyz}}");
        float lvlAfter = -1.0f;
        (void)engine.getParamByKey("drum.36.level", lvlAfter);
        check(partialNum && std::fabs(lvlAfter - 0.5f) < 0.01f,
              "Numeric prefix 0.5 applied, trailing xyz ignored without over-read");

        const bool badPreset = engine.deserializeStateJson("{\"preset\":abc}");
        check(!badPreset, "Non-numeric preset index rejected (no atoi over-read)");

        const bool noApplied = engine.deserializeStateJson("{\"params\":{\"drum.36.level\":\"abc\"}}");
        check(!noApplied, "Quoted non-numeric value applies nothing");
    }

    std::printf("=== Summary: %d passed, %d failed ===\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
