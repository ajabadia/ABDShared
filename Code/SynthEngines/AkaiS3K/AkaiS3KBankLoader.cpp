/*
  AkaiS3KBankLoader.cpp — aplica el bloque de datos `akaiS3K` al motor.

  Reglas propias, declaradas y comprobables:
   - `schemaVersion` debe ser 1 y el typeId tiene que ser el del motor;
   - el stateJson del bloque viaja por las claves del CDD, con `sin medir`
     declarado en la calibración;
   - una ola que no esté en el banco se CUENTA, nunca se inventa ni se calla;
   - los loops del convertidor son los cuatro de v1; TIME STRETCH no existe.
*/
#include "AkaiS3KBankLoader.h"

#include <algorithm>
#include <array>
#include <string>
#include <utility>
#include <vector>

namespace abd::synth::akai_s3k
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

bool fail(AkaiS3KLoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}
} // namespace

bool AkaiS3KBankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    return bank.getManifestJson().find("\"akaiS3K\"") != std::string::npos;
}

bool AkaiS3KBankLoader::load(const RomplerBankIndex& bank,
                             RomplerWavePool& pool,
                             AkaiS3KSoundEngine& engine,
                             AkaiS3KLoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return fail(report, "Invalid bank manifest.json");

    const JsonValue* meta = root.find("akaiS3K");
    if (meta == nullptr || !meta->isObject())
        return fail(report, "Bank has no akaiS3K block");

    return apply(*meta, bank, pool, engine, report);
}

bool AkaiS3KBankLoader::apply(const JsonValue& meta,
                              const RomplerBankIndex& bank,
                              RomplerWavePool& pool,
                              AkaiS3KSoundEngine& engine,
                              AkaiS3KLoadReport* report) noexcept
{
    if (report != nullptr)
        *report = {};

    if (meta.getString("engineTypeId") != "akai_s3k_synth")
        return fail(report, "Wrong engineTypeId in akaiS3K block");
    if (meta.getInt("schemaVersion", 0) != 1)
        return fail(report, "Unsupported akaiS3K schemaVersion");

    const std::string state = meta.getString("stateJson");
    if (!state.empty() && !engine.deserializeStateJson(state))
        return fail(report, "Invalid akaiS3K stateJson");

    const JsonValue* zones = meta.find("zones");
    if (zones == nullptr || !zones->isArray())
        return fail(report, "akaiS3K block has no zones array");

    std::vector<WaveHandle> acquired {};
    acquired.reserve(std::min<std::size_t>(zones->arrVal.size(),
                                           static_cast<std::size_t>(kKeygroupCount * kZonesPerKeygroup)));
    std::array<bool, kKeygroupCount> touched {};
    int groups = 0;
    int zoneCount = 0;
    for (const JsonValue& item : zones->arrVal)
    {
        if (!item.isObject())
            continue;
        const int group = item.getInt("group", -1);
        const int zone = item.getInt("index", -1);
        if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
            continue;

        ++zoneCount;
        if (!touched[static_cast<std::size_t>(group)])
        {
            // El rango de notas es del keygroup: la primera zona lo fija y las
            // demas no deben sobreescribirlo con su propio rango de velocidad.
            engine.setKeygroupRange(group, item.getInt("lowKey", 0), item.getInt("highKey", 127));
            touched[static_cast<std::size_t>(group)] = true;
            ++groups;
        }

        const std::string waveId = item.getString("waveId");
        if (waveId.empty())
        {
            if (report != nullptr) ++report->wavesMissing;
            continue;
        }
        const WaveHandle handle = bank.acquireWaveOnDemand(waveId, pool);
        if (handle == abd::rompler::kInvalidWaveHandle)
        {
            if (report != nullptr) ++report->wavesMissing;
            continue;
        }
        if (!engine.setKeygroupWaveHandle(group, zone, handle))
        {
            if (report != nullptr) ++report->wavesMissing;
            continue;
        }
        acquired.push_back(handle);
        if (report != nullptr) ++report->wavesResolved;
    }

    engine.adoptWaveHandles(std::move(acquired));
    if (report != nullptr)
    {
        report->ok = zoneCount > 0;
        report->keygroupsLoaded = groups;
        report->zonesLoaded = zoneCount;
        report->error = (zoneCount > 0) ? nullptr : "No usable zones in akaiS3K block";
    }
    return zoneCount > 0;
}

} // namespace abd::synth::akai_s3k
