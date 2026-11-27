/*
  AkaiZ48SoundEngineState.cpp — estado JSON del motor Z4/Z8.

  Fuera del hilo de audio. Los nombres de clave son del CDD y de la convencion
  indexada del motor; no se serializa ningun bloque opaco del disco Akai.
*/
#include "AkaiZ48SoundEngine.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <string>

namespace abd::synth::akai_z48
{
namespace
{
const char* kGroupFields[] = {
    "lowKey", "highKey", "tuneCents", "levelDb", "pan", "outputPort",
    "muteGroup", "crossfade", "envSelect", "filterSelect"
};
const char* kZoneFields[] = {
    "lowKey", "highKey", "velLow", "velHigh", "sampleId", "rootKey",
    "start", "end", "loopStart", "loopEnd", "loopIndex", "playbackMode",
    "oneShot", "fineCents", "coarse", "levelDb", "pan",
    "crossfadeIn", "crossfadeOut", "filterEnvDepth",
    "loop1Start", "loop1End", "loop2Start", "loop2End",
    "loop3Start", "loop3End", "loop4Start", "loop4End",
    "loop5Start", "loop5End", "loop6Start", "loop6End",
    "loop7Start", "loop7End", "loop8Start", "loop8End",
    "sampleFineTune", "sampleRootNote", "sampleBits",
    "sampleChannels", "sampleRate", "sampleLevel"
};
const char* kModFields[] = {"source", "dest", "amount"};

float readJsonFloat(std::string_view text, std::string_view key, float fallback) noexcept
{
    std::string needle = "\"";
    needle.append(key);
    needle.append("\":");
    const auto at = text.find(needle);
    if (at == std::string_view::npos) return fallback;
    std::size_t pos = at + needle.size();
    while (pos < text.size() && (text[pos] == ' ' || text[pos] == '\t')) ++pos;
    const float value = std::strtof(std::string(text.substr(pos)).c_str(), nullptr);
    return std::isfinite(value) ? value : fallback;
}

bool hasJsonKey(std::string_view text, std::string_view key) noexcept
{
    std::string needle = "\"";
    needle.append(key);
    needle.append("\":");
    return text.find(needle) != std::string_view::npos;
}

void appendParam(std::string& out, std::string_view key, float value, bool& first)
{
    char buffer[64];
    std::snprintf(buffer, sizeof(buffer), "%.6g", static_cast<double>(value));
    if (!first) out.push_back(',');
    first = false;
    out.push_back('"');
    out.append(key);
    out.append("\":");
    out.append(buffer);
}

std::string groupKey(int group, std::string_view field)
{
    return "kg" + std::to_string(group) + "." + std::string(field);
}

std::string zoneKey(int group, int zone, std::string_view field)
{
    return "kg" + std::to_string(group) + ".z" + std::to_string(zone) + "."
        + std::string(field);
}

std::string modKey(int slot, std::string_view field)
{
    return "mod" + std::to_string(slot) + "." + std::string(field);
}
} // namespace

std::string AkaiZ48SoundEngine::serializeStateJson() const
{
    std::string out = "{\"version\":1,\"engine\":\"akai_z48_synth\",\"preset\":\"";
    out.append(currentPresetName_.data());
    out.append("\",");
    bool first = true;
    for (int i = 0; i < kGlobalParamCount; ++i)
        appendParam(out, kGlobalParamInfo[i].key, globalParams_[static_cast<std::size_t>(i)], first);
    appendParam(out, "fx1SendNormalized", fx1Send_, first);
    appendParam(out, "fx2SendNormalized", fx2Send_, first);

    for (int g = 0; g < kKeygroupCount; ++g)
    {
        const auto& group = keygroups_[static_cast<std::size_t>(g)];
        if (!group.configured)
            continue;
        for (const char* field : kGroupFields)
        {
            float value = 0.0f;
            if (getIndexedParam(groupKey(g, field), value))
                appendParam(out, groupKey(g, field), value, first);
        }
        for (int z = 0; z < kZonesPerKeygroup; ++z)
        {
            if (!group.zones[static_cast<std::size_t>(z)].configured)
                continue;
            for (const char* field : kZoneFields)
            {
                float value = 0.0f;
                if (getIndexedParam(zoneKey(g, z, field), value))
                    appendParam(out, zoneKey(g, z, field), value, first);
            }
        }
    }
    for (int m = 0; m < kModSlotCount; ++m)
        for (const char* field : kModFields)
        {
            float value = 0.0f;
            if (getIndexedParam(modKey(m, field), value))
                appendParam(out, modKey(m, field), value, first);
        }
    out.push_back('}');
    return out;
}

bool AkaiZ48SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty() || static_cast<int>(readJsonFloat(jsonText, "version", 1.0f)) != 1)
        return false;

    const auto at = jsonText.find("\"preset\":\"");
    if (at != std::string_view::npos)
    {
        const std::size_t start = at + 10;
        const std::size_t end = jsonText.find('"', start);
        if (end != std::string_view::npos && end > start)
            setCurrentPresetName(jsonText.substr(start, end - start));
    }

    allNotesOff();
    for (auto& group : keygroups_) group = Keygroup {};
    for (auto& slot : modSlots_) slot = ModSlot {};
    applyFactoryPreset(0);
    for (int i = 0; i < kGlobalParamCount; ++i)
    {
        const auto key = std::string_view(kGlobalParamInfo[i].key);
        const float fallback = kGlobalParamInfo[i].def;
        setParamByKey(key, readJsonFloat(jsonText, key, fallback));
    }
    fx1Send_ = std::clamp(readJsonFloat(jsonText, "fx1SendNormalized", fx1Send_), 0.0f, 1.0f);
    fx2Send_ = std::clamp(readJsonFloat(jsonText, "fx2SendNormalized", fx2Send_), 0.0f, 1.0f);

    for (int g = 0; g < kKeygroupCount; ++g)
        for (const char* field : kGroupFields)
        {
            const std::string key = groupKey(g, field);
            if (hasJsonKey(jsonText, key))
                setParamByKey(key, readJsonFloat(jsonText, key, 0.0f));
        }
    for (int g = 0; g < kKeygroupCount; ++g)
        for (int z = 0; z < kZonesPerKeygroup; ++z)
            for (const char* field : kZoneFields)
            {
                const std::string key = zoneKey(g, z, field);
                if (hasJsonKey(jsonText, key))
                    setParamByKey(key, readJsonFloat(jsonText, key, 0.0f));
            }
    for (int m = 0; m < kModSlotCount; ++m)
        for (const char* field : kModFields)
        {
            const std::string key = modKey(m, field);
            if (hasJsonKey(jsonText, key))
                setParamByKey(key, readJsonFloat(jsonText, key, 0.0f));
        }
    return true;
}

} // namespace abd::synth::akai_z48
