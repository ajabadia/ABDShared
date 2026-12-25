#pragma once
// MidiMonitorRingBuffer.h — Lock-free SPSC MIDI capture ring buffer (RT-safe, zero-alloc).

#include <algorithm>
#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <type_traits>

namespace abd::synth
{

enum class MidiMonitorDirection : std::uint8_t
{
    In = 0,
    Out = 1,
    Internal = 2
};

enum class MidiMonitorSource : std::uint8_t
{
    Daw = 0,
    Hardware = 1,
    Keyboard = 2,
    WebMidi = 3,
    Internal = 4
};

struct MidiMonitorEvent
{
    std::uint64_t timestampUs { 0 };
    MidiMonitorDirection direction { MidiMonitorDirection::In };
    MidiMonitorSource source { MidiMonitorSource::Daw };
    std::uint8_t length { 0 };
    std::uint16_t fullLength { 0 };
    std::array<std::uint8_t, 16> bytes {};
};

static_assert(std::is_trivially_copyable_v<MidiMonitorEvent>, "MidiMonitorEvent must be trivially copyable");

template <std::size_t Capacity = 256>
class MidiMonitorRingBuffer
{
    static_assert((Capacity & (Capacity - 1)) == 0 && Capacity >= 4, "Capacity must be a power of two >= 4");

public:
    bool push(const MidiMonitorEvent& ev) noexcept
    {
        const std::size_t head = head_.load(std::memory_order_relaxed);
        const std::size_t next = (head + 1) & (Capacity - 1);
        if (next == tail_.load(std::memory_order_acquire))
        {
            dropped_.fetch_add(1, std::memory_order_relaxed);
            return false;
        }
        buffer_[head] = ev;
        head_.store(next, std::memory_order_release);
        return true;
    }

    bool push(
        const std::uint8_t* data,
        std::size_t size,
        MidiMonitorDirection dir,
        MidiMonitorSource src = MidiMonitorSource::Daw,
        std::uint64_t timestampUs = 0) noexcept
    {
        if (data == nullptr || size == 0u)
            return false;
        MidiMonitorEvent ev {};
        ev.timestampUs = timestampUs;
        ev.direction = dir;
        ev.source = src;
        ev.fullLength = static_cast<std::uint16_t>((std::min<std::size_t>)(size, 65535u));
        const std::size_t copyLen = (std::min<std::size_t>)(size, ev.bytes.size());
        ev.length = static_cast<std::uint8_t>(copyLen);
        for (std::size_t i = 0; i < copyLen; ++i)
            ev.bytes[i] = data[i];
        return push(ev);
    }

    bool pop(MidiMonitorEvent& out) noexcept
    {
        const std::size_t tail = tail_.load(std::memory_order_relaxed);
        if (tail == head_.load(std::memory_order_acquire))
            return false;
        out = buffer_[tail];
        tail_.store((tail + 1) & (Capacity - 1), std::memory_order_release);
        return true;
    }

    template <typename Fn>
    std::size_t drain(Fn&& fn, std::size_t maxItems = Capacity) noexcept
    {
        std::size_t count = 0u;
        MidiMonitorEvent ev {};
        while (count < maxItems && pop(ev))
        {
            fn(ev);
            ++count;
        }
        return count;
    }

    [[nodiscard]] std::size_t pending() const noexcept
    {
        const std::size_t head = head_.load(std::memory_order_acquire);
        const std::size_t tail = tail_.load(std::memory_order_acquire);
        return (head - tail) & (Capacity - 1);
    }

    [[nodiscard]] std::size_t dropped() const noexcept
    {
        return dropped_.load(std::memory_order_relaxed);
    }

    static constexpr std::size_t capacity() noexcept
    {
        return Capacity - 1;
    }

    void clear() noexcept
    {
        tail_.store(head_.load(std::memory_order_acquire), std::memory_order_release);
    }

    void resetStats() noexcept
    {
        dropped_.store(0, std::memory_order_relaxed);
    }

private:
    alignas(64) std::atomic<std::size_t> head_ { 0 };
    alignas(64) std::atomic<std::size_t> tail_ { 0 };
    alignas(64) std::atomic<std::size_t> dropped_ { 0 };
    std::array<MidiMonitorEvent, Capacity> buffer_ {};
};

} // namespace abd::synth
