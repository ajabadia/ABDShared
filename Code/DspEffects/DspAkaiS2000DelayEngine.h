/*
   Bloque de retardo derivado propio para el dominio L7A1045 de la S2000.

   Se toma solo la superficie estructural publica: una linea circular,
   varios retardos con enrutado L/R/realimentacion y modulacion lenta.
   Las leyes de longitud, pesos, realimentacion, interpolacion y limite
   son propias. No hay tap sets, coeficientes, registros, asm ni tablas
   del chip, de Rosetta OS ni de ningun emulador. measured=false.
*/
#pragma once

#include "AkaiDerivedFxProvenance.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <vector>

namespace abd::dsp
{
class DspAkaiS2000DelayEngine
{
public:
    enum Mode : int { Stereo = 0, PingPong = 1, Mono = 2 };

    static constexpr int kTaps = 4;
    static constexpr float kMinTimeSec = 0.01f;
    static constexpr float kMaxTimeSec = 0.90f;
    static constexpr float kMaxScale = 2.00f;
    static constexpr float kMaxTapRatio = 1.50f;
    static constexpr float kMaxFeedback = 0.92f;
    static constexpr const char* kSource = akai::kDerivedFxSource;
    static constexpr const char* kTolerance = akai::kDerivedFxTolerance;

    DspAkaiS2000DelayEngine() { prepare(44100.0); }

    /** La capacidad sale de las cotas propias; no es un literal del chip. */
    void prepare(double sampleRate) noexcept
    {
        sr_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
        const auto s = static_cast<float>(sr_);
        const std::size_t need = static_cast<std::size_t>(
            std::ceil(kMaxTimeSec * kMaxScale * kMaxTapRatio * s)) + 12u;
        std::size_t cap = 1024u;
        while (cap < need) cap <<= 1u;
        bufL_.assign(cap, 0.0f);
        bufR_.assign(cap, 0.0f);
        mask_ = static_cast<int>(cap - 1u);

        float sum = 0.0f;
        for (int k = 0; k < kTaps; ++k)
        {
            const float z = (static_cast<float>(k) - 1.0f) / 1.1f;
            weights_[static_cast<std::size_t>(k)] = std::exp(-0.5f * z * z);
            sum += weights_[static_cast<std::size_t>(k)];
        }
        for (int k = 0; k < kTaps; ++k)
            weights_[static_cast<std::size_t>(k)] /= sum;

        smoothA_ = 1.0f - std::exp(-1.0f / (0.020f * s));
        reset();
    }

    void reset() noexcept
    {
        std::fill(bufL_.begin(), bufL_.end(), 0.0f);
        std::fill(bufR_.begin(), bufR_.end(), 0.0f);
        wp_ = 0;
        phase_ = 0.0;
        lpL_ = lpR_ = 0.0f;
        delay_ = targetDelaySamples();
        fb_ = lawFeedback(feedback_);
        dampA_ = lawDamping(damping_);
        rateCur_ = rate_;
        depthCur_ = depth_;
        mixCur_ = mix_;
    }

    void setParameters(float timeSeconds, float timeScale, float feedback,
                       float damping, float lfoRateHz, float lfoDepthSamples,
                       int mode, float mix) noexcept
    {
        timeSec_ = std::clamp(timeSeconds, kMinTimeSec, kMaxTimeSec);
        scale_ = std::clamp(timeScale, 0.50f, kMaxScale);
        feedback_ = std::clamp(feedback, 0.0f, 1.0f);
        damping_ = std::clamp(damping, 0.0f, 1.0f);
        rate_ = std::clamp(lfoRateHz, 0.02f, 8.0f);
        depth_ = std::clamp(lfoDepthSamples, 0.0f, 24.0f);
        mode_ = std::clamp(mode, static_cast<int>(Stereo), static_cast<int>(Mono));
        mix_ = std::clamp(mix, 0.0f, 1.0f);
    }

    /** Sin asignaciones, bloqueos ni E/S: solo aritmetica y los buffers ya listos. */
    void process(const float* inL, const float* inR, float* outL, float* outR, int n) noexcept
    {
        if (!inL || !inR || !outL || !outR || n <= 0) return;
        if (bufL_.empty()) prepare(sr_);

        const float maxDelay = static_cast<float>(mask_ - 4);
        const float maxBase = maxDelay / kMaxTapRatio;
        for (int i = 0; i < n; ++i)
        {
            delay_ = approach(delay_, std::clamp(targetDelaySamples(), 2.0f, maxBase), smoothA_);
            fb_ = approach(fb_, lawFeedback(feedback_), smoothA_);
            dampA_ = approach(dampA_, lawDamping(damping_), smoothA_);
            rateCur_ = approach(rateCur_, rate_, smoothA_);
            depthCur_ = approach(depthCur_, depth_, smoothA_);
            mixCur_ = approach(mixCur_, mix_, smoothA_);

            phase_ += 6.28318530717958647692 * static_cast<double>(rateCur_) / sr_;
            if (phase_ >= 1.0) phase_ -= 1.0;
            const float mod = depthCur_ * std::sin(6.28318530717958647692f *
                                                   static_cast<float>(phase_));

            float wetL = 0.0f, wetR = 0.0f, fbL = 0.0f, fbR = 0.0f;
            for (int k = 0; k < kTaps; ++k)
            {
                const int j = k % kTaps;
                const float d = std::clamp(delay_ * lawTapFactor(j)
                                           + mod * (1.0f - 0.15f * static_cast<float>(j)),
                                           2.0f, maxDelay);
                const float w = weights_[static_cast<std::size_t>(j)];
                const float a = readLagrange(bufL_, d);
                const float b = readLagrange(bufR_, d);
                wetL += w * a; wetR += w * b;
                fbL += w * a;  fbR += w * b;
            }

            if (mode_ == PingPong)
            {
                const float a = fbL;
                fbL = fbR; fbR = a;
            }

            lpL_ += dampA_ * (fbL - lpL_);
            lpR_ += dampA_ * (fbR - lpR_);

            const float xL = mode_ == Mono ? 0.5f * (inL[i] + inR[i]) : inL[i];
            const float xR = mode_ == Mono ? xL : inR[i];
            bufL_[static_cast<std::size_t>(wp_)] = softLimit(xL + fb_ * lpL_);
            bufR_[static_cast<std::size_t>(wp_)] = softLimit(xR + fb_ * lpR_);
            wp_ = (wp_ + 1) & mask_;

            if (mode_ == Mono)
            {
                const float m = 0.5f * (wetL + wetR);
                wetL = m; wetR = m;
            }
            const float invDry = 1.0f - mixCur_;
            outL[i] = inL[i] * invDry + softLimit(wetL) * mixCur_;
            outR[i] = inR[i] * invDry + softLimit(wetR) * mixCur_;
        }
    }

    [[nodiscard]] int capacity() const noexcept { return mask_ + 1; }

    /** k = 0..3: factors 1, 1.125, 1.25 y 1.375. Ley lineal propia. */
    static float lawTapFactor(int k) noexcept
    {
        const int j = std::clamp(k, 0, kTaps - 1);
        return 1.0f + 0.125f * static_cast<float>(j);
    }

    /** Realimentacion con curva suave y cota 0.92, sin tabla. */
    static float lawFeedback(float x) noexcept
    {
        const float v = std::clamp(x, 0.0f, 1.0f);
        return kMaxFeedback * v * v * (3.0f - 2.0f * v);
    }

    static float lawDamping(float d) noexcept
    {
        return 0.03f + 0.55f * std::clamp(d, 0.0f, 1.0f);
    }

private:
    [[nodiscard]] float targetDelaySamples() const noexcept
    {
        return timeSec_ * scale_ * static_cast<float>(sr_);
    }

    static float approach(float current, float target, float a) noexcept
    {
        return current + a * (target - current);
    }

    /** Limitador racional acotado a [-1,1]; nada de tanh ni tablas. */
    static float softLimit(float x) noexcept
    {
        return x / (1.0f + std::fabs(x));
    }

    /** Lagrange cubica de cuatro puntos, calculada; sin tabla de fases. */
    [[nodiscard]] float readLagrange(const std::vector<float>& buf, float delay) const noexcept
    {
        const float pos = static_cast<float>(wp_) - delay;
        const int i1 = static_cast<int>(std::floor(pos));
        const float f = pos - static_cast<float>(i1);
        const float y0 = buf[static_cast<std::size_t>((i1 - 1) & mask_)];
        const float y1 = buf[static_cast<std::size_t>(i1 & mask_)];
        const float y2 = buf[static_cast<std::size_t>((i1 + 1) & mask_)];
        const float y3 = buf[static_cast<std::size_t>((i1 + 2) & mask_)];
        const float w0 = -f * (f - 1.0f) * (f - 2.0f) / 6.0f;
        const float w1 = (f + 1.0f) * (f - 1.0f) * (f - 2.0f) / 2.0f;
        const float w2 = -(f + 1.0f) * f * (f - 2.0f) / 2.0f;
        const float w3 = (f + 1.0f) * f * (f - 1.0f) / 6.0f;
        return w0 * y0 + w1 * y1 + w2 * y2 + w3 * y3;
    }

    double sr_ { 44100.0 }, phase_ { 0.0 };
    int wp_ { 0 }, mask_ { 0 }, mode_ { Stereo };
    float timeSec_ { 0.18f }, scale_ { 1.0f }, feedback_ { 0.45f };
    float damping_ { 0.35f }, rate_ { 1.30f }, depth_ { 4.0f }, mix_ { 1.0f };
    float delay_ { 0.0f }, fb_ { 0.0f }, dampA_ { 0.0f };
    float rateCur_ { 1.30f }, depthCur_ { 4.0f }, mixCur_ { 1.0f };
    float lpL_ { 0.0f }, lpR_ { 0.0f }, smoothA_ { 0.1f };
    std::array<float, kTaps> weights_ {};
    std::vector<float> bufL_, bufR_;
};

} // namespace abd::dsp
