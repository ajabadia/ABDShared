/*
  AkaiZ48BankLoader.h — puente entre un .abdbank y el motor akai_z48_synth.

  El bloque data-only `akaiZ48` se lee fuera del hilo de audio. No contiene
  tablas, curvas ni presets de la ROM: solo claves del CDD y waveIds del banco.
  Si el bloque pide estiramiento, se aplica el algoritmo propio de AkaiZ48.
*/
#pragma once

#include "AkaiZ48SoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

#include <string_view>

namespace abd::synth::akai_z48
{

struct AkaiZ48LoadReport
{
    bool ok { false };
    int keygroupsLoaded { 0 };
    int zonesLoaded { 0 };
    int wavesResolved { 0 };
    int wavesMissing { 0 };
    int wavesStretched { 0 };
    const char* error { nullptr };
};

class AkaiZ48BankLoader
{
public:
    /** True cuando el manifiesto trae el bloque data-only `akaiZ48`. */
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     AkaiZ48SoundEngine& engine,
                     AkaiZ48LoadReport* report = nullptr) noexcept;

    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      AkaiZ48SoundEngine& engine,
                      AkaiZ48LoadReport* report = nullptr) noexcept;
};

} // namespace abd::synth::akai_z48
