#pragma once

#include <algorithm>
#include <atomic>

namespace abd::synth
{

struct PatchSelection
{
    int bankMsb { 0 };
    int bankLsb { 0 };
    int program { 0 };
};

/**
 * @brief RT-safe, lock-free Bank Select (CC0/CC32) + Program Change staging bridge.
 * Audio thread writes atomic bank registers and commits pending selection with 1 CAS/store;
 * message thread drains consumePendingSelection() to load banks/presets safely off the audio thread.
 */
class PatchController
{
public:
    void onBankMsb(int val7Bit) noexcept
    {
        bankMsb_.store(std::clamp(val7Bit, 0, 127), std::memory_order_relaxed);
    }

    void onBankLsb(int val7Bit) noexcept
    {
        bankLsb_.store(std::clamp(val7Bit, 0, 127), std::memory_order_relaxed);
    }

    void onProgramChange(int program7Bit) noexcept
    {
        const int p = std::clamp(program7Bit, 0, 127);
        const int msb = bankMsb_.load(std::memory_order_relaxed);
        const int lsb = bankLsb_.load(std::memory_order_relaxed);
        const int packed = ((msb & 0x7F) << 14) | ((lsb & 0x7F) << 7) | (p & 0x7F);
        pendingPacked_.store(packed, std::memory_order_release);
        pendingFlag_.store(true, std::memory_order_release);
    }

    [[nodiscard]] bool hasPendingSelection() const noexcept
    {
        return pendingFlag_.load(std::memory_order_acquire);
    }

    bool consumePendingSelection(PatchSelection& out) noexcept
    {
        if (!pendingFlag_.exchange(false, std::memory_order_acq_rel))
            return false;
        const int packed = pendingPacked_.load(std::memory_order_acquire);
        out.bankMsb = (packed >> 14) & 0x7F;
        out.bankLsb = (packed >> 7) & 0x7F;
        out.program = packed & 0x7F;
        return true;
    }

    [[nodiscard]] PatchSelection currentBankAndProgram() const noexcept
    {
        const int packed = pendingPacked_.load(std::memory_order_acquire);
        return {
            (packed >> 14) & 0x7F,
            (packed >> 7) & 0x7F,
            packed & 0x7F
        };
    }

    void reset() noexcept
    {
        bankMsb_.store(0, std::memory_order_relaxed);
        bankLsb_.store(0, std::memory_order_relaxed);
        pendingPacked_.store(0, std::memory_order_relaxed);
        pendingFlag_.store(false, std::memory_order_release);
    }

private:
    std::atomic<int> bankMsb_ { 0 };
    std::atomic<int> bankLsb_ { 0 };
    std::atomic<int> pendingPacked_ { 0 };
    std::atomic<bool> pendingFlag_ { false };
};

} // namespace abd::synth
