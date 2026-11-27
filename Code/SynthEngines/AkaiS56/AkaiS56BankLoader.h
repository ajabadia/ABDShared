/*
  AkaiS56BankLoader.h — puente entre un .abdbank y el motor akai_s56_synth.

  El convertidor de ABDNeuModMakr escribe un bloque opcional `akaiS56` dentro
  del manifest.json canónico. Este fichero solo LEE datos: no contiene tablas
  ni coeficientes de la ROM, no crea tipos de rack nuevos y no toca el bucle
  de audio. Todo se ejecuta fuera del hilo RT (mount/load de banco).
*/
#pragma once

#include "AkaiS56SoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

#include <string_view>

namespace abd::synth::akai_s56
{

struct AkaiS56LoadReport
{
    bool ok { false };
    int zonesLoaded { 0 };
    int zonesSkipped { 0 };
    const char* error { nullptr };
};

class AkaiS56BankLoader
{
public:
    /** True cuando el manifiesto trae el bloque data-only `akaiS56`. */
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    /** Lee `manifest.json` del banco y aplica su bloque `akaiS56` si existe. */
    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     AkaiS56SoundEngine& engine,
                     AkaiS56LoadReport* report = nullptr) noexcept;

    /** Aplica un bloque `akaiS56` ya parseado; útil para tests sin ZIP. */
    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      AkaiS56SoundEngine& engine,
                      AkaiS56LoadReport* report = nullptr) noexcept;
};

} // namespace abd::synth::akai_s56
