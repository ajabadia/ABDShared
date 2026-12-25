// MidiMonitorRingBufferTests.inc — Zero-alloc lock-free SPSC MIDI capture tests.

namespace abd::synth::tests
{

static void testMidiMonitorRingBuffer()
{
    printf("[MidiMonitorRingBuffer] FIFO, SysEx truncation metadata, overflow & zero-alloc\n");

    MidiMonitorRingBuffer<16> rb;
    check(rb.capacity() == 15, "capacity() is N-1");
    check(rb.pending() == 0, "initially empty");

    const std::uint8_t noteOn[3] = { 0x90, 60, 108 };
    const std::uint8_t cc[3] = { 0xB1, 74, 64 };
    std::array<std::uint8_t, 24> sysex {};
    sysex[0] = 0xF0;
    sysex[1] = 0x41;
    sysex[2] = 0x10;
    sysex[23] = 0xF7;

    check(!rb.push(nullptr, 3, MidiMonitorDirection::In), "rejects null data");
    check(!rb.push(noteOn, 0, MidiMonitorDirection::In), "rejects zero length");
    check(rb.push(noteOn, 3, MidiMonitorDirection::In, MidiMonitorSource::Daw, 100u), "push noteOn");
    check(rb.push(cc, 3, MidiMonitorDirection::Out, MidiMonitorSource::Hardware, 200u), "push cc");
    check(rb.push(sysex.data(), sysex.size(), MidiMonitorDirection::Internal, MidiMonitorSource::Keyboard, 300u), "push 24B sysex");
    check(rb.pending() == 3, "pending == 3");

    MidiMonitorEvent ev {};
    check(rb.pop(ev) && ev.direction == MidiMonitorDirection::In && ev.bytes[1] == 60 && ev.timestampUs == 100u, "pop 1 FIFO");
    check(rb.pop(ev) && ev.direction == MidiMonitorDirection::Out && ev.source == MidiMonitorSource::Hardware && ev.bytes[1] == 74, "pop 2 FIFO");
    check(rb.pop(ev) && ev.length == 16 && ev.fullLength == 24 && ev.bytes[0] == 0xF0 && ev.bytes[1] == 0x41, "pop 3 SysEx metadata");
    check(!rb.pop(ev), "empty after pops");

    MidiMonitorRingBuffer<8> small;
    for (std::uint8_t i = 0; i < 10; ++i)
    {
        const std::uint8_t msg[3] = { 0x90, i, 100 };
        const bool ok = small.push(msg, 3, MidiMonitorDirection::In, MidiMonitorSource::Daw, i);
        check(ok == (i < 7), "small ring accepts 7 and rejects overflow");
    }
    check(small.dropped() == 3, "dropped == 3");
    std::size_t drained = 0;
    small.drain([&](const MidiMonitorEvent& e) {
        check(e.bytes[1] == drained, "drain preserves FIFO order");
        ++drained;
    });
    check(drained == 7 && small.pending() == 0, "drained all 7");
    small.clear();
    small.resetStats();
    check(small.dropped() == 0, "resetStats clears dropped");

    const long long allocBefore = gTestAllocations;
    for (int i = 0; i < 512; ++i)
    {
        const std::uint8_t msg[3] = { 0xB0, 74, static_cast<std::uint8_t>(i & 0x7F) };
        (void)rb.push(msg, 3, MidiMonitorDirection::In);
        rb.drain([](const MidiMonitorEvent&) noexcept {});
    }
    check(gTestAllocations == allocBefore, "zero heap allocations during 512 push/drain cycles");
}

} // namespace abd::synth::tests
