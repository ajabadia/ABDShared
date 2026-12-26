#pragma once
// Sys1mPrmLoader.h — Clean-room parser/serializer for Roland SYSTEM-1m ASCII .PRM files (0..255).
// Pure C++20 header-only (0% JUCE, 0 heap allocations in parse, WASM-safe).

#include "Sys1mCddBridge.h"
#include "Sys1mPatch.h"

#include <algorithm>
#include <array>
#include <charconv>
#include <cmath>
#include <string>
#include <string_view>

namespace abd::sys1m::dsp
{

namespace prm_detail
{
struct PrmKeyMap { const char* prmKey; const char* paramId; int kind; }; // 0=uni,1=bip,2=int,3=bool
inline constexpr std::array<PrmKeyMap, 56> kPrmMap {{
    { "LFO_WAVE", "lfo_wave", 2 }, { "LFO_FADE", "lfo_fade_time", 0 }, { "LFO_RATE", "lfo_rate", 0 },
    { "LFO_PITCH", "lfo_pitch_depth", 1 }, { "LFO_FLT", "lfo_filter_depth", 1 }, { "LFO_AMP", "lfo_amp_depth", 1 },
    { "LFO_TRIG", "lfo_key_trig", 3 },
    { "OSC1_WAVE", "osc1_wave", 2 }, { "OSC1_COLOR", "osc1_color", 0 }, { "OSC1_MOD", "osc1_color_mod", 2 },
    { "OSC1_RANGE", "osc1_range", 2 }, { "OSC1_CRS_MOD", "osc1_cross_mod", 0 }, { "OSC1_EX", "osc1_variant", 3 },
    { "OSC2_WAVE", "osc2_wave", 2 }, { "OSC2_COLOR", "osc2_color", 0 }, { "OSC2_MOD", "osc2_color_mod", 2 },
    { "OSC2_RANGE", "osc2_range", 2 }, { "OSC2_TUNE", "osc2_fine", 1 }, { "OSC2_COARSE", "osc2_coarse", 2 },
    { "OSC2_RING", "osc2_ring", 3 }, { "OSC2_SYNC", "osc2_sync", 3 }, { "OSC2_EX", "osc2_variant", 3 },
    { "MIX_OSC1", "mix_osc1", 0 }, { "MIX_OSC2", "mix_osc2", 0 }, { "MIX_SUB_OSC", "mix_sub", 0 },
    { "MIX_NOISE", "mix_noise", 0 }, { "MIX_OSC_TYPE", "sub_type", 3 }, { "MIX_NOISE_TYPE", "noise_type", 3 },
    { "PIT_ENV", "pitch_env_depth", 1 }, { "PIT_ATK", "pitch_env_attack", 0 }, { "PIT_DCY", "pitch_env_decay", 0 },
    { "FLT_LPF", "lpf_cutoff", 0 }, { "FLT_TYPE", "lpf_type", 3 }, { "FLT_RESO", "lpf_res", 0 },
    { "FLT_HPF", "hpf_cutoff", 0 }, { "FLT_ENV", "filter_env_depth", 1 }, { "FLT_ATK", "filter_attack", 0 },
    { "FLT_DCY", "filter_decay", 0 }, { "FLT_SUS", "filter_sustain", 0 }, { "FLT_REL", "filter_release", 0 },
    { "FLT_KEY", "filter_key_follow", 1 },
    { "AMP_ATK", "amp_attack", 0 }, { "AMP_DCY", "amp_decay", 0 }, { "AMP_SUS", "amp_sustain", 0 },
    { "AMP_REL", "amp_release", 0 }, { "AMP_TONE", "amp_tone", 1 }, { "CRUSHER", "amp_crusher", 0 },
    { "REVERB", "reverb_level", 0 }, { "DELAY", "delay_level", 0 }, { "DELAY_TM", "delay_time", 0 },
    { "PORTAMENTO", "portamento", 0 }, { "LEGATO", "legato", 3 }, { "MONO", "voice_mode", 2 },
    { "BEND_RANGE", "bend_range", 2 }, { "MOD_ASGN", "mod_assign", 2 }, { "TEMPO_SYNC", "tempo_sync", 3 },
}};
} // namespace prm_detail

[[nodiscard]] inline bool parseSys1mPrm(std::string_view text, Sys1mPatch& patch, char* outName32 = nullptr) noexcept
{
    if (outName32) outName32[0] = '\0';
    int parsedCount = 0;
    std::size_t pos = 0;
    while (pos < text.size())
    {
        const std::size_t eol = text.find('\n', pos);
        std::string_view line = (eol == std::string_view::npos) ? text.substr(pos) : text.substr(pos, eol - pos);
        pos = (eol == std::string_view::npos) ? text.size() : (eol + 1);
        if (!line.empty() && line.back() == '\r') line.remove_suffix(1);
        const std::size_t lp = line.find('('), rp = line.rfind(')');
        if (lp == std::string_view::npos || rp == std::string_view::npos || rp <= lp) continue;
        const std::string_view key = line.substr(0, lp), valStr = line.substr(lp + 1, rp - lp - 1);
        if (key == "PATCH_NAME")
        {
            if (outName32)
            {
                const std::size_t n = std::min<std::size_t>(valStr.size(), 31u);
                for (std::size_t i = 0; i < n; ++i) outName32[i] = valStr[i];
                outName32[n] = '\0';
            }
            continue;
        }
        int v = 0;
        if (std::from_chars(valStr.data(), valStr.data() + valStr.size(), v).ec != std::errc{}) continue;
        if (key == "CTRL_OCT") { patch.transposeSemitones = std::clamp(patch.transposeSemitones + std::clamp(v, -4, 4) * 12, -24, 24); ++parsedCount; continue; }
        for (const auto& m : prm_detail::kPrmMap)
        {
            if (key != m.prmKey) continue;
            const int idx = findParamIndexById(m.paramId);
            if (idx < 0) break;
            const auto uIdx = static_cast<std::size_t>(idx);
            if (m.kind == 0) setPatchDomainByIndex(patch, uIdx, normalizedToDomainByIndex(uIdx, std::clamp(v / 255.0f, 0.0f, 1.0f)));
            else if (m.kind == 1)
            {
                const float t = (v == 128) ? 0.5f : ((v < 128) ? (0.5f * v / 128.0f) : (0.5f + 0.5f * (v - 128) / 127.0f));
                setPatchDomainByIndex(patch, uIdx, normalizedToDomainByIndex(uIdx, t));
            }
            else if (m.kind == 2) setPatchDomainByIndex(patch, uIdx, static_cast<float>(v));
            else setPatchDomainByIndex(patch, uIdx, (v != 0) ? 1.0f : 0.0f);
            ++parsedCount;
            break;
        }
    }
    return parsedCount >= 10;
}

[[nodiscard]] inline std::string serializeSys1mPrm(const Sys1mPatch& p, std::string_view patchName)
{
    std::string out;
    out.reserve(1024);
    for (const auto& m : prm_detail::kPrmMap)
    {
        const int idx = findParamIndexById(m.paramId);
        if (idx < 0) continue;
        const auto uIdx = static_cast<std::size_t>(idx);
        const float dom = getPatchDomainByIndex(p, uIdx);
        int raw = 0;
        if (m.kind == 0) raw = std::clamp(static_cast<int>(std::lround(domainToNormalizedByIndex(uIdx, dom) * 255.0f)), 0, 255);
        else if (m.kind == 1)
        {
            const float t = domainToNormalizedByIndex(uIdx, dom);
            raw = (std::abs(t - 0.5f) < 1e-4f) ? 128 : std::clamp(static_cast<int>(std::lround(t < 0.5f ? (t * 256.0f) : (128.0f + (t - 0.5f) * 254.0f))), 0, 255);
        }
        else if (m.kind == 2) raw = static_cast<int>(std::lround(dom));
        else raw = (dom >= 0.5f) ? 1 : 0;
        out += m.prmKey; out += '('; out += std::to_string(raw); out += ");\n";
    }
    out += "PATCH_NAME("; out.append(patchName.substr(0, 16)); out += ");\n";
    return out;
}

} // namespace abd::sys1m::dsp
