/*
  EmuEosBankLoader.cpp — aplica el bloque de datos `eos` al motor.

  Reglas propias, declaradas y comprobables:
   - El bloque debe declarar engineTypeId `eos_synth` y schemaVersion 1.
   - La procedencia debe ser explícitamente no medida: measuredHardware=false
     y tolerance="sin medir". No se promueve nada a medido sin captura propia.
   - stateJson viaja por setParamByKey; las claves desconocidas se ignoran.
   - Cada zona E5P1 se resuelve a un handle del banco ya montado. El exceso
     sobre kZoneCount se cuenta en `zonesSkipped`, nunca se calla.
*/
#include "EmuEosBankLoader.h"

#include <algorithm>
#include <string_view>
#include <utility>
#include <vector>

namespace abd::eos
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

constexpr std::string_view kParamKeys[] = {
    "voicePolyphony", "voiceLevelDb", "voicePan", "filterCutoffHz", "filterResonance",
    "filterEnvDepth", "auxEnvDepth", "lfo1Rate", "lfo1Depth", "velToCutoff", "ampSustain",
    "ampA1Rate", "ampA2Rate", "ampD1Rate", "ampD2Rate", "ampR1Rate", "ampR2Rate",
};

bool fail(EmuEosLoadReport* report, const char* msg) noexcept
{
    if (report != nullptr)
    {
        report->ok = false;
        report->error = msg;
    }
    return false;
}
} // namespace

bool EmuEosBankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return false;
    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return false;
    const JsonValue* meta = root.find("eos");
    return meta != nullptr && meta->isObject();
}

bool EmuEosBankLoader::load(const RomplerBankIndex& bank,
                            RomplerWavePool& pool,
                            EmuEosSoundEngine& engine,
                            EmuEosLoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty())
        return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject())
        return fail(report, "Invalid bank manifest.json");

    const JsonValue* meta = root.find("eos");
    if (meta == nullptr || !meta->isObject())
        return fail(report, "Bank has no eos block");

    return apply(*meta, bank, pool, engine, report);
}

bool EmuEosBankLoader::apply(const JsonValue& meta,
                             const RomplerBankIndex& bank,
                             RomplerWavePool& pool,
                             EmuEosSoundEngine& engine,
                             EmuEosLoadReport* report) noexcept
{
    int cordsLoaded = 0;
    int cordsSkipped = 0;
    const auto setReport = [report, &cordsLoaded, &cordsSkipped](bool ok, int loaded, int skipped) noexcept
    {
        if (report != nullptr)
        {
            report->ok = ok;
            report->zonesLoaded = loaded;
            report->zonesSkipped = skipped;
            report->cordsLoaded = cordsLoaded;
            report->cordsSkipped = cordsSkipped;
            report->error = nullptr;
        }
        return ok;
    };

    if (meta.getString("engineTypeId") != "eos_synth")
        return fail(report, "Wrong engineTypeId in eos block");
    if (meta.getInt("schemaVersion", 0) != 1)
        return fail(report, "Unsupported eos schemaVersion");
    if (meta.getBool("measuredHardware", true))
        return fail(report, "EOS coefficients must stay measuredHardware=false");
    if (meta.getString("tolerance") != "sin medir")
        return fail(report, "EOS tolerance must be 'sin medir'");

    const std::string state = meta.getString("stateJson");
    if (!state.empty())
    {
        JsonValue params;
        abd::synth::json::Parser parser(state);
        if (parser.parse(params) && params.isObject())
            for (const auto key : kParamKeys)
                if (const JsonValue* v = params.find(std::string(key)))
                    if (v->isNumber())
                        (void)engine.setParamByKey(key, static_cast<float>(v->numVal));
    }

    // Matriz de 24 cords: posiciones estructuralmente válidas se aplican; los
    // slots fuera de rango se cuentan. Fuentes/destinos no declarados se guardan
    // pero el router los ignora, sin asignarles significado de hardware.
    const JsonValue* cords = meta.find("cords");
    if (cords != nullptr && cords->isArray())
    {
        for (const JsonValue& item : cords->arrVal)
        {
            if (!item.isObject())
            {
                ++cordsSkipped;
                continue;
            }
            const int slot = item.getInt("slot", -1);
            if (slot < 0 || slot >= EmuEosSoundEngine::kCordCount)
            {
                ++cordsSkipped;
                continue;
            }
            const int source = item.getInt("source", 0);
            const int destination = item.getInt("destination", 0);
            const float amount = static_cast<float>(item.getNumber("amount", 0.0));
            if (!engine.setCord(slot, source, destination, amount))
            {
                ++cordsSkipped;
                continue;
            }
            ++cordsLoaded;
        }
    }

    const JsonValue* zones = meta.find("zones");
    if (zones == nullptr || !zones->isArray())
        return setReport(true, 0, 0);

    std::vector<WaveHandle> acquired {};
    acquired.reserve(std::min<std::size_t>(zones->arrVal.size(),
                                           static_cast<std::size_t>(EmuEosSoundEngine::kZoneCount)));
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
        if (index < 0 || index >= EmuEosSoundEngine::kZoneCount || waveId.empty())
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

        EmuEosSoundEngine::E5P1ZoneFields fields {};
        fields.keyLow = item.getInt("lowKey", 0);
        fields.keyHigh = item.getInt("highKey", 127);
        fields.velLow = item.getInt("lowVel", 1);
        fields.velHigh = item.getInt("highVel", 127);
        fields.rootKey = item.getInt("rootKey", 60);
        fields.sampleIndex = index;
        fields.coarseTune = item.getInt("coarseTune", 0);
        fields.volumeDb = item.getInt("volumeDb", 0);
        fields.fineTuneCents = static_cast<float>(item.getNumber("fineTuneCents", 0.0));
        fields.pan50 = static_cast<float>(item.getNumber("pan50", 0.0));
        fields.loop = item.getBool("loop", false);
        fields.loopStart = item.getInt("loopStart", 0);
        fields.loopEnd = item.getInt("loopEnd", 1023);
        fields.layer = static_cast<std::uint8_t>(std::clamp(item.getInt("layer", 0), 0, 1));
        fields.flags = static_cast<std::uint8_t>(std::clamp(item.getInt("flags", 0), 0, 255));
        fields.velToLevel = static_cast<float>(item.getNumber("velToLevel", 0.0));
        fields.velToPitchCents = static_cast<float>(item.getNumber("velToPitchCents", 0.0));
        fields.velToCutoff = static_cast<float>(item.getNumber("velToCutoff", 0.0));

        if (!engine.setSampleHandle(index, handle) || !engine.applyE5P1Zone(index, fields))
        {
            ++skipped;
            continue;
        }
        acquired.push_back(handle);
        ++loaded;
    }
    engine.adoptWaveHandles(std::move(acquired));
    return setReport(loaded > 0, loaded, skipped);
}

} // namespace abd::eos
