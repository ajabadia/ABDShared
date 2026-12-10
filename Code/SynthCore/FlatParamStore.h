#pragma once

#include <SynthCore/EngineTypes.h>

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <span>
#include <string_view>
#include <unordered_map>

namespace abd::synth
{

/**
 * @brief Lightweight metadata describing a single slot in FlatParamStore.
 */
struct FlatParamSlotMeta
{
    const char* id { "" };
    float minValue { 0.0f };
    float maxValue { 1.0f };
    float defaultValue { 0.0f };
    bool isDiscrete { false };
};

/**
 * @brief Pure C++20 flat atomic parameter store (0 JUCE, 0 allocations on audio thread).
 *
 * Designed as the single shared backing store for DSP cores across JUCE-free
 * hosts (CLAP/VST3/VST2/AUv2 via PluginWrapper, WASM, headless CLI/tests).
 */
template <std::size_t MaxSlots = 512>
class FlatParamStore
{
public:
    static constexpr std::size_t kMaxSlots = MaxSlots;
    static constexpr std::size_t kNoSlot = static_cast<std::size_t>(-1);
    using DomainOfFn = float (*)(void*, const char*, float) noexcept;

    FlatParamStore() noexcept = default;

    explicit FlatParamStore(std::span<const FlatParamSlotMeta> slots)
    {
        init(slots);
    }

    /**
     * @brief Clears previous slots and registers a contiguous descriptor table.
     * Call on setup/main thread only (reserves the string lookup map once).
     */
    void init(std::span<const FlatParamSlotMeta> slots)
    {
        idToSlot_.clear();
        const std::size_t limit = std::min(slots.size(), MaxSlots);
        idToSlot_.reserve(limit);
        count_ = limit;

        for (std::size_t i = 0; i < limit; ++i)
        {
            meta_[i] = normalizeMeta(slots[i]);
            if (meta_[i].id != nullptr && meta_[i].id[0] != '\0')
                idToSlot_[std::string_view(meta_[i].id)] = i;
        }
        resetToDefaults();
    }

    /**
     * @brief Appends a single slot during initialization. Returns slot index or kNoSlot.
     */
    std::size_t registerSlot(const FlatParamSlotMeta& meta)
    {
        if (count_ >= MaxSlots)
            return kNoSlot;
        const std::size_t idx = count_++;
        meta_[idx] = normalizeMeta(meta);
        if (meta_[idx].id != nullptr && meta_[idx].id[0] != '\0')
            idToSlot_[std::string_view(meta_[idx].id)] = idx;
        values_[idx].store(clampValue(meta_[idx], meta_[idx].defaultValue), std::memory_order_relaxed);
        return idx;
    }

    /**
     * @brief Restores all registered slots to their clamped default values (RT-safe).
     */
    void resetToDefaults() noexcept
    {
        for (std::size_t i = 0; i < count_; ++i)
            values_[i].store(clampValue(meta_[i], meta_[i].defaultValue), std::memory_order_relaxed);
    }

    [[nodiscard]] std::size_t size() const noexcept { return count_; }

    [[nodiscard]] std::size_t resolveSlot(std::string_view id) const noexcept
    {
        const auto it = idToSlot_.find(id);
        return (it != idToSlot_.end()) ? it->second : kNoSlot;
    }

    [[nodiscard]] const FlatParamSlotMeta* getMeta(std::size_t slot) const noexcept
    {
        return (slot < count_) ? &meta_[slot] : nullptr;
    }

    bool setRaw(const char* id, float val) noexcept
    {
        if (id == nullptr)
            return false;
        const std::size_t slot = resolveSlot(std::string_view(id));
        if (slot == kNoSlot)
            return false;
        values_[slot].store(clampValue(meta_[slot], val), std::memory_order_relaxed);
        return true;
    }

    bool setNormalized(const char* id, float norm01) noexcept
    {
        if (id == nullptr)
            return false;
        const std::size_t slot = resolveSlot(std::string_view(id));
        if (slot == kNoSlot)
            return false;
        const auto& m = meta_[slot];
        const float n = std::clamp(std::isfinite(norm01) ? norm01 : 0.0f, 0.0f, 1.0f);
        const float raw = m.minValue + n * (m.maxValue - m.minValue);
        values_[slot].store(clampValue(m, raw), std::memory_order_relaxed);
        return true;
    }

    [[nodiscard]] float getRaw(const char* id, float fallback = 0.0f) const noexcept
    {
        if (id == nullptr)
            return fallback;
        const std::size_t slot = resolveSlot(std::string_view(id));
        return (slot != kNoSlot) ? values_[slot].load(std::memory_order_relaxed) : fallback;
    }

    [[nodiscard]] float getSlot(std::size_t slot) const noexcept
    {
        return (slot < count_) ? values_[slot].load(std::memory_order_relaxed) : 0.0f;
    }

    void setSlot(std::size_t slot, float val) noexcept
    {
        if (slot < count_)
            values_[slot].store(clampValue(meta_[slot], val), std::memory_order_relaxed);
    }

    [[nodiscard]] std::atomic<float>* getAtomicPtr(const char* id) noexcept
    {
        if (id == nullptr)
            return nullptr;
        const std::size_t slot = resolveSlot(std::string_view(id));
        return (slot != kNoSlot) ? &values_[slot] : nullptr;
    }

    /**
     * @brief Builds a zero-allocation ParamReadContext bound to this store.
     */
    [[nodiscard]] ParamReadContext makeReadContext(DomainOfFn domainOf = nullptr) const noexcept
    {
        ParamReadContext ctx {};
        ctx.userData = const_cast<FlatParamStore*>(this);
        ctx.getFloat = [](void* ud, const char* id, float fallback) noexcept -> float
        {
            return static_cast<const FlatParamStore*>(ud)->getRaw(id, fallback);
        };
        ctx.getBool = [](void* ud, const char* id) noexcept -> bool
        {
            return static_cast<const FlatParamStore*>(ud)->getRaw(id, 0.0f) > 0.5f;
        };
        ctx.getInt = [](void* ud, const char* id) noexcept -> int
        {
            return static_cast<int>(std::lround(static_cast<const FlatParamStore*>(ud)->getRaw(id, 0.0f)));
        };
        ctx.domainOf = domainOf;
        return ctx;
    }

private:
    static FlatParamSlotMeta normalizeMeta(FlatParamSlotMeta meta) noexcept
    {
        if (meta.maxValue < meta.minValue)
            std::swap(meta.minValue, meta.maxValue);
        return meta;
    }

    static float clampValue(const FlatParamSlotMeta& m, float val) noexcept
    {
        float v = std::isfinite(val) ? val : m.defaultValue;
        v = std::clamp(v, m.minValue, m.maxValue);
        if (m.isDiscrete)
            v = std::clamp(std::round(v), m.minValue, m.maxValue);
        return v;
    }

    std::array<FlatParamSlotMeta, MaxSlots> meta_ {};
    std::array<std::atomic<float>, MaxSlots> values_ {};
    std::unordered_map<std::string_view, std::size_t> idToSlot_;
    std::size_t count_ { 0 };
};

} // namespace abd::synth
