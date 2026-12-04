// License: BSD 3-Clause (ABDShared portable DSP primitive; MN3207 BBD Delay with fixed buffer)
#pragma once
#include <array>
#include <cmath>
#include <cstddef>

namespace abd::dsp {

class BbdDelayMn3207 {
public:
    static constexpr int kBlockSize = 16;
    static constexpr std::size_t kLineSize = 48000;
    static constexpr float kPi = 3.14159265358979323846f;

    void prepare(float sampleRate = 48000.0f) noexcept {
        sampleRate_ = sampleRate > 1000.0f ? sampleRate : 48000.0f;
        reset();
    }

    void reset() noexcept {
        line_.fill(0.0f);
        writeIndex_ = 0;
        delaySmooth_ = clampf((0.01f + time_ * 0.89f) * sampleRate_, 1.0f, static_cast<float>(kLineSize - 2));
        lfoPhase_ = 0.0f;
        lowpassState_ = 0.0f;
    }

    void setTimeNorm(float v) noexcept { time_ = clampf(v, 0.0f, 1.0f); }
    void setFeedback(float v) noexcept { feedback_ = clampf(v, 0.0f, 1.0f); }
    void setMix(float v) noexcept { mix_ = clampf(v, 0.0f, 1.0f); }
    void setModDepth(float v) noexcept { modDepth_ = clampf(v, 0.0f, 1.0f); }

    inline float processSample(float in, float timeCv = 0.0f, float fbCv = 0.0f) noexcept {
        const float safeIn = std::isfinite(in) ? in : 0.0f;
        const float maxDelay = static_cast<float>(kLineSize - 2);
        const float baseSamples = (0.01f + time_ * 0.89f) * sampleRate_;
        const float delayCoeff = 1.0f - std::exp(-1.0f / (0.02f * sampleRate_));
        const float bbdCoeff = 1.0f - std::exp(-2.0f * kPi * clampf(3800.0f, 1.0f, sampleRate_ * 0.45f) / sampleRate_);

        lfoPhase_ += 0.15f / sampleRate_;
        lfoPhase_ -= std::floor(lfoPhase_);
        const float modulation = std::sin(2.0f * kPi * lfoPhase_) * modDepth_ * 600.0f;
        const float target = clampf(baseSamples + (std::isfinite(timeCv) ? timeCv : 0.0f) * 0.2f * sampleRate_ + modulation, 1.0f, maxDelay);
        delaySmooth_ += (target - delaySmooth_) * delayCoeff;

        float readPos = static_cast<float>(writeIndex_) - delaySmooth_;
        while (readPos < 0.0f) readPos += static_cast<float>(kLineSize);
        const std::size_t i0 = static_cast<std::size_t>(readPos);
        const std::size_t i1 = (i0 + 1u) % kLineSize;
        const float frac = readPos - static_cast<float>(i0);
        const float delayed = line_[i0] + (line_[i1] - line_[i0]) * frac;

        lowpassState_ += bbdCoeff * (delayed - lowpassState_);
        const float fb = clampf(feedback_ + (std::isfinite(fbCv) ? fbCv : 0.0f) * 0.5f, 0.0f, 0.92f);
        line_[writeIndex_] = std::tanh(clampf(safeIn + lowpassState_ * fb, -1.5f, 1.5f));
        writeIndex_ = (writeIndex_ + 1u) % kLineSize;
        return clampf(safeIn + (lowpassState_ - safeIn) * mix_, -1.0f, 1.0f);
    }

private:
    static constexpr inline float clampf(float v, float lo, float hi) noexcept { return v < lo ? lo : (v > hi ? hi : v); }
    float sampleRate_ = 48000.0f;
    float time_ = 0.3f, feedback_ = 0.35f, mix_ = 0.5f, modDepth_ = 0.2f;
    std::array<float, kLineSize> line_{};
    std::size_t writeIndex_ = 0;
    float delaySmooth_ = 12000.0f, lfoPhase_ = 0.0f, lowpassState_ = 0.0f;
};

} // namespace abd::dsp
