/*
  AkaiZ48BankLoader.cpp — aplica el bloque de datos `akaiZ48` al motor.

  Reglas propias y comprobables:
   - schemaVersion 1 y engineTypeId `akai_z48_synth`;
   - el stateJson viaja por claves del CDD y declara `sin medir`;
   - una ola ausente se CUENTA, nunca se inventa;
   - si el bloque pide TIME STRETCH se usa el algoritmo propio de AkaiZ48,
     generado fuera del hilo de audio y registrado como una ola nueva.
*/
#include "AkaiZ48BankLoader.h"

#include <algorithm>
#include <array>
#include <string>
#include <unordered_map>
#include <utility>
#include <vector>

namespace abd::synth::akai_z48
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveAsset;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

bool fail(AkaiZ48LoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}

struct StretchSettings
{
    int mode { 0 };
    int amount { 50 };
    int quality { 2 };
    int originalTempo { 120 };
    int targetTempo { 120 };

    [[nodiscard]] std::string cacheKey(std::string_view waveId) const
    {
        return std::string(waveId) + "|" + std::to_string(mode) + "|"
            + std::to_string(amount) + "|" + std::to_string(quality) + "|"
            + std::to_string(originalTempo) + "|" + std::to_string(targetTempo);
    }
};

StretchSettings readStretchSettings(const JsonValue& meta,
                                    const AkaiZ48SoundEngine& engine) noexcept
{
    StretchSettings s {};
    s.mode = static_cast<int>(std::lround(engine.param(GlobalParamId::StretchMode)));
    s.amount = static_cast<int>(std::lround(engine.param(GlobalParamId::StretchAmount)));
    s.quality = static_cast<int>(std::lround(engine.param(GlobalParamId::StretchQuality)));
    s.originalTempo = static_cast<int>(std::lround(engine.param(GlobalParamId::OriginalTempo)));
    s.targetTempo = static_cast<int>(std::lround(engine.param(GlobalParamId::TargetTempo)));

    const JsonValue* stretch = meta.find("stretch");
    if (stretch == nullptr || !stretch->isObject())
        return s;
    s.mode = stretch->getInt("mode", s.mode);
    s.amount = stretch->getInt("amount", s.amount);
    s.quality = stretch->getInt("quality", s.quality);
    s.originalTempo = stretch->getInt("originalTempo", s.originalTempo);
    s.targetTempo = stretch->getInt("targetTempo", s.targetTempo);
    return s;
}
} // namespace

bool AkaiZ48BankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    return bank.getManifestJson().find("\"akaiZ48\"") != std::string::npos;
}

bool AkaiZ48BankLoader::load(const RomplerBankIndex& bank,
                             RomplerWavePool& pool,
                             AkaiZ48SoundEngine& engine,
                             AkaiZ48LoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return fail(report, "Invalid bank manifest.json");

    const JsonValue* meta = root.find("akaiZ48");
    if (meta == nullptr || !meta->isObject())
        return fail(report, "Bank has no akaiZ48 block");

    return apply(*meta, bank, pool, engine, report);
}

bool AkaiZ48BankLoader::apply(const JsonValue& meta,
                              const RomplerBankIndex& bank,
                              RomplerWavePool& pool,
                              AkaiZ48SoundEngine& engine,
                              AkaiZ48LoadReport* report) noexcept
{
    if (report != nullptr)
        *report = {};

    if (meta.getString("engineTypeId") != "akai_z48_synth")
        return fail(report, "Wrong engineTypeId in akaiZ48 block");
    if (meta.getInt("schemaVersion", 0) != 1)
        return fail(report, "Unsupported akaiZ48 schemaVersion");

    const std::string state = meta.getString("stateJson");
    if (!state.empty() && !engine.deserializeStateJson(state))
        return fail(report, "Invalid akaiZ48 stateJson");

    const StretchSettings stretch = readStretchSettings(meta, engine);
    engine.setParamByKey("stretchMode", static_cast<float>(stretch.mode));
    engine.setParamByKey("stretchAmount", static_cast<float>(stretch.amount));
    engine.setParamByKey("stretchQuality", static_cast<float>(stretch.quality));
    engine.setParamByKey("originalTempo", static_cast<float>(stretch.originalTempo));
    engine.setParamByKey("targetTempo", static_cast<float>(stretch.targetTempo));

    const JsonValue* zones = meta.find("zones");
    if (zones == nullptr || !zones->isArray())
        return fail(report, "akaiZ48 block has no zones array");

    std::vector<WaveHandle> acquired {};
    acquired.reserve(std::min<std::size_t>(zones->arrVal.size(),
                                           static_cast<std::size_t>(kKeygroupCount * kZonesPerKeygroup)));
    std::unordered_map<std::string, WaveHandle> stretchedCache {};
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
            engine.setKeygroupRange(group, item.getInt("lowKey", 0),
                                    item.getInt("highKey", 127));
            touched[static_cast<std::size_t>(group)] = true;
            ++groups;
        }

        const std::string waveId = item.getString("waveId");
        if (waveId.empty())
        {
            if (report != nullptr) ++report->wavesMissing;
            continue;
        }
        const WaveHandle sourceHandle = bank.acquireWaveOnDemand(waveId, pool);
        if (sourceHandle == abd::rompler::kInvalidWaveHandle)
        {
            if (report != nullptr) ++report->wavesMissing;
            continue;
        }

        WaveHandle finalHandle = sourceHandle;
        if (stretch.mode != 0)
        {
            const std::string cacheKey = stretch.cacheKey(waveId);
            const auto cached = stretchedCache.find(cacheKey);
            if (cached != stretchedCache.end())
            {
                finalHandle = cached->second;
                pool.addRef(finalHandle);
                pool.release(sourceHandle);
            }
            else
            {
                const WaveAsset* source = pool.get(sourceHandle);
                WaveAsset stretched {};
                if (source != nullptr && engine.makeStretchedWave(*source, stretched)
                    && stretched.frameCount() > 0)
                {
                    finalHandle = pool.registerOrAcquire(std::move(stretched));
                    stretchedCache.emplace(cacheKey, finalHandle);
                    pool.release(sourceHandle);
                    if (report != nullptr) ++report->wavesStretched;
                }
            }
        }

        if (!engine.setKeygroupWaveHandle(group, zone, finalHandle))
        {
            if (report != nullptr) ++report->wavesMissing;
            if (finalHandle != sourceHandle) pool.release(finalHandle);
            continue;
        }
        acquired.push_back(finalHandle);
        if (report != nullptr) ++report->wavesResolved;
    }

    engine.adoptWaveHandles(std::move(acquired));
    if (report != nullptr)
    {
        report->ok = zoneCount > 0;
        report->keygroupsLoaded = groups;
        report->zonesLoaded = zoneCount;
        report->error = (zoneCount > 0) ? nullptr : "No usable zones in akaiZ48 block";
    }
    return zoneCount > 0;
}

} // namespace abd::synth::akai_z48
