#include "Emulator1SoundEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <sstream>

namespace abd::emulator1
{
namespace
{
constexpr abd::engines::EngineControlInputDescriptor kControlInputs[] = {
    { 0, "mix_level",     "Mix Level",     abd::synth::role::kPartVolume,       -1.0f, 1.0f, 1.0f },
    { 1, "tune_lower",    "Lower Tune",    abd::synth::role::kOsc1FineTune,     -1.0f, 1.0f, 1.0f },
    { 2, "tune_upper",    "Upper Tune",    abd::synth::role::kOsc1CoarseTune,   -1.0f, 1.0f, 1.0f },
    { 3, "pitch_bend",    "Pitch Bend",    abd::synth::role::kPitchBendUpRange, -1.0f, 1.0f, 1.0f },
    { 4, "lfo1_rate",     "Vibrato Rate",  abd::synth::role::kLfo1Rate,         -1.0f, 1.0f, 1.0f },
    { 5, "lfo1_depth",    "Vibrato Depth", abd::synth::role::kLfo1Depth,        -1.0f, 1.0f, 1.0f },
    { 6, "vibrato_upper", "Upper Vibrato", abd::synth::role::kModulationWheel, -1.0f, 1.0f, 1.0f },
};

constexpr std::string_view kStateKeys[] = {
    "mixLevelDb", "outputRouting", "dynamicAllocation", "tuneLowerCents", "tuneUpperCents",
    "pitchBendSemitones", "vibratoRateHz", "vibratoDepth", "vibratoLowerEnable", "vibratoUpperEnable",
    "naturalReleaseLower", "naturalReleaseUpper", "releasePedalAssign", "releasePedalDown",
    "doublingMode", "channelMask",
    "filterOffsetLower", "filterOffsetUpper",
    "startPointLower", "loopLengthLower", "truncateLower",
    "startPointUpper", "loopLengthUpper", "truncateUpper",
    "soundModeLower", "soundModeUpper", "backwardsLower", "backwardsUpper", "swapHalves",
};
} // namespace

abd::engines::EngineDescriptor Emulator1SoundEngine::getDescriptor() const noexcept
{
    return { getEngineTypeId(), getEngineDisplayName(), false, true, 64 };
}

const char* Emulator1SoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index == 1) ? "E1 Vibrato Split (Init)" : "E1 Warm Organ (Init)";
}

int Emulator1SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index == 1) ? 4 : 5;
}

bool Emulator1SoundEngine::loadFactoryPreset(int index) noexcept
{
    params_ = Parameters{};
    if (index == 1)
    {
        setCurrentPresetName("E1 Vibrato Split (Init)");
        params_.tuneUpperCents = 4.0f;
        params_.vibratoDepth = 0.35f;
        params_.vibratoLowerEnable = true;
        params_.outputRouting = 1;
        params_.releasePedalAssign = 2;
        return true;
    }
    setCurrentPresetName("E1 Warm Organ (Init)");
    return true;
}

void Emulator1SoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    currentPresetName_.fill('\0');
    const std::size_t n = std::min(name.size(), currentPresetName_.size() - 1);
    if (n > 0) std::memcpy(currentPresetName_.data(), name.data(), n);
}

bool Emulator1SoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (key == "mixLevelDb") { params_.mixLevelDb = std::clamp(value, -60.0f, 0.0f); return true; }
    if (key == "outputRouting") { params_.outputRouting = (value >= 0.5f) ? 1 : 0; return true; }
    if (key == "dynamicAllocation") { params_.dynamicAllocation = value >= 0.5f; return true; }
    if (key == "tuneLowerCents") { params_.tuneLowerCents = std::clamp(value, -100.0f, 100.0f); return true; }
    if (key == "tuneUpperCents") { params_.tuneUpperCents = std::clamp(value, -100.0f, 100.0f); return true; }
    if (key == "pitchBendSemitones") { params_.pitchBendSemitones = std::clamp(value, -2.0f, 2.0f); return true; }
    if (key == "vibratoRateHz") { params_.vibratoRateHz = std::clamp(value, 0.5f, 12.0f); return true; }
    if (key == "vibratoDepth") { params_.vibratoDepth = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "vibratoLowerEnable") { params_.vibratoLowerEnable = value >= 0.5f; return true; }
    if (key == "vibratoUpperEnable") { params_.vibratoUpperEnable = value >= 0.5f; return true; }
    if (key == "naturalReleaseLower") { params_.naturalReleaseLower = value >= 0.5f; return true; }
    if (key == "naturalReleaseUpper") { params_.naturalReleaseUpper = value >= 0.5f; return true; }
    if (key == "releasePedalAssign") { params_.releasePedalAssign = std::clamp(static_cast<int>(std::lround(value)), 0, 2); return true; }
    if (key == "releasePedalDown") { params_.releasePedalDown = value >= 0.5f; return true; }
    if (key == "doublingMode") { params_.doublingMode = value >= 0.5f; return true; }
    if (key == "channelMask") { params_.channelMask = std::clamp(static_cast<int>(std::lround(value)), 0, 255); return true; }
    if (key == "filterOffsetLower") { params_.filterOffsetLower = std::clamp(static_cast<int>(std::lround(value)), 0, 7); return true; }
    if (key == "filterOffsetUpper") { params_.filterOffsetUpper = std::clamp(static_cast<int>(std::lround(value)), 0, 7); return true; }
    if (key == "startPointLower") { params_.startPointLower = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "loopLengthLower") { params_.loopLengthLower = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "truncateLower") { params_.truncateLower = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "startPointUpper") { params_.startPointUpper = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "loopLengthUpper") { params_.loopLengthUpper = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "truncateUpper") { params_.truncateUpper = std::clamp(value, 0.0f, 1.0f); return true; }
    if (key == "soundModeLower") { params_.soundModeLower = std::clamp(static_cast<int>(std::lround(value)), 0, 2); return true; }
    if (key == "soundModeUpper") { params_.soundModeUpper = std::clamp(static_cast<int>(std::lround(value)), 0, 2); return true; }
    if (key == "backwardsLower") { params_.backwardsLower = value >= 0.5f; return true; }
    if (key == "backwardsUpper") { params_.backwardsUpper = value >= 0.5f; return true; }
    if (key == "swapHalves") { params_.swapHalves = value >= 0.5f; return true; }
    return false;
}

bool Emulator1SoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    if (key == "mixLevelDb") { outValue = params_.mixLevelDb; return true; }
    if (key == "outputRouting") { outValue = static_cast<float>(params_.outputRouting); return true; }
    if (key == "dynamicAllocation") { outValue = params_.dynamicAllocation ? 1.0f : 0.0f; return true; }
    if (key == "tuneLowerCents") { outValue = params_.tuneLowerCents; return true; }
    if (key == "tuneUpperCents") { outValue = params_.tuneUpperCents; return true; }
    if (key == "pitchBendSemitones") { outValue = params_.pitchBendSemitones; return true; }
    if (key == "vibratoRateHz") { outValue = params_.vibratoRateHz; return true; }
    if (key == "vibratoDepth") { outValue = params_.vibratoDepth; return true; }
    if (key == "vibratoLowerEnable") { outValue = params_.vibratoLowerEnable ? 1.0f : 0.0f; return true; }
    if (key == "vibratoUpperEnable") { outValue = params_.vibratoUpperEnable ? 1.0f : 0.0f; return true; }
    if (key == "naturalReleaseLower") { outValue = params_.naturalReleaseLower ? 1.0f : 0.0f; return true; }
    if (key == "naturalReleaseUpper") { outValue = params_.naturalReleaseUpper ? 1.0f : 0.0f; return true; }
    if (key == "releasePedalAssign") { outValue = static_cast<float>(params_.releasePedalAssign); return true; }
    if (key == "releasePedalDown") { outValue = params_.releasePedalDown ? 1.0f : 0.0f; return true; }
    if (key == "doublingMode") { outValue = params_.doublingMode ? 1.0f : 0.0f; return true; }
    if (key == "channelMask") { outValue = static_cast<float>(params_.channelMask); return true; }
    if (key == "filterOffsetLower") { outValue = static_cast<float>(params_.filterOffsetLower); return true; }
    if (key == "filterOffsetUpper") { outValue = static_cast<float>(params_.filterOffsetUpper); return true; }
    if (key == "startPointLower") { outValue = params_.startPointLower; return true; }
    if (key == "loopLengthLower") { outValue = params_.loopLengthLower; return true; }
    if (key == "truncateLower") { outValue = params_.truncateLower; return true; }
    if (key == "startPointUpper") { outValue = params_.startPointUpper; return true; }
    if (key == "loopLengthUpper") { outValue = params_.loopLengthUpper; return true; }
    if (key == "truncateUpper") { outValue = params_.truncateUpper; return true; }
    if (key == "soundModeLower") { outValue = static_cast<float>(params_.soundModeLower); return true; }
    if (key == "soundModeUpper") { outValue = static_cast<float>(params_.soundModeUpper); return true; }
    if (key == "backwardsLower") { outValue = params_.backwardsLower ? 1.0f : 0.0f; return true; }
    if (key == "backwardsUpper") { outValue = params_.backwardsUpper ? 1.0f : 0.0f; return true; }
    if (key == "swapHalves") { outValue = params_.swapHalves ? 1.0f : 0.0f; return true; }
    return false;
}

const abd::engines::EngineControlInputDescriptor* Emulator1SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void Emulator1SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr) return;
    const std::size_t limit = std::min(arraySize, kNumControlInputs);
    for (std::size_t i = 0; i < limit; ++i)
        controlInputs_[i] = std::clamp(valuesByDestId[i], -1.0f, 1.0f);
}

void Emulator1SoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); }
void Emulator1SoundEngine::setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept { transport_ = ctx; }

std::string Emulator1SoundEngine::serializeStateJson() const
{
    std::ostringstream oss;
    oss << "{\"version\":2,\"typeId\":\"emulator1_synth\",\"preset\":\"";
    for (const char* p = currentPresetName_.data(); *p != '\0'; ++p)
    {
        if (*p == '"' || *p == '\\') oss << '\\';
        oss << *p;
    }
    oss << '"';
    for (const auto key : kStateKeys)
    {
        float v = 0.0f;
        if (getParamByKey(key, v))
            oss << ",\"" << key << "\":" << v;
    }
    oss << '}';
    return oss.str();
}

bool Emulator1SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty()) return false;
    abd::synth::json::JsonValue root;
    abd::synth::json::Parser parser(jsonText);
    if (!parser.parse(root) || !root.isObject()) return false;
    const std::string preset = root.getString("preset");
    if (!preset.empty()) setCurrentPresetName(preset);
    for (const auto& kv : root.objVal)
    {
        if (!kv.second.isNumber()) continue;
        const float v = static_cast<float>(kv.second.numVal);
        if (kv.first == "voiceLevelDb") { (void)setParamByKey("mixLevelDb", std::clamp(v, -60.0f, 0.0f)); continue; }
        if (kv.first == "lfoRateHz") { (void)setParamByKey("vibratoRateHz", std::clamp(v, 0.5f, 12.0f)); continue; }
        if (kv.first == "lfoPitchDepth") { (void)setParamByKey("vibratoDepth", std::clamp(v, 0.0f, 1.0f)); continue; }
        if (kv.first == "startPointOffset") {
            if (root.find("startPointLower") == nullptr) (void)setParamByKey("startPointLower", v);
            if (root.find("startPointUpper") == nullptr) (void)setParamByKey("startPointUpper", v);
            continue;
        }
        if (kv.first == "loopLengthScale") {
            if (root.find("loopLengthLower") == nullptr) (void)setParamByKey("loopLengthLower", v);
            if (root.find("loopLengthUpper") == nullptr) (void)setParamByKey("loopLengthUpper", v);
            continue;
        }
        if (kv.first == "truncateScale") {
            if (root.find("truncateLower") == nullptr) (void)setParamByKey("truncateLower", v);
            if (root.find("truncateUpper") == nullptr) (void)setParamByKey("truncateUpper", v);
            continue;
        }
        (void)setParamByKey(kv.first, v);
    }
    return true;
}

} // namespace abd::emulator1
