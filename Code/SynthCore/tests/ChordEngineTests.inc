// ─────────────────────────── ChordEngine ───────────────────────────
// Included inside `namespace abd::synth::tests` by SynthCoreTests.cpp.

static void testChordEngine()
{
    printf("=== ChordEngine: scales, custom intervals, strum and PolyChord key map ===\n");

    const auto cMaj = abd::synth::ChordEngine::generateChordNotes(
        60, abd::synth::ScaleType::Major, 1, abd::synth::ChordVoicing::Close, 0);
    check(cMaj.count == 3 && cMaj.at(0) == 60 && cMaj.at(1) == 64 && cMaj.at(2) == 67,
          "ChordEngine generates C Major triad [60,64,67]");

    const std::int8_t maj7Iv[4] = { 0, 4, 7, 11 };
    const auto custom = abd::synth::ChordEngine::expandIntervals(60, maj7Iv, 4);
    check(custom.count == 4 && custom.at(0) == 60 && custom.at(3) == 71,
          "ChordEngine expandIntervals builds [60,64,67,71]");

    abd::synth::ChordEngine eng;
    abd::synth::StrumConfig cfg {};
    cfg.direction = abd::synth::StrumDirection::Down;
    cfg.spacingMs = 20.0f;
    cfg.humanizeMs = 0.0f;
    const auto seq = eng.strum(cMaj, cfg, 100);
    check(seq.count == 3 && seq.events[0].delayMs == 0 && seq.events[1].delayMs == 20 && seq.events[2].delayMs == 40,
          "ChordEngine strum staggers delays monotonically [0,20,40]");

    abd::synth::ChordMemory mem;
    const std::uint8_t voiced[3] = { 60, 63, 67 };
    check(mem.capture(2, voiced, 3), "ChordMemory capture stores voiced C minor in slot 2");
    check(mem.setKeyTriggerSlot(60, 2) && mem.getKeyTriggerSlot(60) == 2,
          "ChordMemory key trigger maps MIDI note 60 -> slot 2");
    check(mem.setKeyTriggerSlot(60, -1) && mem.getKeyTriggerSlot(60) == -1,
          "ChordMemory key trigger unmaps slot cleanly");
}
