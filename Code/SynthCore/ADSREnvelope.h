#pragma once
#include "EnvelopeCurves.h"

namespace abd::synth
{

enum class EnvelopeStage
{
    Idle = 0,
    Attack,
    Decay,
    Sustain,
    Release
};

/**
 * @brief High-performance Exponential ADSR Envelope Generator.
 * Matches the analogue capacitor charging/discharging response of Korg MS2000 EG1/EG2.
 */
class ADSREnvelope
{
public:
    ADSREnvelope() = default;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void setAttack(float attack0to1) noexcept;
    void setDecay(float decay0to1) noexcept;
    void setSustain(float sustain0to1) noexcept;
    void setRelease(float release0to1) noexcept;

    /** Fija los cuatro parametros y recalcula las pendientes una sola vez. */
    void setTimes(float attack0to1, float decay0to1, float sustain0to1, float release0to1) noexcept;

    /** Enables exact Korg MS2000 v1.07 ROM 0x27D54 timing table (sample-rate agnostic). */
    void setHardwareMS2000Mode(bool enabled) noexcept
    {
        hardwareMS2000Mode_ = enabled;
        updateRates();
    }
    bool isHardwareMS2000Mode() const noexcept { return hardwareMS2000Mode_; }

    /**
     * Reinicia el ataque desde 0.0 al re-disparar en vez de continuar desde el
     * nivel actual (bits 4/5 de ti::FLAGS en el MS2000; medido en el oraculo:
     * con el bit a 1 la amplitud cae al nivel de inicio del ataque, con 0 sigue
     * subiendo sin discontinuidad).
     */
    void setResetToZero(bool enabled) noexcept { resetToZero_ = enabled; }
    bool isResetToZero() const noexcept { return resetToZero_; }

    void noteOn(float velocity = 1.0f) noexcept;
    void noteOff() noexcept;

    float getNextSample() noexcept;
    float getCurrentLevel() const noexcept { return static_cast<float>(currentLevel_); }
    bool isIdle() const noexcept { return stage_ == EnvelopeStage::Idle; }
    EnvelopeStage getStage() const noexcept { return stage_; }

private:
    double sampleRate_{44100.0};
    EnvelopeStage stage_{EnvelopeStage::Idle};
    bool hardwareMS2000Mode_{false};
    bool resetToZero_{false};

    float attackParam_{0.1f};
    float decayParam_{0.3f};
    float sustainParam_{0.7f};
    float releaseParam_{0.3f};

    double currentLevel_{0.0};
    float targetLevel_{0.0f};
    float velocityGain_{1.0f};

    double attackRate_{0.01};
    double decayMult_{0.999};
    double releaseMult_{0.999};
    double hwPhase_{0.0};
    double hwStartLevel_{0.0};
    double hwDecayDelta_{0.0};
    double hwReleaseDelta_{0.0};
    double hwAttackDelta_{0.0};

    void updateRates() noexcept;
};

} // namespace abd::synth
