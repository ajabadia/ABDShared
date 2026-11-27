/*
  AkaiZ48TimeStretch.h — estiramiento temporal PROPIO del motor Z4/Z8.

  No replica el DSP de la ROM: es un overlap-add de granos con ventana de Hann
  generada por formula en prepare(). Ningun punto, tabla o coeficiente del
  oraculo entra aqui. La ley se declara `sin medir` en el contrato: el objetivo
  es preservar la funcion (durar mas o menos sin cambiar el pitch), no afirmar
  que el resultadobit a bit coincide con el hardware.

  Este modulo se usa SOLO fuera del hilo de audio (carga de banco / conversion).
  renderBlock nunca lo invoca.
*/
#pragma once

#include <array>
#include <cstddef>

namespace abd::rompler
{
struct WaveAsset;
}

namespace abd::synth::akai_z48
{

class AkaiZ48TimeStretch
{
public:
    static constexpr int kWindowSize = 256;

    void prepare(double sampleRate) noexcept;

    /** Panel 0..99 -> ratio propio 0.25..4.0, declarado sin medir. */
    [[nodiscard]] float ratioForPanel(int panel) const noexcept;
    /** BPM Stretch propio: original/target, acotado a 0.25..4.0. */
    [[nodiscard]] float ratioForTempo(int originalBpm, int targetBpm) const noexcept;
    /** Modo 0: off, 1: panel, 2: tempo, 3: stretch sin cambio de pitch. */
    [[nodiscard]] float effectiveRatio(int mode, int amount, int quality,
                                       int originalBpm, int targetBpm) const noexcept;

    /**
     * Estira `frames` muestras mono en `out`. El llamador reserva `outCapacity`
     * (al menos ceil(frames*ratio)+kWindowSize). Devuelve false si no caben.
     */
    bool stretchMono(const float* in, int frames, float ratio, int quality,
                     float* out, int outCapacity, int& outFrames) const;

    /**
     * Copia `source` en `destination` aplicando el ratio efectivo. Las muestras
     * de destino se asignan aqui; por eso NO se llama desde renderBlock.
     */
    bool makeStretchedAsset(const abd::rompler::WaveAsset& source,
                            abd::rompler::WaveAsset& destination,
                            int mode, int amount, int quality,
                            int originalBpm, int targetBpm) const;

    [[nodiscard]] double sampleRate() const noexcept { return sampleRate_; }

private:
    std::array<float, kWindowSize> window_ {};
    double sampleRate_ {44100.0};
};

} // namespace abd::synth::akai_z48
