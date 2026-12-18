#pragma once
// OversampledOutput2x.h — Generic 2x global output stage for any VA engine.
// 2x input -> linear-phase FIR decimation (per channel) -> one-pole LP -> biquad LP2.
// Bit-exact via flushDenorm on every stage. Header-only, zero JUCE, zero heap in audio path.
// Strictly < 300 lines.

#include <algorithm>
#include <cmath>
#include <vector>

#include <DspCore/DspSafety.h>


namespace abd::dsp
{
// Kaiser-windowed linear-phase low-pass FIR, generated at prepare time.
// push(x) returns true and writes the decimated output every second call.
class FirLowpass
{
public:
    void prepare(double sampleRate, int numTaps, double cutoffHz) noexcept
    {
        sr_ = std::max(sampleRate, 8000.0);
        taps_.assign(static_cast<std::size_t>(numTaps), 0.0f);
        buf_.assign(static_cast<std::size_t>(numTaps), 0.0f);
        pos_ = 0;
        toggle_ = false;
        if (numTaps <= 0) return;
        const int N = numTaps;
        const double M = static_cast<double>(N - 1);
        const double beta = 8.6;            // ~75 dB stopband
        const double center = M / 2.0;
        const double fc = std::clamp(cutoffHz / (0.5 * sr_), 1e-4, 0.49);
        auto i0 = [](double x) {
            double s = 1.0, t = 1.0;
            for (int k = 1; k < 30; ++k) { t *= (x / (2.0 * k)) * (x / (2.0 * k)); s += t; }
            return s;
        };
        const double i0b = i0(beta);
        double sum = 0.0;
        for (int k = 0; k < N; ++k)
        {
            const double m = k - center;
            const double r = 2.0 * k / M - 1.0;
            const double sinc = (m == 0.0) ? fc : std::sin(kPi * 2.0 * fc * m) / (kPi * m);
            const double w = i0(beta * std::sqrt(std::max(0.0, 1.0 - r * r))) / i0b;
            taps_[static_cast<std::size_t>(k)] = static_cast<float>(sinc * w);
            sum += taps_[static_cast<std::size_t>(k)];
        }
        for (auto& t : taps_) t /= static_cast<float>(sum);
    }

    void reset() noexcept { std::fill(buf_.begin(), buf_.end(), 0.0f); pos_ = 0; toggle_ = false; }

    [[nodiscard]] bool push(float x, float& out) noexcept
    {
        if (taps_.empty()) { out = x; return true; }
        buf_[static_cast<std::size_t>(pos_)] = x;
        pos_ = (pos_ + 1) % static_cast<int>(taps_.size());
        toggle_ = !toggle_;
        if (!toggle_) return false;
        double acc = 0.0;
        int j = pos_;
        for (std::size_t k = 0; k < taps_.size(); ++k)
        {
            acc += taps_[k] * buf_[static_cast<std::size_t>(j)];
            j = (j + 1) % static_cast<int>(taps_.size());
        }
        out = flushDenorm(static_cast<float>(acc));
        return true;
    }

private:
    static constexpr double kPi = 3.14159265358979323846;
    double sr_{48000.0};
    std::vector<float> taps_;
    std::vector<float> buf_;
    int pos_{0};
    bool toggle_{false};
};

// One-pole low-pass.
class Lp1
{
public:
    void prepare(double sampleRate, double cutoffHz) noexcept
    {
        sr_ = std::max(sampleRate, 8000.0);
        const double rc = 1.0 / (2.0 * kPi * std::max(cutoffHz, 1.0));
        a_ = static_cast<float>(1.0 - std::exp(-1.0 / (sr_ * rc)));
        z_ = 0.0f;
    }
    void reset() noexcept { z_ = 0.0f; }
    [[nodiscard]] float process(float x) noexcept
    {
        z_ = flushDenorm(z_ + a_ * (x - z_));
        return z_;
    }
private:
    static constexpr double kPi = 3.14159265358979323846;
    double sr_{48000.0};
    float a_{0.0f};
    float z_{0.0f};
};

// 2-pole Butterworth low-pass (biquad).
class BiquadLp2
{
public:
    void prepare(double sampleRate, double cutoffHz, double q) noexcept
    {
        sr_ = std::max(sampleRate, 8000.0);
        const double w = std::tan(kPi * std::min(cutoffHz, 0.45 * sr_) / sr_);
        const double n0 = 1.0 + w / q + w * w;
        b0_ = static_cast<float>(w * w / n0);
        b1_ = static_cast<float>(2.0 * b0_);
        b2_ = b0_;
        a1_ = static_cast<float>(2.0 * (w * w - 1.0) / n0);
        a2_ = static_cast<float>((1.0 - w / q + w * w) / n0);
        z1_ = z2_ = 0.0f;
    }
    void reset() noexcept { z1_ = z2_ = 0.0f; }
    [[nodiscard]] float process(float x) noexcept
    {
        float o = flushDenorm(b0_ * x + z1_);
        z1_ = flushDenorm(b1_ * x - a1_ * o + z2_);
        z2_ = flushDenorm(b2_ * x - a2_ * o);
        return o;
    }
private:
    static constexpr double kPi = 3.14159265358979323846;
    double sr_{48000.0};
    float b0_{1.0f}, b1_{0.0f}, b2_{0.0f};
    float a1_{0.0f}, a2_{0.0f};
    float z1_{0.0f}, z2_{0.0f};
};

// Complete 2x output stage: 2x input -> decimate by 2 with FIR (per channel) -> LP1 -> biquad LP2.
// Defaults match the ABDPro008 calibration: 95-tap FIR @0.46*Nyquist, LP1 17 kHz, biquad 41 kHz Q=1.2.
class OversampledOutput2x
{
public:
    void prepare(double sampleRate,
                 int firTaps = 95,
                 double firCutoffRel = 0.46,   // fraction of output Nyquist
                 double lp1CutoffHz = 17000.0,
                 double lp2CutoffHz = 41000.0,
                 double lp2Q = 1.2) noexcept
    {
        const double sr = std::max(sampleRate, 8000.0);
        const double firHz = std::clamp(firCutoffRel, 1e-4, 0.49) * 0.5 * sr;
        firL_.prepare(sr, firTaps, firHz);
        firR_.prepare(sr, firTaps, firHz);
        lp1L_.prepare(sr, lp1CutoffHz);
        lp1R_.prepare(sr, lp1CutoffHz);
        lp2L_.prepare(sr, lp2CutoffHz, lp2Q);
        lp2R_.prepare(sr, lp2CutoffHz, lp2Q);
        reset();
    }
    void reset() noexcept
    {
        firL_.reset(); firR_.reset();
        lp1L_.reset(); lp1R_.reset();
        lp2L_.reset(); lp2R_.reset();
    }

    // Push one internal (2x) stereo sample. Every second call returns the decimated, filtered stereo output.
    [[nodiscard]] bool pushStereo(float xL, float xR, float& outL, float& outR) noexcept
    {
        float dL = 0.0f, dR = 0.0f;
        const bool emitL = firL_.push(xL, dL);
        const bool emitR = firR_.push(xR, dR);
        if (!emitL || !emitR) { outL = xL; outR = xR; return false; }
        const float yL = lp1L_.process(dL);
        const float yR = lp1R_.process(dR);
        outL = flushDenorm(lp2L_.process(yL));
        outR = flushDenorm(lp2R_.process(yR));
        return true;
    }

private:
    FirLowpass firL_, firR_;
    Lp1 lp1L_, lp1R_;
    BiquadLp2 lp2L_, lp2R_;
};

} // namespace abd::dsp
