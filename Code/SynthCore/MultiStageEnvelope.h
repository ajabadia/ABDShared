/*
  ==============================================================================

    MultiStageEnvelope.h
    Envolvente CZ de 8 etapas (Rate / Level, Sustain Point, End Point).
    Promovido desde ABDCZ101 y desacoplado de JUCE: float-only, sin heap.

  ==============================================================================
*/

#pragma once

#include <array>
#include <cstdint>

namespace abd::synth
{

/**
 * @brief Envolvente de 8 etapas con punto de sostenido y punto final.
 *
 * Cada etapa tiene una velocidad (`rate`, 0 = lenta, 1 = rapida) y un nivel
 * destino (`level`). La curva de tiempos reproduce la conversion rate -> tiempo
 * del chip CZ: el rate se convierte en exponente/mantisa y de ahi en segundos.
 */
class MultiStageEnvelope
{
public:
    static constexpr int kStages = 8;

    enum class EnvType : std::uint8_t
    {
        Dca = 0,
        Dcw = 1,
        Dco = 2
    };

    MultiStageEnvelope();

    void setSampleRate(double sampleRate) noexcept;

    void setStage(int index, float rate, float level) noexcept;
    void setSustainPoint(int stageIndex) noexcept;
    void setEndPoint(int stageIndex) noexcept;

    void noteOn() noexcept;
    void noteOff() noexcept;
    void reset() noexcept;

    /** Avanza una muestra y devuelve el nivel actual. */
    float processSample() noexcept;

    [[nodiscard]] float getCurrentValue() const noexcept { return current_; }
    [[nodiscard]] float getStageRate(int index) const noexcept;
    [[nodiscard]] float getStageLevel(int index) const noexcept;
    [[nodiscard]] bool isActive() const noexcept { return active_; }
    [[nodiscard]] bool isReleased() const noexcept { return released_; }
    [[nodiscard]] int getCurrentStage() const noexcept { return currentStage_; }
    [[nodiscard]] int getSustainPoint() const noexcept { return sustainPoint_; }
    [[nodiscard]] int getEndPoint() const noexcept { return endPoint_; }

    void setType(EnvType type) noexcept { envType_ = type; }
    void setRateScaler(float scale) noexcept;
    void setLevelScaler(float scale) noexcept;
    void setInitialValue(float value) noexcept;

private:
    struct Stage
    {
        float rate{0.5f};
        float level{0.0f};
    };

    [[nodiscard]] float rateToSeconds(float rate) const noexcept;
    [[nodiscard]] float scaledLevel(int index) const noexcept;
    void startStage(int index) noexcept;

    double sampleRate_{44100.0};
    std::array<Stage, kStages> stages_{};
    int currentStage_{0};
    int sustainPoint_{2};
    int endPoint_{3};
    bool active_{false};
    bool released_{false};

    float current_{0.0f};
    float target_{0.0f};
    float increment_{0.0f};
    int remainingSamples_{0};

    float rateScaler_{1.0f};
    float levelScaler_{1.0f};
    float initialValue_{0.0f};
    EnvType envType_{EnvType::Dca};
};

} // namespace abd::synth
