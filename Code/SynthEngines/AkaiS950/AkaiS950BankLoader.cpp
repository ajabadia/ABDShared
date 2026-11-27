/*
  AkaiS950BankLoader.cpp — aplica el bloque de datos `akaiS950` al motor.

  Reglas propias, declaradas y comprobables:
   - `schemaVersion` debe ser 1 y el typeId tiene que ser el del motor;
   - los 38 campos de un keygroup viajan por su CODIGO del contrato, nunca por
     un offset magico en el loader;
   - los 18 controles de Perform siguen en el stateJson global, porque la
     maquina no los tenia en el keygroup;
   - una ola que no esté en el banco se CUENTA, nunca se inventa ni se calla.
*/
#include "AkaiS950BankLoader.h"

#include <algorithm>
#include <utility>
#include <vector>

namespace abd::synth::akai_s950
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

bool fail(AkaiS950LoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}

int clampParam(ParamId id, double value) noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return std::clamp(static_cast<int>(std::lround(value)),
                      static_cast<int>(kParamInfo[i].lo),
                      static_cast<int>(kParamInfo[i].hi));
}
} // namespace

bool AkaiS950BankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    return bank.getManifestJson().find("\"akaiS950\"") != std::string::npos;
}

bool AkaiS950BankLoader::load(const RomplerBankIndex& bank,
                              RomplerWavePool& pool,
                              AkaiS950SoundEngine& engine,
                              AkaiS950LoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return fail(report, "Invalid bank manifest.json");

    const JsonValue* meta = root.find("akaiS950");
    if (meta == nullptr || !meta->isObject())
        return fail(report, "Bank has no akaiS950 block");

    return apply(*meta, bank, pool, engine, report);
}

bool AkaiS950BankLoader::apply(const JsonValue& meta,
                               const RomplerBankIndex& bank,
                               RomplerWavePool& pool,
                               AkaiS950SoundEngine& engine,
                               AkaiS950LoadReport* report) noexcept
{
    if (report != nullptr)
        *report = {};

    if (meta.getString("engineTypeId") != "akai_s950_synth")
        return fail(report, "Wrong engineTypeId in akaiS950 block");
    if (meta.getInt("schemaVersion", 0) != 1)
        return fail(report, "Unsupported akaiS950 schemaVersion");

    const std::string state = meta.getString("stateJson");
    if (!state.empty() && !engine.deserializeStateJson(state))
        return fail(report, "Invalid akaiS950 stateJson");

    const JsonValue* groups = meta.find("keygroups");
    if (groups == nullptr || !groups->isArray())
        return fail(report, "akaiS950 block has no keygroups array");

    std::vector<WaveHandle> acquired {};
    acquired.reserve(std::min<std::size_t>(groups->arrVal.size(),
                                           static_cast<std::size_t>(AkaiS950SoundEngine::kZoneCount)));
    int loaded = 0;
    for (const JsonValue& item : groups->arrVal)
    {
        if (!item.isObject())
            continue;
        const int index = item.getInt("index", -1);
        if (index < 0 || index >= AkaiS950SoundEngine::kZoneCount)
            continue;

        ParamArray params {};
        for (int i = 0; i < kParamCount; ++i)
        {
            const auto id = static_cast<ParamId>(i);
            params[static_cast<std::size_t>(i)] =
                static_cast<float>(clampParam(id, engine.param(id)));
        }
        const JsonValue* fields = item.find("params");
        if (fields != nullptr && fields->isObject())
        {
            for (int i = 0; i < kParamCount; ++i)
            {
                const JsonValue* v = fields->find(kParamInfo[i].key);
                if (v == nullptr)
                    continue;
                const double number = v->isNumber() ? v->numVal : 0.0;
                params[static_cast<std::size_t>(i)] =
                    static_cast<float>(clampParam(static_cast<ParamId>(i), number));
            }
        }
        engine.setZoneParams(index, params);
        engine.setZoneRange(index, item.getInt("lowKey", 0), item.getInt("highKey", 127),
                            item.getInt("velocitySwitch", 128));
        engine.setZoneFlags(index, item.getInt("flags", 0));
        engine.setZoneVoiceShape(index, false,
            static_cast<float>(item.getNumber("softFineCents", 0.0)),
            item.getInt("softTranspose", 0), item.getInt("softFilter", 70),
            static_cast<float>(item.getNumber("softLoudness", 0.0)));
        engine.setZoneVoiceShape(index, true,
            static_cast<float>(item.getNumber("loudFineCents", 0.0)),
            item.getInt("loudTranspose", 0), item.getInt("loudFilter", 70),
            static_cast<float>(item.getNumber("loudLoudness", 0.0)));

        for (int loud = 0; loud < 2; ++loud)
        {
            const std::string key = (loud == 0) ? "softWaveId" : "loudWaveId";
            const std::string waveId = item.getString(key);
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
            engine.setZoneWaveHandle(index, loud != 0, handle);
            acquired.push_back(handle);
            if (report != nullptr) ++report->wavesResolved;
        }
        ++loaded;
    }

    engine.adoptWaveHandles(std::move(acquired));
    if (report != nullptr)
    {
        report->ok = loaded > 0;
        report->keygroupsLoaded = loaded;
        report->error = (loaded > 0) ? nullptr : "No usable keygroups in akaiS950 block";
    }
    return loaded > 0;
}

} // namespace abd::synth::akai_s950
