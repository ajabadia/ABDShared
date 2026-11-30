/*
  AkaiZ48SoundEngineParams.cpp — acceso por clave del CDD Z48.

  Claves globales: las del contrato. Claves indexadas: `kg0.lowKey`,
  `kg0.z1.velLow`, `mod2.amount`. Los alias `level`, `pan`, `cutoffHz` y los
  hostKey son del host ABDMCX0X, no del panel fisico Akai.
*/
#include "AkaiZ48SoundEngine.h"

#include <algorithm>
#include <cmath>
namespace abd::synth::akai_z48
{
namespace
{
inline int hzToPanel(float hz) noexcept
{
    if (!(hz > 20.0f)) return 0;
    if (hz >= 20000.0f) return 99;
    return std::clamp(static_cast<int>(std::lround(
        99.0f * std::log(hz / 20.0f) / std::log(1000.0f))), 0, 99);
}
int rounded(float value) noexcept
{
    return std::isfinite(value) ? static_cast<int>(std::lround(value)) : 0;
}
} // namespace

bool AkaiZ48SoundEngine::setKeygroupField(int group, std::string_view field,
                                          float value) noexcept
{
    if (group < 0 || group >= kKeygroupCount)
        return false;
    auto& g = keygroups_[static_cast<std::size_t>(group)];
    if (field == "lowKey")
        g.lowKey = std::clamp(rounded(value), 0, 127);
    else if (field == "highKey")
        g.highKey = std::clamp(rounded(value), g.lowKey, 127);
    else if (field == "tuneCents")
        g.tuneCents = std::clamp(value, -50.0f, 50.0f);
    else if (field == "levelDb")
        g.levelDb = std::clamp(value, -96.0f, 0.0f);
    else if (field == "pan")
        g.pan = std::clamp(value, -1.0f, 1.0f);
    else if (field == "outputPort")
        g.outputPort = std::clamp(rounded(value), 0, 15);
    else if (field == "muteGroup")
        g.muteGroup = std::clamp(rounded(value), 0, 128);
    else if (field == "crossfade")
        g.crossfade = std::clamp(value, 0.0f, 1.0f);
    else if (field == "envSelect")
        g.envSelect = std::clamp(rounded(value), 0, kEnvelopeCount - 1);
    else if (field == "filterSelect")
        g.filterSelect = std::clamp(rounded(value), 0, kFilterCount - 1);
    else
        return setKeygroupFieldExtended(group, field, value);
    g.configured = true;
    return true;
}

bool AkaiZ48SoundEngine::setZoneField(int group, int zone,
                                      std::string_view field, float value) noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return false;
    auto& z = keygroups_[static_cast<std::size_t>(group)]
                  .zones[static_cast<std::size_t>(zone)];
    if (field == "lowKey")
        z.lowKey = std::clamp(rounded(value), 0, 127);
    else if (field == "highKey")
        z.highKey = std::clamp(rounded(value), z.lowKey, 127);
    else if (field == "velLow")
        z.velLow = std::clamp(rounded(value), 0, 127);
    else if (field == "velHigh")
        z.velHigh = std::clamp(rounded(value), z.velLow, 127);
    else if (field == "sampleId")
        z.sampleId = std::clamp(rounded(value), 0, 9999);
    else if (field == "rootKey")
        z.rootKey = std::clamp(rounded(value), 0, 127);
    else if (field == "start")
        z.sampleStart = std::clamp(rounded(value), 0, 65535);
    else if (field == "end")
        z.sampleEnd = std::clamp(rounded(value), 0, 65535);
    else if (field == "loopStart")
        z.loopStart = std::clamp(rounded(value), 0, 9999);
    else if (field == "loopEnd")
        z.loopEnd = std::clamp(rounded(value), 0, 9999);
    else if (field == "loopIndex")
        z.loopIndex = std::clamp(rounded(value), 0, kLoopCount - 1);
    else if (field == "playbackMode")
        z.playbackMode = std::clamp(rounded(value), 0, 5);
    else if (field == "oneShot")
        z.oneShot = rounded(value) != 0;
    else if (field == "fineCents")
        z.fineCents = std::clamp(value, -50.0f, 50.0f);
    else if (field == "coarse")
        z.coarseSemitones = std::clamp(value, -24.0f, 24.0f);
    else if (field == "levelDb")
        z.levelDb = std::clamp(value, -96.0f, 0.0f);
    else if (field == "pan")
        z.pan = std::clamp(value, -1.0f, 1.0f);
    else if (field == "crossfadeIn")
        z.crossfadeIn = std::clamp(value, 0.0f, 1.0f);
    else if (field == "crossfadeOut")
        z.crossfadeOut = std::clamp(value, 0.0f, 1.0f);
    else
        return setZoneFieldExtended(group, zone, field, value);
    z.configured = true;
    return true;
}

bool AkaiZ48SoundEngine::setModField(int slot, std::string_view field,
                                     float value) noexcept
{
    if (slot < 0 || slot >= kModSlotCount)
        return false;
    auto& m = modSlots_[static_cast<std::size_t>(slot)];
    if (field == "source")
        m.source = std::clamp(rounded(value), 0, 31);
    else if (field == "dest")
        m.destination = std::clamp(rounded(value), 0, 47);
    else if (field == "amount")
        m.amount = std::clamp(value, -1.0f, 1.0f);
    else
        return false;
    return true;
}

bool AkaiZ48SoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value))
        return false;
    if (key == "level" || key == "partLevel")
        value = std::clamp(value, 0.0f, 1.0f) * 99.0f;
    else if (key == "pan" || key == "partPan")
        value = static_cast<float>(ownBipolar(0, 99, rounded(
            std::clamp(value, -1.0f, 1.0f) * 49.0f + 50.0f), 49.0f)) + 50.0f;
    else if (key == "cutoffHz" || key == "p1.cutoffHz")
        value = static_cast<float>(hzToPanel(value));
    else if (key == "p1.amp.t1Ms" || key == "attackMs") {
        // Pivot .abdbank ms → wire Z48: ley S3K compartida 2ms*2^(w/12)
        const int w = std::clamp(static_cast<int>(std::lround(
            12.0f * std::log2(std::max(value, 2.0f) / 2.0f))), 0, 99);
        const int idx = globalParamIndex("env1Attack");
        if (idx < 0) return false;
        globalParams_[static_cast<std::size_t>(idx)] =
            std::clamp(static_cast<float>(w), kGlobalParamInfo[idx].lo, kGlobalParamInfo[idx].hi);
        refreshRenderConfig(); return true;
    } else if (key == "p1.amp.t2Ms" || key == "decayMs") {
        // 10ms*2^(w/14)
        const int w = std::clamp(static_cast<int>(std::lround(
            14.0f * std::log2(std::max(value, 10.0f) / 10.0f))), 0, 99);
        const int idx = globalParamIndex("env1Decay");
        if (idx < 0) return false;
        globalParams_[static_cast<std::size_t>(idx)] =
            std::clamp(static_cast<float>(w), kGlobalParamInfo[idx].lo, kGlobalParamInfo[idx].hi);
        refreshRenderConfig(); return true;
    } else if (key == "p1.amp.l2" || key == "sustain") {
        // 0-1 → 0-99
        const int w = static_cast<int>(std::lround(std::clamp(value, 0.0f, 1.0f) * 99.0f));
        const int idx = globalParamIndex("env1Sustain");
        if (idx < 0) return false;
        globalParams_[static_cast<std::size_t>(idx)] =
            std::clamp(static_cast<float>(w), kGlobalParamInfo[idx].lo, kGlobalParamInfo[idx].hi);
        refreshRenderConfig(); return true;
    } else if (key == "p1.amp.t4Ms" || key == "releaseMs") {
        const int w = std::clamp(static_cast<int>(std::lround(
            14.0f * std::log2(std::max(value, 10.0f) / 10.0f))), 0, 99);
        const int idx = globalParamIndex("env1Release");
        if (idx < 0) return false;
        globalParams_[static_cast<std::size_t>(idx)] =
            std::clamp(static_cast<float>(w), kGlobalParamInfo[idx].lo, kGlobalParamInfo[idx].hi);
        refreshRenderConfig(); return true;
    } else if (key == "p1.resonance" || key == "resonance") {
        // Z48 no tiene control resonancia panel — ignorar silenciosamente
        return true;
    } else if (key == "partReverbSend" || key == "partChorusSend")
        value = std::clamp(value, 0.0f, 1.0f) * 99.0f;

    const int index = globalParamIndex(key);
    if (index >= 0)
    {
        const float clamped = std::clamp(value, kGlobalParamInfo[index].lo,
                                         kGlobalParamInfo[index].hi);
        globalParams_[static_cast<std::size_t>(index)] = clamped;
        if (key == "fx1Send") fx1Send_ = clamped / 99.0f;
        if (key == "fx2Send") fx2Send_ = clamped / 99.0f;
        refreshRenderConfig();
        return true;
    }
    if (key == "level" || key == "partLevel")
    {
        globalParams_[static_cast<std::size_t>(GlobalParamId::MasterLevel)] =
            std::clamp(value, 0.0f, 99.0f);
        refreshRenderConfig();
        return true;
    }
    if (key == "pan" || key == "partPan")
    {
        globalParams_[static_cast<std::size_t>(GlobalParamId::MasterPan)] =
            std::clamp(value, 0.0f, 99.0f);
        refreshRenderConfig();
        return true;
    }
    if (key == "cutoffHz")
    {
        globalParams_[static_cast<std::size_t>(GlobalParamId::Filter1Cutoff)] =
            std::clamp(value, 0.0f, 99.0f);
        refreshRenderConfig();
        return true;
    }
    if (key == "partReverbSend" || key == "fx1Send")
    {
        const float v = std::clamp(value, 0.0f, 99.0f);
        fx1Send_ = v / 99.0f;
        globalParams_[static_cast<std::size_t>(GlobalParamId::Fx1Send)] = v;
        return true;
    }
    if (key == "partChorusSend" || key == "fx2Send")
    {
        const float v = std::clamp(value, 0.0f, 99.0f);
        fx2Send_ = v / 99.0f;
        globalParams_[static_cast<std::size_t>(GlobalParamId::Fx2Send)] = v;
        return true;
    }

    int group = 0;
    int zone = 0;
    std::string_view field {};
    if (parseZoneKey(key, group, zone, field))
        return setZoneField(group, zone, field, value);
    if (parseKgKey(key, group, field))
        return setKeygroupField(group, field, value);
    if (parseModKey(key, group, field))
        return setModField(group, field, value);
    return false;
}

bool AkaiZ48SoundEngine::getIndexedParam(std::string_view key, float& outValue) const noexcept
{
    int group = 0;
    int zone = 0;
    std::string_view field {};
    if (parseZoneKey(key, group, zone, field))
    {
        if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
            return false;
        const auto& z = keygroups_[static_cast<std::size_t>(group)]
                            .zones[static_cast<std::size_t>(zone)];
        if (field == "lowKey") outValue = static_cast<float>(z.lowKey);
        else if (field == "highKey") outValue = static_cast<float>(z.highKey);
        else if (field == "velLow") outValue = static_cast<float>(z.velLow);
        else if (field == "velHigh") outValue = static_cast<float>(z.velHigh);
        else if (field == "sampleId") outValue = static_cast<float>(z.sampleId);
        else if (field == "rootKey") outValue = static_cast<float>(z.rootKey);
        else if (field == "start") outValue = static_cast<float>(z.sampleStart);
        else if (field == "end") outValue = static_cast<float>(z.sampleEnd);
        else if (field == "loopStart") outValue = static_cast<float>(z.loopStart);
        else if (field == "loopEnd") outValue = static_cast<float>(z.loopEnd);
        else if (field == "loopIndex") outValue = static_cast<float>(z.loopIndex);
        else if (field == "playbackMode") outValue = static_cast<float>(z.playbackMode);
        else if (field == "oneShot") outValue = z.oneShot ? 1.0f : 0.0f;
        else if (field == "fineCents") outValue = z.fineCents;
        else if (field == "coarse") outValue = z.coarseSemitones;
        else if (field == "levelDb") outValue = z.levelDb;
        else if (field == "pan") outValue = z.pan;
        else if (field == "crossfadeIn") outValue = z.crossfadeIn;
        else if (field == "crossfadeOut") outValue = z.crossfadeOut;
        else return getZoneFieldExtended(group, zone, field, outValue);
        return true;
    }
    if (parseKgKey(key, group, field))
    {
        if (group < 0 || group >= kKeygroupCount)
            return false;
        const auto& g = keygroups_[static_cast<std::size_t>(group)];
        if (field == "lowKey") outValue = static_cast<float>(g.lowKey);
        else if (field == "highKey") outValue = static_cast<float>(g.highKey);
        else if (field == "tuneCents") outValue = g.tuneCents;
        else if (field == "levelDb") outValue = g.levelDb;
        else if (field == "pan") outValue = g.pan;
        else if (field == "outputPort") outValue = static_cast<float>(g.outputPort);
        else if (field == "muteGroup") outValue = static_cast<float>(g.muteGroup);
        else if (field == "crossfade") outValue = g.crossfade;
        else if (field == "envSelect") outValue = static_cast<float>(g.envSelect);
        else if (field == "filterSelect") outValue = static_cast<float>(g.filterSelect);
        else return getKeygroupFieldExtended(group, field, outValue);
        return true;
    }
    if (parseModKey(key, group, field))
    {
        if (group < 0 || group >= kModSlotCount)
            return false;
        const auto& m = modSlots_[static_cast<std::size_t>(group)];
        if (field == "source") outValue = static_cast<float>(m.source);
        else if (field == "dest") outValue = static_cast<float>(m.destination);
        else if (field == "amount") outValue = m.amount;
        else return false;
        return true;
    }
    return false;
}

bool AkaiZ48SoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "level" || key == "partLevel")
    {
        outValue = param(GlobalParamId::MasterLevel) / 99.0f;
        return true;
    }
    if (key == "pan" || key == "partPan")
    {
        outValue = ownBipolar(0, 99, rounded(param(GlobalParamId::MasterPan)), 1.0f);
        return true;
    }
    if (key == "cutoffHz")
    {
        outValue = filterHz(rounded(param(GlobalParamId::Filter1Cutoff)));
        return true;
    }
    if (key == "partReverbSend" || key == "partChorusSend")
    {
        outValue = (key == "partReverbSend") ? fx1Send_ : fx2Send_;
        return true;
    }

    const int index = globalParamIndex(key);
    if (index >= 0)
    {
        outValue = globalParams_[static_cast<std::size_t>(index)];
        return true;
    }
    return getIndexedParam(key, outValue);
}

} // namespace abd::synth::akai_z48
