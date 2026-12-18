#include "Pro008SoundEngine.h"

#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <sstream>
#include <string>
#include <string_view>

namespace abd::engines
{

namespace
{
using Patch = abd::pro008::dsp::Pro008Patch;

struct ParamEntry { const char* key; float minVal; float maxVal; bool discrete; float Patch::* member; };

constexpr std::array<ParamEntry, 83> kParamTable{{
    { "oscAFreq",          0.0f, 127.0f, false, &Patch::oscAFreq },
    { "oscALevel",         0.0f, 127.0f, false, &Patch::oscALevel },
    { "oscAPulseWidth",    0.0f, 127.0f, false, &Patch::oscAPulseWidth },
    { "oscBFreq",          0.0f, 127.0f, false, &Patch::oscBFreq },
    { "oscBLevel",         0.0f, 127.0f, false, &Patch::oscBLevel },
    { "oscBPulseWidth",    0.0f, 127.0f, false, &Patch::oscBPulseWidth },
    { "oscBFineFreq",      0.0f, 127.0f, false, &Patch::oscBFineFreq },
    { "unisonDetune",      0.0f, 127.0f, false, &Patch::unisonDetune },
    { "noiseAmount",       0.0f, 127.0f, false, &Patch::noiseAmount },
    { "oscASaw",           0.0f,   1.0f, true,  &Patch::oscASaw },
    { "oscATri",           0.0f,   1.0f, true,  &Patch::oscATri },
    { "oscARect",          0.0f,   1.0f, true,  &Patch::oscARect },
    { "oscBSaw",           0.0f,   1.0f, true,  &Patch::oscBSaw },
    { "oscBTri",           0.0f,   1.0f, true,  &Patch::oscBTri },
    { "oscBRect",          0.0f,   1.0f, true,  &Patch::oscBRect },
    { "oscASync",          0.0f,   1.0f, true,  &Patch::oscASync },
    { "unison",            0.0f,   1.0f, true,  &Patch::unison },
    { "filterCutoff",      0.0f, 127.0f, false, &Patch::filterCutoff },
    { "filterResonance",   0.0f, 127.0f, false, &Patch::filterResonance },
    { "filterEnvAmount",   0.0f, 127.0f, false, &Patch::filterEnvAmount },
    { "filterRelease",     0.0f, 127.0f, false, &Patch::filterRelease },
    { "filterSustain",     0.0f, 127.0f, false, &Patch::filterSustain },
    { "filterDecay",       0.0f, 127.0f, false, &Patch::filterDecay },
    { "filterAttack",      0.0f, 127.0f, false, &Patch::filterAttack },
    { "vcfAftertouch",     0.0f, 127.0f, false, &Patch::vcfAftertouch },
    { "filterKeyTrack",    0.0f,   2.0f, true,  &Patch::filterKeyTrack },
    { "filterEnvShape",    0.0f,   1.0f, true,  &Patch::filterEnvShape },
    { "filterEnvSpeed",    0.0f,   1.0f, true,  &Patch::filterEnvSpeed },
    { "ampRelease",        0.0f, 127.0f, false, &Patch::ampRelease },
    { "ampSustain",        0.0f, 127.0f, false, &Patch::ampSustain },
    { "ampDecay",          0.0f, 127.0f, false, &Patch::ampDecay },
    { "ampAttack",         0.0f, 127.0f, false, &Patch::ampAttack },
    { "ampEnvShape",       0.0f,   1.0f, true,  &Patch::ampEnvShape },
    { "ampEnvSpeed",       0.0f,   1.0f, true,  &Patch::ampEnvSpeed },
    { "polyModFilterEnv",  0.0f, 127.0f, false, &Patch::polyModFilterEnv },
    { "polyModOscB",       0.0f, 127.0f, false, &Patch::polyModOscB },
    { "modDelay",          0.0f, 127.0f, false, &Patch::modDelay },
    { "polyModDestFreqA",  0.0f,   1.0f, true,  &Patch::polyModDestFreqA },
    { "polyModDestFilter", 0.0f,   1.0f, true,  &Patch::polyModDestFilter },
    { "lfoFreq",           0.0f, 127.0f, false, &Patch::lfoFreq },
    { "lfoAmount",         0.0f, 127.0f, false, &Patch::lfoAmount },
    { "vibratoSpeed",      0.0f, 127.0f, false, &Patch::vibratoSpeed },
    { "vibratoAmount",     0.0f, 127.0f, false, &Patch::vibratoAmount },
    { "lfoAftertouch",     0.0f, 127.0f, false, &Patch::lfoAftertouch },
    { "lfoShape",          0.0f,   5.0f, true,  &Patch::lfoShape },
    { "lfoRange",          0.0f,   1.0f, true,  &Patch::lfoRange },
    { "lfoDest",           0.0f,  31.0f, true,  &Patch::lfoDest },
    { "glideAmount",       0.0f, 127.0f, false, &Patch::glideAmount },
    { "glideMode",         0.0f,   1.0f, true,  &Patch::glideMode },
    { "ampVelocity",       0.0f, 127.0f, false, &Patch::ampVelocity },
    { "filterVelocity",    0.0f, 127.0f, false, &Patch::filterVelocity },
    { "vcaAftertouch",     0.0f, 127.0f, false, &Patch::vcaAftertouch },
    { "pitchbendRange",    0.0f, 127.0f, false, &Patch::pitchbendRange },
    { "modWheel",          0.0f, 127.0f, false, &Patch::modWheel },
    { "masterTune",        0.0f, 127.0f, false, &Patch::masterTune },
    { "mainVolume",        0.0f, 127.0f, false, &Patch::mainVolume },
    { "arpMode",           0.0f,   6.0f, true,  &Patch::arpMode },
    { "voiceSpread",       0.0f,   1.0f, true,  &Patch::voiceSpread },
    { "masterPan",         0.0f, 127.0f, false, &Patch::masterPan },
    { "oscAFreqMode",      0.0f,   2.0f, true,  &Patch::oscAFreqMode },
    { "oscBFreqMode",      0.0f,   2.0f, true,  &Patch::oscBFreqMode },
    { "modWheelAmount",    0.0f,   3.0f, true,  &Patch::modWheelAmount },
    { "modWheelTarget",    0.0f,   1.0f, true,  &Patch::modWheelTarget },
    { "lfoSync",           0.0f,   1.0f, true,  &Patch::lfoSync },
    { "lfoDiv",            0.0f,  10.0f, true,  &Patch::lfoDiv },
    { "arpOctaves",        1.0f,   3.0f, true,  &Patch::arpOctaves },
    { "arpDiv",            0.0f,   9.0f, true,  &Patch::arpDiv },
    { "arpSwing",          0.0f, 100.0f, false, &Patch::arpSwing },
    { "arpGate",           0.0f, 100.0f, false, &Patch::arpGate },
    { "bendTarget",        0.0f,   3.0f, true,  &Patch::bendTarget },
    { "lfoOscTarget",      0.0f,   2.0f, true,  &Patch::lfoOscTarget },
    { "monoMode",          0.0f,   1.0f, true,  &Patch::monoMode },
    { "polyUnison",        0.0f,   1.0f, true,  &Patch::polyUnison },
    { "unisonVoices",      0.0f,   3.0f, true,  &Patch::unisonVoices },
    { "filterKeyTrackRef", 0.0f,   5.0f, true,  &Patch::filterKeyTrackRef },
    { "vintage",           0.0f,   1.0f, true,  &Patch::vintage },
    { "vintageX",          0.0f,   1.0f, true,  &Patch::vintageX },
    { "voicePriority",     0.0f,   2.0f, true,  &Patch::voicePriority },
    { "transpose",       -35.0f,  35.0f, false, &Patch::transpose },
    { "voiceMask",         0.0f, 255.0f, false, &Patch::voiceMask },
    { "vcfAftertouchPolarity", 0.0f, 1.0f, true, &Patch::vcfAftertouchPolarity },
    { "vcaAftertouchPolarity", 0.0f, 1.0f, true, &Patch::vcaAftertouchPolarity },
    { "syncSource", 0.0f, 2.0f, true, &Patch::syncSource },
}};

void appendEscaped(std::ostringstream& os, std::string_view s)
{
    for (const char c : s)
    {
        if (c == '\\') os << "\\\\";
        else if (c == '"') os << "\\\"";
        else if (c == '\n') os << "\\n";
        else if (c == '\r') os << "\\r";
        else os << c;
    }
}
} // namespace

bool Pro008SoundEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value)) return false;

    for (const auto& entry : kParamTable)
    {
        if (key == entry.key)
        {
            float v = std::clamp(value, entry.minVal, entry.maxVal);
            if (entry.discrete)
                v = std::clamp(std::round(v), entry.minVal, entry.maxVal);
            basePatch_.*(entry.member) = v;
            if (key == "lfoDest") basePatch_.lfoOscTarget = (((static_cast<int>(v) & 24) == 8) ? 1.0f : (((static_cast<int>(v) & 24) == 16) ? 2.0f : 0.0f)); else if (key == "lfoOscTarget") basePatch_.lfoDest = static_cast<float>(((static_cast<int>(basePatch_.lfoDest) & ~24) | (v < 0.5f ? 24 : (v < 1.5f ? 8 : 16))));
            syncModulatedPatch();
            return true;
        }
    }

    // Physical-domain host aliases for McxParamRouter & McxHardwareInbound
    if (key == "cutoffHz" || key == "p1.cutoffHz" || key == "tvf.cutoff")
    {
        const float hz = std::clamp(value, 20.0f, 20000.0f);
        basePatch_.filterCutoff = std::clamp((std::log(hz / 20.0f) / std::log(1000.0f)) * 127.0f, 0.0f, 127.0f);
    }
    else if (key == "resonance" || key == "p1.resonance" || key == "tvf.resonance")
        basePatch_.filterResonance = std::clamp(value, 0.0f, 1.0f) * 127.0f;
    else if (key == "p1.amp.t1Ms" || key == "tva.attack")
        basePatch_.ampAttack = std::sqrt(std::clamp((value - 0.5f) / 2500.0f, 0.0f, 1.0f)) * 127.0f;
    else if (key == "p1.amp.t2Ms" || key == "tva.decay")
        basePatch_.ampDecay = std::clamp((value - 10.0f) / 4000.0f, 0.0f, 1.0f) * 127.0f;
    else if (key == "p1.amp.l2" || key == "p1.amp.l3" || key == "tva.sustain")
        basePatch_.ampSustain = std::clamp(value, 0.0f, 1.0f) * 127.0f;
    else if (key == "p1.amp.t4Ms" || key == "tva.release")
        basePatch_.ampRelease = std::clamp((value - 10.0f) / 5000.0f, 0.0f, 1.0f) * 127.0f;
    else if (key == "coarse" || key == "p1.coarse")
        basePatch_.oscAFreq = std::clamp(64.0f + (value / 24.0f) * 63.0f, 0.0f, 127.0f);
    else if (key == "fine" || key == "p1.fine")
        basePatch_.masterTune = std::clamp(64.0f + (value / 50.0f) * 63.0f, 0.0f, 127.0f);
    else if (key == "tuningA4")
    {
        const float cents = 1200.0f * std::log2(std::clamp(value, 400.0f, 480.0f) / 440.0f);
        basePatch_.masterTune = std::clamp(64.0f + (cents / 50.0f) * 63.0f, 0.0f, 127.0f);
    }
    else if (key == "porta.timeMs" || key == "glide" || key == "slide")
        basePatch_.glideAmount = std::clamp(value / 2000.0f, 0.0f, 1.0f) * 127.0f;
    else if (key == "porta.enabled" || key == "portaSwitch")
        if (value < 0.5f) basePatch_.glideAmount = 0.0f;
    else if (key == "lfo1.rate" || key == "lfoRate")
    {
        const float norm = (value > 1.0f) ? std::clamp((std::log(value / 0.05f) / std::log(800.0f)), 0.0f, 1.0f) : std::clamp(value, 0.0f, 1.0f);
        basePatch_.lfoFreq = norm * 127.0f;
    }
    else if (key == "lfo1.depth")
        basePatch_.lfoAmount = std::clamp(std::fabs(value), 0.0f, 1.0f) * 127.0f;
    else if (key == "p1.level" || key == "level")
        basePatch_.mainVolume = std::clamp(value / 1.5f, 0.0f, 1.0f) * 127.0f;
    else
        return false;

    syncModulatedPatch();
    return true;
}

bool Pro008SoundEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    for (const auto& entry : kParamTable)
    {
        if (key == entry.key)
        {
            outValue = basePatch_.*(entry.member);
            return true;
        }
    }
    if (key == "cutoffHz" || key == "p1.cutoffHz" || key == "tvf.cutoff")
    {
        outValue = 20.0f * std::pow(1000.0f, std::clamp(basePatch_.filterCutoff / 127.0f, 0.0f, 1.0f));
        return true;
    }
    if (key == "resonance" || key == "p1.resonance" || key == "tvf.resonance")
    {
        outValue = std::clamp(basePatch_.filterResonance / 127.0f, 0.0f, 1.0f);
        return true;
    }
    if (key == "p1.level" || key == "level")
    {
        outValue = (basePatch_.mainVolume / 127.0f) * 1.5f;
        return true;
    }
    return false;
}

std::string Pro008SoundEngine::serializeStateJson() const
{
    std::ostringstream os;
    os << "{\"version\":1,\"schemaVersion\":1,\"typeId\":\"pro800_synth\",\"presetName\":\"";
    appendEscaped(os, presetName_.data());
    os << "\",\"params\":{";
    for (std::size_t i = 0; i < kParamTable.size(); ++i)
    {
        if (i > 0) os << ',';
        os << '"' << kParamTable[i].key << "\":" << (basePatch_.*(kParamTable[i].member));
    }
    os << "},\"chordNotes\":[";
    for (std::size_t i = 0; i < basePatch_.chordNotes.size(); ++i)
    {
        if (i > 0) os << ',';
        os << static_cast<int>(basePatch_.chordNotes[i]);
    }
    os << "],\"tunePerNoteCents\":[";
    for (std::size_t i = 0; i < basePatch_.tunePerNoteCents.size(); ++i)
    {
        if (i > 0) os << ',';
        os << basePatch_.tunePerNoteCents[i];
    }
    os << "]}";
    return os.str();
}

bool Pro008SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    abd::synth::json::JsonValue root;
    abd::synth::json::Parser parser(jsonText);
    if (!parser.parse(root) || !root.isObject())
        return false;

    const std::string name = root.getString("presetName", "");
    if (!name.empty())
    {
        updatePresetNameBuffer(name);
        engine_.setCustomPresetName(name);
    }

    const auto* paramsObj = root.find("params");
    const auto& src = (paramsObj && paramsObj->isObject()) ? *paramsObj : root;
    const bool hasLfoDest = src.find("lfoDest") != nullptr;
    for (const auto& [k, v] : src.objVal)
    {
        if (hasLfoDest && k == "lfoOscTarget") continue; // lfoDest is authoritative; legacy mirror must not clobber it.
        if (v.isNumber())
            (void)setParamByKey(k, static_cast<float>(v.numVal));
        else if (v.isBool())
            (void)setParamByKey(k, v.boolVal ? 1.0f : 0.0f);
    }
    if (hasLfoDest) if (const auto* dest = src.find("lfoDest"); dest && dest->isNumber()) (void)setParamByKey("lfoDest", static_cast<float>(dest->numVal));

    const auto* chordArr = root.find("chordNotes");
    if ((!chordArr || !chordArr->isArray()) && paramsObj && paramsObj->isObject())
        chordArr = paramsObj->find("chordNotes");
    if (chordArr && chordArr->isArray())
    {
        basePatch_.chordNotes.fill(255);
        for (std::size_t i = 0; i < basePatch_.chordNotes.size() && i < chordArr->arrVal.size(); ++i)
        {
            const auto& e = chordArr->arrVal[i];
            if (!e.isNumber()) continue;
            const int iv = static_cast<int>(std::lround(e.numVal));
            basePatch_.chordNotes[i] = (iv >= 0 && iv <= 127) ? static_cast<std::uint8_t>(iv) : 255u;
        }
    }

    const auto* tuneArr = root.find("tunePerNoteCents");
    if ((!tuneArr || !tuneArr->isArray()) && paramsObj && paramsObj->isObject())
        tuneArr = paramsObj->find("tunePerNoteCents");
    if (tuneArr && tuneArr->isArray())
    {
        basePatch_.tunePerNoteCents.fill(0.0f);
        for (std::size_t i = 0; i < basePatch_.tunePerNoteCents.size() && i < tuneArr->arrVal.size(); ++i)
        {
            const auto& e = tuneArr->arrVal[i];
            if (e.isNumber()) basePatch_.tunePerNoteCents[i] = static_cast<float>(std::clamp(e.numVal, -100.0, 100.0));
        }
    }

    syncModulatedPatch();
    return true;
}

} // namespace abd::engines
