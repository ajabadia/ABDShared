// AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.
// Source schema: ABDRSYS1M
#pragma once

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace ABDRSYS1M { namespace Registry {

struct ParamSpec {
    std::uint32_t index;
    const char* id;
    const char* name;
    const char* group;
    float minValue;
    float maxValue;
    float defaultValue;
    int cc;
    int sysexOffset;
    std::uint8_t valueType;
    bool isDiscrete;
};

struct ParamLawEntry {
    float wireMin;
    float wireMax;
    float wireZeroCenter;
    float hostMin;
    float hostMax;
    float hostDefault;
    float domainMin;
    float domainMax;
    float curveP0;
    float curveP1;
    std::int32_t byteOffset;
    std::uint8_t bitShift;
    std::uint8_t bitMask;
    std::uint8_t curveType;
    bool hasWireZeroCenter;
};

inline constexpr std::size_t kParameterCount = 71;

inline constexpr std::array<ParamSpec, kParameterCount> kParameters {{
    { 0u, "osc1_wave", "OSC 1 Wave", "Oscillator 1", 0.0f, 5.0f, 0.0f, 46, 0, 2u, true },
    { 1u, "osc1_variant", "OSC 1 Bank Variant", "Oscillator 1", 0.0f, 1.0f, 0.0f, 105, 1, 3u, true },
    { 2u, "osc1_range", "OSC 1 Range", "Oscillator 1", 0.0f, 5.0f, 3.0f, 47, 2, 2u, true },
    { 3u, "osc1_color", "OSC 1 Color", "Oscillator 1", 0.0f, 100.0f, 0.0f, 50, 3, 0u, false },
    { 4u, "osc1_cross_mod", "OSC 1 Cross Mod", "Oscillator 1", 0.0f, 100.0f, 0.0f, 52, 4, 0u, false },
    { 5u, "osc1_color_mod", "OSC 1 Color Mod Source", "Oscillator 1", 0.0f, 5.0f, 0.0f, 60, 5, 2u, true },
    { 6u, "osc2_wave", "OSC 2 Wave", "Oscillator 2", 0.0f, 5.0f, 0.0f, 61, 6, 2u, true },
    { 7u, "osc2_variant", "OSC 2 Bank Variant", "Oscillator 2", 0.0f, 1.0f, 0.0f, 106, 7, 3u, true },
    { 8u, "osc2_range", "OSC 2 Range", "Oscillator 2", 0.0f, 5.0f, 3.0f, 62, 8, 2u, true },
    { 9u, "osc2_color", "OSC 2 Color", "Oscillator 2", 0.0f, 100.0f, 0.0f, 55, 9, 0u, false },
    { 10u, "osc2_fine", "OSC 2 Fine Tune", "Oscillator 2", -100.0f, 100.0f, 0.0f, 56, 10, 4u, false },
    { 11u, "osc2_color_mod", "OSC 2 Color Mod Source", "Oscillator 2", 0.0f, 5.0f, 0.0f, 63, 11, 2u, true },
    { 12u, "osc2_ring", "OSC 2 Ring Mod", "Oscillator 2", 0.0f, 1.0f, 0.0f, 111, 12, 3u, true },
    { 13u, "osc2_sync", "OSC 2 Hard Sync", "Oscillator 2", 0.0f, 1.0f, 0.0f, 112, 13, 3u, true },
    { 14u, "osc2_coarse", "OSC 2 Coarse Tune", "Oscillator 2", -24.0f, 24.0f, 0.0f, -1, -1, 1u, true },
    { 15u, "mix_osc1", "Mixer OSC 1 Level", "Mixer", 0.0f, 100.0f, 66.1f, 16, 14, 0u, false },
    { 16u, "mix_osc2", "Mixer OSC 2 Level", "Mixer", 0.0f, 100.0f, 0.0f, 17, 15, 0u, false },
    { 17u, "mix_sub", "Mixer Sub Osc Level", "Mixer", 0.0f, 100.0f, 0.0f, 18, 16, 0u, false },
    { 18u, "mix_noise", "Mixer Noise Level", "Mixer", 0.0f, 100.0f, 0.0f, 19, 17, 0u, false },
    { 19u, "sub_type", "Sub Osc Type", "Mixer", 0.0f, 1.0f, 0.0f, 113, 18, 3u, true },
    { 20u, "noise_type", "Noise Type", "Mixer", 0.0f, 1.0f, 1.0f, 114, 19, 3u, true },
    { 21u, "lpf_cutoff", "LPF Cutoff", "Filter", 21.45f, 21000.0f, 21000.0f, 3, 20, 0u, false },
    { 22u, "lpf_res", "LPF Resonance", "Filter", 0.0f, 100.0f, 0.0f, 9, 21, 0u, false },
    { 23u, "hpf_cutoff", "HPF Cutoff", "Filter", 10.0f, 8600.0f, 10.0f, 79, 22, 0u, false },
    { 24u, "lpf_type", "LPF Slope", "Filter", 0.0f, 1.0f, 0.0f, 115, 23, 3u, true },
    { 25u, "filter_env_depth", "Filter Env Depth", "Filter", -100.0f, 100.0f, 0.0f, 81, 24, 4u, false },
    { 26u, "filter_key_follow", "Filter Key Follow", "Filter", -100.0f, 100.0f, 0.0f, 82, 25, 4u, false },
    { 27u, "filter_attack", "Filter Attack", "Envelopes", 0.0005f, 5.0f, 0.0005f, 83, 26, 0u, false },
    { 28u, "filter_decay", "Filter Decay", "Envelopes", 0.005f, 5.0f, 0.75f, 84, 27, 0u, false },
    { 29u, "filter_sustain", "Filter Sustain", "Envelopes", 0.0f, 100.0f, 100.0f, 85, 28, 0u, false },
    { 30u, "filter_release", "Filter Release", "Envelopes", 0.015f, 5.0f, 0.19f, 86, 29, 0u, false },
    { 31u, "pitch_env_depth", "Pitch Env Depth", "Envelopes", -24.0f, 24.0f, 0.0f, 22, 30, 4u, false },
    { 32u, "pitch_env_attack", "Pitch Env Attack", "Envelopes", 0.0005f, 5.0f, 0.0005f, 23, 31, 0u, false },
    { 33u, "pitch_env_decay", "Pitch Env Decay", "Envelopes", 0.005f, 5.0f, 0.75f, 24, 32, 0u, false },
    { 34u, "amp_attack", "Amp Attack", "Envelopes", 0.0005f, 5.0f, 0.0005f, 89, 33, 0u, false },
    { 35u, "amp_decay", "Amp Decay", "Envelopes", 0.005f, 5.0f, 0.75f, 90, 34, 0u, false },
    { 36u, "amp_sustain", "Amp Sustain", "Envelopes", 0.0f, 100.0f, 100.0f, 96, 35, 0u, false },
    { 37u, "amp_release", "Amp Release", "Envelopes", 0.015f, 5.0f, 0.19f, 97, 36, 0u, false },
    { 38u, "lfo_wave", "LFO Wave", "LFO", 0.0f, 5.0f, 0.0f, 35, 37, 2u, true },
    { 39u, "lfo_rate", "LFO Rate", "LFO", 0.05f, 196.0f, 2.0f, 29, 38, 0u, false },
    { 40u, "lfo_fade_time", "LFO Fade Time", "LFO", 0.0f, 5.0f, 0.0f, 27, 39, 0u, false },
    { 41u, "lfo_pitch_depth", "LFO Pitch Depth", "LFO", -100.0f, 100.0f, 0.0f, 26, 40, 4u, false },
    { 42u, "lfo_filter_depth", "LFO Filter Depth", "LFO", -100.0f, 100.0f, 0.0f, 28, 41, 4u, false },
    { 43u, "lfo_amp_depth", "LFO Amp Depth", "LFO", -100.0f, 100.0f, 0.0f, 30, 42, 4u, false },
    { 44u, "lfo_key_trig", "LFO Key Trig", "LFO", 0.0f, 1.0f, 0.0f, 117, 43, 3u, true },
    { 45u, "amp_tone", "Amp Tone", "Amp & Effects", -100.0f, 100.0f, 0.0f, 69, 44, 4u, false },
    { 46u, "amp_crusher", "Amp Crusher", "Amp & Effects", 0.0f, 100.0f, 0.0f, 12, 45, 0u, false },
    { 47u, "delay_level", "Delay Level", "Amp & Effects", 0.0f, 100.0f, 0.0f, 94, 46, 0u, false },
    { 48u, "delay_time", "Delay Time", "Amp & Effects", 15.0f, 800.0f, 214.0f, 13, 47, 0u, false },
    { 49u, "reverb_level", "Reverb Level", "Amp & Effects", 0.0f, 100.0f, 0.0f, 91, 48, 0u, false },
    { 50u, "patch_level_db", "Patch Level", "Amp & Effects", -19.8f, 4.8f, 0.0f, -1, -1, 0u, false },
    { 51u, "delay_type", "Delay Type", "Amp & Effects", 0.0f, 2.0f, 2.0f, -1, -1, 2u, true },
    { 52u, "delay_lpf", "Delay LPF", "Amp & Effects", 400.0f, 3000.0f, 2200.0f, -1, -1, 0u, false },
    { 53u, "reverb_type", "Reverb Type", "Amp & Effects", 0.0f, 4.0f, 2.0f, -1, -1, 2u, true },
    { 54u, "reverb_predelay", "Reverb Pre-Delay", "Amp & Effects", 0.0f, 100.0f, 12.0f, -1, -1, 0u, false },
    { 55u, "master_volume", "Master Volume", "Performance", 0.0f, 100.0f, 78.7f, 7, 49, 0u, false },
    { 56u, "master_pan", "Master Pan", "Performance", -100.0f, 100.0f, 0.0f, 10, 50, 4u, false },
    { 57u, "portamento", "Portamento Time", "Performance", 0.0f, 1.15f, 0.0f, 5, 51, 0u, false },
    { 58u, "legato", "Legato", "Performance", 0.0f, 1.0f, 0.0f, 116, 52, 3u, true },
    { 59u, "tempo_sync", "Tempo Sync", "Performance", 0.0f, 1.0f, 0.0f, 118, 53, 3u, true },
    { 60u, "voice_mode", "Voice Mode", "Performance", 0.0f, 2.0f, 0.0f, 119, 54, 2u, true },
    { 61u, "bend_range", "Pitch Bend Range", "Performance", 0.0f, 24.0f, 2.0f, -1, -1, 1u, true },
    { 62u, "mod_assign", "Mod Wheel Assign", "Performance", 0.0f, 6.0f, 0.0f, -1, -1, 2u, true },
    { 63u, "transpose_st", "Transpose", "Performance", -24.0f, 24.0f, 0.0f, -1, -1, 1u, true },
    { 64u, "jack_osc1_sync_in", "Jack: OSC 1 Sync In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 65u, "jack_ring_in", "Jack: Ring Mod In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 66u, "jack_ext_in", "Jack: External Audio In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 67u, "jack_filter_lfo_in", "Jack: Filter LFO In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 68u, "jack_filter_env_in", "Jack: Filter Env In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 69u, "jack_amp_env_in", "Jack: Amp Env In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true },
    { 70u, "jack_lfo_sync_in", "Jack: LFO Sync In", "Patchbay", 0.0f, 8.0f, 0.0f, -1, -1, 2u, true }
}};

inline constexpr std::array<ParamLawEntry, kParameterCount> kParamLaws {{
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 3.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 3.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { -24.0f, 24.0f, 0.0f, -24.0f, 24.0f, 0.0f, -24.0f, 24.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 66.1f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 21.4375f, 21000.0f, 0.0f, 21.45f, 21000.0f, 21000.0f, 21.4375f, 21000.0f, 1.0f, 1.0f, -1, 0u, 0u, 5u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 10.0f, 8600.0f, 0.0f, 10.0f, 8600.0f, 10.0f, 10.0f, 8600.0f, 10.0f, 6.756932f, -1, 0u, 0u, 1u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0005f, 4.45f, 0.0f, 0.0005f, 5.0f, 0.0005f, 0.0005f, 4.45f, 1.0f, 1.75f, -1, 0u, 0u, 2u, false },
    { 0.005f, 2.205f, 0.0f, 0.005f, 5.0f, 0.75f, 0.005f, 2.205f, 1.0f, 1.55f, -1, 0u, 0u, 2u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 100.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.015f, 2.265f, 0.0f, 0.015f, 5.0f, 0.19f, 0.015f, 2.265f, 1.0f, 1.35f, -1, 0u, 0u, 2u, false },
    { 0.0f, 127.0f, 64.0f, -24.0f, 24.0f, 0.0f, -24.0f, 24.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0005f, 4.45f, 0.0f, 0.0005f, 5.0f, 0.0005f, 0.0005f, 4.45f, 1.0f, 1.75f, -1, 0u, 0u, 2u, false },
    { 0.005f, 2.205f, 0.0f, 0.005f, 5.0f, 0.75f, 0.005f, 2.205f, 1.0f, 1.55f, -1, 0u, 0u, 2u, false },
    { 0.0005f, 4.45f, 0.0f, 0.0005f, 5.0f, 0.0005f, 0.0005f, 4.45f, 1.0f, 1.75f, -1, 0u, 0u, 2u, false },
    { 0.005f, 2.205f, 0.0f, 0.005f, 5.0f, 0.75f, 0.005f, 2.205f, 1.0f, 1.55f, -1, 0u, 0u, 2u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 100.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.015f, 2.265f, 0.0f, 0.015f, 5.0f, 0.19f, 0.015f, 2.265f, 1.0f, 1.35f, -1, 0u, 0u, 2u, false },
    { 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 5.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0498046875f, 195.9970703125f, 0.0f, 0.05f, 196.0f, 2.0f, 0.0498046875f, 195.9970703125f, 1.0f, 1.0f, -1, 0u, 0u, 5u, false },
    { 0.0f, 3.52f, 0.0f, 0.0f, 5.0f, 0.0f, 0.0f, 3.52f, 1.0f, 2.0f, -1, 0u, 0u, 2u, false },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 15.0f, 800.0f, 0.0f, 15.0f, 800.0f, 214.0f, 15.0f, 800.0f, 1.0f, 2.0f, -1, 0u, 0u, 2u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { -19.8f, 4.8f, 0.0f, -19.8f, 4.8f, 0.0f, -19.8f, 4.8f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 2.0f, 0.0f, 0.0f, 2.0f, 2.0f, 0.0f, 2.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 400.0f, 3000.0f, 0.0f, 400.0f, 3000.0f, 2200.0f, 400.0f, 3000.0f, 400.0f, 2.014903f, -1, 0u, 0u, 1u, false },
    { 0.0f, 4.0f, 0.0f, 0.0f, 4.0f, 2.0f, 0.0f, 4.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 100.0f, 0.0f, 0.0f, 100.0f, 12.0f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 0.0f, 0.0f, 100.0f, 78.7f, 0.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 127.0f, 64.0f, -100.0f, 100.0f, 0.0f, -100.0f, 100.0f, 1.0f, 1.0f, -1, 0u, 0u, 3u, true },
    { 0.0f, 1.15f, 0.0f, 0.0f, 1.15f, 0.0f, 0.0f, 1.15f, 1.0f, 2.0f, -1, 0u, 0u, 2u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 0.0f, 0.0f, 1.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 2.0f, 0.0f, 0.0f, 2.0f, 0.0f, 0.0f, 2.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 24.0f, 0.0f, 0.0f, 24.0f, 2.0f, 0.0f, 24.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 6.0f, 0.0f, 0.0f, 6.0f, 0.0f, 0.0f, 6.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { -24.0f, 24.0f, 0.0f, -24.0f, 24.0f, 0.0f, -24.0f, 24.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false },
    { 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 0.0f, 0.0f, 8.0f, 1.0f, 1.0f, -1, 0u, 0u, 0u, false }
}};

inline constexpr std::array<std::uint32_t, kParameterCount> kStableClapIds {{
    1541172185u, 1408564665u, 756860301u, 415534895u, 1695856347u, 191586900u, 584254086u, 1108673504u, 1850733764u, 1759094782u, 1558349383u, 571074865u, 424476945u, 1098908104u, 864576574u, 1022548780u, 1072881637u, 2142437864u, 2060239652u, 967220670u, 1694675434u, 206002771u, 1305961520u, 816138687u, 1836715662u, 163202221u, 1159970725u, 1879252772u, 1102263806u, 1895657329u, 740239797u, 785034863u, 893937314u, 1023717756u, 1536813950u, 1170421712u, 313680291u, 2031453875u, 2047497444u, 2124274039u, 371032149u, 1059290067u, 906948877u, 567387899u, 875651423u, 2062171338u, 1657297930u, 620782493u, 1923281572u, 476331596u, 1031627643u, 1679023885u, 1904941061u, 609806862u, 35325174u, 999969174u, 1240722827u, 356576646u, 788622007u, 21762618u, 1368262393u, 1461921124u, 1506958773u, 1245648042u, 712727713u, 1523740965u, 784376812u, 1166720197u, 553124961u, 1694701871u, 632176858u
}};

struct ParamAliasEntry { const char* alias; std::uint32_t targetIndex; };
inline constexpr std::size_t kParamAliasCount = 0;
[[nodiscard]] inline std::int32_t resolveAliasIndex(std::string_view) noexcept { return -1; }

[[nodiscard]] inline const ParamSpec* findParameterById(std::string_view id) noexcept {
    for (const auto& entry : kParameters) {
        if (entry.id != nullptr && id == entry.id) return &entry;
    }
    return nullptr;
}

} } // namespace ABDRSYS1M::Registry
