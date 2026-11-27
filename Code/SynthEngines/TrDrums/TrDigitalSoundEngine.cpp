#include "TrDigitalSoundEngine.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cmath>
#include <cstdio>

namespace abd::engines
{
namespace
{
constexpr EngineControlInputDescriptor kControlInputs[] = {
    { 1, "cutoff_offset", "Filter Cutoff", abd::synth::role::kFilterCutoff, -1.0f, 1.0f, 1.0f },
    { 2, "decay_offset",  "Amp Decay",     abd::synth::role::kAmpEnvDecay,  -1.0f, 1.0f, 1.0f },
    { 3, "level_offset",  "Part Volume",   abd::synth::role::kPartVolume,   -1.0f, 1.0f, 1.0f },
    { 4, "pan_offset",    "Part Pan",      abd::synth::role::kPartPan,      -1.0f, 1.0f, 1.0f },
};
constexpr const char* kMachineNames[TrDigitalSoundEngine::kPresetCount] = {
    "TR-707 Kit", "TR-727 Kit", "TR-505 Kit", "TR-626 Kit"
};

[[nodiscard]] bool parsePadDigits(std::string_view digits, int& pad) noexcept
{
    if (digits.empty() || digits.size() > 2) return false;
    int v = 0;
    for (const char c : digits) { if (c < '0' || c > '9') return false; v = v * 10 + (c - '0'); }
    if (v >= TrDigitalSoundEngine::kPadCount) return false;
    pad = v;
    return true;
}

[[nodiscard]] bool padLevelKey(std::string_view key, int& pad) noexcept
{
    if (key.starts_with("padLevel")) return parsePadDigits(key.substr(8), pad);
    if (key.starts_with("padVol")) return parsePadDigits(key.substr(6), pad);
    if (key.starts_with("pad") && key.ends_with(".level")) return parsePadDigits(key.substr(3, key.size() - 9), pad);
    if (key.starts_with("pad") && key.ends_with(".vol")) return parsePadDigits(key.substr(3, key.size() - 7), pad);
    if (key.starts_with("p") && key.ends_with(".level")) return parsePadDigits(key.substr(1, key.size() - 7), pad);
    return false;
}

[[nodiscard]] bool padTuneKey(std::string_view key, int& pad) noexcept
{
    if (key.starts_with("padTune")) return parsePadDigits(key.substr(7), pad);
    if (key.starts_with("pad") && key.ends_with(".tune")) return parsePadDigits(key.substr(3, key.size() - 8), pad);
    return false;
}

[[nodiscard]] bool groupLevelKey(std::string_view key, int& grp) noexcept
{
    std::string_view digits;
    if (key.starts_with("groupVol")) digits = key.substr(8);
    else if (key.starts_with("groupLevel")) digits = key.substr(10);
    else if (key.starts_with("grp") && key.ends_with(".level")) digits = key.substr(3, key.size() - 9);
    else return false;
    if (digits.empty() || digits.size() > 1 || digits[0] < '0' || digits[0] > '7') return false;
    grp = digits[0] - '0';
    return true;
}

[[nodiscard]] int padToGroup(int pad) noexcept
{
    if (pad <= 1) return 0; if (pad <= 3) return 1; if (pad == 4) return 2;
    if (pad == 5) return 3; if (pad == 6) return 4; if (pad <= 8) return 5;
    if (pad <= 10) return 6; return 7;
}

[[nodiscard]] int gmToPad(int note, int model) noexcept
{
    if (model == 1)
    {
        if (note >= 60 && note <= 75) return note - 60;
        constexpr int kLatinGm[16] = { 60, 61, 62, 63, 64, 65, 66, 67, 68, 69, 70, 71, 72, 73, 74, 75 };
        for (int p = 0; p < 16; ++p) if (note == kLatinGm[p]) return p;
    }
    constexpr int kNotes[16] = { 36, 35, 38, 40, 41, 45, 48, 37, 56, 39, 54, 42, 46, 49, 51, 44 };
    for (int p = 0; p < 16; ++p) if (note == kNotes[p]) return p;
    if (note >= 0 && note < 16) return note;
    const int wrapped = 36 + (((note - 36) % 16) + 16) % 16;
    for (int p = 0; p < 16; ++p) if (wrapped == kNotes[p]) return p;
    return (wrapped - 36);
}
} // namespace

TrDigitalSoundEngine::TrDigitalSoundEngine() noexcept { (void)loadFactoryPreset(0); }

void TrDigitalSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 48000.0;
    scratch_.assign(static_cast<std::size_t>(std::max(256, maxBlockSize)), 0.0f);
    pcm_.prepare(sampleRate);
    reset();
}

void TrDigitalSoundEngine::reset() noexcept
{
    controlInputs_.fill(0.0f);
    transport_ = {};
    pcm_.reset();
    lpState_ = 0.0f;
    syncCoreControls();
}

const char* TrDigitalSoundEngine::getFactoryPresetName(int index) const noexcept { return (index >= 0 && index < kPresetCount) ? kMachineNames[index] : ""; }
int TrDigitalSoundEngine::getFactoryPresetCategory(int index) const noexcept { return (index >= 0 && index < kPresetCount) ? 3 : 0; }
bool TrDigitalSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    currentPresetIndex_ = index;
    patch_ = {};
    patch_.machineModel = index;
    patch_.cutoffHz = (index >= 2) ? 12000.0f : 16000.0f;
    setPresetName(kMachineNames[index]);
    syncCoreControls();
    return true;
}
void TrDigitalSoundEngine::setPresetName(const char* name) noexcept
{
    presetName_.fill('\0');
    if (name == nullptr) return;
    for (std::size_t i = 0; i + 1 < presetName_.size() && name[i] != '\0'; ++i) presetName_[i] = name[i];
}
float TrDigitalSoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return (i < kControlSlotCount) ? controlInputs_[i] : 0.0f;
}
void TrDigitalSoundEngine::syncCoreControls() noexcept
{
    const double sr = (sampleRate_ > 1000.0) ? sampleRate_ : 48000.0;
    const double f = std::clamp(static_cast<double>(patch_.cutoffHz)
        * std::exp2(modOf(ControlInputId::CutoffOffset)), 200.0, sr * 0.45);
    lpCoeff_ = static_cast<float>(std::clamp(1.0 - std::exp(-2.0 * abd::trdrums::kPi * f / sr), 0.01, 1.0));
    const float p = std::clamp(patch_.pan + modOf(ControlInputId::PanOffset), -1.0f, 1.0f);
    const double angle = (static_cast<double>(p) + 1.0) * abd::trdrums::kPi * 0.25;
    panL_ = static_cast<float>(std::cos(angle));
    panR_ = static_cast<float>(std::sin(angle));
}

bool TrDigitalSoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    int pad = -1;
    if (padLevelKey(key, pad)) { patch_.padLevels[static_cast<std::size_t>(pad)] = std::clamp(value, 0.0f, 2.0f); return true; }
    int grp = -1;
    if (groupLevelKey(key, grp))
    {
        const float v = std::clamp(value, 0.0f, 1.5f);
        patch_.groupLevels[static_cast<std::size_t>(grp)] = v;
        for (int p = 0; p < kPadCount; ++p) if (padToGroup(p) == grp) patch_.padLevels[static_cast<std::size_t>(p)] = v;
        return true;
    }
    if (padTuneKey(key, pad)) { patch_.padTuneSemi[static_cast<std::size_t>(pad)] = std::clamp(value, -7.0f, 7.0f); return true; }
    if (key == "machineModel" || key == "model" || key == "machine")
    {
        patch_.machineModel = std::clamp(static_cast<int>(std::round(value)), 0, kPresetCount - 1);
        if (patch_.machineModel != 3) patch_.padTuneSemi.fill(0.0f);
        setPresetName(kMachineNames[patch_.machineModel]);
        return true;
    }
    if (key == "cutoffHz" || key == "cutoff") { patch_.cutoffHz = std::clamp(value, 200.0f, 20000.0f); syncCoreControls(); return true; }
    if (key == "level" || key == "masterLevel") { patch_.masterLevel = std::clamp(value, 0.0f, 1.5f); return true; }
    if (key == "pan") { patch_.pan = std::clamp(value, -1.0f, 1.0f); syncCoreControls(); return true; }
    return false;
}

bool TrDigitalSoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    int pad = -1;
    if (padLevelKey(key, pad)) { outValue = patch_.padLevels[static_cast<std::size_t>(pad)]; return true; }
    int grp = -1;
    if (groupLevelKey(key, grp)) { outValue = patch_.groupLevels[static_cast<std::size_t>(grp)]; return true; }
    if (padTuneKey(key, pad)) { outValue = patch_.padTuneSemi[static_cast<std::size_t>(pad)]; return true; }
    if (key == "machineModel" || key == "model" || key == "machine") { outValue = static_cast<float>(patch_.machineModel); return true; }
    if (key == "cutoffHz" || key == "cutoff") { outValue = patch_.cutoffHz; return true; }
    if (key == "level" || key == "masterLevel") { outValue = patch_.masterLevel; return true; }
    if (key == "pan") { outValue = patch_.pan; return true; }
    return false;
}

std::string TrDigitalSoundEngine::serializeStateJson() const
{
    char buf[1536];
    int n = std::snprintf(buf, sizeof(buf),
        "{\"version\":1,\"typeId\":\"tr_digital_synth\",\"engineTypeId\":\"tr_digital_synth\","
        "\"machineModel\":%d,\"presetName\":\"%s\",\"cutoffHz\":%.2f,\"masterLevel\":%.3f,\"pan\":%.3f,\"padLevels\":[",
        patch_.machineModel, presetName_.data(), patch_.cutoffHz, patch_.masterLevel, patch_.pan);
    for (int p = 0; p < kPadCount && n > 0 && static_cast<std::size_t>(n) < sizeof(buf) - 256; ++p)
        n += std::snprintf(buf + n, sizeof(buf) - static_cast<std::size_t>(n), "%s%.2f", (p > 0 ? "," : ""), patch_.padLevels[static_cast<std::size_t>(p)]);
    if (n > 0 && static_cast<std::size_t>(n) < sizeof(buf) - 200)
    {
        n += std::snprintf(buf + n, sizeof(buf) - static_cast<std::size_t>(n), "],\"padTunes\":[");
        for (int p = 0; p < kPadCount && n > 0 && static_cast<std::size_t>(n) < sizeof(buf) - 64; ++p)
            n += std::snprintf(buf + n, sizeof(buf) - static_cast<std::size_t>(n), "%s%.1f", (p > 0 ? "," : ""), patch_.padTuneSemi[static_cast<std::size_t>(p)]);
        if (n > 0 && static_cast<std::size_t>(n) < sizeof(buf) - 8)
            std::snprintf(buf + n, sizeof(buf) - static_cast<std::size_t>(n), "]}");
    }
    return std::string(buf);
}

bool TrDigitalSoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty()) return false;
    abd::synth::json::Parser parser(jsonText);
    abd::synth::json::JsonValue root;
    if (!parser.parse(root) || !root.isObject()) return false;
    const std::string typeId = root.getString("typeId");
    if (!typeId.empty() && typeId != "tr_digital_synth") return false;
    const std::string engineTypeId = root.getString("engineTypeId");
    if (!engineTypeId.empty() && engineTypeId != "tr_digital_synth") return false;
    if (const auto* m = root.find("machineModel"); m && m->isNumber())
        patch_.machineModel = std::clamp(static_cast<int>(std::round(m->numVal)), 0, kPresetCount - 1);
    if (const auto* c = root.find("cutoffHz"); c && c->isNumber()) patch_.cutoffHz = static_cast<float>(c->numVal);
    if (const auto* v = root.find("masterLevel"); v && v->isNumber()) patch_.masterLevel = static_cast<float>(v->numVal);
    if (const auto* p = root.find("pan"); p && p->isNumber()) patch_.pan = static_cast<float>(p->numVal);
    if (const auto* pl = root.find("padLevels"); pl && pl->isArray())
    {
        for (std::size_t i = 0; i < pl->arrVal.size() && i < static_cast<std::size_t>(kPadCount); ++i)
            if (pl->arrVal[i].isNumber()) patch_.padLevels[i] = static_cast<float>(pl->arrVal[i].numVal);
    }
    if (const auto* pt = root.find("padTunes"); pt && pt->isArray())
    {
        for (std::size_t i = 0; i < pt->arrVal.size() && i < static_cast<std::size_t>(kPadCount); ++i)
            if (pt->arrVal[i].isNumber()) patch_.padTuneSemi[i] = static_cast<float>(pt->arrVal[i].numVal);
    }
    for (int p = 0; p < kPadCount; ++p)
    {
        char k1[16]; std::snprintf(k1, sizeof(k1), "padTune%d", p);
        if (const auto* val = root.find(k1); val && val->isNumber()) patch_.padTuneSemi[static_cast<std::size_t>(p)] = static_cast<float>(val->numVal);
    }
    const std::string name = root.getString("presetName");
    if (!name.empty()) setPresetName(name.c_str());
    else setPresetName(kMachineNames[patch_.machineModel]);
    syncCoreControls();
    return true;
}

const EngineControlInputDescriptor* TrDigitalSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}
void TrDigitalSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr || arraySize == 0) return;
    for (std::size_t i = 1; i < kControlSlotCount && i < arraySize; ++i) controlInputs_[i] = valuesByDestId[i];
    syncCoreControls();
}
void TrDigitalSoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); syncCoreControls(); }
void TrDigitalSoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept { transport_ = ctx; }

void TrDigitalSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int pad = gmToPad(std::clamp(midiNote, 0, 127), patch_.machineModel);
    if (pad < 0 || pad >= kPadCount) return;
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    const float accent = std::clamp(accent01, 0.0f, 1.0f);
    const float padVol = patch_.padLevels[static_cast<std::size_t>(pad)];
    const float level = (isAccentMachine() ? ((accent > 0.5f) ? 1.0f : 0.62f) * (0.8f + 0.2f * vel) : vel) * padVol;
    const float tune = (patch_.machineModel == 3 ? patch_.padTuneSemi[static_cast<std::size_t>(pad)] : 0.0f) + transport_.masterTuneSemitones;
    const float rate = std::clamp(std::exp2(tune / 12.0f), 0.25f, 4.0f);
    const int muteGroup = (patch_.machineModel == 1)
        ? ((pad == 12 || pad == 13) ? abd::trdrums::TrDigitalPcmBanks::kWhistleMuteGroup : 0)
        : ((pad == 11 || pad == 12) ? abd::trdrums::TrDigitalPcmBanks::kHatMuteGroup : 0);
    pcm_.trigger(patch_.machineModel, pad, level, rate, muteGroup);
}

bool TrDigitalSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0 || static_cast<int>(scratch_.size()) < numSamples) return false;
    if (pcm_.isIdle() && std::fabs(lpState_) <= abd::trdrums::kSilenceThreshold)
    {
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
        return false;
    }
    const bool active = pcm_.render(scratch_.data(), numSamples);
    const float effLevel = patch_.masterLevel * std::clamp(1.0f + modOf(ControlInputId::VolumeOffset), 0.0f, 2.0f);
    bool produced = false;
    for (int i = 0; i < numSamples; ++i)
    {
        lpState_ += lpCoeff_ * (scratch_[static_cast<std::size_t>(i)] - lpState_);
        if (std::fabs(lpState_) < 1e-7f) lpState_ = 0.0f;
        const float s = std::clamp(lpState_ * effLevel, -1.0f, 1.0f);
        outL[i] = s * panL_;
        outR[i] = s * panR_;
        produced = produced || (std::fabs(s) > abd::trdrums::kSilenceThreshold);
    }
    if (!active && !produced)
    {
        lpState_ = 0.0f;
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
        return false;
    }
    return active || produced;
}
void TrDigitalSoundEngine::allNotesOff() noexcept { pcm_.reset(); }
} // namespace abd::engines
