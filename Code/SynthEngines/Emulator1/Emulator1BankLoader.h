/*
  Emulator1BankLoader.h — bridge between an .abdbank and emulator1_synth.

  Reads the data-only `emulator1` block inside manifest.json and mounts its
  zones on demand into RomplerWavePool. Zero ROM bytes, tables, or presets.
  Accepts schemaVersion 1 (legacy) and 2 (clean-room performance + pitch table).
*/
#pragma once

#include "Emulator1SoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

namespace abd::emulator1
{

struct Emulator1LoadReport
{
    bool ok { false };
    int zonesLoaded { 0 };
    int zonesSkipped { 0 };
    int zonesSkippedEmpty { 0 };
    int banksLoaded { 0 };
    bool legacySchema { false };
    const char* error { nullptr };
};

class Emulator1BankLoader
{
public:
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     Emulator1SoundEngine& engine,
                     Emulator1LoadReport* report = nullptr) noexcept;

    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      Emulator1SoundEngine& engine,
                      Emulator1LoadReport* report = nullptr) noexcept;
};

} // namespace abd::emulator1
