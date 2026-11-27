/*
  AkaiS950BankLoader.h — puente entre un .abdbank y el motor akai_s950_synth.

  El convertidor de ABDNeuModMakr escribe un bloque opcional `akaiS950` dentro
  del manifest.json canónico. Este fichero solo LEE datos: no contiene tablas de
  la ROM, no crea tipos de rack nuevos y no toca el bucle de audio. Todo se
  ejecuta fuera del hilo RT (mount/load de banco).
*/
#pragma once

#include "AkaiS950SoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

#include <string_view>

namespace abd::synth::akai_s950
{

struct AkaiS950LoadReport
{
    bool ok { false };
    int keygroupsLoaded { 0 };
    int wavesResolved { 0 };
    int wavesMissing { 0 };
    const char* error { nullptr };
};

class AkaiS950BankLoader
{
public:
    /** True cuando el manifiesto trae el bloque data-only `akaiS950`. */
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    /** Lee `manifest.json` del banco y aplica su bloque `akaiS950` si existe. */
    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     AkaiS950SoundEngine& engine,
                     AkaiS950LoadReport* report = nullptr) noexcept;

    /** Aplica un bloque `akaiS950` ya parseado; útil para tests sin ZIP. */
    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      AkaiS950SoundEngine& engine,
                      AkaiS950LoadReport* report = nullptr) noexcept;
};

} // namespace abd::synth::akai_s950
