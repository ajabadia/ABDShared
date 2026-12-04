#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace abd::trdrums
{
inline constexpr float kSilenceThreshold = 1.0f / 65536.0f;
inline constexpr double kPi = 3.14159265358979323846;

class DoubleTeeResonator final
{
public:
    void prepare(double sampleRate) noexcept;
    void trigger(float freqHz, float decaySec, float amplitude, float sweepRatio = 1.0f) noexcept;
    [[nodiscard]] float tick() noexcept;
    void silence() noexcept;
    [[nodiscard]] bool isIdle() const noexcept { return env_ <= kSilenceThreshold; }

private:
    double sampleRate_ { 44100.0 };
    float coeff_ { 0.0f };
    float targetCoeff_ { 0.0f };
    float glide_ { 0.0f };
    float decayCoeff_ { 0.0f };
    float y1_ { 0.0f };
    float y2_ { 0.0f };
    float env_ { 0.0f };
    float envDecay_ { 0.0f };
};

class Xorshift32 final
{
public:
    explicit Xorshift32(std::uint32_t seed = 0x9E3779B9u) noexcept : state_(seed | 1u) {}
    void seed(std::uint32_t value) noexcept { state_ = value | 1u; }
    [[nodiscard]] float nextFloat() noexcept
    {
        std::uint32_t x = state_;
        x ^= x << 13; x ^= x >> 17; x ^= x << 5;
        state_ = x;
        return static_cast<float>(x >> 8) * (2.0f / 16777216.0f) - 1.0f;
    }

private:
    std::uint32_t state_ { 0x9E3779B9u };
};

class BandPassSvf final
{
public:
    void setFrequency(double sampleRate, float freqHz, float q) noexcept;
    void reset() noexcept { low_ = 0.0f; band_ = 0.0f; }
    [[nodiscard]] float tick(float input) noexcept
    {
        low_ += f_ * band_;
        const float high = input - low_ - q_ * band_;
        band_ += f_ * high;
        return band_;
    }

private:
    float f_ { 0.1f };
    float q_ { 1.0f };
    float low_ { 0.0f };
    float band_ { 0.0f };
};

class HighPass1Pole final
{
public:
    void setCutoff(double sampleRate, float freqHz) noexcept
    {
        const double sr = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        const double f = std::clamp<double>(freqHz, 20.0, sr * 0.45);
        alpha_ = static_cast<float>(1.0 / (1.0 + 2.0 * kPi * f / sr));
    }
    void reset() noexcept { prevX_ = 0.0f; prevY_ = 0.0f; }
    [[nodiscard]] float tick(float x) noexcept
    {
        const float y = alpha_ * (prevY_ + x - prevX_);
        prevX_ = x;
        prevY_ = y;
        return y;
    }

private:
    float alpha_ { 0.8f };
    float prevX_ { 0.0f };
    float prevY_ { 0.0f };
};

class ClickTransient final
{
public:
    void prepare(double sampleRate) noexcept;
    void trigger(float amplitude, float decaySec) noexcept;
    void silence() noexcept { env_ = 0.0f; }
    /** Silencio y PRNG sembrado: mismo estado que recien construido. */
    void reset() noexcept { silence(); noise_.seed(kNoiseSeed); }
    [[nodiscard]] float tick() noexcept;
    [[nodiscard]] bool isIdle() const noexcept { return env_ <= kSilenceThreshold; }

private:
    static constexpr std::uint32_t kNoiseSeed { 0x9E3779B9u };
    Xorshift32 noise_ { kNoiseSeed };
    double sampleRate_ { 44100.0 };
    float env_ { 0.0f };
    float decay_ { 0.0f };
};

class NoiseClapBurst final
{
public:
    void prepare(double sampleRate) noexcept;
    void trigger(float amplitude, float decaySec) noexcept;
    void silence() noexcept { env_ = 0.0f; tapsRemaining_ = 0; }
    /** Silencio, filtro limpio y PRNG sembrado: mismo estado que recien construido. */
    void reset() noexcept
    {
        silence();
        tapTimer_ = 0;
        tapAmp_ = 0.0f;
        filter_.reset();
        noise_.seed(kNoiseSeed);
    }
    [[nodiscard]] float tick() noexcept;
    [[nodiscard]] bool isIdle() const noexcept { return env_ <= kSilenceThreshold && tapsRemaining_ <= 0; }

private:
    static constexpr std::uint32_t kNoiseSeed { 0x13579BDFu };
    Xorshift32 noise_ { kNoiseSeed };
    BandPassSvf filter_ {};
    double sampleRate_ { 44100.0 };
    float env_ { 0.0f };
    float decay_ { 0.0f };
    int tapTimer_ { 0 };
    int tapInterval_ { 480 };
    int tapsRemaining_ { 0 };
    float tapAmp_ { 0.0f };
};

class SquareCluster6 final
{
public:
    void prepare(double sampleRate) noexcept;
    void trigger(float amplitude, float decaySec, float pitchRatio = 1.0f) noexcept;
    void silence() noexcept { env_ = 0.0f; }
    [[nodiscard]] float tick() noexcept;
    [[nodiscard]] bool isIdle() const noexcept { return env_ <= kSilenceThreshold; }

private:
    double sampleRate_ { 44100.0 };
    std::array<float, 6> phase_ {};
    std::array<float, 6> step_ {};
    float env_ { 0.0f };
    float decay_ { 0.0f };
};

class CowbellDualSquare final
{
public:
    void prepare(double sampleRate) noexcept;
    void trigger(float amplitude, float decaySec, float pitchRatio = 1.0f) noexcept;
    void silence() noexcept { env_ = 0.0f; }
    /** Silencio y filtro limpio: mismo estado que recien construido. */
    void reset() noexcept { silence(); p1_ = 0.0f; p2_ = 0.0f; bpf_.reset(); }
    [[nodiscard]] float tick() noexcept;
    [[nodiscard]] bool isIdle() const noexcept { return env_ <= kSilenceThreshold; }

private:
    BandPassSvf bpf_ {};
    double sampleRate_ { 44100.0 };
    float p1_ { 0.0f }, p2_ { 0.0f };
    float s1_ { 0.0f }, s2_ { 0.0f };
    float env_ { 0.0f };
    float decay_ { 0.0f };
};
} // namespace abd::trdrums
