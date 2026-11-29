/*
  EmuEosBankLoader.h — puente entre un .abdbank y el motor eos_synth.

  El convertidor de ABDNeuModMakr escribe un bloque opcional `eos` dentro del
  manifest.json canónico con campos E5P1 ya decodificados. Este fichero solo
  LEE datos: no contiene bytes ROM, tablas, curvas ni presets E-mu y no toca
  el bucle de audio. Todo ocurre fuera del hilo RT (mount/load de banco).
*/
#pragma once

#include "EmuEosSoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

#include <string_view>

namespace abd::eos
{

struct EmuEosLoadReport
{
    bool ok { false };
    int zonesLoaded { 0 };
    int zonesSkipped { 0 };
    int cordsLoaded { 0 };
    int cordsSkipped { 0 };
    const char* error { nullptr };
};

class EmuEosBankLoader
{
public:
    /** True cuando el manifiesto trae el bloque data-only `eos`. */
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    /** Lee `manifest.json` del banco y aplica su bloque `eos` si existe. */
    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     EmuEosSoundEngine& engine,
                     EmuEosLoadReport* report = nullptr) noexcept;

    /** Aplica un bloque `eos` ya parseado; útil para tests sin ZIP. */
    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      EmuEosSoundEngine& engine,
                      EmuEosLoadReport* report = nullptr) noexcept;
};

} // namespace abd::eos
