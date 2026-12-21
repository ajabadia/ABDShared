#include "MikroViusPatch.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius
{

namespace
{

struct ParamKeyEntry
{
    const char* key;
    int index;
    bool isShimmer = false; // only the 8 shimmer entries set it
};

constexpr ParamKeyEntry kParamMap[] = {
    // >>> GENERATED kParamMap: tools/gen_mv_tables.mjs (no editar a mano) >>>
    { "portamento", param::kPortamento },
    { "part_volume", param::kPartVolume },
    { "pan", param::kPan },
    { "osc1_shape", param::kOsc1Shape },
    { "osc1_pw", param::kOsc1Pw },
    { "osc1_wave", param::kOsc1Wave },
    { "osc1_semi", param::kOsc1Semi },
    { "osc1_keyfollow", param::kOsc1Keyfollow },
    { "osc2_shape", param::kOsc2Shape },
    { "osc2_pw", param::kOsc2Pw },
    { "osc2_wave", param::kOsc2Wave },
    { "osc2_semi", param::kOsc2Semi },
    { "osc2_detune", param::kOsc2Detune },
    { "osc2_fm", param::kOsc2Fm },
    { "osc2_sync", param::kOsc2Sync },
    { "osc2_fenv_pitch", param::kOsc2FenvPitch },
    { "osc2_fenv_fm", param::kOsc2FenvFm },
    { "osc2_keyfollow", param::kOsc2Keyfollow },
    { "osc_balance", param::kOscBalance },
    { "sub_vol", param::kSubVol },
    { "sub_shape", param::kSubShape },
    { "osc_vol", param::kOscVol },
    { "noise_vol", param::kNoiseVol },
    { "ring_vol", param::kRingVol },
    { "noise_color", param::kNoiseColor },
    { "cutoff1", param::kCutoff1 },
    { "cutoff2", param::kCutoff2 },
    { "reso1", param::kReso1 },
    { "reso2", param::kReso2 },
    { "fenv1_amt", param::kFenv1Amt },
    { "fenv2_amt", param::kFenv2Amt },
    { "filter_kf1", param::kFilterKf1 },
    { "filter_kf2", param::kFilterKf2 },
    { "filter_balance", param::kFilterBalance },
    { "sat_type", param::kSatType },
    { "filter1_mode", param::kFilter1Mode },
    { "filter2_mode", param::kFilter2Mode },
    { "filter_routing", param::kFilterRouting },
    { "fenv_attack", param::kFiltEnvAttack },
    { "fenv_decay", param::kFiltEnvDecay },
    { "fenv_sustain", param::kFiltEnvSustain },
    { "fenv_slope", param::kFiltEnvSlope },
    { "fenv_release", param::kFiltEnvRelease },
    { "amp_attack", param::kAmpEnvAttack },
    { "amp_decay", param::kAmpEnvDecay },
    { "amp_sustain", param::kAmpEnvSustain },
    { "amp_slope", param::kAmpEnvSlope },
    { "amp_release", param::kAmpEnvRelease },
    { "lfo1_rate", param::kLfo1Rate },
    { "lfo1_shape", param::kLfo1Shape },
    { "lfo1_env_mode", param::kLfo1EnvMode },
    { "lfo1_sym", param::kLfo1Symmetry },
    { "lfo1_keyfollow", param::kLfo1Keyfollow },
    { "lfo1_trig", param::kLfo1Trig },
    { "lfo1_osc1", param::kLfo1Osc1 },
    { "lfo1_osc2", param::kLfo1Osc2 },
    { "lfo1_pw", param::kLfo1Pw },
    { "lfo1_reso", param::kLfo1Reso },
    { "lfo1_fgain", param::kLfo1Fgain },
    { "lfo2_rate", param::kLfo2Rate },
    { "lfo2_shape", param::kLfo2Shape },
    { "lfo2_env_mode", param::kLfo2EnvMode },
    { "lfo2_sym", param::kLfo2Symmetry },
    { "lfo2_trig", param::kLfo2Trig },
    { "lfo2_shape_amt", param::kLfo2ShapeAmt },
    { "lfo2_fm", param::kLfo2Fm },
    { "lfo2_cut1", param::kLfo2Cut1 },
    { "lfo2_cut2", param::kLfo2Cut2 },
    { "lfo2_pan", param::kLfo2Pan },
    { "lfo3_rate", param::kLfo3Rate },
    { "lfo3_shape", param::kLfo3Shape },
    { "lfo3_dest", param::kLfo3Dest },
    { "lfo3_amount", param::kLfo3Amount },
    { "lfo3_fade", param::kLfo3Fade },
    { "patch_volume", param::kPatchVolume },
    { "transpose", param::kTranspose },
    { "key_mode", param::kKeyMode },
    { "bend_up", param::kBendUp },
    { "bend_down", param::kBendDown },
    { "fenv_pol1", param::kFenvPol1 },
    { "fenv_pol2", param::kFenvPol2 },
    { "cutoff_link", param::kCutoffLink },
    { "kf_base_note", param::kKfBaseNote },
    { "fm_mode", param::kFmMode },
    { "init_phase", param::kInitPhase },
    { "vel_osc1_shape", param::kVelOsc1Shape },
    { "vel_osc2_shape", param::kVelOsc2Shape },
    { "vel_pw", param::kVelPw },
    { "vel_fm", param::kVelFm },
    { "vel_reso1", param::kVelReso1 },
    { "vel_reso2", param::kVelReso2 },
    { "vel_amp", param::kVelAmp },
    { "unison", param::kUnison },
    { "unison_detune", param::kUnisonDetune },
    { "unison_spread", param::kUnisonSpread },
    { "unison_lfo_phase", param::kUnisonLfoPhase },
    { "chorus_mix", param::kChorusMix },
    { "chorus_rate", param::kChorusRate },
    { "chorus_depth", param::kChorusDepth },
    { "chorus_delay", param::kChorusDelay },
    { "chorus_feedback", param::kChorusFeedback },
    { "chorus_shape", param::kChorusShape },
    { "fx_mode", param::kDelayReverbMode },
    { "fx_send", param::kDelayReverbSend },
    { "delay_time", param::kDelayTime },
    { "delay_feedback", param::kDelayFeedback },
    { "reverb_decay", param::kDelayRateOrDecay },
    { "reverb_damping", param::kDelayShape }, // legacy name: byte 118 is the delay shape/mode, not reverb damping
    { "delay_color", param::kDelayColor },
    { "delay_clock", param::kDelayClock },
    { "osc3_mode", param::kOsc3Mode },
    { "osc3_vol", param::kOsc3Vol },
    { "osc3_semi", param::kOsc3Semi },
    { "osc3_detune", param::kOsc3Detune },
    { "phaser_mode", param::kPhaserMode },
    { "phaser_mix", param::kPhaserMix },
    { "phaser_rate", param::kPhaserRate },
    { "phaser_depth", param::kPhaserDepth },
    { "phaser_freq", param::kPhaserFreq },
    { "phaser_feedback", param::kPhaserFeedback },
    { "phaser_spread", param::kPhaserSpread },
    { "dist_type", param::kDistType },
    { "dist_intensity", param::kDistIntensity },
    { "eq_low_gain", param::kEqLowGain },
    { "eq_low_freq", param::kEqLowFreq },
    { "eq_mid_gain", param::kEqMidGain },
    { "eq_mid_freq", param::kEqMidFreq },
    { "eq_mid_q", param::kEqMidQ },
    { "eq_high_freq", param::kEqHighFreq },
    { "eq_high_gain", param::kEqHighGain },
    { "arp_mode", param::kArpMode },
    { "arp_pattern", param::kArpPattern },
    { "arp_octaves", param::kArpOctaves },
    { "arp_hold", param::kArpHold },
    { "arp_length", param::kArpNoteLength },
    { "arp_swing", param::kArpSwing },
    { "arp_clock", param::kArpClock },
    { "delay_depth", param::kDelayDepth },
    { "punch", param::kPunch },
    { "analog_boost", param::kAnalogBoostInt },
    { "analog_boost_tune", param::kAnalogBoostTune },
    { "vocoder_mode", param::kVocoderMode },
    { "shimmer_amount", shimmer::kAmount, true },
    { "shimmer_layers", shimmer::kLayers, true },
    { "shimmer_grain", shimmer::kGrain, true },
    { "shimmer_tone", shimmer::kTone, true },
    { "shimmer_mod", shimmer::kModulation, true },
    { "shimmer_width", shimmer::kWidth, true },
    { "shimmer_tail", shimmer::kTail, true },
    { "shimmer_swell", shimmer::kSwell, true },
    // <<< END GENERATED kParamMap <<<
};

inline std::uint8_t clamp7Bit(float v) noexcept
{
    if (!std::isfinite(v)) return 0;
    const int iv = static_cast<int>(std::lround(v));
    return static_cast<std::uint8_t>(std::clamp(iv, 0, 127));
}

bool parseIndexedKey(std::string_view key, std::string_view prefix, int maxExclusive, int& outIndex) noexcept
{
    if (!key.starts_with(prefix)) return false;
    auto suffix = key.substr(prefix.size());
    if (suffix.empty()) return false;
    int val = 0;
    for (char c : suffix)
    {
        if (c < '0' || c > '9') return false;
        val = val * 10 + (c - '0');
    }
    if (val < 0 || val >= maxExclusive) return false;
    outIndex = val;
    return true;
}

} // namespace

void MikroViusPatch::setName(std::string_view name) noexcept
{
    std::array<char, kPatchNameLen> padded {};
    padded.fill(' ');
    const std::size_t n = std::min<std::size_t>(name.size(), kPatchNameLen);
    for (std::size_t i = 0; i < n; ++i)
    {
        const unsigned char ch = static_cast<unsigned char>(name[i]);
        padded[i] = (ch >= 32 && ch <= 126) ? static_cast<char>(ch) : ' ';
    }
    for (int i = 0; i < kPatchNameLen; ++i)
        bytes[static_cast<std::size_t>(param::kNameStart + i)] = static_cast<std::uint8_t>(padded[static_cast<std::size_t>(i)]);
}

std::size_t MikroViusPatch::getNameInto(char* dst, std::size_t maxLen) const noexcept
{
    if (dst == nullptr || maxLen == 0) return 0;
    std::size_t len = 0;
    const std::size_t cap = maxLen - 1;
    for (int i = 0; i < kPatchNameLen && len < cap; ++i)
    {
        const std::uint8_t b = bytes[static_cast<std::size_t>(param::kNameStart + i)];
        if (b == 0) break;
        if (b >= 32 && b <= 126) dst[len++] = static_cast<char>(b);
    }
    while (len > 0 && dst[len - 1] == ' ') --len;
    if (len == 0)
    {
        constexpr std::string_view kFallback = "Init Saw";
        len = std::min(cap, kFallback.size());
        for (std::size_t i = 0; i < len; ++i) dst[i] = kFallback[i];
    }
    dst[len] = '\0';
    return len;
}

std::string MikroViusPatch::getName() const
{
    char buf[kPatchNameLen + 1] {};
    const std::size_t len = getNameInto(buf, sizeof(buf));
    return std::string(buf, len);
}

bool setParamByKey(MikroViusPatch& patch, std::string_view key, float value) noexcept
{
    int idx = 0;
    if (parseIndexedKey(key, "byte_", kPatchSize, idx))
    {
        patch.bytes[static_cast<std::size_t>(idx)] = clamp7Bit(value);
        return true;
    }
    if (parseIndexedKey(key, "shim_", kShimmerSize, idx))
    {
        patch.shim[static_cast<std::size_t>(idx)] = clamp7Bit(value);
        return true;
    }
    for (const auto& entry : kParamMap)
    {
        if (key == entry.key)
        {
            const std::uint8_t clamped = clamp7Bit(value);
            if (entry.isShimmer) patch.shim[static_cast<std::size_t>(entry.index)] = clamped;
            else patch.bytes[static_cast<std::size_t>(entry.index)] = clamped;
            return true;
        }
    }
    return false;
}

bool getParamByKey(const MikroViusPatch& patch, std::string_view key, float& outValue) noexcept
{
    int idx = 0;
    if (parseIndexedKey(key, "byte_", kPatchSize, idx))
    {
        outValue = static_cast<float>(patch.bytes[static_cast<std::size_t>(idx)]);
        return true;
    }
    if (parseIndexedKey(key, "shim_", kShimmerSize, idx))
    {
        outValue = static_cast<float>(patch.shim[static_cast<std::size_t>(idx)]);
        return true;
    }
    for (const auto& entry : kParamMap)
    {
        if (key == entry.key)
        {
            outValue = static_cast<float>(entry.isShimmer
                ? patch.shim[static_cast<std::size_t>(entry.index)]
                : patch.bytes[static_cast<std::size_t>(entry.index)]);
            return true;
        }
    }
    return false;
}

} // namespace abd::mikrovius
