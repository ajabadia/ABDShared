// License: BSD 3-Clause (ABDShared portable DSP primitive; Sample & Hold + slew + vactrol decay)
#pragma once
#include <cmath>

namespace abd::dsp {

class SampleAndHold {
public:
    static constexpr int kBlockSize = 16;

    struct Output {
        float out = 0.0f;
        float vactrol = 0.0f;
    };

    void prepare(float sampleRate = 48000.0f) noexcept {
        sampleRate_ = sampleRate > 1000.0f ? sampleRate : 48000.0f;
        reset();
    }

    void reset() noexcept {
        held_ = 0.0f;
        slewed_ = 0.0f;
        vactrol_ = 0.0f;
        prevTrig_ = false;
    }

    void setSlewSeconds(float sec) noexcept { slewSeconds_ = clampf(sec, 0.0f, 1.0f); }
    void setThreshold(float thr) noexcept { threshold_ = clampf(thr, 0.0f, 1.0f); }

    inline Output processSample(float in, float trig) noexcept {
        const float safeIn = std::isfinite(in) ? in : 0.0f;
        const float safeTrig = std::isfinite(trig) ? trig : 0.0f;
        const bool trigHigh = safeTrig > threshold_;
        if (trigHigh && !prevTrig_) {
            held_ = safeIn;
            vactrol_ = 1.0f;
        }
        prevTrig_ = trigHigh;
        const float vactrolDecay = std::exp(-1.0f / (0.25f * sampleRate_));
        vactrol_ *= vactrolDecay;
        const float slewCoef = (slewSeconds_ > 0.0001f) ? (1.0f - std::exp(-1.0f / (slewSeconds_ * sampleRate_))) : 0.0f;
        if (slewCoef > 0.0f) slewed_ += slewCoef * (held_ - slewed_);
        else slewed_ = held_;
        return { clampf(slewed_, -1.0f, 1.0f), clampf(vactrol_, -1.0f, 1.0f) };
    }

private:
    static constexpr inline float clampf(float v, float lo, float hi) noexcept { return v < lo ? lo : (v > hi ? hi : v); }
    float sampleRate_ = 48000.0f;
    float slewSeconds_ = 0.0f;
    float threshold_ = 0.5f;
    float held_ = 0.0f;
    float slewed_ = 0.0f;
    float vactrol_ = 0.0f;
    bool prevTrig_ = false;
};

} // namespace abd::dsp
