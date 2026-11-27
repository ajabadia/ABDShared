/*
  AkaiS3KBankLoader.h — puente entre un .abdbank y el motor akai_s3k_synth.

  El convertidor de ABDNeuModMakr escribe un bloque opcional `akaiS3K` dentro
  del manifest.json canónico. Este fichero solo LEE datos: no contiene tablas de
  la ROM, no crea tipos de rack nuevos y no toca el hilo de audio. Todo se
  ejecuta fuera del hilo RT (mount/load de banco).
*/
#pragma once

#include "AkaiS3KSoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

#include <string_view>

namespace abd::synth::akai_s3k
{

struct AkaiS3KLoadReport
{
    bool ok { false };
    int keygroupsLoaded { 0 };
    int zonesLoaded { 0 };
    int wavesResolved { 0 };
    int wavesMissing { 0 };
    const char* error { nullptr };
};

class AkaiS3KBankLoader
{
public:
    /** True cuando el manifiesto trae el bloque data-only `akaiS3K`. */
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    /** Lee `manifest.json` del banco y aplica su bloque `akaiS3K` si existe. */
    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     AkaiS3KSoundEngine& engine,
                     AkaiS3KLoadReport* report = nullptr) noexcept;

    /** Aplica un bloque `akaiS3K` ya parseado; útil para tests sin ZIP. */
    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      AkaiS3KSoundEngine& engine,
                      AkaiS3KLoadReport* report = nullptr) noexcept;
};

} // namespace abd::synth::akai_s3k
