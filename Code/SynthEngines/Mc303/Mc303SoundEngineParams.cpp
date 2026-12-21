#include "Mc303SoundEngine.h"
#include "SynthCore/SemanticRoleHash.h"

#include <algorithm>
#include <array>
#include <cmath>

namespace abd::synth::mc303
{
namespace
{
using abd::engines::EngineControlInputDescriptor;
using abd::synth::hashSemanticRole;

const std::array<EngineControlInputDescriptor, 11> kControlDescriptors {{
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::CutoffOffset),   "cutoff_offset",    "TVF Cutoff",    hashSemanticRole("FilterCutoff"),      -4.0f,  4.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::ResonanceOffset),"resonance_offset", "TVF Resonance", hashSemanticRole("FilterResonance"),   -0.5f,  0.5f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::FilterEnvDepth), "filter_env_depth", "TVF Env Depth", hashSemanticRole("FilterEnvDepth"),    -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::AmpEnvAttack),   "amp_attack",       "TVA Attack",    hashSemanticRole("AmpEnvAttack"),      -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::AmpEnvDecay),    "amp_decay",        "TVA Decay",     hashSemanticRole("AmpEnvDecay"),       -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::AmpEnvRelease),  "amp_release",      "TVA Release",   hashSemanticRole("AmpEnvRelease"),     -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::LfoRate),        "lfo_rate",         "Vibrato Rate",  hashSemanticRole("Lfo1Rate"),          -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::LfoDepth),       "lfo_depth",        "Vibrato Depth", hashSemanticRole("Lfo1Depth"),         -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::PitchOffset),    "pitch_offset",     "Pitch Offset",  hashSemanticRole("OscCoarseTune"),     -24.0f, 24.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::LevelOffset),    "level_offset",     "Part Level",    hashSemanticRole("PartVolume"),        -1.0f,  1.0f, 1.0f },
    { static_cast<abd::synth::ModDestinationId>(ControlInputId::PanOffset),      "pan_offset",       "Part Pan",      hashSemanticRole("PartPan"),           -1.0f,  1.0f, 1.0f },
}};

[[nodiscard]] bool accessPartialField(Mc303PartialParams& pp, std::string_view field, float& val, bool write) noexcept
{
    if (field == "on")            { if (write) pp.enabled = val >= 0.5f; else val = pp.enabled ? 1.0f : 0.0f; return true; }
    if (field == "wave")          { if (write) { const auto nw = static_cast<std::uint16_t>(std::clamp(static_cast<int>(std::lround(val)), 0, 140)); if (nw != pp.waveIndex) pp.splitCount = 0u; pp.waveIndex = nw; pp.vaWaveform = static_cast<std::uint8_t>(pp.waveIndex % 6u); } else val = static_cast<float>(pp.waveIndex); return true; }
    if (field == "coarse")        { if (write) pp.coarseSt = static_cast<std::int8_t>(std::clamp(static_cast<int>(std::lround(val)), -48, 48)); else val = static_cast<float>(pp.coarseSt); return true; }
    if (field == "level")         { if (write) pp.level = std::clamp(val, 0.0f, 1.0f); else val = pp.level; return true; }
    if (field == "fine")          { if (write) pp.fineCents = std::clamp(val, -100.0f, 100.0f); else val = pp.fineCents; return true; }
    if (field == "pan")           { if (write) pp.pan = std::clamp(val, -1.0f, 1.0f); else val = pp.pan; return true; }
    if (field == "velLo")         { if (write) pp.velLo = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(val)), 1, 127)); else val = static_cast<float>(pp.velLo); return true; }
    if (field == "velHi")         { if (write) pp.velHi = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(val)), 1, 127)); else val = static_cast<float>(pp.velHi); return true; }
    if (field == "pitchEnvDepth") { if (write) pp.pitchEnvDepthSt = std::clamp(val, -12.0f, 12.0f); else val = pp.pitchEnvDepthSt; return true; }
    if (field == "pitchAttack")   { if (write) pp.pitchAttackMs = std::clamp(val, 0.5f, 5000.0f); else val = pp.pitchAttackMs; return true; }
    if (field == "pitchDecay")    { if (write) pp.pitchDecayMs = std::clamp(val, 1.0f, 10000.0f); else val = pp.pitchDecayMs; return true; }
    return false;
}

[[nodiscard]] bool accessDrumField(Mc303DrumPadParams& pad, std::string_view field, float& val, bool write) noexcept
{
    if (field == "pitch" || field == "padPitch")        { if (write) pad.coarseSt = static_cast<std::int8_t>(std::clamp(static_cast<int>(std::lround(val)), -64, 63)); else val = static_cast<float>(pad.coarseSt); return true; }
    if (field == "level" || field == "padLevel")        { if (write) pad.level = std::clamp(val, 0.0f, 1.0f); else val = pad.level; return true; }
    if (field == "pan" || field == "padPan")            { if (write) pad.pan = std::clamp(val, -1.0f, 1.0f); else val = pad.pan; return true; }
    if (field == "reverb" || field == "padReverb")      { if (write) pad.reverbSend = std::clamp(val, 0.0f, 1.0f); else val = pad.reverbSend; return true; }
    if (field == "chorus" || field == "padChorus")      { if (write) pad.chorusSend = std::clamp(val, 0.0f, 1.0f); else val = pad.chorusSend; return true; }
    if (field == "muteGroup" || field == "padMuteGroup"){ if (write) pad.muteGroup = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(val)), 0, 4)); else val = static_cast<float>(pad.muteGroup); return true; }
    if (field == "wave" || field == "padWave")          { if (write) pad.waveIndex = static_cast<std::uint16_t>(std::clamp(static_cast<int>(std::lround(val)), 0, 297)); else val = static_cast<float>(pad.waveIndex); return true; }
    if (field == "trigger" || field == "padTrigger")    { if (write) pad.triggerMode = static_cast<std::uint8_t>(val >= 0.5f ? 1 : 0); else val = static_cast<float>(pad.triggerMode); return true; }
    if (field == "cutoff" || field == "padCutoff")      { if (write) pad.cutoffHz = std::clamp(val, 20.0f, 20000.0f); else val = pad.cutoffHz; return true; }
    if (field == "resonance" || field == "padResonance"){ if (write) pad.resonance = std::clamp(val, 0.0f, 0.98f); else val = pad.resonance; return true; }
    if (field == "attack" || field == "padAttack")      { if (write) pad.attackMs = std::clamp(val, 0.0f, 100.0f); else val = pad.attackMs; return true; }
    if (field == "decay" || field == "padDecay")        { if (write) pad.decayMs = std::clamp(val, 10.0f, 4000.0f); else val = pad.decayMs; return true; }
    return false;
}

[[nodiscard]] bool accessStateParam(Mc303PatchState& s, std::string_view k, float& v, bool w) noexcept
{
    if (k.rfind("p1.", 0) == 0) return accessPartialField(s.partials[0], k.substr(3), v, w);
    if (k.rfind("p2.", 0) == 0) return accessPartialField(s.partials[1], k.substr(3), v, w);
    if (k.rfind("drum.", 0) == 0)
    {
        const auto rest = k.substr(5);
        const auto dot = rest.find('.');
        if (dot != std::string_view::npos)
        {
            int note = 0;
            for (char c : rest.substr(0, dot)) { if (c < '0' || c > '9') return false; note = note * 10 + (c - '0'); }
            return (note >= 0 && note <= 127) && accessDrumField(s.drumPads[static_cast<std::size_t>(note)], rest.substr(dot + 1), v, w);
        }
        if (rest == "selectedNote") { if (w) s.selectedDrumNote = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(v)), 0, 127)); else v = static_cast<float>(s.selectedDrumNote); return true; }
        return accessDrumField(s.drumPads[s.selectedDrumNote], rest, v, w);
    }
    auto fl = [&](float& f, float lo, float hi) { if (w) f = std::clamp(v, lo, hi); else v = f; return true; };
    auto bo = [&](bool& b) { if (w) b = v >= 0.5f; else v = b ? 1.0f : 0.0f; return true; };
    auto u8 = [&](std::uint8_t& u, int lo, int hi) { if (w) u = static_cast<std::uint8_t>(std::clamp(static_cast<int>(std::lround(v)), lo, hi)); else v = static_cast<float>(u); return true; };
    auto i32 = [&](int& i, int lo, int hi) { if (w) i = std::clamp(static_cast<int>(std::lround(v)), lo, hi); else v = static_cast<float>(i); return true; };
    if (k == "part.balance")       return fl(s.partBalance, -1.0f, 1.0f);
    if (k == "tvf.cutoff")         return fl(s.tvfCutoffHz, 20.0f, 20000.0f);
    if (k == "tvf.resonance")      return fl(s.tvfResonance, 0.0f, 0.98f);
    if (k == "tvf.envDepth")       return fl(s.tvfEnvDepth, -1.0f, 1.0f);
    if (k == "tvf.p1CutoffOffset") return fl(s.partials[0].cutoffOffsetSt, -48.0f, 48.0f);
    if (k == "tvf.p2CutoffOffset") return fl(s.partials[1].cutoffOffsetSt, -48.0f, 48.0f);
    if (k == "tvf.keyfollow")      return fl(s.tvfKeyfollow, -1.0f, 2.0f);
    if (k == "tvf.velSens")        return fl(s.tvfVelSens, -1.0f, 1.0f);
    if (k == "tvf.attack")         return fl(s.tvfEnv.t1Ms, 0.5f, 10000.0f);
    if (k == "tvf.decay")          return fl(s.tvfEnv.t3Ms, 1.0f, 15000.0f);
    if (k == "tvf.sustain")        return fl(s.tvfEnv.l3, 0.0f, 1.0f);
    if (k == "tvf.release")        return fl(s.tvfEnv.t4Ms, 1.0f, 20000.0f);
    if (k == "tva.attack" || k == "tva.t1") return fl(s.tvaEnv.t1Ms, 0.5f, 10000.0f);
    if (k == "tva.decay"  || k == "tva.t3") return fl(s.tvaEnv.t3Ms, 1.0f, 15000.0f);
    if (k == "tva.sustain"|| k == "tva.l3") return fl(s.tvaEnv.l3, 0.0f, 1.0f);
    if (k == "tva.release"|| k == "tva.t4") return fl(s.tvaEnv.t4Ms, 1.0f, 20000.0f);
    if (k == "tva.t2")             return fl(s.tvaEnv.t2Ms, 1.0f, 15000.0f);
    if (k == "tva.l1")             return fl(s.tvaEnv.l1, 0.0f, 1.0f);
    if (k == "tva.l2")             return fl(s.tvaEnv.l2, 0.0f, 1.0f);
    if (k == "tva.velSens")        return fl(s.tvaVelSens, -1.0f, 1.0f);
    if (k == "tva.panKeyfollow")   return fl(s.tvaPanKeyfollow, -1.0f, 1.0f);
    if (k == "tone.pan")           return fl(s.tonePan, -1.0f, 1.0f);
    if (k == "tone.level")         return fl(s.toneLevel, 0.0f, 1.5f);
    if (k == "lfo.rate")           return fl(s.lfoRateHz, 0.05f, 20.0f);
    if (k == "lfo.depth")          return fl(s.lfoDepth, 0.0f, 1.0f);
    if (k == "lfo.delay")          return fl(s.lfoDelayMs, 0.0f, 5000.0f);
    if (k == "lfo.waveform")       return u8(s.lfoWaveform, 0, 4);
    if (k == "lfo.bpmSync")        return bo(s.lfoBpmSync);
    if (k == "lfo.toTvf")          return fl(s.lfoToTvf, -1.0f, 1.0f);
    if (k == "lfo.toTva")          return fl(s.lfoToTva, -1.0f, 1.0f);
    if (k == "voice.mono")         return bo(s.voiceMono);
    if (k == "voice.portaOn")      return bo(s.voicePortaOn);
    if (k == "voice.portaTime")    return fl(s.voicePortaTimeMs, 0.0f, 5000.0f);
    if (k == "voice.legato")       return bo(s.voiceLegato);
    if (k == "voice.bendRange")    return i32(s.voiceBendRange, 0, 24);
    if (k == "voice.octaveShift")  return i32(s.voiceOctaveShift, -3, 3);
    if (k == "fx.reverbSend")      return fl(s.fxReverbSend, 0.0f, 1.0f);
    if (k == "fx.chorusSend")      return fl(s.fxChorusSend, 0.0f, 1.0f);
    if (k == "fx.delaySend")       return fl(s.fxDelaySend, 0.0f, 1.0f);
    if (k == "fx.reverbMacro")     return u8(s.fxReverbMacro, 0, 7);
    if (k == "fx.reverbTime")      return fl(s.fxReverbTime, 0.0f, 1.0f);
    if (k == "fx.chorusMacro")     return u8(s.fxChorusMacro, 0, 7);
    if (k == "fx.chorusRate")      return fl(s.fxChorusRate, 0.0f, 1.0f);
    if (k == "fx.chorusDepth")     return fl(s.fxChorusDepth, 0.0f, 1.0f);
    if (k == "fx.chorusFeedback")  return fl(s.fxChorusFeedback, 0.0f, 1.0f);
    if (k == "fx.delayMacro")      return u8(s.fxDelayMacro, 0, 9);
    if (k == "fx.delayTime")       return fl(s.fxDelayTimeMs, 0.1f, 1000.0f);
    if (k == "fx.delayFeedback")   return fl(s.fxDelayFeedback, 0.0f, 1.0f);
    if (k == "fx.bypassInternal")  return bo(s.fxBypassInternal);
    if (k == "mode.drum")          return bo(s.drumMode);
    return false;
}
} // namespace

const EngineControlInputDescriptor* Mc303SoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = kControlDescriptors.size();
    return kControlDescriptors.data();
}

void Mc303SoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr) { clearControlInputs(); return; }
    const std::size_t n = std::min(arraySize, modInputs_.size());
    for (std::size_t i = 0; i < n; ++i)
        modInputs_[i] = std::isfinite(valuesByDestId[i]) ? valuesByDestId[i] : 0.0f;
}

void Mc303SoundEngine::clearControlInputs() noexcept { modInputs_.fill(0.0f); }
bool Mc303SoundEngine::setParamByKey(std::string_view key, float v) noexcept { return std::isfinite(v) && accessStateParam(state_, key, v, true); }
bool Mc303SoundEngine::getParamByKey(std::string_view key, float& out) const noexcept { return accessStateParam(const_cast<Mc303PatchState&>(state_), key, out, false); }

void Mc303SoundEngine::applyNrpnMessage(const abd::synth::NrpnMessage& msg) noexcept
{
    const int msb = (msg.param >> 7) & 0x7F, lsb = msg.param & 0x7F;
    const float v01 = static_cast<float>(std::clamp<int>(msg.value7, 0, 127)) / 127.0f;
    const float vNrpn01 = static_cast<float>(std::clamp<int>(msg.value7, 14, 114) - 14) / 100.0f;
    if (msb == 1)
    {
        if (lsb == 8)        state_.lfoRateHz = expMap(vNrpn01, 0.05f, 20.0f);
        else if (lsb == 9)   state_.lfoDepth = vNrpn01;
        else if (lsb == 10)  state_.lfoDelayMs = vNrpn01 * 5000.0f;
        else if (lsb == 32)  state_.tvfCutoffHz = expMap(vNrpn01, 20.0f, 20000.0f);
        else if (lsb == 33)  state_.tvfResonance = vNrpn01 * 0.98f;
        else if (lsb == 99)  state_.tvaEnv.t1Ms = expMap(vNrpn01, 0.5f, 10000.0f);
        else if (lsb == 100) state_.tvaEnv.t3Ms = expMap(vNrpn01, 1.0f, 15000.0f);
        else if (lsb == 102) state_.tvaEnv.t4Ms = expMap(vNrpn01, 1.0f, 20000.0f);
        return;
    }
    if (msb == 24)      state_.drumPads[static_cast<std::size_t>(lsb)].coarseSt = static_cast<std::int8_t>(std::clamp(static_cast<int>(msg.value7) - 64, -64, 63));
    else if (msb == 26) state_.drumPads[static_cast<std::size_t>(lsb)].level = v01;
    else if (msb == 28) state_.drumPads[static_cast<std::size_t>(lsb)].pan = std::clamp((static_cast<float>(msg.value7) - 64.0f) / 63.0f, -1.0f, 1.0f);
    else if (msb == 29) state_.drumPads[static_cast<std::size_t>(lsb)].reverbSend = v01;
    else if (msb == 30) state_.drumPads[static_cast<std::size_t>(lsb)].chorusSend = v01;
}

void Mc303SoundEngine::processMidiEvent(const abd::synth::MidiEvent& ev) noexcept
{
    if (ev.isNoteOn())  { noteOn(ev.getNoteNumber(), ev.getFloatVelocity(), 0.0f); return; }
    if (ev.isNoteOff()) { noteOff(ev.getNoteNumber()); return; }
    if (ev.isPitchWheel()) { midiPitchBendSt_ = ((static_cast<float>(ev.getPitchWheelValue()) - 8192.0f) / 8192.0f) * static_cast<float>(state_.voiceBendRange); return; }
    if (ev.size >= 3 && (ev.data[0] & 0xF0u) == 0xA0u)
    {
        polyAftertouch_[static_cast<std::size_t>(ev.data[1] & 0x7Fu)] = static_cast<float>(ev.data[2] & 0x7Fu) / 127.0f;
        return;
    }
    if (ev.size >= 2 && (ev.data[0] & 0xF0u) == 0xD0u)
    {
        channelAftertouch01_ = static_cast<float>(ev.data[1] & 0x7Fu) / 127.0f;
        return;
    }
    if (ev.size >= 2 && (ev.data[0] & 0xF0u) == 0xC0u)
    {
        nrpn_.reset();
        const int pc = static_cast<int>(bankSelectMsb_) * 128 + static_cast<int>(ev.data[1] & 0x7Fu);
        if (!bankIndex_.isValid()) (void)loadVaFallbackPresetNoAlloc(pc % kFactoryVaPresetCount);
        else pendingProgramChange_.store(pc, std::memory_order_release);
        return;
    }
    if (!ev.isController()) return;
    const int cc = ev.getControllerNumber(), val = ev.getControllerValue();
    const float v01 = static_cast<float>(val) / 127.0f;
    if (cc == 99 || cc == 98 || cc == 100 || cc == 101 || cc == 6 || cc == 38)
    {
        nrpnTimeoutSamples_ = 0;
        abd::synth::NrpnMessage msg {};
        if (nrpn_.processCc(ev.getChannel(), cc, val, msg)) applyNrpnMessage(msg);
        return;
    }
    if (cc == 0) bankSelectMsb_ = static_cast<std::uint8_t>(val & 0x7F);
    else if (cc == 32) bankSelectLsb_ = static_cast<std::uint8_t>(val & 0x7F);
    else if (cc == 1) modWheel01_ = v01;
    else if (cc == 5) state_.voicePortaTimeMs = v01 * 5000.0f;
    else if (cc == 7) state_.toneLevel = v01;
    else if (cc == 10) state_.tonePan = std::clamp((static_cast<float>(val) - 64.0f) / 63.0f, -1.0f, 1.0f);
    else if (cc == 11) expression01_ = v01;
    else if (cc == 64) setSustainPedal(val >= 64);
    else if (cc == 65) state_.voicePortaOn = val >= 64;
    else if (cc == 71) state_.tvfResonance = v01 * 0.98f;
    else if (cc == 72) state_.tvaEnv.t4Ms = expMap(v01, 1.0f, 20000.0f);
    else if (cc == 73) state_.tvaEnv.t1Ms = expMap(v01, 0.5f, 10000.0f);
    else if (cc == 74) state_.tvfCutoffHz = expMap(v01, 20.0f, 20000.0f);
    else if (cc == 75) state_.tvaEnv.t3Ms = expMap(v01, 1.0f, 15000.0f);
    else if (cc == 91) state_.fxReverbSend = v01;
    else if (cc == 93) state_.fxChorusSend = v01;
    else if (cc == 94) state_.fxDelaySend = v01;
    else if (cc == 120 || cc == 123) { nrpn_.reset(); allNotesOff(); }
    else if (cc == 121) { nrpn_.reset(); modWheel01_ = 0.0f; midiPitchBendSt_ = 0.0f; channelAftertouch01_ = 0.0f; polyAftertouch_.fill(0.0f); expression01_ = 1.0f; setSustainPedal(false); }
}

bool Mc303SoundEngine::processSysEx(const std::uint8_t* data, std::size_t size) noexcept
{
    if (!data || size < 11u || data[0] != 0xF0u || data[size - 1u] != 0xF7u || data[1] != 0x41u) return false;
    std::size_t cmdIdx = 0u;
    if (data[3] == 0x42u && data[4] == 0x12u && size >= 11u) cmdIdx = 4u;
    else if (size >= 12u && data[3] == 0x00u && data[4] == 0x03u && data[5] == 0x12u) cmdIdx = 5u;
    else return false;
    if (size < cmdIdx + 7u) return false;
    std::uint32_t sum = 0u;
    for (std::size_t i = cmdIdx + 1u; i < size - 2u; ++i) sum += (data[i] & 0x7Fu);
    if (((128u - (sum & 0x7Fu)) & 0x7Fu) != (data[size - 2u] & 0x7Fu)) return false;
    const std::uint8_t a = data[cmdIdx + 1u], b = data[cmdIdx + 2u], c = data[cmdIdx + 3u];
    const std::uint8_t val = data[cmdIdx + 4u] & 0x7Fu;
    if (a == 0x40u && b == 0x01u)
    {
        const float v01 = static_cast<float>(val) / 127.0f;
        if (c == 0x30u)      { state_.fxReverbMacro = static_cast<std::uint8_t>(std::min<int>(val, 7)); return true; }
        if (c == 0x34u)      { state_.fxReverbTime = v01; return true; }
        if (c == 0x38u)      { state_.fxChorusMacro = static_cast<std::uint8_t>(std::min<int>(val, 7)); return true; }
        if (c == 0x50u)      { state_.fxDelayMacro = static_cast<std::uint8_t>(std::min<int>(val, 9)); return true; }
        if (c == 0x53u)      { state_.fxDelayTimeMs = expMap(v01, 0.1f, 1000.0f); return true; }
        if (c == 0x59u)      { state_.fxDelayFeedback = v01; return true; }
    }
    return false;
}

} // namespace abd::synth::mc303
