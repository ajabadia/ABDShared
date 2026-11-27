/*
  AkaiS56BankLoader.cpp — aplica el bloque de datos `akaiS56` al motor.

  Reglas propias, declaradas y comprobables:
   - `loopGuardFrames` debe ser exactamente 15 (guarda del port).
   - `stateJson` pasa por deserializeStateJson: las 46 claves del contrato.
   - Cada zona del .AKP se convierte en una zona del motor con rango de nota
     y de velocidad; los 99 slots se respetan y el exceso se cuenta, no se
     calla. Las olas se adquieren bajo demanda desde el banco ya montado.
*/
#include "AkaiS56BankLoader.h"

#include <algorithm>
#include <utility>
#include <vector>

namespace abd::synth::akai_s56
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

bool fail(AkaiS56LoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}
} // namespace

bool AkaiS56BankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    return bank.getManifestJson().find("\"akaiS56\"") != std::string::npos;
}

bool AkaiS56BankLoader::load(const RomplerBankIndex& bank,
                             RomplerWavePool& pool,
                             AkaiS56SoundEngine& engine,
                             AkaiS56LoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return fail(report, "Invalid bank manifest.json");

    const JsonValue* meta = root.find("akaiS56");
    if (meta == nullptr || !meta->isObject())
        return fail(report, "Bank has no akaiS56 block");

    return apply(*meta, bank, pool, engine, report);
}

bool AkaiS56BankLoader::apply(const JsonValue& meta,
                              const RomplerBankIndex& bank,
                              RomplerWavePool& pool,
                              AkaiS56SoundEngine& engine,
                              AkaiS56LoadReport* report) noexcept
{
    const auto setReport = [report](bool ok, int loaded, int skipped) noexcept
    {
        if (report != nullptr)
        {
            report->ok = ok;
            report->zonesLoaded = loaded;
            report->zonesSkipped = skipped;
            report->error = nullptr;
        }
        return ok;
    };

    if (meta.getString("engineTypeId") != "akai_s56_synth")
        return fail(report, "Wrong engineTypeId in akaiS56 block");
    if (meta.getInt("schemaVersion", 0) != 1)
        return fail(report, "Unsupported akaiS56 schemaVersion");
    if (meta.getInt("loopGuardFrames", -1) != kLoopGuardFrames)
        return fail(report, "Loop guard must be exactly 15 frames");

    const std::string state = meta.getString("stateJson");
    if (state.empty() || !engine.deserializeStateJson(state))
        return fail(report, "Invalid akaiS56 stateJson");

    const JsonValue* zones = meta.find("zones");
    if (zones == nullptr || !zones->isArray())
        return setReport(true, 0, 0);

    std::vector<WaveHandle> acquired {};
    acquired.reserve(std::min<std::size_t>(zones->arrVal.size(),
                                           static_cast<std::size_t>(AkaiS56SoundEngine::kZoneCount)));
    int loaded = 0;
    int skipped = 0;
    for (const JsonValue& item : zones->arrVal)
    {
        if (!item.isObject())
        {
            ++skipped;
            continue;
        }
        const int index = item.getInt("index", -1);
        const std::string waveId = item.getString("waveId");
        if (index < 0 || index >= AkaiS56SoundEngine::kZoneCount || waveId.empty())
        {
            ++skipped;
            continue;
        }
        const WaveHandle handle = bank.acquireWaveOnDemand(waveId, pool);
        if (handle == abd::rompler::kInvalidWaveHandle)
        {
            ++skipped;
            continue;
        }
        acquired.push_back(handle);
        engine.setZoneRange(index, item.getInt("lowKey", 21), item.getInt("highKey", 127),
                            item.getInt("rootKey", 60));
        engine.setZoneVelocity(index, item.getInt("lowVel", 1), item.getInt("highVel", 127));
        const float fine = static_cast<float>(item.getNumber("fineCents", 0.0));
        engine.setZoneShape(index, fine, item.getInt("loopStart", 0),
                            item.getInt("loopEnd", 1023), item.getInt("playbackMode", 1));
        (void)engine.setZoneWaveHandle(index, false, handle);
        ++loaded;
    }
    engine.adoptWaveHandles(std::move(acquired));
    return setReport(loaded > 0, loaded, skipped);
}

} // namespace abd::synth::akai_s56
