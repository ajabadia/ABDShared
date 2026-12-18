#include "Emulator1BankLoader.h"

#include <algorithm>
#include <cmath>
#include <string_view>
#include <vector>

namespace abd::emulator1
{
namespace
{
using abd::rompler::RomplerBankIndex;
using abd::rompler::RomplerWavePool;
using abd::rompler::WaveHandle;
using abd::synth::json::JsonValue;

constexpr std::string_view kParamKeys[] = {
    "mixLevelDb", "outputRouting", "dynamicAllocation", "tuneLowerCents", "tuneUpperCents",
    "pitchBendSemitones", "vibratoRateHz", "vibratoDepth", "vibratoLowerEnable", "vibratoUpperEnable",
    "naturalReleaseLower", "naturalReleaseUpper", "releasePedalAssign", "releasePedalDown",
    "doublingMode", "channelMask",
    "filterOffsetLower", "filterOffsetUpper",
    "startPointLower", "loopLengthLower", "truncateLower",
    "startPointUpper", "loopLengthUpper", "truncateUpper",
    "soundModeLower", "soundModeUpper", "backwardsLower", "backwardsUpper", "swapHalves",
};

bool fail(Emulator1LoadReport* report, const char* msg) noexcept
{
    if (report != nullptr) { report->ok = false; report->error = msg; }
    return false;
}

void applyState(const JsonValue& meta, Emulator1SoundEngine& engine) noexcept
{
    const std::string state = meta.getString("stateJson");
    if (state.empty()) return;
    JsonValue params;
    abd::synth::json::Parser parser(state);
    if (!parser.parse(params) || !params.isObject()) return;
    for (const auto key : kParamKeys)
        if (const JsonValue* v = params.find(std::string(key)))
            if (v->isNumber())
                (void)engine.setParamByKey(key, static_cast<float>(v->numVal));
    struct LegacyAlias { const char* oldKey; const char* newKey; };
    constexpr LegacyAlias kAliases[] = {
        { "voiceLevelDb", "mixLevelDb" }, { "lfoRateHz", "vibratoRateHz" },
        { "lfoPitchDepth", "vibratoDepth" },
    };
    for (const auto& alias : kAliases)
    {
        if (params.find(alias.newKey) != nullptr) continue;
        if (const JsonValue* v = params.find(alias.oldKey))
            if (v->isNumber()) (void)engine.setParamByKey(alias.newKey, static_cast<float>(v->numVal));
    }
    struct SplitAlias { const char* oldKey; const char* lowKey; const char* upKey; };
    constexpr SplitAlias kSplitAliases[] = {
        { "startPointOffset", "startPointLower", "startPointUpper" },
        { "loopLengthScale", "loopLengthLower", "loopLengthUpper" },
        { "truncateScale", "truncateLower", "truncateUpper" },
    };
    for (const auto& sa : kSplitAliases)
    {
        if (const JsonValue* v = params.find(sa.oldKey))
        {
            if (!v->isNumber()) continue;
            const float val = static_cast<float>(v->numVal);
            if (params.find(sa.lowKey) == nullptr) (void)engine.setParamByKey(sa.lowKey, val);
            if (params.find(sa.upKey) == nullptr) (void)engine.setParamByKey(sa.upKey, val);
        }
    }
}

void applyBanksBlock(const JsonValue& meta, Emulator1SoundEngine& engine, int& banksLoaded) noexcept
{
    const JsonValue* banks = meta.find("banks");
    if (banks == nullptr || !banks->isObject()) return;
    const char* names[2] = { "lower", "upper" };
    for (int h = 0; h < 2; ++h)
    {
        const JsonValue* b = banks->find(names[h]);
        if (b == nullptr || !b->isObject()) continue;
        engine.applyBankState(h, b->getInt("soundType", 0), b->getBool("naturalRelease", false),
                              b->getInt("keysPerZone", 25));
        ++banksLoaded;
    }
}

void readPitchTable(const JsonValue& item, Emulator1SoundEngine::ZoneFields& fields) noexcept
{
    const JsonValue* pt = item.find("pitchTable");
    if (pt == nullptr || !pt->isArray()) return;
    std::size_t n = 0;
    for (const JsonValue& e : pt->arrVal)
    {
        if (n >= 25 || !e.isObject()) break;
        fields.pitchTable[n].timer = static_cast<std::uint16_t>(std::clamp(e.getInt("timer", 0), 0, 1023));
        fields.pitchTable[n].vcf = static_cast<std::uint8_t>(std::clamp(e.getInt("vcf", 0), 0, 7));
        ++n;
    }
    fields.hasPitchTable = (n == 25);
}

bool isDiscardedEmptyZone(const JsonValue& item) noexcept
{
    if (const JsonValue* start = item.find("start"))
        if (start->isNumber() && start->numVal == 0.0) return true;
    const int intro = item.getInt("introFrames", -1);
    const int loopLen = item.getInt("loopLength", -1);
    const int end = item.getInt("endFrame", -1);
    return intro == 0 && loopLen == 0 && end == 0;
}

/** Derived timer table for legacy v1 zones (own law, measured=false). */
void synthesizePitchTable(Emulator1SoundEngine::ZoneFields& fields) noexcept
{
    constexpr double kHfvcoHz = 11550000.0;
    constexpr double kNominalSr = 27778.0;
    const double nominalPeriod = kHfvcoHz / kNominalSr;
    const int base = (fields.baseMidi >= 0) ? fields.baseMidi : std::clamp(fields.rootKey - 12, 0, 115);
    for (int k = 0; k < 25; ++k)
    {
        const double semis = static_cast<double>(base + k - fields.rootKey) + fields.coarseTune
                           + static_cast<double>(fields.fineTuneCents) * 0.01;
        const double ratio = std::exp2(semis / 12.0);
        const int timer = static_cast<int>(std::lround(1024.0 - nominalPeriod / ratio));
        fields.pitchTable[static_cast<std::size_t>(k)].timer =
            static_cast<std::uint16_t>(std::clamp(timer, 0, 1023));
        fields.pitchTable[static_cast<std::size_t>(k)].vcf = 0;
    }
    fields.flags1 = 0;
    fields.soundType = 0;
    fields.naturalRelease = false;
    fields.hasPitchTable = true;
}
} // namespace

bool Emulator1BankLoader::hasBlock(const RomplerBankIndex& bank) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty()) return false;
    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject()) return false;
    const JsonValue* meta = root.find("emulator1");
    return meta != nullptr && meta->isObject();
}

bool Emulator1BankLoader::load(const RomplerBankIndex& bank,
                               RomplerWavePool& pool,
                               Emulator1SoundEngine& engine,
                               Emulator1LoadReport* report) noexcept
{
    const std::string_view manifest = bank.getManifestJson();
    if (manifest.empty()) return fail(report, "Bank has no manifest.json");
    JsonValue root;
    abd::synth::json::Parser parser(manifest);
    if (!parser.parse(root) || !root.isObject()) return fail(report, "Invalid bank manifest.json");
    const JsonValue* meta = root.find("emulator1");
    if (meta == nullptr || !meta->isObject()) return fail(report, "Bank has no emulator1 block");
    return apply(*meta, bank, pool, engine, report);
}

bool Emulator1BankLoader::apply(const JsonValue& meta,
                                const RomplerBankIndex& bank,
                                RomplerWavePool& pool,
                                Emulator1SoundEngine& engine,
                                Emulator1LoadReport* report) noexcept
{
    if (meta.getString("engineTypeId") != "emulator1_synth")
        return fail(report, "Wrong engineTypeId in emulator1 block");
    const int schema = meta.getInt("schemaVersion", 0);
    if (schema != 1 && schema != 2)
        return fail(report, "Unsupported emulator1 schemaVersion");
    if (meta.getBool("measuredHardware", true))
        return fail(report, "Emulator1 coefficients must stay measuredHardware=false");
    if (meta.getString("tolerance") != "sin medir")
        return fail(report, "Emulator1 tolerance must be 'sin medir'");

    const std::string presetName = meta.getString("presetName");
    if (!presetName.empty())
        engine.setCurrentPresetName(presetName);

    const JsonValue* zones = meta.find("zones");
    if (zones == nullptr || !zones->isArray())
        return fail(report, "Missing zones array in emulator1 block");

    std::vector<WaveHandle> adopted;
    int loaded = 0;
    int skipped = 0;
    int skippedEmpty = 0;
    for (const JsonValue& item : zones->arrVal)
    {
        if (!item.isObject() || loaded >= Emulator1SoundEngine::kZoneCount) { ++skipped; continue; }
        if (isDiscardedEmptyZone(item)) { ++skippedEmpty; ++skipped; continue; }
        const std::string waveId = item.getString("waveId");
        const WaveHandle h = !waveId.empty() ? bank.acquireWaveOnDemand(waveId, pool) : abd::rompler::kInvalidWaveHandle;
        if (h == abd::rompler::kInvalidWaveHandle) { ++skipped; continue; }

        Emulator1SoundEngine::ZoneFields fields {};
        fields.lowKey = item.getInt("lowKey", 0);
        fields.highKey = item.getInt("highKey", 127);
        fields.lowVel = item.getInt("lowVel", 1);
        fields.highVel = item.getInt("highVel", 127);
        fields.rootKey = item.getInt("rootKey", 60);
        fields.coarseTune = item.getInt("coarseTune", 0);
        fields.fineTuneCents = static_cast<float>(item.getNumber("fineTuneCents", 0.0));
        fields.volumeDb = static_cast<float>(item.getNumber("volumeDb", 0.0));
        fields.pan50 = static_cast<float>(item.getNumber("pan50", 0.0));
        fields.loop = item.getBool("loop", false);
        fields.loopRelease = item.getBool("loopRelease", false);
        fields.loopStart = item.getInt("loopStart", 0);
        fields.loopEnd = item.getInt("loopEnd", 1);
        fields.half = item.getInt("half", fields.lowKey >= 60 ? 1 : 0);
        fields.baseMidi = item.getInt("baseMidi", item.getInt("baseNote", -1));
        fields.flags1 = item.getInt("flags1", 0);
        fields.introFrames = item.getInt("introFrames", fields.loopStart);
        fields.loopLength = item.getInt("loopLength", std::max(1, fields.loopEnd - fields.loopStart));
        fields.tailFrames = item.getInt("tailFrames", 0);
        fields.endFrame = item.getInt("endFrame", std::max(fields.loopEnd + 1, 1));
        if (schema == 2)
        {
            readPitchTable(item, fields);
            fields.soundType = item.getInt("soundType", 0);
            fields.naturalRelease = item.getBool("naturalRelease", fields.loopRelease);
            fields.loop = fields.loopLength >= 4 && fields.loopEnd > fields.loopStart;
        }
        else
        {
            synthesizePitchTable(fields);
        }

        if (engine.applyZone(loaded, fields, h))
        {
            if (std::find(adopted.begin(), adopted.end(), h) == adopted.end())
                adopted.push_back(h);
            ++loaded;
        }
        else
        {
            ++skipped;
        }
    }
    engine.adoptWaveHandles(std::move(adopted));

    int banksLoaded = 0;
    applyBanksBlock(meta, engine, banksLoaded);
    applyState(meta, engine);

    if (report != nullptr)
    {
        report->ok = (loaded > 0);
        report->zonesLoaded = loaded;
        report->zonesSkipped = skipped;
        report->zonesSkippedEmpty = skippedEmpty;
        report->banksLoaded = banksLoaded;
        report->legacySchema = (schema == 1);
        report->error = (loaded > 0) ? nullptr : "No Emulator1 zones resolved";
    }
    return loaded > 0;
}

} // namespace abd::emulator1
