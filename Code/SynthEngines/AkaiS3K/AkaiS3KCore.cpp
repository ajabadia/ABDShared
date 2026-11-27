/*
  AkaiS3KCore.cpp — parametros globales, busqueda de zonas y salidas.

  Los nombres de las claves son los del CDD publico. Las leyes fisicas viven en
  AkaiS3KCurves; aqui solo se convierten los dominios declarados por el contrato.
*/
#include "AkaiS3KCore.h"

#include "SynthCore/S950PatchFields.h"

#include <algorithm>

namespace abd::synth::akai_s3k
{

const ParamInfo kGlobalParamInfo[kGlobalParamCount] = {
    {"programNumber",    0,  99,   0}, {"polyphony",      0,  31,  31},
    {"programLoudness",  0,  99,  80}, {"programTune",    0,  99,  50},
    {"outputPort",       0,  10,   0}, {"fx1Send",        0, 100,   0},
    {"fx2Send",          0, 100,   0}, {"keygroupCount",  0,  99,   0},
    {"crossfadeEnable",  0,   1,   0}, {"muteGroup",      0,  99,   0},
    {"filter1Enable",    0,   1,   1}, {"filter2Enable",  0,   1,   0},
    {"pitchBendRange",   0,  24,   2}, {"modWheelDepth",  0,  99,   0},
    {"aftertouchDepth",  0,  99,   0},
    {"lfo1Shape",        0,   3,   0}, {"lfo1Rate",       0,  99,  30},
    {"lfo1Depth",        0,  99,   0}, {"lfo1Delay",      0,  99,   0},
    {"lfo2Shape",        0,   3,   0}, {"lfo2Rate",       0,  99,  30},
    {"lfo2Depth",        0,  99,   0}, {"lfo2Delay",      0,  99,   0},
    {"masterLevel",      0, 127, 100}, {"masterPan",      0, 127,  64},
    {"env1Attack",       0,  99,   5}, {"env1Decay",      0,  99,  35},
    {"env1Sustain",      0,  99,  80}, {"env1Release",    0,  99,  30},
    {"env2Attack",       0,  99,   5}, {"env2Decay",      0,  99,  35},
    {"env2Sustain",      0,  99,  60}, {"env2Release",    0,  99,  30},
    {"env3Attack",       0,  99,   5}, {"env3Decay",      0,  99,  35},
    {"env3Sustain",      0,  99,  60}, {"env3Release",    0,  99,  30},
    {"filter1Cutoff",    0,  99,  70}, {"filter1Resonance",0,  99,  25},
    {"filter1KeyTrack",  0, 100, 100}, {"filter2Cutoff",  0,  99,  70},
    {"filter2Resonance", 0,  99,  25}, {"filter2KeyTrack", 0, 100, 100},
};
static_assert(sizeof(kGlobalParamInfo) / sizeof(kGlobalParamInfo[0]) ==
              kGlobalParamCount, "La tabla y el enum deben avanzar juntos");

int globalParamIndex(std::string_view key) noexcept
{
    for (int i = 0; i < kGlobalParamCount; ++i)
        if (key == kGlobalParamInfo[i].key)
            return i;
    return -1;
}

float globalParam(const GlobalParams& params, GlobalParamId id) noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return std::clamp(params[i], kGlobalParamInfo[i].lo, kGlobalParamInfo[i].hi);
}

int findZone(const Keygroup& group, int velocity) noexcept
{
    const int vel = std::clamp(velocity, 0, 127);
    int best = -1;
    int bestSpan = 128;
    for (int i = 0; i < kZonesPerKeygroup; ++i)
    {
        const auto& zone = group.zones[static_cast<std::size_t>(i)];
        if (!zone.configured || zone.handle == abd::rompler::kInvalidWaveHandle)
            continue;
        if (vel < zone.velLow || vel > zone.velHigh)
            continue;
        const int span = zone.velHigh - zone.velLow;
        if (span < bestSpan)
        {
            best = i;
            bestSpan = span;
        }
    }
    return best;
}

int findKeygroup(const KeygroupArray& keygroups, int note, int velocity) noexcept
{
    int best = -1;
    int bestSpan = 128;
    for (int i = 0; i < kKeygroupCount; ++i)
    {
        const auto& group = keygroups[static_cast<std::size_t>(i)];
        if (!group.configured || group.highKey < group.lowKey ||
            note < group.lowKey || note > group.highKey)
            continue;
        if (findZone(group, velocity) < 0)
            continue;
        const int span = group.highKey - group.lowKey;
        if (span < bestSpan)
        {
            best = i;
            bestSpan = span;
        }
    }
    return best;
}

void outputGains(int port, float& left, float& right) noexcept
{
    const int p = std::clamp(port, 0, abd::synth::outputPortCount - 1);
    left = abd::synth::outputPorts[static_cast<std::size_t>(p)].left;
    right = abd::synth::outputPorts[static_cast<std::size_t>(p)].right;
}

float fineCentsFromWire(int wire) noexcept { return fineCents(wire); }
float levelGainFromDb(float db) noexcept { return ownDbGain(db); }

namespace
{
bool scanIndex(std::string_view key, std::size_t& pos, int& value) noexcept
{
    if (pos >= key.size() || key[pos] < '0' || key[pos] > '9')
        return false;
    int parsed = 0;
    while (pos < key.size() && key[pos] >= '0' && key[pos] <= '9')
    {
        parsed = parsed * 10 + (key[pos] - '0');
        ++pos;
        if (parsed > 100000)
            return false;
    }
    value = parsed;
    return true;
}
} // namespace

bool parseKgKey(std::string_view key, int& group, std::string_view& field) noexcept
{
    std::size_t pos = 0;
    if (key.substr(0, 2) != "kg")
        return false;
    pos = 2;
    if (!scanIndex(key, pos, group) || pos >= key.size() || key[pos] != '.')
        return false;
    field = key.substr(pos + 1);
    return !field.empty() && field.find('.') == std::string_view::npos;
}

bool parseZoneKey(std::string_view key, int& group, int& zone,
                  std::string_view& field) noexcept
{
    std::size_t pos = 0;
    if (key.substr(0, 2) != "kg")
        return false;
    pos = 2;
    if (!scanIndex(key, pos, group) || pos >= key.size() || key[pos] != '.')
        return false;
    ++pos;
    if (pos >= key.size() || key[pos] != 'z')
        return false;
    ++pos;
    if (!scanIndex(key, pos, zone) || pos >= key.size() || key[pos] != '.')
        return false;
    field = key.substr(pos + 1);
    return !field.empty() && field.find('.') == std::string_view::npos;
}

bool parseModKey(std::string_view key, int& slot, std::string_view& field) noexcept
{
    std::size_t pos = 0;
    if (key.substr(0, 3) != "mod")
        return false;
    pos = 3;
    if (!scanIndex(key, pos, slot) || pos >= key.size() || key[pos] != '.')
        return false;
    field = key.substr(pos + 1);
    return !field.empty() && field.find('.') == std::string_view::npos;
}

} // namespace abd::synth::akai_s3k
