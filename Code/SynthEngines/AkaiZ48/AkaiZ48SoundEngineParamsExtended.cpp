/*
  AkaiZ48SoundEngineParamsExtended.cpp — campos indexados adicionales del CDD.

  Separa los campos de sample y los ocho loops de las conversiones basicas para que
  AkaiZ48SoundEngineParams.cpp siga por debajo del limite de 300 lineas. No hay
  puntos del oraculo: los dominios son los declarados en el contrato propio.
*/
#include "AkaiZ48SoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_z48
{
namespace
{
int rounded(float value) noexcept
{
    return std::isfinite(value) ? static_cast<int>(std::lround(value)) : 0;
}

bool parseLoopField(std::string_view field, int& index, bool& isStart) noexcept
{
    if (field.substr(0, 4) != "loop" || field.size() < 6)
        return false;
    const char digit = field[4];
    if (digit < '1' || digit > '8')
        return false;
    const std::string_view suffix = field.substr(5);
    if (suffix != "Start" && suffix != "End")
        return false;
    index = digit - '1';
    isStart = suffix == "Start";
    return true;
}
} // namespace

bool AkaiZ48SoundEngine::setKeygroupFieldExtended(int group,
                                                  std::string_view field,
                                                  float value) noexcept
{
    if (group < 0 || group >= kKeygroupCount)
        return false;
    auto& g = keygroups_[static_cast<std::size_t>(group)];
    if (field == "tune") g.tuneCents = fineCentsFromWire(std::clamp(rounded(value), 0, 99));
    else if (field == "level") g.levelDb = ownLinear(0, 99, std::clamp(rounded(value), 0, 99), -96.0f, 0.0f);
    else if (field == "output") g.outputPort = std::clamp(rounded(value), 0, 15);
    else if (field == "xfade") g.crossfade = std::clamp(value / 99.0f, 0.0f, 1.0f);
    else return false;
    g.configured = true;
    return true;
}

bool AkaiZ48SoundEngine::getKeygroupFieldExtended(int group,
                                                  std::string_view field,
                                                  float& outValue) const noexcept
{
    if (group < 0 || group >= kKeygroupCount)
        return false;
    const auto& g = keygroups_[static_cast<std::size_t>(group)];
    if (field == "tune") outValue = static_cast<float>(fineWireFromCents(g.tuneCents));
    else if (field == "level") outValue = std::clamp((g.levelDb + 96.0f) / 96.0f * 99.0f, 0.0f, 99.0f);
    else if (field == "output") outValue = static_cast<float>(g.outputPort);
    else if (field == "xfade") outValue = g.crossfade * 99.0f;
    else return false;
    return true;
}

bool AkaiZ48SoundEngine::setZoneFieldExtended(int group, int zone,
                                              std::string_view field,
                                              float value) noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return false;
    auto& z = keygroups_[static_cast<std::size_t>(group)]
                  .zones[static_cast<std::size_t>(zone)];

    int loop = 0;
    bool isStart = false;
    if (parseLoopField(field, loop, isStart))
    {
        const int sample = std::clamp(rounded(value), 0, 2147483647);
        if (isStart)
            z.loopStarts[static_cast<std::size_t>(loop)] = sample;
        else
            z.loopEnds[static_cast<std::size_t>(loop)] = sample;
    }
    else if (field == "filterEnvDepth")
        z.filterEnvDepth = static_cast<float>(std::clamp(rounded(value), 0, 99));
    else if (field == "lfoToPitch")
        z.lfoToPitch = std::clamp(rounded(value), 0, 99);
    else if (field == "lfoToFilter")
        z.lfoToFilter = std::clamp(rounded(value), 0, 99);
    else if (field == "sampleFineTune" || field == "zoneFineTune")
        z.fineCents = fineCentsFromWire(std::clamp(rounded(value), 0, 99));
    else if (field == "sampleRootNote")
        z.rootKey = std::clamp(rounded(value), 0, 127);
    else if (field == "sampleBits")
        z.sampleBits = std::clamp(rounded(value), 16, 24);
    else if (field == "sampleChannels")
        z.sampleChannels = std::clamp(rounded(value), 1, 2);
    else if (field == "sampleRate")
        z.sampleRate = std::clamp(rounded(value), 8000, 96000);
    else if (field == "sampleLevel")
        z.sampleLevel = std::clamp(rounded(value), 0, 99);
    else
        return false;

    z.configured = true;
    return true;
}

bool AkaiZ48SoundEngine::getZoneFieldExtended(int group, int zone,
                                              std::string_view field,
                                              float& outValue) const noexcept
{
    if (group < 0 || group >= kKeygroupCount || zone < 0 || zone >= kZonesPerKeygroup)
        return false;
    const auto& z = keygroups_[static_cast<std::size_t>(group)]
                        .zones[static_cast<std::size_t>(zone)];

    int loop = 0;
    bool isStart = false;
    if (parseLoopField(field, loop, isStart))
    {
        outValue = static_cast<float>(isStart
            ? z.loopStarts[static_cast<std::size_t>(loop)]
            : z.loopEnds[static_cast<std::size_t>(loop)]);
        return true;
    }
    if (field == "filterEnvDepth") outValue = z.filterEnvDepth;
    else if (field == "lfoToPitch") outValue = static_cast<float>(z.lfoToPitch);
    else if (field == "lfoToFilter") outValue = static_cast<float>(z.lfoToFilter);
    else if (field == "sampleFineTune" || field == "zoneFineTune")
        outValue = static_cast<float>(fineWireFromCents(z.fineCents));
    else if (field == "sampleRootNote") outValue = static_cast<float>(z.rootKey);
    else if (field == "sampleBits") outValue = static_cast<float>(z.sampleBits);
    else if (field == "sampleChannels") outValue = static_cast<float>(z.sampleChannels);
    else if (field == "sampleRate") outValue = static_cast<float>(z.sampleRate);
    else if (field == "sampleLevel") outValue = static_cast<float>(z.sampleLevel);
    else return false;
    return true;
}

} // namespace abd::synth::akai_z48
