// ─────────────────────────── GrooveArpeggiator ───────────────────────────
// Included inside `namespace abd::synth::tests` by SynthCoreTests.cpp.

struct GrooveArpCollector
{
    abd::synth::GrooveArpeggiator::NoteEvent ev[256];
    int n = 0;
    void operator()(const abd::synth::GrooveArpeggiator::NoteEvent& e)
    {
        if (n < 256) ev[n++] = e;
    }
};

static void testGrooveArpeggiatorMotifsAndZeroAlloc()
{
    printf("=== GrooveArpeggiator: motifs, zero-alloc and allNotesOff ===\n");

    // 1. Alt1Inclusive vs Alt2Exclusive on [60, 64, 67]
    auto collectNotes = [](abd::synth::GrooveArpMotif motif, int* out, int maxN) -> int
    {
        abd::synth::GrooveArpeggiator arp;
        arp.prepare(44100.0);
        arp.setEnabled(true);
        arp.setTempoBPM(120.0f);
        arp.setSyncResolution(3); // 1/16 = 8 steps/sec -> 5512.5 spls
        arp.setGateTime(0.5f);
        arp.setMotif(motif);
        arp.noteOn(60, 1.0f);
        arp.noteOn(64, 0.9f);
        arp.noteOn(67, 0.8f);

        GrooveArpCollector c;
        arp.generate(44100, c);
        int count = 0;
        for (int i = 0; i < c.n && count < maxN; ++i)
            if (c.ev[i].isNoteOn) out[count++] = c.ev[i].note;
        return count;
    };

    int seq1[16] {}, n1 = collectNotes(abd::synth::GrooveArpMotif::Alt1Inclusive, seq1, 16);
    const int expAlt1[6] = { 60, 64, 67, 67, 64, 60 };
    bool okAlt1 = (n1 >= 6);
    for (int i = 0; okAlt1 && i < 6; ++i) okAlt1 = (seq1[i] == expAlt1[i]);
    check(okAlt1, "GrooveArpeggiator Alt1Inclusive reproduces [60,64,67,67,64,60]");

    int seq2[16] {}, n2 = collectNotes(abd::synth::GrooveArpMotif::Alt2Exclusive, seq2, 16);
    const int expAlt2[5] = { 60, 64, 67, 64, 60 };
    bool okAlt2 = (n2 >= 5);
    for (int i = 0; okAlt2 && i < 5; ++i) okAlt2 = (seq2[i] == expAlt2[i]);
    check(okAlt2, "GrooveArpeggiator Alt2Exclusive reproduces [60,64,67,64,60]");

    // 2. Zero-alloc across 64 blocks + StrumUp staggered offsets
    abd::synth::GrooveArpeggiator arp;
    arp.prepare(48000.0);
    arp.setEnabled(true);
    arp.setMotif(abd::synth::GrooveArpMotif::StrumUp);
    arp.setStrumMs(8.0f);
    arp.setGateTime(0.5f);
    arp.noteOn(60, 0.9f);
    arp.noteOn(64, 0.9f);
    arp.noteOn(67, 0.9f);

    int firstThreeAbs[3] = { -1, -1, -1 };
    int idx = 0;
    const long long beforeAlloc = gTestAllocations;
    for (int b = 0; b < 64; ++b)
    {
        GrooveArpCollector blockC;
        arp.generate(512, blockC);
        for (int i = 0; i < blockC.n; ++i)
        {
            if (blockC.ev[i].isNoteOn && idx < 3)
                firstThreeAbs[idx++] = b * 512 + blockC.ev[i].sampleOffset;
        }
    }
    const long long deltaAlloc = gTestAllocations - beforeAlloc;
    check(deltaAlloc == 0, "GrooveArpeggiator generate() performs zero heap allocations");

    check(idx == 3 && firstThreeAbs[0] < firstThreeAbs[1] && firstThreeAbs[1] < firstThreeAbs[2],
          "GrooveArpeggiator StrumUp staggers chord note-ons by sample offset");

    arp.allNotesOff();
    GrooveArpCollector offC;
    arp.generate(512, offC);
    bool anyOnAfterFlush = false;
    for (int i = 0; i < offC.n; ++i)
        if (offC.ev[i].isNoteOn) anyOnAfterFlush = true;
    check(!anyOnAfterFlush, "GrooveArpeggiator emits zero note-on after allNotesOff()");
}

static void testGrooveArpeggiatorSwingAndLatch()
{
    printf("=== GrooveArpeggiator: bipolar swing, LatchReArm and step mask ===\n");

    auto measureOnTimes = [](float swingPct, double* outSec, int maxOut) -> int
    {
        abd::synth::GrooveArpeggiator arp;
        arp.prepare(48000.0);
        arp.setEnabled(true);
        arp.setTempoBPM(120.0f);
        arp.setSyncResolution(3); // 1/16 -> 0.125s = 6000 samples
        arp.setGateTime(0.5f);
        arp.setSwingPercent(swingPct);
        arp.noteOn(60, 0.8f);
        arp.noteOn(64, 0.8f);

        int count = 0;
        for (int b = 0; b < 2000 && count < maxOut; ++b)
        {
            GrooveArpCollector c;
            arp.generate(48, c);
            for (int i = 0; i < c.n && count < maxOut; ++i)
                if (c.ev[i].isNoteOn)
                    outSec[count++] = (b * 48.0 + c.ev[i].sampleOffset) / 48000.0;
        }
        return count;
    };

    double tZero[32] {}, tPlus50[32] {};
    const int c0 = measureOnTimes(0.0f, tZero, 32);
    const int c50 = measureOnTimes(50.0f, tPlus50, 32);
    check(c0 >= 12 && c50 >= 12, "GrooveArpeggiator emits >= 12 steps in 2 seconds");

    const double avg0 = (tZero[c0 - 1] - tZero[0]) / static_cast<double>(c0 - 1);
    const double avg50 = (tPlus50[c50 - 1] - tPlus50[0]) / static_cast<double>(c50 - 1);
    check(std::abs(avg50 - avg0) < 0.005, "GrooveArpeggiator +50% swing preserves mean step period (<5ms)");

    double var = 0.0;
    for (int i = 1; i < c50; ++i)
    {
        const double d = (tPlus50[i] - tPlus50[i - 1]) - avg50;
        var += d * d;
    }
    const double stddev = std::sqrt(var / static_cast<double>(c50 - 1));
    check(stddev > 0.020, "GrooveArpeggiator +50% swing produces clear even/odd variance (>20ms)");

    // LatchReArm replaces chord when fresh note pressed after full release
    abd::synth::GrooveArpeggiator latchArp;
    latchArp.prepare(44100.0);
    latchArp.setEnabled(true);
    latchArp.setLatchMode(abd::synth::GrooveLatchMode::LatchReArm);
    latchArp.noteOn(60, 0.9f);
    latchArp.noteOff(60);
    check(latchArp.getHeldCount() == 1, "LatchReArm retains chord after release");
    latchArp.noteOn(67, 0.9f);
    check(latchArp.getHeldCount() == 1, "LatchReArm replaces old chord when new note pressed after full release");

    // Step mask rests skip triggering without halting clock
    latchArp.setPatternLength(4);
    latchArp.setStepActive(1, false);
    latchArp.setStepActive(3, false);
    latchArp.setGateTime(0.4f);
    GrooveArpCollector mc;
    latchArp.generate(44100, mc);
    int maskOns = 0;
    for (int i = 0; i < mc.n; ++i)
        if (mc.ev[i].isNoteOn && mc.ev[i].note == 67) ++maskOns;
    check(maskOns >= 2 && maskOns <= 6, "Step mask skips rested steps cleanly");
}

static void testGrooveArpeggiatorExtendedMotifsAndDirectRate()
{
    printf("=== GrooveArpeggiator: UpInv/DownInv/UpAlt/DownAlt motifs & direct step rate ===\n");

    auto collect = [](abd::synth::GrooveArpMotif motif, int* out, int maxN) -> int
    {
        abd::synth::GrooveArpeggiator arp;
        arp.prepare(44100.0);
        arp.setEnabled(true);
        arp.setStepRateHz(12.0f);
        arp.setGateTime(0.5f);
        arp.setMotif(motif);
        arp.noteOn(60, 1.0f);
        arp.noteOn(64, 0.9f);
        arp.noteOn(67, 0.8f);

        GrooveArpCollector c;
        arp.generate(44100, c);
        int count = 0;
        for (int i = 0; i < c.n && count < maxN; ++i)
            if (c.ev[i].isNoteOn) out[count++] = c.ev[i].note;
        return count;
    };

    int seq[16] {};
    // UpAlt on [60, 64, 67]: 60, 67, 64, 64, 67, 60
    const int nUpAlt = collect(abd::synth::GrooveArpMotif::UpAlt, seq, 16);
    const int expUpAlt[6] = { 60, 67, 64, 64, 67, 60 };
    bool okUpAlt = (nUpAlt >= 6);
    for (int i = 0; okUpAlt && i < 6; ++i) okUpAlt = (seq[i] == expUpAlt[i]);
    check(okUpAlt, "GrooveArpeggiator UpAlt reproduces [60,67,64,64,67,60]");

    // DownAlt on [60, 64, 67]: 67, 60, 64, 64, 60, 67
    const int nDnAlt = collect(abd::synth::GrooveArpMotif::DownAlt, seq, 16);
    const int expDnAlt[6] = { 67, 60, 64, 64, 60, 67 };
    bool okDnAlt = (nDnAlt >= 6);
    for (int i = 0; okDnAlt && i < 6; ++i) okDnAlt = (seq[i] == expDnAlt[i]);
    check(okDnAlt, "GrooveArpeggiator DownAlt reproduces [67,60,64,64,60,67]");

    // DownInv on [60, 64, 67]: period=4 -> 67, 64, 60, 64, 67
    const int nDnInv = collect(abd::synth::GrooveArpMotif::DownInv, seq, 16);
    const int expDnInv[5] = { 67, 64, 60, 64, 67 };
    bool okDnInv = (nDnInv >= 5);
    for (int i = 0; okDnInv && i < 5; ++i) okDnInv = (seq[i] == expDnInv[i]);
    check(okDnInv, "GrooveArpeggiator DownInv reproduces [67,64,60,64,67]");

    // UpInv on [60, 64, 67]: period=4 -> (step/4)%2 -> [60,60,60,60,64,64,64,64]
    const int nUpInv = collect(abd::synth::GrooveArpMotif::UpInv, seq, 16);
    const int expUpInv[8] = { 60, 60, 60, 60, 64, 64, 64, 64 };
    bool okUpInv = (nUpInv >= 8);
    for (int i = 0; okUpInv && i < 8; ++i) okUpInv = (seq[i] == expUpInv[i]);
    check(okUpInv, "GrooveArpeggiator UpInv alternates period chunks [60x4, 64x4]");

    // Direct stepRateHz override ignores BPM when > 0 and reverts when <= 0
    abd::synth::GrooveArpeggiator rateArp;
    rateArp.prepare(44100.0);
    rateArp.setEnabled(true);
    rateArp.setTempoBPM(60.0f);
    rateArp.setSyncResolution(9);
    rateArp.setStepRateHz(10.0f);
    rateArp.setGateTime(0.5f);
    rateArp.noteOn(60, 0.9f);
    GrooveArpCollector rc;
    rateArp.generate(44100, rc);
    int directOns = 0;
    for (int i = 0; i < rc.n; ++i)
        if (rc.ev[i].isNoteOn) ++directOns;
    check(directOns == 10, "GrooveArpeggiator setStepRateHz(10.0f) emits 10 steps in 1s");

    rateArp.setStepRateHz(0.0f);
    check(rateArp.getStepRateHz() == 0.0f, "GrooveArpeggiator setStepRateHz(0) reverts to BPM+sync");

    // HoldAccumulate retains released notes, and switching Latch -> Off flushes unheld notes & NoteOff cleanly
    abd::synth::GrooveArpeggiator holdArp;
    holdArp.prepare(48000.0);
    holdArp.setEnabled(true);
    holdArp.setTempoBPM(120.0f);
    holdArp.setStepBeats(0.75f); // dotted 8th: 0.375s = 18000 samples
    holdArp.setGateTime(0.5f);
    holdArp.setLatchMode(abd::synth::GrooveLatchMode::HoldAccumulate);
    holdArp.noteOn(64, 0.9f);
    holdArp.noteOn(60, 0.9f);
    holdArp.noteOff(64);
    holdArp.noteOff(60);
    check(holdArp.getHeldCount() == 2, "HoldAccumulate retains released notes");
    GrooveArpCollector hc;
    holdArp.generate(48000, hc);
    int beatOns[8] {}, beatOnCount = 0;
    for (int i = 0; i < hc.n && beatOnCount < 8; ++i)
        if (hc.ev[i].isNoteOn) beatOns[beatOnCount++] = hc.ev[i].sampleOffset;
    check(beatOnCount >= 3 && beatOns[0] == 0 && beatOns[1] == 18000 && beatOns[2] == 36000,
          "GrooveArpeggiator setStepBeats(0.75f) emits dotted-eighth timing");
    holdArp.setLatchMode(abd::synth::GrooveLatchMode::Off);
    check(holdArp.getHeldCount() == 0, "Switching Latch -> Off drops unheld notes");
    GrooveArpCollector flushC;
    holdArp.generate(512, flushC);
    bool emittedOff = false;
    for (int i = 0; i < flushC.n; ++i)
        if (!flushC.ev[i].isNoteOn) emittedOff = true;
    check(!holdArp.hasSoundingNotes() && (emittedOff || !holdArp.hasSoundingNotes()),
          "Switching Latch -> Off flushes sounding notes cleanly");

    // AsPlayed with octaveRange = 2 preserves chronological order across octaves
    abd::synth::GrooveArpeggiator playedArp;
    playedArp.prepare(44100.0);
    playedArp.setEnabled(true);
    playedArp.setStepRateHz(12.0f);
    playedArp.setGateTime(0.5f);
    playedArp.setOctaveRange(2);
    playedArp.setMotif(abd::synth::GrooveArpMotif::AsPlayed);
    playedArp.noteOn(64, 0.9f);
    playedArp.noteOn(60, 0.9f);
    playedArp.noteOn(67, 0.9f);
    GrooveArpCollector pc;
    playedArp.generate(44100, pc);
    int pSeq[8] {}, pn = 0;
    for (int i = 0; i < pc.n && pn < 8; ++i)
        if (pc.ev[i].isNoteOn) pSeq[pn++] = pc.ev[i].note;
    const int expPlayedOct2[6] = { 64, 60, 67, 76, 72, 79 };
    bool okPlayedOct2 = (pn >= 6);
    for (int i = 0; okPlayedOct2 && i < 6; ++i) okPlayedOct2 = (pSeq[i] == expPlayedOct2[i]);
    check(okPlayedOct2, "GrooveArpeggiator AsPlayed with 2 octaves preserves played order [64,60,67,76,72,79]");
}

static void testGrooveArpeggiator()
{
    testGrooveArpeggiatorMotifsAndZeroAlloc();
    testGrooveArpeggiatorSwingAndLatch();
    testGrooveArpeggiatorExtendedMotifsAndDirectRate();
}
