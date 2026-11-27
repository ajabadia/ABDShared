#pragma once

#include "TrDrumsCore.h"

namespace abd::trdrums
{
class Tr808DspCore final
{
public:
    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void triggerBass(float tuneSemi, float decaySec, float level, float tone) noexcept;
    void triggerSnare(float tuneSemi, float decaySec, float snappy, float tone, float level) noexcept;
    void triggerLowTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerMidTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerHiTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerRimshot(float tuneSemi, float level) noexcept;
    void triggerClap(float decaySec, float level) noexcept;
    void triggerCowbell(float tuneSemi, float level) noexcept;
    void triggerCymbal(float tone, float decaySec, float level) noexcept;
    void triggerClosedHat(float tone, float level) noexcept;
    void triggerOpenHat(float tone, float decaySec, float level) noexcept;

    [[nodiscard]] bool render(float* outL, float* outR, int numSamples) noexcept;
    [[nodiscard]] bool isIdle() const noexcept;

    void setCutoffHz(float hz) noexcept;
    void setDecayScale(float scale) noexcept;
    void setMasterGain(float gain) noexcept;
    void setPan(float pan) noexcept;

private:
    [[nodiscard]] float semitoneRatio(float st) const noexcept;

    double sampleRate_ { 44100.0 };

    // 11 procedural voice models
    DoubleTeeResonator bass_;
    DoubleTeeResonator snareTone_;
    BandPassSvf snareFilter_;
    Xorshift32 snareNoise_ { 0xA5A5A5A5u };
    float snareNoiseEnv_ { 0.0f };
    float snareNoiseDecay_ { 0.0f };

    DoubleTeeResonator lowTom_;
    DoubleTeeResonator midTom_;
    DoubleTeeResonator hiTom_;
    DoubleTeeResonator rimshot_;
    NoiseClapBurst clap_;
    CowbellDualSquare cowbell_;

    SquareCluster6 cymbalOsc_;
    BandPassSvf cymbalBpf_;
    HighPass1Pole cymbalHpf_;

    SquareCluster6 hatOsc_;
    HighPass1Pole hatHpf_;
    bool hatOpen_ { false };

    float decayScale_ { 1.0f };
    float masterGain_ { 0.85f };
    float panL_ { 0.70710678f };
    float panR_ { 0.70710678f };
    float lpCoeff_ { 1.0f };
    float lpState_ { 0.0f };
    float dcPrevX_ { 0.0f };
    float dcPrevY_ { 0.0f };
};
} // namespace abd::trdrums
