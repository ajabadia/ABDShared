#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <mutex>
#include <span>
#include <string_view>

namespace abd::hw
{

enum class MidiLearnSourceType : int
{
    CC = 0,
    NRPN = 1,
    Aftertouch = 2,
    PitchBend = 3
};

enum class MidiLearnCurveType : int
{
    Linear = 0,
    Exponential = 1,
    Logarithmic = 2
};

enum class MidiLearnMode : int
{
    None = 0,
    Replace = 1,
    Add = 2
};

/**
 * @brief Fixed-size POD MIDI mapping descriptor for zero-allocation audio-thread evaluation.
 */
struct RtMidiMapping
{
    MidiLearnSourceType sourceType { MidiLearnSourceType::CC };
    int channel { 0 };            // 0 = Omni, 1..16 = specific MIDI channel
    int number { 74 };            // CC 0..127 or NRPN 0..16383
    int targetIndex { -1 };       // Numeric parameter index
    char targetKey[64] {};        // Optional null-terminated canonical parameter key
    float minNorm { 0.0f };
    float maxNorm { 1.0f };
    bool invert { false };
    MidiLearnCurveType curve { MidiLearnCurveType::Linear };
};

struct RtMidiActivity
{
    bool valid { false };
    MidiLearnSourceType sourceType { MidiLearnSourceType::CC };
    int channel { 1 };
    int number { 0 };
    float normalizedValue { 0.0f };
    int rawValue { 0 };
};

struct PendingLearnCapture
{
    MidiLearnSourceType sourceType { MidiLearnSourceType::CC };
    int channel { 1 };
    int number { 0 };
};

/**
 * @brief Pure C++20 lock-free / RCU MIDI Learn & N:M routing engine (0 JUCE, 0 heap on audio thread).
 *
 * Audio-thread methods (isLearning, handleIncomingSourceFast, handleIncomingCCFast,
 * getTableVersion) use atomic state + double-buffered RCU snapshots with reader counts
 * and never lock mutexes or allocate heap memory.
 */
class RtMidiLearnEngine
{
public:
    static constexpr std::size_t kMaxMappings = 256;
    static constexpr std::size_t kMaxMatchesPerEvent = 64;

    RtMidiLearnEngine() noexcept = default;

    [[nodiscard]] static bool isProtectedCC(int ccNumber) noexcept
    {
        return ccNumber == 6 || ccNumber == 38 || ccNumber == 98 || ccNumber == 99 ||
               ccNumber == 100 || ccNumber == 101 ||
               ccNumber == 120 || ccNumber == 121 || ccNumber == 123;
    }

    [[nodiscard]] static float evaluateMappingValue(const RtMidiMapping& m, float inputNorm01) noexcept
    {
        float x = std::clamp(inputNorm01, 0.0f, 1.0f);
        if (m.invert)
            x = 1.0f - x;
        switch (m.curve)
        {
            case MidiLearnCurveType::Exponential:
                x = x * x;
                break;
            case MidiLearnCurveType::Logarithmic:
                x = std::sqrt(x);
                break;
            case MidiLearnCurveType::Linear:
            default:
                break;
        }
        return std::clamp(m.minNorm + x * (m.maxNorm - m.minNorm), 0.0f, 1.0f);
    }

    static void copyTargetKey(char (&dst)[64], std::string_view src) noexcept
    {
        const std::size_t n = std::min(src.size(), sizeof(dst) - 1);
        if (n > 0)
            std::memcpy(dst, src.data(), n);
        dst[n] = '\0';
    }

    // --- Message-thread learn & snapshot control ---
    void setLearningArmed(bool armed,
                          int targetIndex = -1,
                          std::string_view targetKey = {},
                          MidiLearnMode mode = MidiLearnMode::None) noexcept
    {
        std::scoped_lock lock(writeMutex_);
        pendingLearnState_.store(0, std::memory_order_release);
        learnTargetIndex_ = targetIndex;
        copyTargetKey(learnTargetKey_, targetKey);
        learnMode_ = armed ? mode : MidiLearnMode::None;
        const bool active = armed && mode != MidiLearnMode::None &&
                            (targetIndex >= 0 || learnTargetKey_[0] != '\0');
        isLearningAtomic_.store(active, std::memory_order_release);
        tableVersion_.fetch_add(1, std::memory_order_acq_rel);
        stateChangedPending_.store(true, std::memory_order_release);
    }

    void cancelLearning() noexcept
    {
        setLearningArmed(false, -1, {}, MidiLearnMode::None);
    }

    [[nodiscard]] bool isLearning() const noexcept
    {
        return isLearningAtomic_.load(std::memory_order_acquire);
    }

    [[nodiscard]] int getTableVersion() const noexcept
    {
        return tableVersion_.load(std::memory_order_acquire);
    }

    /**
     * @brief Publishes a complete mapping table into the inactive RCU snapshot and flips atomically.
     * Message-thread only.
     */
    void publishMappings(std::span<const RtMidiMapping> mappings) noexcept
    {
        std::scoped_lock lock(writeMutex_);
        publishUnlocked(mappings);
    }

    /**
     * @brief Consumes an audio-thread learn capture (without touching internal mappings table).
     * Used by wrappers (e.g. JUCE MidiLearnManager) that own extended string metadata.
     */
    [[nodiscard]] bool consumePendingLearn(PendingLearnCapture& outCapture) noexcept
    {
        int expected = 2;
        if (!pendingLearnState_.compare_exchange_strong(expected, 1, std::memory_order_acq_rel))
            return false;
        outCapture = pendingCapture_;
        pendingLearnState_.store(0, std::memory_order_release);
        return true;
    }

    /**
     * @brief Commits an audio-thread learn capture directly into the RT snapshot table
     *        for pure C++20 standalone usage (no external wrapper required).
     */
    bool commitPendingLearn() noexcept
    {
        std::scoped_lock lock(writeMutex_);
        PendingLearnCapture cap {};
        if (!consumePendingLearn(cap))
            return false;

        const std::size_t cur = static_cast<std::size_t>(activeSlot_.load(std::memory_order_acquire));
        std::array<RtMidiMapping, kMaxMappings> next {};
        std::size_t nextCount = 0;

        for (std::size_t i = 0; i < snapshots_[cur].count && nextCount < kMaxMappings; ++i)
        {
            const auto& m = snapshots_[cur].items[i];
            const bool sameTarget = (learnTargetIndex_ >= 0 && m.targetIndex == learnTargetIndex_) ||
                                    (learnTargetKey_[0] != '\0' && std::strcmp(m.targetKey, learnTargetKey_) == 0);
            if (learnMode_ == MidiLearnMode::Replace && sameTarget)
                continue;
            next[nextCount++] = m;
        }

        bool duplicate = false;
        for (std::size_t i = 0; i < nextCount; ++i)
        {
            const auto& m = next[i];
            const bool sameTarget = (learnTargetIndex_ >= 0 && m.targetIndex == learnTargetIndex_) ||
                                    (learnTargetKey_[0] != '\0' && std::strcmp(m.targetKey, learnTargetKey_) == 0);
            if (sameTarget && m.sourceType == cap.sourceType && m.number == cap.number &&
                (m.channel == 0 || m.channel == cap.channel))
            {
                duplicate = true;
                break;
            }
        }

        if (!duplicate && nextCount < kMaxMappings)
        {
            RtMidiMapping m {};
            m.sourceType = cap.sourceType;
            m.channel = 0; // Default Omni so hardware works on any channel
            m.number = cap.number;
            m.targetIndex = learnTargetIndex_;
            copyTargetKey(m.targetKey, learnTargetKey_);
            m.minNorm = 0.0f;
            m.maxNorm = 1.0f;
            m.invert = false;
            m.curve = MidiLearnCurveType::Linear;
            next[nextCount++] = m;
        }

        learnTargetIndex_ = -1;
        learnTargetKey_[0] = '\0';
        learnMode_ = MidiLearnMode::None;
        publishUnlocked(std::span<const RtMidiMapping>(next.data(), nextCount));
        return true;
    }

    [[nodiscard]] std::size_t getMappingCount() const noexcept
    {
        const int slot = activeSlot_.load(std::memory_order_acquire);
        return snapshots_[slot].count;
    }

    [[nodiscard]] bool getMappingAt(std::size_t idx, RtMidiMapping& out) const noexcept
    {
        const int slot = enterReader();
        const bool ok = idx < snapshots_[slot].count;
        if (ok)
            out = snapshots_[slot].items[idx];
        leaveReader(slot);
        return ok;
    }

    bool drainStateChangedFlag() noexcept
    {
        return stateChangedPending_.exchange(false, std::memory_order_acq_rel);
    }

    void markStateChanged() noexcept
    {
        tableVersion_.fetch_add(1, std::memory_order_acq_rel);
        stateChangedPending_.store(true, std::memory_order_release);
    }

    bool drainLastActivity(RtMidiActivity& out) noexcept
    {
        if (!activityPending_.exchange(false, std::memory_order_acq_rel))
            return false;
        for (int attempt = 0; attempt < 4; ++attempt)
        {
            const std::uint32_t s1 = activitySeq_.load(std::memory_order_acquire);
            if ((s1 & 1u) != 0u)
                continue;
            const RtMidiActivity copy = lastActivity_;
            const std::uint32_t s2 = activitySeq_.load(std::memory_order_acquire);
            if (s1 == s2)
            {
                out = copy;
                return out.valid;
            }
        }
        return false;
    }

    // --- Audio-thread zero-allocation paths ---
    template <typename Callback>
    bool handleIncomingSourceFast(
        MidiLearnSourceType sourceType,
        int channel,
        int number,
        float normalizedValue,
        int rawValue,
        Callback&& onMatch) noexcept
    {
        if (sourceType == MidiLearnSourceType::CC && isProtectedCC(number))
            return false;

        recordActivityRt(sourceType, channel, number, normalizedValue, rawValue);

        if (isLearningAtomic_.load(std::memory_order_acquire))
        {
            bool expectedArmed = true;
            if (isLearningAtomic_.compare_exchange_strong(expectedArmed, false, std::memory_order_acq_rel))
            {
                int expectedState = 0;
                if (pendingLearnState_.compare_exchange_strong(expectedState, 1, std::memory_order_acq_rel))
                {
                    pendingCapture_ = PendingLearnCapture { sourceType, channel, number };
                    pendingLearnState_.store(2, std::memory_order_release);
                }
                tableVersion_.fetch_add(1, std::memory_order_acq_rel);
                stateChangedPending_.store(true, std::memory_order_release);
                return true;
            }
        }

        RtMidiMapping matched[kMaxMatchesPerEvent];
        std::size_t matchCount = 0;

        const int slot = enterReader();
        const auto& snap = snapshots_[slot];
        for (std::size_t i = 0; i < snap.count; ++i)
        {
            const auto& m = snap.items[i];
            if (m.sourceType == sourceType && m.number == number && (m.channel == 0 || m.channel == channel))
            {
                if (matchCount < kMaxMatchesPerEvent)
                    matched[matchCount++] = m;
            }
        }
        leaveReader(slot);

        if (matchCount == 0)
            return false;

        for (std::size_t i = 0; i < matchCount; ++i)
        {
            const auto& m = matched[i];
            const float outNorm = evaluateMappingValue(m, normalizedValue);
            onMatch(m.targetIndex, std::string_view(m.targetKey), outNorm);
        }
        return true;
    }

    template <typename Callback>
    bool handleIncomingCCFast(int channel, int ccNumber, int rawValue, Callback&& onMatch) noexcept
    {
        return handleIncomingSourceFast(
            MidiLearnSourceType::CC,
            channel,
            ccNumber,
            std::clamp(static_cast<float>(rawValue) / 127.0f, 0.0f, 1.0f),
            rawValue,
            onMatch);
    }

private:
    struct RtSnapshot
    {
        RtMidiMapping items[kMaxMappings] {};
        std::size_t count { 0 };
    };

    int enterReader() const noexcept
    {
        int slot = activeSlot_.load(std::memory_order_acquire);
        for (;;)
        {
            readers_[slot].fetch_add(1, std::memory_order_acq_rel);
            const int confirmed = activeSlot_.load(std::memory_order_acquire);
            if (confirmed == slot)
                return slot;
            readers_[slot].fetch_sub(1, std::memory_order_release);
            slot = confirmed;
        }
    }

    void leaveReader(int slot) const noexcept
    {
        readers_[slot].fetch_sub(1, std::memory_order_release);
    }

    void publishUnlocked(std::span<const RtMidiMapping> mappings) noexcept
    {
        const int cur = activeSlot_.load(std::memory_order_relaxed);
        const int next = 1 - cur;
        while (readers_[next].load(std::memory_order_acquire) != 0)
        {
            // Spin until any concurrent audio reader finishes the old inactive slot
        }

        const std::size_t count = std::min(mappings.size(), kMaxMappings);
        snapshots_[next].count = count;
        for (std::size_t i = 0; i < count; ++i)
            snapshots_[next].items[i] = mappings[i];

        activeSlot_.store(next, std::memory_order_release);
        tableVersion_.fetch_add(1, std::memory_order_acq_rel);
        stateChangedPending_.store(true, std::memory_order_release);
    }

    void recordActivityRt(MidiLearnSourceType sourceType,
                          int channel,
                          int number,
                          float normalizedValue,
                          int rawValue) noexcept
    {
        const std::uint32_t seq = activitySeq_.load(std::memory_order_relaxed);
        activitySeq_.store(seq + 1u, std::memory_order_release);
        lastActivity_ = RtMidiActivity { true, sourceType, channel, number, normalizedValue, rawValue };
        activitySeq_.store(seq + 2u, std::memory_order_release);
        activityPending_.store(true, std::memory_order_release);
    }

    std::mutex writeMutex_;
    RtSnapshot snapshots_[2] {};
    std::atomic<int> activeSlot_ { 0 };
    mutable std::atomic<int> readers_[2] { 0, 0 };

    std::atomic<bool> isLearningAtomic_ { false };
    std::atomic<int> pendingLearnState_ { 0 }; // 0 = idle, 1 = writing, 2 = captured
    PendingLearnCapture pendingCapture_ {};

    int learnTargetIndex_ { -1 };
    char learnTargetKey_[64] {};
    MidiLearnMode learnMode_ { MidiLearnMode::None };

    std::atomic<int> tableVersion_ { 0 };
    std::atomic<bool> stateChangedPending_ { false };

    RtMidiActivity lastActivity_ {};
    std::atomic<std::uint32_t> activitySeq_ { 0 };
    std::atomic<bool> activityPending_ { false };
};

} // namespace abd::hw
