#include "RolandS7xxBankLoader.h"

#include <algorithm>
#include <vector>

namespace abd::synth::roland_s7xx
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

bool fail(RolandS7xxLoadReport* report, const char* msg) noexcept
{
    if (report) { report->ok = false; report->error = msg; }
    return false;
}
} // namespace

bool RolandS7xxBankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    return bank.getManifestJson().find("\"rolandS7xx\"") != std::string::npos;
}

bool RolandS7xxBankLoader::load(const RomplerBankIndex& bank,
                                RomplerWavePool& pool,
                                RolandS7xxSoundEngine& engine,
                                RolandS7xxLoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty()) return fail(report, "Bank has no manifest.json");

    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject()) return fail(report, "Invalid manifest.json");

    const JsonValue* meta = root.find("rolandS7xx");
    if (!meta || !meta->isObject()) return fail(report, "Bank has no rolandS7xx block");

    return apply(*meta, bank, pool, engine, report);
}

bool RolandS7xxBankLoader::apply(const JsonValue& meta,
                                 const RomplerBankIndex& bank,
                                 RomplerWavePool& pool,
                                 RolandS7xxSoundEngine& engine,
                                 RolandS7xxLoadReport* report) noexcept
{
    engine.attachWavePool(&pool);
    engine.releaseActiveWaves();

    if (const auto* gen = meta.find("hardwareGen"); gen && gen->isString())
        engine.setParamByKey("hardwareMode", gen->strVal == "s5xx_12bit" ? 1.0f : 0.0f);

    if (const auto* common = meta.find("patchCommon"); common && common->isObject())
    {
        if (const auto* v = common->find("name"); v && v->isString()) engine.setCurrentPresetName(v->strVal);
        if (const auto* v = common->find("level"); v && v->isNumber()) engine.setParamByKey("patchLevel", static_cast<float>(v->numVal));
        if (const auto* v = common->find("coarseTune"); v && v->isNumber()) engine.setParamByKey("coarseTune", static_cast<float>(v->numVal));
        if (const auto* v = common->find("fineTune"); v && v->isNumber()) engine.setParamByKey("fineTune", static_cast<float>(v->numVal));
        if (const auto* v = common->find("analogFeel"); v && v->isNumber()) engine.setParamByKey("analogFeel", static_cast<float>(v->numVal));
    }

    std::vector<WaveHandle> acquired;
    int loaded = 0, skipped = 0;

    if (const auto* partials = meta.find("partials"); partials && partials->isArray())
    {
        const auto& arr = partials->arrVal;
        for (std::size_t i = 0; i < arr.size() && i < static_cast<std::size_t>(kZoneCount); ++i)
        {
            const auto& p = arr[i];
            if (!p.isObject()) { ++skipped; continue; }

            if (i == 0)
            {
                if (const auto* v = p.find("filterMode"); v && v->isNumber()) engine.setParamByKey("filterMode", static_cast<float>(v->numVal));
                if (const auto* v = p.find("cutoff"); v && v->isNumber()) engine.setParamByKey("cutoff", static_cast<float>(v->numVal));
                if (const auto* v = p.find("resonance"); v && v->isNumber()) engine.setParamByKey("resonance", static_cast<float>(v->numVal));
            }

            engine.setZoneRange(static_cast<int>(i), 0, 127, 60);
            if (const auto* smt = p.find("smt"); smt && smt->isArray())
            {
                const auto& layers = smt->arrVal;
                for (std::size_t l = 0; l < layers.size() && l < static_cast<std::size_t>(kSmtLayers); ++l)
                {
                    const auto& lobj = layers[l];
                    if (!lobj.isObject()) continue;
                    SmtLayer layer;
                    if (const auto* wid = lobj.find("waveId"); wid && wid->isString())
                    {
                        const WaveHandle h = bank.acquireWaveOnDemand(wid->strVal, pool);
                        if (h != abd::rompler::kInvalidWaveHandle) { layer.wave = h; acquired.push_back(h); }
                    }
                    if (const auto* v = lobj.find("velLow"); v && v->isNumber()) layer.velLow = static_cast<int>(v->numVal);
                    if (const auto* v = lobj.find("velHigh"); v && v->isNumber()) layer.velHigh = static_cast<int>(v->numVal);
                    if (const auto* v = lobj.find("fadeLow"); v && v->isNumber()) layer.fadeLow = static_cast<int>(v->numVal);
                    if (const auto* v = lobj.find("fadeHigh"); v && v->isNumber()) layer.fadeHigh = static_cast<int>(v->numVal);
                    if (const auto* v = lobj.find("pan"); v && v->isNumber()) layer.pan = static_cast<float>(v->numVal) / 64.0f;
                    if (const auto* v = lobj.find("level"); v && v->isNumber()) layer.level = static_cast<float>(v->numVal) / 127.0f;
                    engine.setZoneSmtLayer(static_cast<int>(i), static_cast<int>(l), layer);
                }
            }
            ++loaded;
        }
    }

    engine.adoptWaveHandles(std::move(acquired));
    if (report) { report->ok = true; report->zonesLoaded = loaded; report->zonesSkipped = skipped; }
    return true;
}

} // namespace abd::synth::roland_s7xx
