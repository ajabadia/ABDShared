// License: BSD 3-Clause (ABDShared portable DSP primitive; CEM3340-style PolyBLEP Morph Oscillator)
#pragma once
#include <cmath>

namespace abd::dsp {

class MorphOsc3340 {
public:
    static constexpr int kBlockSize = 16;
    static constexpr float kC4Hz = 261.6255653f;

    struct Output {
        float morph = 0.0f;
        float tri = 0.0f;
        float pulse = 0.0f;
        float sub = 0.0f;
    };

    void prepare(float sampleRate = 48000.0f) noexcept {
        sampleRate_ = sampleRate > 1000.0f ? sampleRate : 48000.0f;
        reset();
    }

    void reset() noexcept {
        phase_ = 0.0f;
        subPhase_ = 0.0f;
        prevSync_ = false;
    }

    void setCoarseNorm(float v) noexcept { coarse_ = clampf(v, 0.0f, 1.0f); }
    void setFineNorm(float v) noexcept { fine_ = clampf(v, 0.0f, 1.0f); }
    void setFmAmount(float v) noexcept { fmAmount_ = clampf(v, 0.0f, 1.0f); }
    void setMorph(float v) noexcept { morph_ = clampf(v, 0.0f, 1.0f); }
    void setPulseWidth(float v) noexcept { pulseWidth_ = clampf(v, 0.02f, 0.98f); }
    void setSubRatio(float v) noexcept { subRatio_ = clampf(v, 0.0f, 1.0f); }

    inline Output processSample(float vOct, float fm = 0.0f, float sync = 0.0f, float pwCv = 0.0f) noexcept {
        const bool syncHigh = (std::isfinite(sync) ? sync : 0.0f) > 0.5f;
        if (syncHigh && !prevSync_) { phase_ = 0.0f; subPhase_ = 0.0f; }
        prevSync_ = syncHigh;

        const float semitones = (coarse_ - 0.5f) * 48.0f + (fine_ - 0.5f);
        const float safeVo = std::isfinite(vOct) ? vOct : 0.0f;
        const float safeFm = std::isfinite(fm) ? fm : 0.0f;
        const float safePw = std::isfinite(pwCv) ? pwCv : 0.0f;
        const float octaves = safeVo + semitones / 12.0f + safeFm * fmAmount_ * 2.0f;
        const float hz = kC4Hz * std::exp2(octaves);
        const float inc = clampf(hz / sampleRate_, 0.0f, 0.45f);

        const float tri = 1.0f - 4.0f * std::fabs(phase_ - 0.5f);
        const float saw = 2.0f * phase_ - 1.0f - polyBlep(phase_, inc);
        const float width = clampf(pulseWidth_ + safePw * 0.45f, 0.02f, 0.98f);
        const float pulse = (phase_ < width ? 1.0f : -1.0f) + polyBlep(phase_, inc) - polyBlep(wrap01(phase_ - width), inc);
        const float morphed = (morph_ < 0.5f) ? (tri + (saw - tri) * (morph_ * 2.0f)) : (saw + (pulse - saw) * ((morph_ - 0.5f) * 2.0f));

        const int subDiv = 2 + static_cast<int>(std::lround(subRatio_ * 2.0f));
        const float subInc = inc / static_cast<float>(subDiv);
        const float sub = (subPhase_ < 0.5f ? 1.0f : -1.0f) + polyBlep(subPhase_, subInc) - polyBlep(wrap01(subPhase_ - 0.5f), subInc);

        phase_ = wrap01(phase_ + inc);
        subPhase_ = wrap01(subPhase_ + subInc);
        return { clampf(morphed, -1.0f, 1.0f), clampf(tri, -1.0f, 1.0f), clampf(pulse, -1.0f, 1.0f), clampf(sub, -1.0f, 1.0f) };
    }

private:
    static constexpr inline float clampf(float v, float lo, float hi) noexcept { return v < lo ? lo : (v > hi ? hi : v); }
    static inline float wrap01(float x) noexcept { return x - std::floor(x); }
    static inline float polyBlep(float t, float dt) noexcept {
        if (dt <= 0.0f) return 0.0f;
        if (t < dt) { const float u = t / dt; return u + u - u * u - 1.0f; }
        if (t > 1.0f - dt) { const float u = (t - 1.0f) / dt; return u * u + u + u + 1.0f; }
        return 0.0f;
    }

    float sampleRate_ = 48000.0f;
    float coarse_ = 0.5f, fine_ = 0.5f, fmAmount_ = 0.0f, morph_ = 0.5f, pulseWidth_ = 0.5f, subRatio_ = 0.0f;
    float phase_ = 0.0f, subPhase_ = 0.0f;
    bool prevSync_ = false;
};

} // namespace abd::dsp
