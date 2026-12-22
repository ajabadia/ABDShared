#pragma once
#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::synth
{

enum class ControlSeqDirection : std::uint8_t
{
    Forward = 0,
    Backward,
    Bounce,
    Random
};

enum class ControlSeqMotion : std::uint8_t
{
    SlewExponential = 0,
    Step,
    SmoothLinear
};

/**
 * @brief Secuenciador de control algorítmico determinista y portable en C++20.
 * Núcleo agnóstico de framework sin dependencias de GUI ni de hardware concreto.
 *
 * Actúa como generador de modulación de 1 a 32 pasos bipolares ([-1, +1]),
 * con duración métrica por paso (en negras) o frecuencia directa en Hz,
 * direcciones (Forward/Backward/Bounce/Random), modos (Step/SmoothLinear/Slew),
 * one-shot y swing determinista.
 */
class ControlSequencer
{
public:
    ControlSequencer() = default;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept; // el "key sync": volver al primer paso

    void setEnabled(bool on) noexcept { enabled = on; }
    /** Duración métrica agnóstica del paso en negras (ej. 0.25 = semicorchea 1/16). */
    void setStepQuarters(float quarters) noexcept;
    [[nodiscard]] float getStepQuarters() const noexcept { return stepQuarters; }
    /** Frecuencia directa en Hz (si > 0 anula BPM/negras; <= 0 vuelve a síncrono). */
    void setStepRateHz(float hz) noexcept;
    [[nodiscard]] float getStepRateHz() const noexcept { return directStepRateHz; }
    /** Compatibilidad heredada: mapea índice 0-15 mediante quartersPerStep(). */
    void setClockDivider(int div) noexcept { setStepQuarters(quartersPerStep(div)); }

    /** Pasos activos: 1 a 32. */
    void setLength(int stepCount) noexcept { length = std::clamp(stepCount, 1, 32); }
    void setDirection(ControlSeqDirection dir) noexcept { direction = dir; }
    void setMotion(ControlSeqMotion m) noexcept { motion = m; }
    void setOneShot(bool enableOneShot, bool holdLastValue = true) noexcept
    {
        oneShot = enableOneShot;
        holdLastOnOneShot = holdLastValue;
    }
    /** Swing normalizado 0..1; straightAtZero=true da paso 1.0x recto con swing=0. */
    void setSwing(float swing) noexcept { swingAmount = std::clamp(swing, 0.0f, 1.0f); }
    void setStraightSwing(bool straightAtZero) noexcept { straightSwing = straightAtZero; }
    /** Compatibilidad heredada (0=loop, 1=one-shot a 0, 2=loop). */
    void setKeyLoopMode(int mode) noexcept
    {
        keyLoopMode = std::clamp(mode, 0, 2);
        oneShot = (keyLoopMode == 1);
        holdLastOnOneShot = false;
    }
    /** Velocidad del glide exponencial, normalizada 0..1. */
    void setSlewRate(float rate) noexcept { slewRate = std::clamp(rate, 0.0f, 1.0f); }
    /** Modulación externa sumada al slewRate. */
    void setSlewModulation(float m) noexcept { slewMod = m; }
    void setRandomSeed(std::uint32_t seed) noexcept { rngState = (seed != 0u) ? seed : 0x12345678u; }

    /** Paso 1-based (1..32), bipolar [-1, +1]. */
    void setStep(int stepOneBased, float bipolar) noexcept;
    void setMasterBpm(float bpm) noexcept { masterBpm = bpm < 20.0f ? 20.0f : bpm; }

    /** Avanza 1 muestra (modo sample-by-sample). */
    float nextSample() noexcept;
    /** Avanza un bloque completo de numSamples (RT-safe, Zero-Alloc). */
    float advanceBlock(int numSamples) noexcept;

    [[nodiscard]] bool isEnabled() const noexcept { return enabled; }
    [[nodiscard]] int getCurrentStep() const noexcept { return stepIndex; }
    [[nodiscard]] float getCurrentValue() const noexcept { return currentValue; }

    /** Compatibilidad heredada con tabla histórica 0..15. */
    static float quartersPerStep(int clockDivider) noexcept;

private:
    [[nodiscard]] double computeStepDuration(int stepIdx) const noexcept;
    [[nodiscard]] int peekNextStepIndex() const noexcept;
    void advanceStepIndex() noexcept;
    void updateTargetFromStep() noexcept;

    bool enabled      = false;
    int length        = 1;
    int keyLoopMode   = 0;
    bool oneShot      = false;
    bool holdLastOnOneShot = true;
    bool straightSwing = false;
    ControlSeqDirection direction = ControlSeqDirection::Forward;
    ControlSeqMotion motion       = ControlSeqMotion::SlewExponential;
    float stepQuarters     = 0.25f; // 1/16
    float directStepRateHz = 0.0f;
    float swingAmount      = 0.0f;
    float slewRate         = 0.0f;
    float slewMod          = 0.0f;
    float masterBpm        = 120.0f;

    double sampleRate = 44100.0;
    double phase      = 0.0;
    int stepIndex     = 0;
    bool corrio       = false;
    bool bounceForward = true;
    std::uint32_t rngState = 0x12345678u;

    float steps[32]    = {};
    float currentValue = 0.0f;
    float targetValue  = 0.0f;
    float randomSmoothCoef_    = 0.0f;
    float cachedEffectiveSlew_ = -1.0f;
    float cachedSlewCoef_      = 1.0f;
};
} // namespace abd::synth
