#pragma once

#include "RolandS7xxSoundEngine.h"
#include "../StructuredRompler/RomplerBankIndex.h"
#include "SynthCore/MiniJsonParser.h"

namespace abd::synth::roland_s7xx
{

struct RolandS7xxLoadReport
{
    bool ok { false };
    int zonesLoaded { 0 };
    int zonesSkipped { 0 };
    const char* error { nullptr };
};

class RolandS7xxBankLoader
{
public:
    [[nodiscard]] static bool hasBlock(const abd::rompler::RomplerBankIndex& bank) noexcept;

    static bool load(const abd::rompler::RomplerBankIndex& bank,
                     abd::rompler::RomplerWavePool& pool,
                     RolandS7xxSoundEngine& engine,
                     RolandS7xxLoadReport* report = nullptr) noexcept;

    static bool apply(const abd::synth::json::JsonValue& meta,
                      const abd::rompler::RomplerBankIndex& bank,
                      abd::rompler::RomplerWavePool& pool,
                      RolandS7xxSoundEngine& engine,
                      RolandS7xxLoadReport* report = nullptr) noexcept;
};

} // namespace abd::synth::roland_s7xx
