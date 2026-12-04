#pragma once

#include "DspCore/DspMoogLadder.h"
#include "SynthCore/EnvelopeAnalog.h"
#include "SynthCore/OscVcoMinMg.h"
#include "SynthCore/PortamentoGlide.h"
#include "SynthCore/OscillatorFamily.h"

#include <array>
#include <cmath>
#include <cstdint>

namespace abd::minmg
{

/** Parche de un Mono analógico de tres VCO. Todos los valores son de panel. */
struct MinMgVoiceParams
{
    std::array<int, 3> oscWave { 0, 1, 0 };       // 0 sierra, 1 triángulo, 2 rectángulo
    std::array<float, 3> oscCoarse { 0.0f, -12.0f, -24.0f };
    std::array<float, 3> oscFine { 0.0f, 0.0f, 0.0f };
    std::array<float, 3> oscLevel { 1.0f, 0.85f, 0.5f };
    float pulseWidth = 0.5f;
    float cutoffHz = 2400.0f;
    float resonance = 0.25f;
    float envDepth = 0.55f;
    float keyTrack = 0.5f;
    float noiseLevel = 0.25f;
    float modMix = 0.0f;                         // 0 = OSC3, 1 = ruido
    float ampAttack = 0.004f;
    float ampDecay = 0.35f;
    float ampSustain = 0.72f;
    float ampRelease = 0.28f;
    float filterAttack = 0.002f;
    float filterDecay = 0.42f;
    float filterSustain = 0.35f;
    float filterRelease = 0.35f;
    float glideTime = 0.0f;
    bool glideEnabled = false;
    bool decayMode = false;
    float masterLevel = 0.8f;
    float pan = 0.0f;
    float pitchBendRange = 8.07f;
};

/**
 * Núcleo mono RT-safe. Una instancia = una voz: tres OscVcoMinMg, ladder,
 * dos contornos, glide, ruido determinista y prioridad de nota baja.
 * No asigna memoria en noteOn/noteOff/render.
 */
class MinMgCore
{
public:
    static constexpr float kSilenceThreshold = 1.0f / 65536.0f;

    void prepare(double sampleRate, int maxBlockSize) noexcept;
    void reset() noexcept;
    void setPatch(const MinMgVoiceParams& patch) noexcept;
    void setPerformance(float pitchBendSemitones, float modWheel01) noexcept;
    void noteOn(int midiNote, float velocity01, float accent01) noexcept;
    void noteOff(int midiNote) noexcept;
    void allNotesOff() noexcept;
    bool render(float* outL, float* outR, int numSamples) noexcept;

    /**
     * @brief true mientras la voz suena de verdad (alguna envolvente activa).
     *
     * Es la misma puerta que usa render(): cuando devuelve false, render() esta en el
     * early-out de reposo y entrega silencio exacto. Una tecla mantenida sobre un
     * one-shot (decayMode) ya apagado deja hasActiveNote() en false y
     * activeNoteCount() en 1: la tecla sigue pulsada, la voz ya no suena.
     */
    [[nodiscard]] bool hasActiveNote() const noexcept { return ampEnv_.isActive() || filterEnv_.isActive(); }
    [[nodiscard]] int currentNote() const noexcept { return currentNote_; }
    [[nodiscard]] int activeNoteCount() const noexcept { return heldCount_; }
    [[nodiscard]] float ampLevel() const noexcept { return ampEnv_.getCurrentLevel(); }

private:
    double sampleRate_ { 48000.0 };
    MinMgVoiceParams params_ {};
    std::array<abd::synth::OscVcoMinMg, 3> osc_ {};
    abd::dsp::MoogLadderVCF filter_ {};
    abd::synth::EnvelopeAnalog ampEnv_ {};
    abd::synth::EnvelopeAnalog filterEnv_ {};
    abd::synth::PortamentoGlide glide_ {};
    std::array<abd::synth::OscWaveform, 3> waveforms_ {
        abd::synth::OscWaveform::Sawtooth,
        abd::synth::OscWaveform::Triangle,
        abd::synth::OscWaveform::Sawtooth
    };
    std::array<double, 3> detuneRatio_ { 1.0, 1.0, 1.0 };
    double timingAtA4_ { 1.0e-6 };
    std::array<bool, 128> held_ {};
    int heldCount_ { 0 };
    int currentNote_ { -1 };
    float velocity_ { 0.0f };
    float bend_ { 0.0f };
    float modWheel_ { 0.0f };
    std::uint32_t noiseState_ { 0x1234567u };

    [[nodiscard]] int lowestHeldNote() const noexcept;
    [[nodiscard]] float nextNoise() noexcept;
};

} // namespace abd::minmg
