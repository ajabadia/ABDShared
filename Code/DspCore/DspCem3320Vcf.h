#pragma once
// DspCem3320Vcf.h — Clean-room 4-pole OTA-C low-pass filter modeled after CEM3320.
// Features 2x internal oversampling, zero-delay-feedback (TPT) topology, leaky pole DC gain,
// bass-preserving Q-compensation (OUT4 - [RHF·OUT2 + RQ·LP(OUT2)]), soft OTA saturation,
// and an optional high-frequency cutoff warp + loop-gain-vs-CV slope (KSLOPE).
// Pure C++20 header-only (zero JUCE, zero heap allocation, RT-safe).
// Two calibration profiles are provided:
//   - Profile::pro800(): calibrated against the Behringer Pro-800 oracle (warp ~35 kHz n=3,
//     KSLOPE 0.015, resonanceK Hermite curve, RHF 0.70 / RQ 0.30).
//   - Profile::classic(): the earlier polynomial resonanceK (kept for reference/other engines).
// Strictly < 300 lines.

#include <algorithm>
#include <cmath>
#include <cstdint>

#include <DspCore/DspSafety.h>


namespace abd::dsp
{
struct Cem3320Profile
{
    // Cutoff warp (pole frequency compresses above the analog CV ceiling).
    bool warpEnabled = true;
    double warpF = 35000.0;
    double warpN = 3.0;
    // Loop gain vs control voltage: K ~ (wc / 1 kHz)^KSLOPE.
    double kslope = 0.015;
    // Feedback mix: fb = y - RHF*y2 - RQ*LP(y2).
    double fbHigh = 0.70;
    double fbLag = 0.30;
    // Resonance curve K(r): cubic Hermite through measured knots (Pro-800), or polynomial.
    bool useHermiteK = true;
    double leakHz = 0.5;
    double stage1Sat = 4.5;   // stage-1 cell limit (signal units)
    double stage234Sat = 8.0; // stages 2-4 cell limit (0 = off)
    double outGain = 1.0;

    static Cem3320Profile pro800() noexcept
    {
        Cem3320Profile p;
        p.warpEnabled = true; p.warpF = 35000.0; p.warpN = 3.0;
        p.kslope = 0.015;
        p.fbHigh = 0.70; p.fbLag = 0.30;
        p.useHermiteK = true;
        p.leakHz = 0.5;
        p.stage1Sat = 4.5; p.stage234Sat = 8.0; p.outGain = 1.0;
        return p;
    }
    static Cem3320Profile classic() noexcept
    {
        Cem3320Profile p;
        p.warpEnabled = false; p.warpF = 35000.0; p.warpN = 3.0;
        p.kslope = 0.0;
        p.fbHigh = 0.70; p.fbLag = 0.30;
        p.useHermiteK = false;
        p.leakHz = 0.5;
        p.stage1Sat = 4.5; p.stage234Sat = 8.0; p.outGain = 1.0;
        return p;
    }
};

// Monotone calibration curve K(r): cubic Hermite through measured Pro-800 knots.
[[nodiscard]] inline float resonanceKHermite(float r) noexcept
{
    static constexpr double kR[] = {
        0.0, 0.5, 0.6, 0.7, 0.8, 0.85, 0.9, 0.95, 1.0
    };
    static constexpr double kY[] = {
        0.2267, 1.454, 1.683, 1.891, 2.0732, 2.0743, 2.0901, 2.1283, 2.1455
    };
    static constexpr double kM[] = {
        2.4546, 2.35132, 2.17995, 1.94247, 0.03922, 0.04114, 0.44708, 0.4744, 0.344
    };
    static constexpr int kN = 9;
    double base = kY[kN - 1];
    if (r <= kR[0]) base = kY[0];
    else if (r < kR[kN - 1])
    {
        int i = 0;
        while (i + 2 < kN && kR[i + 1] < r) ++i;
        const double h = kR[i + 1] - kR[i];
        const double t = (static_cast<double>(r) - kR[i]) / h;
        const double t2 = t * t;
        const double t3 = t2 * t;
        base = (2.0 * t3 - 3.0 * t2 + 1.0) * kY[i]
             + (t3 - 2.0 * t2 + t) * h * kM[i]
             + (-2.0 * t3 + 3.0 * t2) * kY[i + 1]
             + (t3 - t2) * h * kM[i + 1];
    }
    // Upper r > 0.95 tail: self-oscillation startup < 80 ms down to 100 Hz cutoff.
    // Zero for r <= 0.95, so normal resonance <= 0.85 and measured knots are untouched.
    static constexpr double kSelfOscTail = 4.6;
    const double tt = std::clamp((static_cast<double>(r) - 0.95) * 20.0, 0.0, 1.0);
    const double tail = tt * tt * (3.0 - 2.0 * tt);
    return static_cast<float>(base + kSelfOscTail * tail);
}

// Polynomial resonanceK (earlier calibration, kept for reference).
[[nodiscard]] inline float resonanceKPolynomial(float r) noexcept
{
    const float rr = r;
    const auto bump = [rr](float c, float w) {
        const float x = (rr - c) * w;
        const float q = 1.0f + x * x;
        return 1.0f / (q * q);
    };
    return 0.2266686f + rr * (1.9775572f + rr * (1.9408576f - 1.9579692f * rr))
           - 0.5089641f * bump(0.83f, 65.0f) - 0.0600225f * bump(0.90f, 25.0f);
}

[[nodiscard]] inline float resonanceK(float r, const Cem3320Profile& prof) noexcept
{
    return prof.useHermiteK ? resonanceKHermite(r) : resonanceKPolynomial(r);
}

[[nodiscard]] inline float warpCutoff(double wc, const Cem3320Profile& prof) noexcept
{
    if (!prof.warpEnabled) return static_cast<float>(wc);
    const double f = wc / prof.warpF;
    const double r = std::pow(f, prof.warpN);
    return static_cast<float>(wc / std::pow(1.0 + r, 1.0 / prof.warpN));
}

class Cem3320Vcf
{
public:
    Cem3320Vcf() noexcept : prof_(Cem3320Profile::pro800()) {}
    explicit Cem3320Vcf(const Cem3320Profile& prof) noexcept : prof_(prof) {}

    void setSampleRate(double sampleRate) noexcept
    {
        const float sr = static_cast<float>(std::max(sampleRate, 8000.0));
        osSr_ = sr * 2.0f;
        osDt_ = 1.0f / osSr_;
        const float gh = std::tan(static_cast<float>(kPi) * 1.6f * osDt_);
        gh_ = gh / (1.0f + gh);
        reset();
    }

    void prepare(double sampleRate, int /*maxBlockSize*/ = 0) noexcept { setSampleRate(sampleRate); }

    void setProfile(const Cem3320Profile& prof) noexcept { prof_ = prof; }
    [[nodiscard]] const Cem3320Profile& profile() const noexcept { return prof_; }

    void reset() noexcept
    {
        for (float& s : s_) s = 0.0f;
        sPost_ = 0.0f;
        sFb_ = 0.0f;
        sLp_ = 0.0f;
        prevX_ = 0.0f;
        thermalState_ = 0x1234567u;
    }

    float processSample(float input, float cutoffHzIn, float resonance01) noexcept
    {
        // Thermal noise (~1e-6) seeds self-oscillation at K(1.0)=2.1455 with zero input.
        const float xIn = 2.5f * fastTanh((input + thermalNoise()) * 0.4f);
        const float xMid = 0.5f * (prevX_ + xIn);
        prevX_ = xIn;

        const float y0 = stepCore(xMid, cutoffHzIn, resonance01);
        const float y1 = stepCore(xIn, cutoffHzIn, resonance01);
        const float out = 0.5f * (y0 + y1);
        if (!std::isfinite(out))
        {
            reset();
            return 0.0f;
        }
        return out;
    }

private:
    static constexpr double kPi = 3.14159265358979323846;

    [[nodiscard]] float thermalNoise() noexcept
    {
        thermalState_ ^= thermalState_ << 13;
        thermalState_ ^= thermalState_ >> 17;
        thermalState_ ^= thermalState_ << 5;
        return (static_cast<float>(thermalState_ & 0xFFFFFFu) * (2.0f / 16777215.0f) - 1.0f) * 1.0e-6f;
    }

    float stepCore(float xIn, float cutoffHzIn, float resonance01) noexcept
    {
        const float wc = std::clamp(cutoffHzIn, 20.0f, 0.45f * osSr_);
        const float wcWarp = warpCutoff(static_cast<double>(wc), prof_);
        const float leakHz = static_cast<float>(prof_.leakHz);
        const float g = std::tan(static_cast<float>(kPi) * std::min(wcWarp + leakHz, 0.48f * osSr_) * osDt_);
        const float G = g / (1.0f + g);
        const float H = 1.0f - G;
        const float aIn = wcWarp / (wcWarp + leakHz);
        const float Geff = G * aIn;

        const float K = resonanceK(std::clamp(resonance01, 0.0f, 1.0f), prof_);
        const float ks = static_cast<float>(std::pow(static_cast<double>(wcWarp) / 1000.0, prof_.kslope));
        const float gq = std::tan(static_cast<float>(kPi) * std::min(0.30f * wcWarp, 0.42f * osSr_) * osDt_);
        const float Gq = gq / (1.0f + gq);
        const float W = static_cast<float>(prof_.fbHigh) + static_cast<float>(prof_.fbLag) * Gq;
        const float S1 = H * s_[0];
        const float S2 = H * s_[1];
        const float S3 = H * s_[2];
        const float S4 = H * s_[3];

        const float G2 = Geff * Geff;
        const float G4 = G2 * G2;
        const float o2c = Geff * S1 + S2;
        const float A = G4 - W * G2;
        const float B = (Geff * G2 * S1 + G2 * S2 + Geff * S3 + S4) - W * o2c
                      - static_cast<float>(prof_.fbLag) * (1.0f - Gq) * sLp_;
        const float c1 = 1.0f - gh_;

        float u = 0.0f;
        float fbh = sFb_;
        for (int it = 0; it < 2; ++it)
        {
            const float z = fbh * 0.28f;
            float ke = K * ks * (std::fabs(z) < 1.0e-5f ? 1.0f : (fastTanh(z) / z));
            u = (xIn - ke * c1 * (B - sPost_)) / (1.0f + ke * c1 * A);
            fbh = c1 * (A * u + B - sPost_);
        }

        float y = static_cast<float>(prof_.stage1Sat) * fastTanh(u / static_cast<float>(prof_.stage1Sat));
        float y2 = 0.0f;
        for (int st = 0; st < 4; ++st)
        {
            if (st > 0)
                y = static_cast<float>(prof_.stage234Sat) * fastTanh(y / static_cast<float>(prof_.stage234Sat));
            const float v = (aIn * y - s_[st]) * G;
            const float o = v + s_[st];
            s_[st] = flushDenorm(o + v);
            y = o;
            if (st == 1) y2 = y;
        }

        const float y2lp = Gq * y2 + (1.0f - Gq) * sLp_;
        const float vlp = (y2 - sLp_) * Gq;
        sLp_ = flushDenorm(sLp_ + vlp + vlp);
        const float fb = y - static_cast<float>(prof_.fbHigh) * y2 - static_cast<float>(prof_.fbLag) * y2lp;
        const float vv = (fb - sPost_) * gh_;
        const float vo = vv + sPost_;
        sPost_ = flushDenorm(vo + vv);
        sFb_ = flushDenorm(fb - vo);
        return static_cast<float>(prof_.outGain) * y;
    }

    Cem3320Profile prof_;
    float osSr_{96000.0f};
    float osDt_{1.0f / 96000.0f};
    float gh_{0.0f};
    float s_[4]{0.0f, 0.0f, 0.0f, 0.0f};
    float sPost_{0.0f};
    float sFb_{0.0f};
    float sLp_{0.0f};
    float prevX_{0.0f};
    uint32_t thermalState_{0x1234567u};
};

} // namespace abd::dsp
