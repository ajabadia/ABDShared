#pragma once
// MidiScaleHarmonizer.h — RT-safe Scale Quantizer & Diatonic Harmonizer.
// Tracks active mapped/harmony notes in a fixed 128-entry table to guarantee zero stuck notes.

#include <algorithm>
#include <array>
#include <cstdint>

namespace abd::midi_fx
{

class MidiScaleHarmonizer
{
public:
    enum class ScaleType : std::uint8_t
    {
        kChromatic = 0,
        kMajor = 1,
        kMinor = 2,
        kDorian = 3,
        kPhrygian = 4,
        kMixolydian = 5,
        kPentMaj = 6,
        kPentMin = 7
    };

    enum class HarmonyMode : std::uint8_t
    {
        kOff = 0,
        kThird = 1,
        kFifth = 2,
        kOctUp = 3,
        kOctDown = 4
    };

    void reset() noexcept
    {
        for (auto& e : active_) e = ActiveEntry {};
    }

    void setParameters(bool enabled, int rootSemitone, ScaleType scale, HarmonyMode harmony, float harmLevel01) noexcept
    {
        enabled_ = enabled;
        root_ = ((rootSemitone % 12) + 12) % 12;
        scale_ = scale;
        harmony_ = harmony;
        harmLevel01_ = std::clamp(harmLevel01, 0.0f, 1.0f);
    }

    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }

    [[nodiscard]] int snapToScale(int midiNote) const noexcept
    {
        const int note = std::clamp(midiNote, 0, 127);
        if (!enabled_ || scale_ == ScaleType::kChromatic) return note;
        const std::uint16_t mask = maskFor(scale_);
        for (int dist = 0; dist <= 11; ++dist)
        {
            const int up = note + dist;
            if (up <= 127 && inMask(up, mask)) return up;
            const int dn = note - dist;
            if (dn >= 0 && inMask(dn, mask)) return dn;
        }
        return note;
    }

    [[nodiscard]] int computeHarmonyNote(int snappedNote) const noexcept
    {
        if (harmony_ == HarmonyMode::kOff) return -1;
        if (harmony_ == HarmonyMode::kOctUp) return (snappedNote + 12 <= 127) ? (snappedNote + 12) : -1;
        if (harmony_ == HarmonyMode::kOctDown) return (snappedNote - 12 >= 0) ? (snappedNote - 12) : -1;

        const int steps = (harmony_ == HarmonyMode::kThird) ? 2 : 4; // diatonic 3rd or 5th
        if (scale_ == ScaleType::kChromatic)
        {
            const int semi = (harmony_ == HarmonyMode::kThird) ? 4 : 7;
            return (snappedNote + semi <= 127) ? (snappedNote + semi) : -1;
        }
        const std::uint16_t mask = maskFor(scale_);
        int found = 0;
        for (int n = snappedNote + 1; n <= 127; ++n)
        {
            if (inMask(n, mask))
            {
                ++found;
                if (found == steps) return n;
            }
        }
        return -1;
    }

    template <typename EmitFn>
    void noteOn(int inNote, float velocity01, EmitFn&& emit) noexcept
    {
        const int key = std::clamp(inNote, 0, 127);
        if (active_[key].active) noteOff(key, emit);

        if (!enabled_)
        {
            active_[key] = { static_cast<std::uint8_t>(key), 0u, true, false };
            emit(key, velocity01, true);
            return;
        }

        const int snapped = snapToScale(key);
        const int harm = computeHarmonyNote(snapped);
        const bool hasHarm = (harm >= 0 && harm != snapped && harmLevel01_ > 0.001f);

        active_[key] = {
            static_cast<std::uint8_t>(snapped),
            static_cast<std::uint8_t>(hasHarm ? harm : 0),
            true,
            hasHarm
        };
        emit(snapped, velocity01, true);
        if (hasHarm)
            emit(harm, std::clamp(velocity01 * harmLevel01_, 0.01f, 1.0f), true);
    }

    template <typename EmitFn>
    void noteOff(int inNote, EmitFn&& emit) noexcept
    {
        const int key = std::clamp(inNote, 0, 127);
        const auto entry = active_[key];
        active_[key].active = false;
        if (!entry.active)
        {
            emit(key, 0.0f, false);
            return;
        }
        emit(static_cast<int>(entry.snapped), 0.0f, false);
        if (entry.hasHarm)
            emit(static_cast<int>(entry.harm), 0.0f, false);
    }

private:
    struct ActiveEntry
    {
        std::uint8_t snapped { 0 };
        std::uint8_t harm { 0 };
        bool active { false };
        bool hasHarm { false };
    };

    [[nodiscard]] static constexpr std::uint16_t maskFor(ScaleType s) noexcept
    {
        switch (s)
        {
            case ScaleType::kChromatic:  return 0x0FFFu;
            case ScaleType::kMajor:      return 0x0AB5u; // 0,2,4,5,7,9,11
            case ScaleType::kMinor:      return 0x05ADu; // 0,2,3,5,7,8,10
            case ScaleType::kDorian:     return 0x06ADu; // 0,2,3,5,7,9,10
            case ScaleType::kPhrygian:   return 0x05ABu; // 0,1,3,5,7,8,10
            case ScaleType::kMixolydian: return 0x06B5u; // 0,2,4,5,7,9,10
            case ScaleType::kPentMaj:    return 0x0295u; // 0,2,4,7,9
            case ScaleType::kPentMin:    return 0x04A9u; // 0,3,5,7,10
        }
        return 0x0FFFu;
    }

    [[nodiscard]] bool inMask(int midiNote, std::uint16_t mask) const noexcept
    {
        const int deg = ((midiNote - root_) % 12 + 12) % 12;
        return (mask & static_cast<std::uint16_t>(1u << deg)) != 0u;
    }

    std::array<ActiveEntry, 128> active_ {};
    bool enabled_ { false };
    int root_ { 0 };
    ScaleType scale_ { ScaleType::kChromatic };
    HarmonyMode harmony_ { HarmonyMode::kOff };
    float harmLevel01_ { 0.8f };
};

} // namespace abd::midi_fx
