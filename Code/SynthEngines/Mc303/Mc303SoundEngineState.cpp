#include "Mc303SoundEngine.h"

#include <charconv>
#include <cmath>
#include <iomanip>
#include <locale>
#include <sstream>
#include <string>

namespace abd::synth::mc303
{
namespace
{
constexpr std::size_t kMaxStateJsonBytes = 524288u;

constexpr const char* kSerializableKeys[] = {
    "p1.on", "p1.wave", "p1.coarse", "p1.level", "p1.fine", "p1.pan",
    "p1.velLo", "p1.velHi", "p1.pitchEnvDepth", "p1.pitchAttack", "p1.pitchDecay",
    "p2.on", "p2.wave", "p2.coarse", "p2.level", "p2.fine", "p2.pan",
    "p2.velLo", "p2.velHi", "p2.pitchEnvDepth", "p2.pitchAttack", "p2.pitchDecay",
    "part.balance", "tvf.cutoff", "tvf.resonance", "tvf.envDepth",
    "tvf.p1CutoffOffset", "tvf.p2CutoffOffset", "tvf.keyfollow", "tvf.velSens",
    "tvf.attack", "tvf.decay", "tvf.sustain", "tvf.release",
    "tva.attack", "tva.decay", "tva.sustain", "tva.release", "tva.t2", "tva.l1", "tva.l2", "tva.velSens", "tva.panKeyfollow",
    "tone.pan", "tone.level", "lfo.rate", "lfo.depth", "lfo.delay", "lfo.waveform",
    "lfo.bpmSync", "lfo.toTvf", "lfo.toTva", "voice.mono", "voice.portaOn",
    "voice.portaTime", "voice.legato", "voice.bendRange", "voice.octaveShift",
    "fx.reverbSend", "fx.chorusSend", "fx.delaySend", "fx.reverbMacro", "fx.reverbTime",
    "fx.chorusMacro", "fx.chorusRate", "fx.chorusDepth", "fx.chorusFeedback",
    "fx.delayMacro", "fx.delayTime", "fx.delayFeedback", "fx.bypassInternal",
    "mode.drum", "drum.selectedNote",
    "drum.padPitch", "drum.padLevel", "drum.padPan", "drum.padReverb", "drum.padChorus",
    "drum.padMuteGroup", "drum.padWave", "drum.padTrigger", "drum.padCutoff",
    "drum.padResonance", "drum.padAttack", "drum.padDecay"
};
} // namespace

std::string Mc303SoundEngine::serializeStateJson() const
{
    std::ostringstream os;
    os.imbue(std::locale::classic());
    os << std::setprecision(6);
    os << "{\"preset\":" << currentPresetIndex_;
    for (const char* key : kSerializableKeys)
    {
        float val = 0.0f;
        if (getParamByKey(key, val) && std::isfinite(val))
            os << ",\"" << key << "\":" << static_cast<double>(val);
    }

    static constexpr const char* kDrumFields[] = {
        "pitch", "level", "pan", "reverb", "chorus", "muteGroup",
        "wave", "trigger", "cutoff", "resonance", "attack", "decay"
    };
    for (int n = 0; n < 128; ++n)
    {
        const auto& pad = state_.drumPads[static_cast<std::size_t>(n)];
        const bool hasChanges = (pad.coarseSt != 0) || (std::fabs(pad.level - 1.0f) > 0.001f)
            || (std::fabs(pad.pan) > 0.001f) || (std::fabs(pad.reverbSend - 0.315f) > 0.005f)
            || (std::fabs(pad.chorusSend) > 0.001f) || (pad.muteGroup != 0)
            || (pad.waveIndex != 0) || (pad.triggerMode != 0)
            || (std::fabs(pad.cutoffHz - 20000.0f) > 0.5f) || (std::fabs(pad.resonance) > 0.001f)
            || (std::fabs(pad.attackMs) > 0.001f) || (std::fabs(pad.decayMs - 350.0f) > 0.5f);
        if (!hasChanges) continue;
        for (const char* f : kDrumFields)
        {
            float val = 0.0f;
            const std::string dkey = "drum." + std::to_string(n) + "." + f;
            if (getParamByKey(dkey, val) && std::isfinite(val))
                os << ",\"" << dkey << "\":" << static_cast<double>(val);
        }
    }
    os << "}";
    return os.str();
}

bool Mc303SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty() || jsonText.size() > kMaxStateJsonBytes || jsonText.front() != '{')
        return false;
    bool applied = false;
    const auto presetPos = jsonText.find("\"preset\":");
    if (presetPos != std::string_view::npos)
    {
        std::size_t p = presetPos + 9;
        while (p < jsonText.size() && (jsonText[p] == ' ' || jsonText[p] == '\t')) ++p;
        int idx = -1;
        const auto res = std::from_chars(jsonText.data() + p, jsonText.data() + jsonText.size(), idx);
        if (res.ec == std::errc {} && idx >= 0 && idx < getFactoryPresetCount())
            applied = loadFactoryPreset(idx) || applied;
    }
    std::size_t i = 0;
    const std::size_t n = jsonText.size();
    while (i < n)
    {
        if (jsonText[i] != '"') { ++i; continue; }
        const std::size_t ks = i + 1;
        const std::size_t ke = jsonText.find('"', ks);
        if (ke == std::string_view::npos) break;
        const std::string_view key = jsonText.substr(ks, ke - ks);
        i = ke + 1;
        while (i < n && (jsonText[i] == ' ' || jsonText[i] == '\t' || jsonText[i] == '\r' || jsonText[i] == '\n')) ++i;
        if (i >= n || jsonText[i] != ':') continue;
        ++i;
        while (i < n && (jsonText[i] == ' ' || jsonText[i] == '\t' || jsonText[i] == '\r' || jsonText[i] == '\n')) ++i;
        if (i >= n || key == "preset" || key == "params" || jsonText[i] == '{' || jsonText[i] == '[' || jsonText[i] == '"') continue;
        float val = 0.0f;
        bool ok = false;
        if (jsonText.substr(i, 4) == "true") { val = 1.0f; ok = true; i += 4; }
        else if (jsonText.substr(i, 5) == "false") { val = 0.0f; ok = true; i += 5; }
        else
        {
            const auto res = std::from_chars(jsonText.data() + i, jsonText.data() + n, val);
            if (res.ec == std::errc {} && std::isfinite(val)) { ok = true; i = static_cast<std::size_t>(res.ptr - jsonText.data()); }
        }
        if (ok) applied = setParamByKey(key, val) || applied;
    }
    return applied;
}

} // namespace abd::synth::mc303