#include "Tr808SoundEngine.h"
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

constexpr const char* kPresetNames[Tr808SoundEngine::kPresetCount] = {
    "808 Classic Kit", "808 Boomy Sub", "808 Electro Snappy"
};
} // namespace

Tr808SoundEngine::Tr808SoundEngine() noexcept { (void)loadFactoryPreset(0); }

void Tr808SoundEngine::prepare(double sampleRate, int) noexcept
{
    core_.prepare(sampleRate);
    reset();
}

void Tr808SoundEngine::reset() noexcept
{
    controlInputs_.fill(0.0f);
    transport_ = {};
    core_.reset();
    syncCoreControls();
}

const char* Tr808SoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : "";
}
int Tr808SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? 3 : 0;
}
bool Tr808SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    currentPresetIndex_ = index;
    patch_ = {};
    if (index == 1) // Boomy Sub
    {
        patch_.bdDecaySec = 1.10f; patch_.bdTuneSemi = -4.0f; patch_.bdTone = 0.25f;
        patch_.sdSnappy = 0.50f; patch_.cutoffHz = 13500.0f;
    }
    else if (index == 2) // Electro Snappy
    {
        patch_.bdDecaySec = 0.32f; patch_.bdTuneSemi = 2.0f; patch_.bdTone = 0.75f;
        patch_.sdSnappy = 0.85f; patch_.sdTuneSemi = 3.0f; patch_.sdTone = 0.70f;
    }
    setPresetName(kPresetNames[index]);
    syncCoreControls();
    return true;
}

void Tr808SoundEngine::setPresetName(const char* name) noexcept
{
    presetName_.fill('\0');
    if (name == nullptr) return;
    for (std::size_t i = 0; i + 1 < presetName_.size() && name[i] != '\0'; ++i) presetName_[i] = name[i];
}

float Tr808SoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return (i < kControlSlotCount) ? controlInputs_[i] : 0.0f;
}

void Tr808SoundEngine::syncCoreControls() noexcept
{
    const float cut = std::clamp(patch_.cutoffHz * std::exp2(modOf(ControlInputId::CutoffOffset)), 200.0f, 20000.0f);
    core_.setCutoffHz(cut);
    core_.setDecayScale(std::clamp(1.0f + modOf(ControlInputId::DecayOffset), 0.1f, 4.0f));
    const float effLevel = patch_.masterLevel * std::clamp(1.0f + modOf(ControlInputId::VolumeOffset), 0.0f, 2.0f);
    core_.setMasterGain(effLevel);
    core_.setPan(std::clamp(patch_.pan + modOf(ControlInputId::PanOffset), -1.0f, 1.0f));
}

bool Tr808SoundEngine::setParamByKey(std::string_view key, float val) noexcept
{
    if (key == "bd.level" || key == "bdLevel") { patch_.bdLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "sd.level" || key == "sdLevel") { patch_.sdLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "lt.level" || key == "ltLevel") { patch_.ltLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "mt.level" || key == "mtLevel") { patch_.mtLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "ht.level" || key == "htLevel") { patch_.htLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "rs.level" || key == "rsLevel") { patch_.rsLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "cp.level" || key == "cpLevel") { patch_.cpLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "cb.level" || key == "cbLevel") { patch_.cbLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "cy.level" || key == "cyLevel") { patch_.cyLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "ch.level" || key == "chLevel") { patch_.chLevel = std::clamp(val, 0.0f, 2.0f); return true; }
    if (key == "oh.level" || key == "ohLevel") { patch_.ohLevel = std::clamp(val, 0.0f, 2.0f); return true; }

    if (key == "bd.tune" || key == "bdTuneSemi" || key == "bdTune") { patch_.bdTuneSemi = std::clamp(val, -24.0f, 24.0f); return true; }
    if (key == "bd.decay" || key == "bdDecaySec") { patch_.bdDecaySec = std::clamp(val, 0.05f, 3.5f); return true; }
    if (key == "bd.tone" || key == "bdTone") { patch_.bdTone = std::clamp(val, 0.0f, 1.0f); return true; }

    if (key == "sd.tune" || key == "sdTuneSemi") { patch_.sdTuneSemi = std::clamp(val, -24.0f, 24.0f); return true; }
    if (key == "sd.decay" || key == "sdDecaySec") { patch_.sdDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "sd.snappy" || key == "sdSnappy" || key == "snappy") { patch_.sdSnappy = std::clamp(val, 0.0f, 1.0f); return true; }
    if (key == "sd.tone" || key == "sdTone") { patch_.sdTone = std::clamp(val, 0.0f, 1.0f); return true; }

    if (key == "lt.tune" || key == "ltTuneSemi") { patch_.ltTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "lt.decay" || key == "ltDecaySec") { patch_.ltDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "mt.tune" || key == "mtTuneSemi") { patch_.mtTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "mt.decay" || key == "mtDecaySec") { patch_.mtDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }
    if (key == "ht.tune" || key == "htTuneSemi") { patch_.htTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "ht.decay" || key == "htDecaySec") { patch_.htDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }

    if (key == "rs.tune" || key == "rsTuneSemi") { patch_.rsTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }
    if (key == "cp.decay" || key == "cpDecaySec") { patch_.cpDecaySec = std::clamp(val, 0.05f, 1.0f); return true; }
    if (key == "cb.tune" || key == "cbTuneSemi") { patch_.cbTuneSemi = std::clamp(val, -12.0f, 12.0f); return true; }

    if (key == "cy.tone" || key == "cyTone") { patch_.cyTone = std::clamp(val, 0.0f, 1.0f); return true; }
    if (key == "cy.decay" || key == "cyDecaySec") { patch_.cyDecaySec = std::clamp(val, 0.1f, 3.0f); return true; }
    if (key == "ch.tone" || key == "chTone") { patch_.chTone = std::clamp(val, 0.0f, 1.0f); return true; }
    if (key == "oh.tone" || key == "ohTone") { patch_.ohTone = std::clamp(val, 0.0f, 1.0f); return true; }
    if (key == "oh.decay" || key == "ohDecaySec") { patch_.ohDecaySec = std::clamp(val, 0.05f, 1.5f); return true; }

    if (key == "cutoffHz" || key == "cutoff") { patch_.cutoffHz = std::clamp(val, 200.0f, 20000.0f); syncCoreControls(); return true; }
    if (key == "level" || key == "masterLevel") { patch_.masterLevel = std::clamp(val, 0.0f, 1.5f); syncCoreControls(); return true; }
    if (key == "pan") { patch_.pan = std::clamp(val, -1.0f, 1.0f); syncCoreControls(); return true; }
    return false;
}

bool Tr808SoundEngine::getParamByKey(std::string_view key, float& out) const noexcept
{
    if (key == "bd.level" || key == "bdLevel") { out = patch_.bdLevel; return true; }
    if (key == "sd.level" || key == "sdLevel") { out = patch_.sdLevel; return true; }
    if (key == "lt.level" || key == "ltLevel") { out = patch_.ltLevel; return true; }
    if (key == "mt.level" || key == "mtLevel") { out = patch_.mtLevel; return true; }
    if (key == "ht.level" || key == "htLevel") { out = patch_.htLevel; return true; }
    if (key == "rs.level" || key == "rsLevel") { out = patch_.rsLevel; return true; }
    if (key == "cp.level" || key == "cpLevel") { out = patch_.cpLevel; return true; }
    if (key == "cb.level" || key == "cbLevel") { out = patch_.cbLevel; return true; }
    if (key == "cy.level" || key == "cyLevel") { out = patch_.cyLevel; return true; }
    if (key == "ch.level" || key == "chLevel") { out = patch_.chLevel; return true; }
    if (key == "oh.level" || key == "ohLevel") { out = patch_.ohLevel; return true; }
    if (key == "bd.tune" || key == "bdTuneSemi" || key == "bdTune") { out = patch_.bdTuneSemi; return true; }
    if (key == "bd.decay" || key == "bdDecaySec") { out = patch_.bdDecaySec; return true; }
    if (key == "bd.tone" || key == "bdTone") { out = patch_.bdTone; return true; }
    if (key == "sd.tune" || key == "sdTuneSemi") { out = patch_.sdTuneSemi; return true; }
    if (key == "sd.decay" || key == "sdDecaySec") { out = patch_.sdDecaySec; return true; }
    if (key == "sd.snappy" || key == "sdSnappy" || key == "snappy") { out = patch_.sdSnappy; return true; }
    if (key == "sd.tone" || key == "sdTone") { out = patch_.sdTone; return true; }
    if (key == "cutoffHz" || key == "cutoff") { out = patch_.cutoffHz; return true; }
    if (key == "level" || key == "masterLevel") { out = patch_.masterLevel; return true; }
    if (key == "pan") { out = patch_.pan; return true; }
    return false;
}

std::string Tr808SoundEngine::serializeStateJson() const
{
    char buf[1024];
    std::snprintf(buf, sizeof(buf),
        "{\"version\":1,\"typeId\":\"tr808_synth\",\"engineTypeId\":\"tr808_synth\",\"presetName\":\"%s\","
        "\"bdLevel\":%.2f,\"sdLevel\":%.2f,\"ltLevel\":%.2f,\"mtLevel\":%.2f,\"htLevel\":%.2f,"
        "\"rsLevel\":%.2f,\"cpLevel\":%.2f,\"cbLevel\":%.2f,\"cyLevel\":%.2f,\"chLevel\":%.2f,\"ohLevel\":%.2f,"
        "\"bdTune\":%.1f,\"bdDecay\":%.2f,\"bdTone\":%.2f,\"sdTune\":%.1f,\"sdDecay\":%.2f,\"sdSnappy\":%.2f,"
        "\"cutoffHz\":%.1f,\"masterLevel\":%.2f,\"pan\":%.2f}",
        presetName_.data(), patch_.bdLevel, patch_.sdLevel, patch_.ltLevel, patch_.mtLevel, patch_.htLevel,
        patch_.rsLevel, patch_.cpLevel, patch_.cbLevel, patch_.cyLevel, patch_.chLevel, patch_.ohLevel,
        patch_.bdTuneSemi, patch_.bdDecaySec, patch_.bdTone, patch_.sdTuneSemi, patch_.sdDecaySec, patch_.sdSnappy,
        patch_.cutoffHz, patch_.masterLevel, patch_.pan);
    return std::string(buf);
}

bool Tr808SoundEngine::deserializeStateJson(std::string_view json)
{
    if (json.empty()) return false;
    abd::synth::json::Parser parser(json);
    abd::synth::json::JsonValue root;
    if (!parser.parse(root) || !root.isObject()) return false;
    const std::string typeId = root.getString("typeId");
    if (!typeId.empty() && typeId != "tr808_synth") return false;
    const std::string engineTypeId = root.getString("engineTypeId");
    if (!engineTypeId.empty() && engineTypeId != "tr808_synth") return false;
    auto readF = [&](const char* k, float& dst) { if (const auto* p = root.find(k); p && p->isNumber()) dst = static_cast<float>(p->numVal); };
    readF("bdLevel", patch_.bdLevel); readF("sdLevel", patch_.sdLevel); readF("ltLevel", patch_.ltLevel);
    readF("mtLevel", patch_.mtLevel); readF("htLevel", patch_.htLevel); readF("rsLevel", patch_.rsLevel);
    readF("cpLevel", patch_.cpLevel); readF("cbLevel", patch_.cbLevel); readF("cyLevel", patch_.cyLevel);
    readF("chLevel", patch_.chLevel); readF("ohLevel", patch_.ohLevel);
    readF("bdTune", patch_.bdTuneSemi); readF("bdDecay", patch_.bdDecaySec); readF("bdTone", patch_.bdTone);
    readF("sdTune", patch_.sdTuneSemi); readF("sdDecay", patch_.sdDecaySec);
    readF("sdSnappy", patch_.sdSnappy); readF("snappy", patch_.sdSnappy);
    readF("cutoffHz", patch_.cutoffHz); readF("masterLevel", patch_.masterLevel); readF("pan", patch_.pan);
    const std::string name = root.getString("presetName");
    if (!name.empty()) setPresetName(name.c_str());
    syncCoreControls();
    return true;
}

const EngineControlInputDescriptor* Tr808SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}
void Tr808SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr || arraySize == 0) return;
    for (std::size_t i = 1; i < kControlSlotCount && i < arraySize; ++i) controlInputs_[i] = valuesByDestId[i];
    syncCoreControls();
}
void Tr808SoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); syncCoreControls(); }
void Tr808SoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept { transport_ = ctx; }

void Tr808SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int n = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    const float acc = std::clamp(accent01, 0.0f, 1.0f);
    const float boost = vel * (1.0f + acc * 0.25f);
    const float tune = transport_.masterTuneSemitones;

    const int m = n % 12;
    if (n == 35 || n == 36 || m == 0) // Kick
        core_.triggerBass(patch_.bdTuneSemi + tune, patch_.bdDecaySec, patch_.bdLevel * boost, patch_.bdTone);
    else if (n == 38 || n == 40 || m == 2) // Snare
        core_.triggerSnare(patch_.sdTuneSemi + tune, patch_.sdDecaySec, patch_.sdSnappy, patch_.sdTone, patch_.sdLevel * boost);
    else if (n == 37 || n == 75 || m == 1) // Rimshot / Claves
        core_.triggerRimshot(patch_.rsTuneSemi + tune, patch_.rsLevel * boost);
    else if (n == 39 || n == 70 || m == 3) // Handclap / Maracas
        core_.triggerClap(patch_.cpDecaySec, patch_.cpLevel * boost);
    else if (n == 41 || n == 43 || m == 5) // Low Tom
        core_.triggerLowTom(patch_.ltTuneSemi + tune, patch_.ltDecaySec, patch_.ltLevel * boost);
    else if (n == 45 || n == 47 || m == 9) // Mid Tom
        core_.triggerMidTom(patch_.mtTuneSemi + tune, patch_.mtDecaySec, patch_.mtLevel * boost);
    else if (n == 48 || n == 50 || m == 11) // Hi Tom
        core_.triggerHiTom(patch_.htTuneSemi + tune, patch_.htDecaySec, patch_.htLevel * boost);
    else if (n == 42 || n == 44 || m == 6) // Closed Hat
        core_.triggerClosedHat(patch_.chTone, patch_.chLevel * boost);
    else if (n == 46 || m == 10) // Open Hat
        core_.triggerOpenHat(patch_.ohTone, patch_.ohDecaySec, patch_.ohLevel * boost);
    else if (n == 49 || m == 4) // Cymbal
        core_.triggerCymbal(patch_.cyTone, patch_.cyDecaySec, patch_.cyLevel * boost);
    else // Cowbell (56, 51, 54, etc.)
        core_.triggerCowbell(patch_.cbTuneSemi + tune, patch_.cbLevel * boost);
}

void Tr808SoundEngine::noteOff(int) noexcept {}
void Tr808SoundEngine::allNotesOff() noexcept { core_.reset(); }
bool Tr808SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    return core_.render(outL, outR, numSamples);
}
} // namespace abd::engines
