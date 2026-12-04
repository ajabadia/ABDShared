#pragma once

#include "TrDrumsCore.h"

namespace abd::trdrums
{
class Tr909DspCore final
{
public:
    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void triggerBass(float tuneSemi, float decaySec, float level, float attackPunch) noexcept;
    void triggerSnare(float tuneSemi, float decaySec, float snappy, float tone, float level) noexcept;
    void triggerLowTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerMidTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerHiTom(float tuneSemi, float decaySec, float level) noexcept;
    void triggerRimshot(float tuneSemi, float level) noexcept;
    void triggerClap(float decaySec, float level) noexcept;
    void triggerClosedHat(float decaySec, float level) noexcept;
    void triggerOpenHat(float decaySec, float level) noexcept;
    void triggerCrash(float tuneSemi, float level) noexcept;
    void triggerRide(float tuneSemi, float level) noexcept;

    [[nodiscard]] bool render(float* outL, float* outR, int numSamples) noexcept;
    [[nodiscard]] bool isIdle() const noexcept;

    void setCutoffHz(float hz) noexcept;
    void setDecayScale(float scale) noexcept;
    void setMasterGain(float gain) noexcept;
    void setPan(float pan) noexcept;

private:
    [[nodiscard]] float semitoneRatio(float st) const noexcept;

    static constexpr std::uint32_t kSnareNoiseSeed { 0x90990991u };

    double sampleRate_ { 44100.0 };

    DoubleTeeResonator bass_;
    ClickTransient click_;

    DoubleTeeResonator snareTone1_;
    DoubleTeeResonator snareTone2_;
    BandPassSvf snareFilter_;
    Xorshift32 snareNoise_ { kSnareNoiseSeed };
    float snareNoiseEnv_ { 0.0f };
    float snareNoiseDecay_ { 0.0f };

    DoubleTeeResonator lowTom_;
    DoubleTeeResonator midTom_;
    DoubleTeeResonator hiTom_;
    DoubleTeeResonator rimshot_;
    NoiseClapBurst clap_;

    SquareCluster6 hatOsc_;
    HighPass1Pole hatHpf_;

    SquareCluster6 crashOsc_;
    BandPassSvf crashBpf_;
    HighPass1Pole crashHpf_;

    CowbellDualSquare rideOsc_;
    HighPass1Pole rideHpf_;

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
