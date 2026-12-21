/*
  DspRolandTvf.h — Emulacion en punto fijo del filtro Roland TVF (Fujitsu MB87424A)
  usado en JD-800, JD-990, S-750, S-760, S-770 y SP-700.

  Clean-room: SVF Chamberlin en punto fijo Q28 con saturacion a +-TVF_FULL_SCALE,
  rounded_shift y registro de damping de 12 bits ((damping * band) >> 12).
  Incluye sobremuestreo 2x interno opcional en frecuencias altas para estabilidad
  incondicional hasta ~0.45 * fs. Header-only, 0 heap, RT-safe.
*/
#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::dsp
{

class RolandTvf
{
public:
    static constexpr int kSampleFracBits = 28;
    static constexpr int kCoeffFracBits = 28;
    static constexpr std::int32_t kFullScale = std::int32_t{ 1 } << kSampleFracBits;
    static constexpr float kPi = 3.14159265358979323846f;

    void prepare(double sampleRate) noexcept
    {
        sampleRate_ = (sampleRate > 1000.0) ? static_cast<float>(sampleRate) : 44100.0f;
        reset();
    }

    void reset() noexcept
    {
        low_ = 0;
        band_ = 0;
    }

    // mode: 0 = Off, 1 = LPF, 2 = BPF, 3 = HPF
    void setParams(int mode, float cutoffHz, float reso01) noexcept
    {
        mode_ = mode;
        if (mode_ <= 0) return;

        const float fc = std::clamp(cutoffHz, 20.0f, sampleRate_ * 0.45f);
        const float qNorm = std::clamp(reso01, 0.0f, 1.0f);

        // Usamos 2x paso interno cuando la frecuencia es alta para mantener
        // f < 1.0 y estabilidad exacta de la topologia MB87424A.
        oversample2x_ = (fc > sampleRate_ * 0.14f);
        const float effRate = oversample2x_ ? (sampleRate_ * 2.0f) : sampleRate_;

        const float fFloat = std::clamp(2.0f * std::sin(kPi * fc / effRate), 0.0005f, 0.96f);
        cutoffQ28_ = static_cast<std::int32_t>(std::llround(
            static_cast<double>(fFloat) * static_cast<double>(std::int32_t{ 1 } << kCoeffFracBits)));

        // Damping Q12 (0..8191): ~5792 = Butterworth (Q=0.707), ~220 = alta resonancia.
        const float invQ = 1.4142f * std::pow(0.045f, qNorm);
        dampingQ12_ = std::clamp(static_cast<std::int32_t>(std::llround(invQ * 4096.0f)), 160, 8191);
    }

    [[nodiscard]] float process(float x, bool twelveBitMode = false) noexcept
    {
        if (twelveBitMode)
            x = std::round(x * 2048.0f) * (1.0f / 2048.0f);

        if (mode_ <= 0) return x;

        const float clamped = std::clamp(x, -1.0f, 1.0f);
        const std::int32_t inQ28 = static_cast<std::int32_t>(
            std::llround(static_cast<double>(clamped) * static_cast<double>(kFullScale)));

        std::int32_t outQ28 = stepFixed(inQ28);
        if (oversample2x_)
            outQ28 = stepFixed(inQ28);

        return static_cast<float>(static_cast<double>(outQ28) / static_cast<double>(kFullScale));
    }

private:
    [[nodiscard]] static constexpr std::int64_t roundedShift(std::int64_t value, int bits) noexcept
    {
        const std::int64_t half = std::int64_t{ 1 } << (bits - 1);
        return (value + half - (value < 0 ? 1 : 0)) >> bits;
    }

    [[nodiscard]] static constexpr std::int32_t saturate(std::int64_t value) noexcept
    {
        if (value < -static_cast<std::int64_t>(kFullScale)) return -kFullScale;
        if (value > static_cast<std::int64_t>(kFullScale)) return kFullScale;
        return static_cast<std::int32_t>(value);
    }

    [[nodiscard]] std::int32_t stepFixed(std::int32_t sample) noexcept
    {
        const std::int64_t f = cutoffQ28_;
        const std::int32_t low = saturate(
            static_cast<std::int64_t>(low_) + roundedShift(f * band_, kCoeffFracBits));
        const std::int32_t high = saturate(
            static_cast<std::int64_t>(sample) - low
            - roundedShift(static_cast<std::int64_t>(dampingQ12_) * band_, 12));
        low_ = low;
        band_ = saturate(
            static_cast<std::int64_t>(band_) + roundedShift(f * high, kCoeffFracBits));

        switch (mode_)
        {
            case 2:  return band_; // BPF
            case 3:  return high;  // HPF
            default: return low;   // LPF
        }
    }

    float sampleRate_ { 44100.0f };
    int mode_ { 1 };
    bool oversample2x_ { false };
    std::int32_t cutoffQ28_ { 0 };
    std::int32_t dampingQ12_ { 5792 };
    std::int32_t low_ { 0 };
    std::int32_t band_ { 0 };
};

} // namespace abd::dsp
