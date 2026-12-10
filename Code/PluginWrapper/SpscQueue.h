#pragma once

#include <array>
#include <atomic>
#include <cstddef>

namespace abd::plugin
{

/**
 * @brief Lock-free single-producer single-consumer ring buffer (RT-safe, zero-alloc).
 */
template <typename T, std::size_t Capacity>
class SpscQueue
{
    static_assert((Capacity & (Capacity - 1)) == 0, "Capacity must be a power of two");

public:
    bool push(const T& item) noexcept
    {
        const std::size_t head = head_.load(std::memory_order_relaxed);
        const std::size_t next = (head + 1) & (Capacity - 1);
        if (next == tail_.load(std::memory_order_acquire))
        {
            dropped_.fetch_add(1, std::memory_order_relaxed);
            return false;
        }
        buffer_[head] = item;
        head_.store(next, std::memory_order_release);
        return true;
    }

    bool pop(T& out) noexcept
    {
        const std::size_t tail = tail_.load(std::memory_order_relaxed);
        if (tail == head_.load(std::memory_order_acquire))
            return false;
        out = buffer_[tail];
        tail_.store((tail + 1) & (Capacity - 1), std::memory_order_release);
        return true;
    }

    std::size_t pending() const noexcept
    {
        const std::size_t head = head_.load(std::memory_order_acquire);
        const std::size_t tail = tail_.load(std::memory_order_acquire);
        return (head - tail) & (Capacity - 1);
    }

    std::size_t dropped() const noexcept
    {
        return dropped_.load(std::memory_order_relaxed);
    }

    static constexpr std::size_t capacity() noexcept
    {
        return Capacity - 1;
    }

    void resetStats() noexcept
    {
        dropped_.store(0, std::memory_order_relaxed);
    }

    void clear() noexcept
    {
        tail_.store(head_.load(std::memory_order_acquire), std::memory_order_release);
    }

private:
    alignas(64) std::atomic<std::size_t> head_ { 0 };
    alignas(64) std::atomic<std::size_t> tail_ { 0 };
    alignas(64) std::atomic<std::size_t> dropped_ { 0 };
    std::array<T, Capacity> buffer_ {};
};

} // namespace abd::plugin
