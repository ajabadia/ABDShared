#pragma once

#include <algorithm>
#include <array>
#include <atomic>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <type_traits>
#if !defined(ABD_EMBEDDED_STATIC)
#include <vector>
#endif

namespace abd::synth
{
#if defined(ABD_EMBEDDED_FLOAT32)
using PhaseReal = float;
#else
using PhaseReal = double;
#endif

#ifndef ABD_EMBEDDED_MAX_BLOCK_SIZE
#define ABD_EMBEDDED_MAX_BLOCK_SIZE 256
#endif

struct MidiEvent
{
    std::uint8_t data[3] {0, 0, 0};
    std::uint8_t size = 0;
    int samplePosition = 0;

    [[nodiscard]] bool isNoteOn() const noexcept { return size >= 3 && (data[0] & 0xF0u) == 0x90u && (data[2] & 0x7Fu) > 0u; }
    [[nodiscard]] bool isNoteOff() const noexcept
    {
        if (size >= 2 && (data[0] & 0xF0u) == 0x80u) return true;
        return size >= 3 && (data[0] & 0xF0u) == 0x90u && (data[2] & 0x7Fu) == 0u;
    }
    [[nodiscard]] int getChannel() const noexcept { return (size >= 1) ? (static_cast<int>(data[0] & 0x0Fu) + 1) : 1; }
    [[nodiscard]] int getNoteNumber() const noexcept { return static_cast<int>(data[1] & 0x7Fu); }
    [[nodiscard]] float getFloatVelocity() const noexcept { return static_cast<float>(data[2] & 0x7Fu) / 127.0f; }
    [[nodiscard]] bool isPitchWheel() const noexcept { return size >= 3 && (data[0] & 0xF0u) == 0xE0u; }
    [[nodiscard]] int getPitchWheelValue() const noexcept { return static_cast<int>(data[1] & 0x7Fu) | (static_cast<int>(data[2] & 0x7Fu) << 7); }
    [[nodiscard]] bool isController() const noexcept { return size >= 3 && (data[0] & 0xF0u) == 0xB0u; }
    [[nodiscard]] int getControllerNumber() const noexcept { return static_cast<int>(data[1] & 0x7Fu); }
    [[nodiscard]] int getControllerValue() const noexcept { return static_cast<int>(data[2] & 0x7Fu); }
    [[nodiscard]] bool isAllNotesOff() const noexcept { return isController() && getControllerNumber() == 123; }
    [[nodiscard]] bool isAllSoundOff() const noexcept { return isController() && getControllerNumber() == 120; }
    [[nodiscard]] bool isChannelPressure() const noexcept { return size >= 2 && (data[0] & 0xF0u) == 0xD0u; }
    [[nodiscard]] int getChannelPressureValue() const noexcept { return static_cast<int>(data[1] & 0x7Fu); }
    [[nodiscard]] bool isAftertouch() const noexcept { return size >= 3 && (data[0] & 0xF0u) == 0xA0u; }
    [[nodiscard]] int getAfterTouchValue() const noexcept { return static_cast<int>(data[2] & 0x7Fu); }

    static MidiEvent noteOn(int ch, int note, float vel01, int pos = 0) noexcept
    {
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        const auto n = static_cast<std::uint8_t>(std::clamp(note, 0, 127));
        const auto v = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(vel01 * 127.0f)), 1, 127));
        return {{static_cast<std::uint8_t>(0x90u | c), n, v}, 3, pos};
    }
    static MidiEvent noteOff(int ch, int note, float vel01 = 0.0f, int pos = 0) noexcept
    {
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        const auto n = static_cast<std::uint8_t>(std::clamp(note, 0, 127));
        const auto v = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(vel01 * 127.0f)), 0, 127));
        return {{static_cast<std::uint8_t>(0x80u | c), n, v}, 3, pos};
    }
    static MidiEvent controller(int ch, int cc, int val, int pos = 0) noexcept
    {
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        return {{static_cast<std::uint8_t>(0xB0u | c), static_cast<std::uint8_t>(cc & 0x7F), static_cast<std::uint8_t>(val & 0x7F)}, 3, pos};
    }
    static MidiEvent pitchWheel(int ch, int val14, int pos = 0) noexcept
    {
        const int v = std::clamp(val14, 0, 16383);
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        return {{static_cast<std::uint8_t>(0xE0u | c), static_cast<std::uint8_t>(v & 0x7F), static_cast<std::uint8_t>((v >> 7) & 0x7F)}, 3, pos};
    }
    static MidiEvent channelPressure(int ch, int val, int pos = 0) noexcept
    {
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        return {{static_cast<std::uint8_t>(0xD0u | c), static_cast<std::uint8_t>(val & 0x7F), 0}, 2, pos};
    }
    static MidiEvent aftertouch(int ch, int note, int val, int pos = 0) noexcept
    {
        const auto c = static_cast<std::uint8_t>(std::clamp(ch - 1, 0, 15));
        return {{static_cast<std::uint8_t>(0xA0u | c), static_cast<std::uint8_t>(note & 0x7F), static_cast<std::uint8_t>(val & 0x7F)}, 3, pos};
    }
    static MidiEvent allNotesOff(int ch = 1, int pos = 0) noexcept { return controller(ch, 123, 0, pos); }
};
static_assert(std::is_trivially_copyable_v<MidiEvent>);

struct AudioBlockView
{
    static constexpr int kMaxChannels = 16;
    float* channels[kMaxChannels] {};
    int numChannels = 0;
    int numSamples = 0;

    AudioBlockView() = default;
    AudioBlockView(float* const* ptrs, int nCh, int nSamples) noexcept
        : numChannels(std::clamp(nCh, 0, kMaxChannels)), numSamples(std::max(0, nSamples))
    {
        for (int i = 0; i < numChannels; ++i) channels[i] = ptrs ? ptrs[i] : nullptr;
    }
    AudioBlockView(float* left, float* right, int nSamples) noexcept : numSamples(std::max(0, nSamples))
    {
        channels[0] = left;
        channels[1] = right;
        numChannels = (right != nullptr) ? 2 : ((left != nullptr) ? 1 : 0);
    }

    [[nodiscard]] int getNumChannels() const noexcept { return numChannels; }
    [[nodiscard]] int getNumSamples() const noexcept { return numSamples; }
    [[nodiscard]] float* getWritePointer(int ch, int offset = 0) noexcept
    {
        return (ch >= 0 && ch < numChannels && channels[ch] != nullptr) ? (channels[ch] + offset) : nullptr;
    }
    [[nodiscard]] const float* getReadPointer(int ch, int offset = 0) const noexcept
    {
        return (ch >= 0 && ch < numChannels && channels[ch] != nullptr) ? (channels[ch] + offset) : nullptr;
    }
    [[nodiscard]] float getSample(int ch, int s) const noexcept
    {
        const float* p = getReadPointer(ch);
        return (p != nullptr && s >= 0 && s < numSamples) ? p[s] : 0.0f;
    }
    void addSample(int ch, int s, float v) noexcept
    {
        if (float* p = getWritePointer(ch); p != nullptr && s >= 0 && s < numSamples) p[s] += v;
    }
    void clear() noexcept { clear(0, numSamples); }
    void clear(int startSample, int count) noexcept
    {
        const int s0 = std::max(0, startSample);
        const int n = std::min(count, numSamples - s0);
        if (n <= 0) return;
        for (int ch = 0; ch < numChannels; ++ch)
            if (channels[ch] != nullptr) std::memset(channels[ch] + s0, 0, static_cast<size_t>(n) * sizeof(float));
    }
    void copyFrom(int destCh, int destStart, const AudioBlockView& src, int srcCh, int srcStart, int count) noexcept
    {
        if (count <= 0) return;
        float* dst = getWritePointer(destCh, destStart);
        const float* sp = src.getReadPointer(srcCh, srcStart);
        if (dst != nullptr && sp != nullptr) std::memcpy(dst, sp, static_cast<size_t>(count) * sizeof(float));
    }
    void applyGain(float gain) noexcept
    {
        for (int ch = 0; ch < numChannels; ++ch)
            if (float* p = channels[ch])
                for (int s = 0; s < numSamples; ++s) p[s] *= gain;
    }
    void applyGainRamp(int startSample, int count, float startGain, float endGain) noexcept
    {
        const int s0 = std::max(0, startSample);
        const int n = std::min(count, numSamples - s0);
        if (n <= 0) return;
        const float step = (n > 1) ? (endGain - startGain) / static_cast<float>(n) : 0.0f;
        for (int ch = 0; ch < numChannels; ++ch)
        {
            if (float* p = channels[ch])
            {
                float g = startGain;
                for (int i = 0; i < n; ++i, g += step) p[s0 + i] *= g;
            }
        }
    }
    [[nodiscard]] float getMagnitude(int startSample, int count) const noexcept
    {
        const int s0 = std::max(0, startSample);
        const int n = std::min(count, numSamples - s0);
        float mag = 0.0f;
        for (int ch = 0; ch < numChannels; ++ch)
            if (const float* p = channels[ch])
                for (int i = 0; i < n; ++i) mag = std::max(mag, std::abs(p[s0 + i]));
        return mag;
    }
    [[nodiscard]] float getMagnitude(int ch, int startSample, int count) const noexcept
    {
        const float* p = getReadPointer(ch);
        if (p == nullptr) return 0.0f;
        const int s0 = std::max(0, startSample);
        const int n = std::min(count, numSamples - s0);
        float mag = 0.0f;
        for (int i = 0; i < n; ++i) mag = std::max(mag, std::abs(p[s0 + i]));
        return mag;
    }
};

struct AudioBlockStorage
{
    static constexpr int kStaticMaxChannels = 2;
    int numChannels = 0;
    int numSamples = 0;
    int capacitySamples = 0;
#if defined(ABD_EMBEDDED_STATIC)
    std::array<float, static_cast<size_t>(kStaticMaxChannels * ABD_EMBEDDED_MAX_BLOCK_SIZE)> storage {};
#else
    std::vector<float> storage;
#endif

    void setSize(int nCh, int nSamples, bool keepExisting = false, bool clearExtra = false, bool avoidRealloc = false)
    {
        (void) keepExisting;
        (void) avoidRealloc;
        const int reqCh = std::max(0, nCh);
        const int reqSamples = std::max(0, nSamples);
#if defined(ABD_EMBEDDED_STATIC)
        numChannels = std::min(reqCh, kStaticMaxChannels);
        capacitySamples = ABD_EMBEDDED_MAX_BLOCK_SIZE;
        numSamples = std::min(reqSamples, capacitySamples);
        if (clearExtra) clear();
#else
        if (reqCh * reqSamples > static_cast<int>(storage.size()))
        {
            storage.assign(static_cast<size_t>(reqCh * reqSamples), 0.0f);
            capacitySamples = reqSamples;
        }
        else if (clearExtra)
        {
            std::fill(storage.begin(), storage.end(), 0.0f);
        }
        numChannels = reqCh;
        numSamples = reqSamples;
        if (capacitySamples < reqSamples) capacitySamples = reqSamples;
#endif
    }

    [[nodiscard]] int getNumChannels() const noexcept { return numChannels; }
    [[nodiscard]] int getNumSamples() const noexcept { return numSamples; }
    [[nodiscard]] float* getWritePointer(int ch, int offset = 0) noexcept
    {
        if (ch < 0 || ch >= numChannels) return nullptr;
        const int stride = std::max(numSamples, capacitySamples);
        return storage.data() + static_cast<size_t>(ch) * static_cast<size_t>(stride) + offset;
    }
    [[nodiscard]] const float* getReadPointer(int ch, int offset = 0) const noexcept
    {
        if (ch < 0 || ch >= numChannels) return nullptr;
        const int stride = std::max(numSamples, capacitySamples);
        return storage.data() + static_cast<size_t>(ch) * static_cast<size_t>(stride) + offset;
    }
    void clear() noexcept { std::fill(storage.begin(), storage.end(), 0.0f); }
    void clear(int startSample, int count) noexcept { view(numSamples).clear(startSample, count); }
    void copyFrom(int destCh, int destStart, const AudioBlockView& src, int srcCh, int srcStart, int count) noexcept
    {
        view(numSamples).copyFrom(destCh, destStart, src, srcCh, srcStart, count);
    }
    void copyFrom(int destCh, int destStart, const AudioBlockStorage& src, int srcCh, int srcStart, int count) noexcept
    {
        view(numSamples).copyFrom(destCh, destStart, src.viewConst(src.numSamples), srcCh, srcStart, count);
    }
    [[nodiscard]] AudioBlockView view(int samples = -1) noexcept
    {
        float* ptrs[AudioBlockView::kMaxChannels] {};
        const int chs = std::min(numChannels, AudioBlockView::kMaxChannels);
        for (int c = 0; c < chs; ++c) ptrs[c] = getWritePointer(c);
        return AudioBlockView(ptrs, chs, (samples >= 0) ? std::min(samples, numSamples) : numSamples);
    }
    [[nodiscard]] AudioBlockView viewConst(int samples = -1) const noexcept
    {
        return const_cast<AudioBlockStorage*>(this)->view(samples);
    }
};

template <typename T>
class BlockBuffer
{
  public:
    void resize(int n)
    {
#if defined(ABD_EMBEDDED_STATIC)
        count_ = std::clamp(n, 0, ABD_EMBEDDED_MAX_BLOCK_SIZE);
#else
        data_.resize(static_cast<size_t>(std::max(0, n)));
        count_ = static_cast<int>(data_.size());
#endif
    }
    void fill(T val) noexcept
    {
        for (int i = 0; i < count_; ++i) data_[static_cast<size_t>(i)] = val;
    }
    [[nodiscard]] int size() const noexcept { return count_; }
    [[nodiscard]] bool isEmpty() const noexcept { return count_ == 0; }
    [[nodiscard]] T operator[](int i) const noexcept { return data_[static_cast<size_t>(i)]; }
    [[nodiscard]] T& operator[](int i) noexcept { return data_[static_cast<size_t>(i)]; }
    void set(int i, T val) noexcept { data_[static_cast<size_t>(i)] = val; }
    [[nodiscard]] T* getRawDataPointer() noexcept { return data_.data(); }
    [[nodiscard]] const T* getRawDataPointer() const noexcept { return data_.data(); }
    [[nodiscard]] T* data() noexcept { return data_.data(); }
    [[nodiscard]] const T* data() const noexcept { return data_.data(); }

  private:
#if defined(ABD_EMBEDDED_STATIC)
    std::array<T, ABD_EMBEDDED_MAX_BLOCK_SIZE> data_ {};
#else
    std::vector<T> data_;
#endif
    int count_ = 0;
};

class SpinLock
{
  public:
    void enter() const noexcept
    {
        while (flag_.test_and_set(std::memory_order_acquire)) {}
    }
    [[nodiscard]] bool tryEnter() const noexcept { return !flag_.test_and_set(std::memory_order_acquire); }
    void exit() const noexcept { flag_.clear(std::memory_order_release); }

    struct ScopedLockType
    {
        explicit ScopedLockType(const SpinLock& l) noexcept : lock(l) { lock.enter(); }
        ~ScopedLockType() noexcept { lock.exit(); }
        ScopedLockType(const ScopedLockType&) = delete;
        ScopedLockType& operator=(const ScopedLockType&) = delete;
        const SpinLock& lock;
    };
    struct ScopedTryLockType
    {
        explicit ScopedTryLockType(const SpinLock& l) noexcept : lock(l), locked(l.tryEnter()) {}
        ~ScopedTryLockType() noexcept { if (locked) lock.exit(); }
        [[nodiscard]] bool isLocked() const noexcept { return locked; }
        ScopedTryLockType(const ScopedTryLockType&) = delete;
        ScopedTryLockType& operator=(const ScopedTryLockType&) = delete;
        const SpinLock& lock;
        bool locked = false;
    };

  private:
    mutable std::atomic_flag flag_ = ATOMIC_FLAG_INIT;
};

struct ParamReadContext
{
    void* userData = nullptr;
    float (*getFloat)(void* userData, const char* id, float fallback) noexcept = nullptr;
    bool (*getBool)(void* userData, const char* id) noexcept = nullptr;
    int (*getInt)(void* userData, const char* id) noexcept = nullptr;
    float (*domainOf)(void* userData, const char* id, float normalized) noexcept = nullptr;
};

}  // namespace abd::synth
