#include "Tr909SoundEngine.h"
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
    { 2, "decay_offset",  "Decay Scale",   abd::synth::role::kAmpEnvDecay,  -1.0f, 1.0f, 1.0f },
    { 3, "level_offset",  "Part Volume",   abd::synth::role::kPartVolume,   -1.0f, 1.0f, 1.0f },
    { 4, "pan_offset",    "Part Pan",      abd::synth::role::kPartPan,      -1.0f, 1.0f, 1.0f },
};

constexpr const char* kPresetNames[Tr909SoundEngine::kPresetCount] = {
    "909 Classic Dance Kit", "909 Hard Techno Kick", "909 Snappy House"
};
} // namespace

Tr909SoundEngine::Tr909SoundEngine() noexcept { (void)loadFactoryPreset(0); }

void Tr909SoundEngine::prepare(double sampleRate, int) noexcept
{
    core_.prepare(sampleRate);
    reset();
}

void Tr909SoundEngine::reset() noexcept
{
    controlInputs_.fill(0.0f);
    transport_ = {};
    core_.reset();
    syncCoreControls();
}

const char* Tr909SoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : "";
}
int Tr909SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? 3 : 0;
}

bool Tr909SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    currentPresetIndex_ = index;
    patch_ = {};
    if (index == 1) // Hard Techno
    {
        patch_.bdAttack = 1.25f; patch_.bdDecaySec = 0.45f; patch_.bdTuneSemi = -2.0f;
        patch_.sdSnappy = 0.90f; patch_.cutoffHz = 19500.0f;
    }
    else if (index == 2) // Snappy House
    {
        patch_.bdAttack = 0.65f; patch_.bdDecaySec = 0.28f; patch_.sdTuneSemi = 4.0f;
        patch_.sdSnappy = 0.85f; patch_.ohDecaySec = 0.25f;
    }
    setPresetName(kPresetNames[index]);
    syncCoreControls();
    return true;
}

void Tr909SoundEngine::setPresetName(const char* name) noexcept
{
    presetName_.fill('\0');
    if (name == nullptr) return;
    for (std::size_t i = 0; i + 1 < presetName_.size() && name[i] != '\0'; ++i) presetName_[i] = name[i];
}

float Tr909SoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return (i < kControlSlotCount) ? controlInputs_[i] : 0.0f;
}

void Tr909SoundEngine::syncCoreControls() noexcept
{
    const float cut = std::clamp(patch_.cutoffHz * std::exp2(modOf(ControlInputId::CutoffOffset)), 200.0f, 20000.0f);
    core_.setCutoffHz(cut);
    core_.setDecayScale(std::clamp(1.0f + modOf(ControlInputId::DecayOffset), 0.1f, 4.0f));
    const float effLevel = patch_.masterLevel * std::clamp(1.0f + modOf(ControlInputId::VolumeOffset), 0.0f, 2.0f);
    core_.setMasterGain(effLevel);
    core_.setPan(std::clamp(patch_.pan + modOf(ControlInputId::PanOffset), -1.0f, 1.0f));
}

bool Tr909SoundEngine::setParamByKey(std::string_view key, float val) noexcept
{
    if (key == "bd.level" || key == "bdLevel") { patch_.bdLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "sd.level" || key == "sdLevel") { patch_.sdLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "lt.level" || key == "ltLevel") { patch_.ltLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "mt.level" || key == "mtLevel") { patch_.mtLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "ht.level" || key == "htLevel") { patch_.htLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "rs.level" || key == "rsLevel") { patch_.rsLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "cp.level" || key == "cpLevel") { patch_.cpLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "ch.level" || key == "chLevel") { patch_.chLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "oh.level" || key == "ohLevel") { patch_.ohLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "cc.level" || key == "ccLevel" || key == "crash.level") { patch_.ccLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "rd.level" || key == "rdLevel" || key == "ride.level") { patch_.rdLevel = std::clamp(val, 0.0f, 2.0f); return true; }

    if (key == "bd.tune" || key == "bdTuneSemi" || key == "bdTune") { patch_.bdTuneSemi = std::clamp(val, -24.0f, 24.0f); return true; }
    if (key == "bd.decay" || key == "bdDecaySec") { patch_.bdDecaySec = std::clamp(val, 0.05f, 2.5f); return true; }
    if (key == "bd.attack" || key == "bdAttack" || key == "bd.punch" || key == "punch") { patch_.bdAttack = std::clamp(val, 0.0f, 2.0f); return true; }

    if (key == "sd.tune" || key == "sdTuneSemi") { patch_.sdTuneSemi = std::clamp(val, -24.0f, 24.0f); return true; }
    if (key == "sd.decay" || key == "sdDecaySec") { patch_.sdDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "sd.snappy" || key == "sdSnappy") { patch_.sdSnappy = std::clamp(val, 0.0f, 1.0f); return true; }
    if (key == "sd.tone" || key == "sdTone") { patch_.sdTone = std::clamp(val, 0.0f, 1.0f); return true; }

    if (key == "lt.tune" || key == "ltTuneSemi") { patch_.ltTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "lt.decay" || key == "ltDecaySec") { patch_.ltDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "mt.tune" || key == "mtTuneSemi") { patch_.mtTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "mt.decay" || key == "mtDecaySec") { patch_.mtDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "ht.tune" || key == "htTuneSemi") { patch_.htTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "ht.decay" || key == "htDecaySec") { patch_.htDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }

    if (key == "rs.tune" || key == "rsTuneSemi") { patch_.rsTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "cp.decay" || key == "cpDecaySec") { patch_.cpDecaySec = std::clamp(val, 0.05f, 1.0f); return true; }

    if (key == "ch.decay" || key == "chDecaySec") { patch_.chDecaySec = std::clamp(val, 0.01f, 0.5f); return true; }
    if (key == "oh.decay" || key == "ohDecaySec") { patch_.ohDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }

    if (key == "cc.tune" || key == "crash.tune") { patch_.ccTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "rd.tune" || key == "ride.tune") { patch_.rdTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }

    if (key == "cutoffHz" || key == "cutoff") { patch_.cutoffHz = std::clamp(val, 200.0f, 20000.0f); syncCoreControls(); return true; }
    if (key == "level" || key == "masterLevel") { patch_.masterLevel = std::clamp(val, 0.0f, 1.5f); syncCoreControls(); return true; }
    if (key == "pan") { patch_.pan = std::clamp(val, -1.0f, 1.0f); syncCoreControls(); return true; }
    return false;
}

bool Tr909SoundEngine::getParamByKey(std::string_view key, float& out) const noexcept
{
    if (key == "bd.level" || key == "bdLevel") { out = patch_.bdLevel; return true; }
    if (key == "sd.level" || key == "sdLevel") { out = patch_.sdLevel; return true; }
    if (key == "lt.level" || key == "ltLevel") { out = patch_.ltLevel; return true; }
    if (key == "mt.level" || key == "mtLevel") { out = patch_.mtLevel; return true; }
    if (key == "ht.level" || key == "htLevel") { out = patch_.htLevel; return true; }
    if (key == "rs.level" || key == "rsLevel") { out = patch_.rsLevel; return true; }
    if (key == "cp.level" || key == "cpLevel") { out = patch_.cpLevel; return true; }
    if (key == "ch.level" || key == "chLevel") { out = patch_.chLevel; return true; }
    if (key == "oh.level" || key == "ohLevel") { out = patch_.ohLevel; return true; }
    if (key == "cc.level" || key == "ccLevel" || key == "crash.level") { out = patch_.ccLevel; return true; }
    if (key == "rd.level" || key == "rdLevel" || key == "ride.level") { out = patch_.rdLevel; return true; }
    if (key == "bd.tune" || key == "bdTuneSemi" || key == "bdTune") { out = patch_.bdTuneSemi; return true; }
    if (key == "bd.decay" || key == "bdDecaySec") { out = patch_.bdDecaySec; return true; }
    if (key == "bd.attack" || key == "bdAttack" || key == "bd.punch" || key == "punch") { out = patch_.bdAttack; return true; }
    if (key == "sd.tune" || key == "sdTuneSemi") { out = patch_.sdTuneSemi; return true; }
    if (key == "sd.decay" || key == "sdDecaySec") { out = patch_.sdDecaySec; return true; }
    if (key == "sd.snappy" || key == "sdSnappy") { out = patch_.sdSnappy; return true; }
    if (key == "sd.tone" || key == "sdTone") { out = patch_.sdTone; return true; }
    if (key == "cutoffHz" || key == "cutoff") { out = patch_.cutoffHz; return true; }
    if (key == "level" || key == "masterLevel") { out = patch_.masterLevel; return true; }
    if (key == "pan") { out = patch_.pan; return true; }
    return false;
}

std::string Tr909SoundEngine::serializeStateJson() const
{
    char buf[1024];
    std::snprintf(buf, sizeof(buf),
        "{\"version\":1,\"typeId\":\"tr909_synth\",\"engineTypeId\":\"tr909_synth\",\"punch\":%.2f,\"presetName\":\"%s\","
        "\"bdLevel\":%.2f,\"sdLevel\":%.2f,\"ltLevel\":%.2f,\"mtLevel\":%.2f,\"htLevel\":%.2f,"
        "\"rsLevel\":%.2f,\"cpLevel\":%.2f,\"chLevel\":%.2f,\"ohLevel\":%.2f,\"ccLevel\":%.2f,\"rdLevel\":%.2f,"
        "\"bdTune\":%.1f,\"bdDecay\":%.2f,\"bdAttack\":%.2f,\"sdTune\":%.1f,\"sdDecay\":%.2f,\"sdSnappy\":%.2f,"
        "\"cutoffHz\":%.1f,\"masterLevel\":%.2f,\"pan\":%.2f}",
        patch_.bdAttack, presetName_.data(), patch_.bdLevel, patch_.sdLevel, patch_.ltLevel, patch_.mtLevel, patch_.htLevel,
        patch_.rsLevel, patch_.cpLevel, patch_.chLevel, patch_.ohLevel, patch_.ccLevel, patch_.rdLevel,
        patch_.bdTuneSemi, patch_.bdDecaySec, patch_.bdAttack, patch_.sdTuneSemi, patch_.sdDecaySec, patch_.sdSnappy,
        patch_.cutoffHz, patch_.masterLevel, patch_.pan);
    return std::string(buf);
}

bool Tr909SoundEngine::deserializeStateJson(std::string_view json)
{
    if (json.empty()) return false;
    abd::synth::json::Parser parser(json);
    abd::synth::json::JsonValue root;
    if (!parser.parse(root) || !root.isObject()) return false;
    const std::string typeId = root.getString("typeId");
    if (!typeId.empty() && typeId != "tr909_synth") return false;
    const std::string engineTypeId = root.getString("engineTypeId");
    if (!engineTypeId.empty() && engineTypeId != "tr909_synth") return false;
    auto readF = [&](const char* k, float& dst) { if (const auto* p = root.find(k); p && p->isNumber()) dst = static_cast<float>(p->numVal); };
    readF("bdLevel", patch_.bdLevel); readF("sdLevel", patch_.sdLevel); readF("ltLevel", patch_.ltLevel);
    readF("mtLevel", patch_.mtLevel); readF("htLevel", patch_.htLevel); readF("rsLevel", patch_.rsLevel);
    readF("cpLevel", patch_.cpLevel); readF("chLevel", patch_.chLevel); readF("ohLevel", patch_.ohLevel);
    readF("ccLevel", patch_.ccLevel); readF("rdLevel", patch_.rdLevel);
    readF("bdTune", patch_.bdTuneSemi); readF("bdDecay", patch_.bdDecaySec);
    readF("bdAttack", patch_.bdAttack); readF("punch", patch_.bdAttack);
    readF("sdTune", patch_.sdTuneSemi); readF("sdDecay", patch_.sdDecaySec); readF("sdSnappy", patch_.sdSnappy);
    readF("cutoffHz", patch_.cutoffHz); readF("masterLevel", patch_.masterLevel); readF("pan", patch_.pan);
    const std::string name = root.getString("presetName");
    if (!name.empty()) setPresetName(name.c_str());
    syncCoreControls();
    return true;
}

const EngineControlInputDescriptor* Tr909SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}
void Tr909SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr || arraySize == 0) return;
    for (std::size_t i = 1; i < kControlSlotCount && i < arraySize; ++i) controlInputs_[i] = valuesByDestId[i];
    syncCoreControls();
}
void Tr909SoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); syncCoreControls(); }
void Tr909SoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept { transport_ = ctx; }

void Tr909SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int n = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    const float acc = std::clamp(accent01, 0.0f, 1.0f);
    const float boost = vel * (1.0f + acc * 0.3f);
    const float tune = transport_.masterTuneSemitones;

    const int m = n % 12;
    if (n == 35 || n == 36 || m == 0) // Kick
        core_.triggerBass(patch_.bdTuneSemi + tune, patch_.bdDecaySec, patch_.bdLevel * boost, patch_.bdAttack);
    else if (n == 38 || n == 40 || m == 2) // Snare
        core_.triggerSnare(patch_.sdTuneSemi + tune, patch_.sdDecaySec, patch_.sdSnappy, patch_.sdTone, patch_.sdLevel * boost);
    else if (n == 37 || m == 1) // Rimshot
        core_.triggerRimshot(patch_.rsTuneSemi + tune, patch_.rsLevel * boost);
    else if (n == 39 || m == 3) // Handclap
        core_.triggerClap(patch_.cpDecaySec, patch_.cpLevel * boost);
    else if (n == 41 || n == 43 || m == 5) // Low Tom
        core_.triggerLowTom(patch_.ltTuneSemi + tune, patch_.ltDecaySec, patch_.ltLevel * boost);
    else if (n == 45 || n == 47 || m == 9) // Mid Tom
        core_.triggerMidTom(patch_.mtTuneSemi + tune, patch_.mtDecaySec, patch_.mtLevel * boost);
    else if (n == 48 || n == 50 || m == 11) // Hi Tom
        core_.triggerHiTom(patch_.htTuneSemi + tune, patch_.htDecaySec, patch_.htLevel * boost);
    else if (n == 42 || n == 44 || m == 6) // Closed Hat
        core_.triggerClosedHat(patch_.chDecaySec, patch_.chLevel * boost);
    else if (n == 46 || m == 10) // Open Hat
        core_.triggerOpenHat(patch_.ohDecaySec, patch_.ohLevel * boost);
    else if (n == 49 || m == 4) // Crash
        core_.triggerCrash(patch_.ccTuneSemi + tune, patch_.ccLevel * boost);
    else // Ride (51, etc.)
        core_.triggerRide(patch_.rdTuneSemi + tune, patch_.rdLevel * boost);
}

void Tr909SoundEngine::allNotesOff() noexcept { core_.reset(); }
bool Tr909SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    return core_.render(outL, outR, numSamples);
}
} // namespace abd::engines
