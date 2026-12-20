#pragma once
// MidiVelocityShaper.h — RT-safe MIDI Velocity Curve & Window processor.
// Zero heap allocations, deterministic math, safe for audio-thread process().

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::midi_fx
{

class MidiVelocityShaper
{
public:
    enum class Curve : std::uint8_t
    {
        kLinear = 0,
        kSoft   = 1,
        kHard   = 2,
        kSCurve = 3,
        kFixed  = 4
    };

    void reset() noexcept {}

    void setParameters(bool enabled, Curve curve, int minMidi = 1, int maxMidi = 127, int fixedMidi = 100) noexcept
    {
        enabled_ = enabled;
        curve_ = curve;
        const int lo = std::clamp(minMidi, 1, 127);
        const int hi = std::clamp(maxMidi, 1, 127);
        min01_ = static_cast<float>(std::min(lo, hi)) / 127.0f;
        max01_ = static_cast<float>(std::max(lo, hi)) / 127.0f;
        fixed01_ = static_cast<float>(std::clamp(fixedMidi, 1, 127)) / 127.0f;
    }

    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }

    [[nodiscard]] float processVelocity(float velocity01) const noexcept
    {
        const float v = std::clamp(velocity01, 0.0f, 1.0f);
        if (!enabled_) return v;

        float shaped = v;
        switch (curve_)
        {
            case Curve::kLinear: shaped = v; break;
            case Curve::kSoft:   shaped = std::sqrt(v); break;
            case Curve::kHard:   shaped = v * v; break;
            case Curve::kSCurve: shaped = v * v * (3.0f - 2.0f * v); break;
            case Curve::kFixed:  shaped = fixed01_; break;
        }
        if (curve_ == Curve::kFixed)
            return std::clamp(shaped, min01_, max01_);
        return std::clamp(min01_ + shaped * (max01_ - min01_), min01_, max01_);
    }

private:
    bool enabled_ { false };
    Curve curve_ { Curve::kLinear };
    float min01_ { 1.0f / 127.0f };
    float max01_ { 1.0f };
    float fixed01_ { 100.0f / 127.0f };
};

} // namespace abd::midi_fx
