#include "EmuEosSoundEngine.h"

#include <algorithm>
#include <cstdio>
#include <string_view>

namespace abd::eos
{
namespace
{

constexpr abd::engines::EngineControlInputDescriptor kControlInputs[] = {
    { 1, "eos_cutoff", "EOS Filter Cutoff", abd::synth::role::kFilterCutoff, -1.0f, 1.0f, 1.0f },
    { 2, "eos_resonance", "EOS Filter Resonance", abd::synth::role::kFilterResonance, -1.0f, 1.0f, 1.0f },
    { 3, "eos_attack", "EOS Amp Attack", abd::synth::role::kAmpEnvAttack, -1.0f, 1.0f, 1.0f },
    { 4, "eos_level", "EOS Voice Level", abd::synth::role::kPartVolume, -1.0f, 1.0f, 1.0f },
    { 5, "eos_fine_pitch", "EOS Fine Pitch", abd::synth::role::kOsc1FineTune, -1.0f, 1.0f, 1.0f },
    { 6, "eos_pan", "EOS Pan", abd::synth::role::kPartPan, -1.0f, 1.0f, 1.0f },
    { 7, "eos_lfo_depth", "EOS LFO Depth", abd::synth::role::kLfo1Depth, -1.0f, 1.0f, 1.0f },
};

constexpr const char* kPresetNames[2] = { "EOS Init (derived)", "EOS Vel-Cut (derived)" };
constexpr std::string_view kRateKeys[6] = {
    "ampA1Rate", "ampA2Rate", "ampD1Rate", "ampD2Rate", "ampR1Rate", "ampR2Rate"
};

} // namespace

const char* EmuEosSoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < 2) ? kPresetNames[index] : "";
}

int EmuEosSoundEngine::getFactoryPresetCategory(int /*index*/) const noexcept { return 0; }

bool EmuEosSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= 2) return false;
    allNotesOff();
    params_ = Parameters {};
    cords_ = {};
    for (auto& zone : zones_) zone = Zone {};

    if (index == 1)
    {
        params_.cutoffHz = 5200.0f;
        params_.velToCutoff = 0.35f;
        params_.lfoDepth = 0.10f;
        cords_[1] = { kSourceVelocity, kDestFilterFreq, 0.40f };
    }
    std::snprintf(currentPresetName_.data(), currentPresetName_.size(), "%s", kPresetNames[index]);
    return true;
}

void EmuEosSoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    std::snprintf(currentPresetName_.data(), currentPresetName_.size(), "%.*s",
                  static_cast<int>(std::min<std::size_t>(name.size(), currentPresetName_.size() - 1)),
                  name.data());
}

bool EmuEosSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (key == "voicePolyphony")
    {
        params_.polyphony = std::clamp(static_cast<int>(value), 1, kMaxVoices);
        voicePool_.setMaxPolyphony(params_.polyphony);
        return true;
    }
    if (key == "voiceLevelDb") { params_.levelDb = std::clamp(value, -96.0f, 10.0f); return true; }
    if (key == "voicePan") { params_.pan50 = std::clamp(value, -50.0f, 50.0f); return true; }
    if (key == "filterCutoffHz") { params_.cutoffHz = std::clamp(value, 20.0f, 18000.0f); return true; }
    if (key == "filterResonance") { params_.resonance = std::clamp(value, 0.0f, 0.98f); return true; }
    if (key == "filterEnvDepth") { params_.filterEnvDepth = std::clamp(value, -1200.0f, 1200.0f); return true; }
    if (key == "auxEnvDepth") { params_.auxEnvDepth = std::clamp(value, -1200.0f, 1200.0f); return true; }
    if (key == "lfo1Rate") { params_.lfoRate = std::clamp(value, 0.08f, 18.14f); return true; }
    if (key == "lfo1Depth") { params_.lfoDepth = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "velToCutoff") { params_.velToCutoff = std::clamp(value, -1.0f, 1.0f); return true; }
    if (key == "ampSustain") { params_.ampLevel[4] = std::clamp(value, 0.0f, 1.0f); return true; }

    for (int i = 0; i < 6; ++i)
        if (key == kRateKeys[i])
        {
            params_.ampRate[static_cast<std::size_t>(i)] =
                static_cast<std::uint8_t>(std::clamp(static_cast<int>(value), 0, 127));
            return true;
        }
    return false;
}

bool EmuEosSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "voicePolyphony") { outValue = static_cast<float>(params_.polyphony); return true; }
    if (key == "voiceLevelDb") { outValue = params_.levelDb; return true; }
    if (key == "voicePan") { outValue = params_.pan50; return true; }
    if (key == "filterCutoffHz") { outValue = params_.cutoffHz; return true; }
    if (key == "filterResonance") { outValue = params_.resonance; return true; }
    if (key == "filterEnvDepth") { outValue = params_.filterEnvDepth; return true; }
    if (key == "auxEnvDepth") { outValue = params_.auxEnvDepth; return true; }
    if (key == "lfo1Rate") { outValue = params_.lfoRate; return true; }
    if (key == "lfo1Depth") { outValue = params_.lfoDepth; return true; }
    if (key == "velToCutoff") { outValue = params_.velToCutoff; return true; }
    if (key == "ampSustain") { outValue = params_.ampLevel[4]; return true; }
    for (int i = 0; i < 6; ++i)
        if (key == kRateKeys[i])
        {
            outValue = static_cast<float>(params_.ampRate[static_cast<std::size_t>(i)]);
            return true;
        }
    return false;
}

const abd::engines::EngineControlInputDescriptor* EmuEosSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void EmuEosSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr) return;
    const std::size_t limit = std::min(arraySize, kNumControlInputs + 1);
    for (std::size_t i = 1; i < limit; ++i)
        controlInputs_[i - 1] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
}

void EmuEosSoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); }

void EmuEosSoundEngine::setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept { transport_ = ctx; }

} // namespace abd::eos
