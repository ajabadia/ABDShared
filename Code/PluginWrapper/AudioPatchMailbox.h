#pragma once
// AudioPatchMailbox.h — Lock-free triple buffer and bank pool swap for RT audio threads.
// Zero JUCE, zero mutexes, zero heap allocations on the audio thread.

#include <array>
#include <atomic>
#include <cstddef>
#include <cstdint>
#include <memory>
#include <utility>

namespace abd::plugin
{

inline void copyFixedSynthName(char* dst, std::size_t cap, const char* src) noexcept
{
    if (!dst || cap == 0u) return;
    for (std::size_t i = 0; i < cap; ++i) dst[i] = '\0';
    if (!src) return;
    for (std::size_t i = 0; i + 1 < cap && src[i] != '\0'; ++i) dst[i] = src[i];
}

/**
 * @brief Lock-free triple buffer publishing control-thread patch/FX snapshots to the RT audio thread.
 *        Callers on the control side must serialize concurrent writers via controlMutex_.
 */
template <typename PayloadT>
class AudioPatchMailbox
{
public:
    AudioPatchMailbox() noexcept = default;

    void reset() noexcept
    {
        writerIdx_ = 0u;
        readerIdx_ = 1u;
        middle_.store(2u, std::memory_order_release);
    }

    [[nodiscard]] PayloadT& stagingSlot() noexcept { return slots_[writerIdx_]; }
    [[nodiscard]] const PayloadT& stagingSlot() const noexcept { return slots_[writerIdx_]; }

    void publishFromControl() noexcept
    {
        const std::uint32_t next = middle_.exchange(writerIdx_ | kDirtyBit, std::memory_order_acq_rel);
        writerIdx_ = next & kIndexMask;
    }

    void publishFromControl(const PayloadT& payload) noexcept
    {
        slots_[writerIdx_] = payload;
        publishFromControl();
    }

    [[nodiscard]] bool tryConsumeForAudio(PayloadT& outPayload) noexcept
    {
        const std::uint32_t cur = middle_.load(std::memory_order_acquire);
        if ((cur & kDirtyBit) == 0u) return false;
        const std::uint32_t prev = middle_.exchange(readerIdx_, std::memory_order_acq_rel);
        readerIdx_ = prev & kIndexMask;
        outPayload = slots_[readerIdx_];
        return true;
    }

private:
    static constexpr std::uint32_t kDirtyBit = 4u;
    static constexpr std::uint32_t kIndexMask = 3u;

    alignas(64) std::atomic<std::uint32_t> middle_ { 2u };
    std::uint32_t writerIdx_ { 0u };
    std::uint32_t readerIdx_ { 1u };
    std::array<PayloadT, 3> slots_ {};
};

/**
 * @brief Lock-free single-slot bank/wave-pool transfer from control thread to RT audio thread.
 *        Retired pools are deleted only on the control thread (never inside renderBlock).
 */
template <typename PoolT>
class LockFreeBankSlot
{
public:
    struct Transfer
    {
        std::unique_ptr<PoolT> pool;
        std::size_t waveCount { 0u };
    };

    ~LockFreeBankSlot() { collectRetired(); }

    void publishFromControl(std::unique_ptr<PoolT> nextPool, std::size_t waveCount) noexcept
    {
        collectRetired();
        auto* tx = new Transfer { std::move(nextPool), waveCount };
        Transfer* stale = pending_.exchange(tx, std::memory_order_acq_rel);
        delete stale;
    }

    [[nodiscard]] PoolT* tryAcquireForAudio(std::size_t* outWaveCount = nullptr) noexcept
    {
        Transfer* tx = pending_.exchange(nullptr, std::memory_order_acq_rel);
        if (!tx) return nullptr;
        if (outWaveCount) *outWaveCount = tx->waveCount;
        Transfer* prev = active_.exchange(tx, std::memory_order_acq_rel);
        if (prev)
        {
            Transfer* oldRetired = retired_.exchange(prev, std::memory_order_acq_rel);
            (void)oldRetired; // Best-effort handoff; audio never deletes.
        }
        return tx->pool.get();
    }

    void collectRetired() noexcept
    {
        delete retired_.exchange(nullptr, std::memory_order_acq_rel);
    }

    void clearAllControl() noexcept
    {
        delete pending_.exchange(nullptr, std::memory_order_acq_rel);
        delete active_.exchange(nullptr, std::memory_order_acq_rel);
        collectRetired();
    }

private:
    std::atomic<Transfer*> pending_ { nullptr };
    std::atomic<Transfer*> active_ { nullptr };
    std::atomic<Transfer*> retired_ { nullptr };
};

} // namespace abd::plugin
