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
    bool isShimmer;
};

constexpr ParamKeyEntry kParamMap[] = {
    { "portamento", param::kPortamento, false },
    { "part_volume", param::kPartVolume, false },
    { "pan", param::kPan, false },
    { "osc1_shape", param::kOsc1Shape, false },
    { "osc1_pw", param::kOsc1Pw, false },
    { "osc1_wave", param::kOsc1Wave, false },
    { "osc1_semi", param::kOsc1Semi, false },
    { "osc1_keyfollow", param::kOsc1Keyfollow, false },
    { "osc2_shape", param::kOsc2Shape, false },
    { "osc2_pw", param::kOsc2Pw, false },
    { "osc2_wave", param::kOsc2Wave, false },
    { "osc2_semi", param::kOsc2Semi, false },
    { "osc2_detune", param::kOsc2Detune, false },
    { "osc2_fm", param::kOsc2Fm, false },
    { "osc2_sync", param::kOsc2Sync, false },
    { "osc_balance", param::kOscBalance, false },
    { "sub_vol", param::kSubVol, false },
    { "sub_shape", param::kSubShape, false },
    { "osc_vol", param::kOscVol, false },
    { "noise_vol", param::kNoiseVol, false },
    { "ring_vol", param::kRingVol, false },
    { "noise_color", param::kNoiseColor, false },
    { "cutoff1", param::kCutoff1, false },
    { "cutoff", param::kCutoff1, false },
    { "cutoff2", param::kCutoff2, false },
    { "reso1", param::kReso1, false },
    { "resonance", param::kReso1, false },
    { "reso2", param::kReso2, false },
    { "fenv1_amt", param::kFenv1Amt, false },
    { "fenv2_amt", param::kFenv2Amt, false },
    { "filter_kf1", param::kFilterKf1, false },
    { "filter_kf2", param::kFilterKf2, false },
    { "filter_balance", param::kFilterBalance, false },
    { "sat_type", param::kSatType, false },
    { "filter1_mode", param::kFilter1Mode, false },
    { "filter2_mode", param::kFilter2Mode, false },
    { "filter_routing", param::kFilterRouting, false },
    { "fenv_attack", param::kFiltEnvAttack, false },
    { "fenv_decay", param::kFiltEnvDecay, false },
    { "fenv_sustain", param::kFiltEnvSustain, false },
    { "fenv_slope", param::kFiltEnvSlope, false },
    { "fenv_release", param::kFiltEnvRelease, false },
    { "amp_attack", param::kAmpEnvAttack, false },
    { "attack", param::kAmpEnvAttack, false },
    { "amp_decay", param::kAmpEnvDecay, false },
    { "decay", param::kAmpEnvDecay, false },
    { "amp_sustain", param::kAmpEnvSustain, false },
    { "sustain", param::kAmpEnvSustain, false },
    { "amp_slope", param::kAmpEnvSlope, false },
    { "amp_release", param::kAmpEnvRelease, false },
    { "release", param::kAmpEnvRelease, false },
    { "lfo1_rate", param::kLfo1Rate, false },
    { "lfo1_shape", param::kLfo1Shape, false },
    { "lfo1_env_mode", param::kLfo1EnvMode, false },
    { "lfo1_mode", param::kLfo1Mode, false },
    { "lfo1_sym", param::kLfo1Symmetry, false },
    { "lfo2_rate", param::kLfo2Rate, false },
    { "lfo2_shape", param::kLfo2Shape, false },
    { "lfo2_cut1", param::kLfo2Cut1, false },
    { "lfo2_pan", param::kLfo2Pan, false },
    { "lfo3_rate", param::kLfo3Rate, false },
    { "lfo3_shape", param::kLfo3Shape, false },
    { "lfo3_dest", param::kLfo3Dest, false },
    { "lfo3_amount", param::kLfo3Amount, false },
    { "patch_volume", param::kPatchVolume, false },
    { "volume", param::kPatchVolume, false },
    { "transpose", param::kTranspose, false },
    { "key_mode", param::kKeyMode, false },
    { "unison", param::kUnison, false },
    { "unison_detune", param::kUnisonDetune, false },
    { "unison_spread", param::kUnisonSpread, false },
    { "chorus_mix", param::kChorusMix, false },
    { "chorus_rate", param::kChorusRate, false },
    { "chorus_depth", param::kChorusDepth, false },
    { "chorus_delay", param::kChorusDelay, false },
    { "chorus_feedback", param::kChorusFeedback, false },
    { "fx_mode", param::kDelayReverbMode, false },
    { "fx_send", param::kDelayReverbSend, false },
    { "delay_time", param::kDelayTime, false },
    { "delay_feedback", param::kDelayFeedback, false },
    { "reverb_decay", param::kDelayRateOrDecay, false },
    { "reverb_damping", param::kDelayShape, false },
    { "delay_color", param::kDelayColor, false },
    { "delay_clock", param::kDelayClock, false },
    { "osc3_mode", param::kOsc3Mode, false },
    { "osc3_vol", param::kOsc3Vol, false },
    { "osc3_semi", param::kOsc3Semi, false },
    { "osc3_detune", param::kOsc3Detune, false },
    { "phaser_mix", param::kPhaserMix, false },
    { "phaser_rate", param::kPhaserRate, false },
    { "phaser_depth", param::kPhaserDepth, false },
    { "phaser_freq", param::kPhaserFreq, false },
    { "phaser_feedback", param::kPhaserFeedback, false },
    { "dist_type", param::kDistType, false },
    { "dist_intensity", param::kDistIntensity, false },
    { "eq_low_gain", param::kEqLowGain, false },
    { "eq_mid_gain", param::kEqMidGain, false },
    { "eq_high_gain", param::kEqHighGain, false },
    { "arp_mode", param::kArpMode, false },
    { "arp_pattern", param::kArpPattern, false },
    { "arp_octaves", param::kArpOctaves, false },
    { "arp_hold", param::kArpHold, false },
    { "arp_length", param::kArpNoteLength, false },
    { "arp_swing", param::kArpSwing, false },
    { "arp_clock", param::kArpClock, false },
    { "delay_depth", param::kDelayDepth, false },
    { "punch", param::kPunch, false },
    { "analog_boost", param::kAnalogBoostInt, false },
    { "analog_boost_tune", param::kAnalogBoostTune, false },
    { "vocoder_mode", param::kVocoderMode, false },
    { "shimmer_amount", shimmer::kAmount, true },
    { "shimmer_layers", shimmer::kLayers, true },
    { "shimmer_grain", shimmer::kGrain, true },
    { "shimmer_tone", shimmer::kTone, true },
    { "shimmer_mod", shimmer::kModulation, true },
    { "shimmer_width", shimmer::kWidth, true },
    { "shimmer_tail", shimmer::kTail, true },
    { "shimmer_swell", shimmer::kSwell, true },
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

std::string MikroViusPatch::getName() const
{
    std::string out;
    out.reserve(kPatchNameLen);
    for (int i = 0; i < kPatchNameLen; ++i)
    {
        const std::uint8_t b = bytes[static_cast<std::size_t>(param::kNameStart + i)];
        if (b == 0) break;
        if (b >= 32 && b <= 126) out.push_back(static_cast<char>(b));
    }
    while (!out.empty() && out.back() == ' ') out.pop_back();
    return out.empty() ? std::string("Init Saw") : out;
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
