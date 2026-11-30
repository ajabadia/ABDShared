#include "RolandS7xxSoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::roland_s7xx
{

bool RolandS7xxSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value)) return false;

    if (key == "cutoffHz" || key == "p1.cutoffHz")
    {
        params_[static_cast<std::size_t>(ParamId::Cutoff)] = static_cast<float>(hzToTvf(value));
        return true;
    }
    if (key == "resonance" || key == "p1.resonance")
    {
        params_[static_cast<std::size_t>(ParamId::Resonance)] = std::clamp(value * 127.0f, 0.0f, 127.0f);
        return true;
    }
    if (key == "p1.amp.t1Ms" || key == "attackMs")
    {
        params_[static_cast<std::size_t>(ParamId::TvaT1)] = static_cast<float>(msToRate(value));
        return true;
    }
    if (key == "p1.amp.t2Ms" || key == "decayMs")
    {
        params_[static_cast<std::size_t>(ParamId::TvaT2)] = static_cast<float>(msToRate(value));
        return true;
    }
    if (key == "p1.amp.l3" || key == "sustain")
    {
        params_[static_cast<std::size_t>(ParamId::TvaL3)] = std::clamp(value * 127.0f, 0.0f, 127.0f);
        return true;
    }
    if (key == "p1.amp.t4Ms" || key == "releaseMs")
    {
        params_[static_cast<std::size_t>(ParamId::TvaT4)] = static_cast<float>(msToRate(value));
        return true;
    }

    const int idx = paramIndex(key);
    if (idx >= 0)
    {
        const auto& info = kParamInfo[idx];
        params_[static_cast<std::size_t>(idx)] = std::clamp(value, info.lo, info.hi);
        return true;
    }
    return false;
}

bool RolandS7xxSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "cutoffHz" || key == "p1.cutoffHz")
    {
        outValue = tvfToHz(static_cast<int>(params_[static_cast<std::size_t>(ParamId::Cutoff)]));
        return true;
    }
    if (key == "resonance" || key == "p1.resonance")
    {
        outValue = params_[static_cast<std::size_t>(ParamId::Resonance)] / 127.0f;
        return true;
    }
    if (key == "p1.amp.t1Ms" || key == "attackMs")
    {
        outValue = rateToMs(static_cast<int>(params_[static_cast<std::size_t>(ParamId::TvaT1)]));
        return true;
    }
    if (key == "p1.amp.t2Ms" || key == "decayMs")
    {
        outValue = rateToMs(static_cast<int>(params_[static_cast<std::size_t>(ParamId::TvaT2)]));
        return true;
    }
    if (key == "p1.amp.l3" || key == "sustain")
    {
        outValue = params_[static_cast<std::size_t>(ParamId::TvaL3)] / 127.0f;
        return true;
    }
    if (key == "p1.amp.t4Ms" || key == "releaseMs")
    {
        outValue = rateToMs(static_cast<int>(params_[static_cast<std::size_t>(ParamId::TvaT4)]));
        return true;
    }

    const int idx = paramIndex(key);
    if (idx >= 0)
    {
        outValue = params_[static_cast<std::size_t>(idx)];
        return true;
    }
    return false;
}

} // namespace abd::synth::roland_s7xx
