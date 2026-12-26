#pragma once
// Sys1mCddBridge.h — Declarative CDD v2.0 translator & field binder (0 manual switch(idx)).
// Uses abd::synth::CddParamTranslator.h and generated kParamLaws + Sys1mLutTables.gen.h.

#include "Sys1mPatch.h"
#include "Sys1mRegistry.gen.h"
#include "Sys1mLutTables.gen.h"
#include <SynthCore/CddParamTranslator.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <span>
#include <string_view>

namespace abd::sys1m::dsp
{

namespace cdd_bridge_detail
{
enum class FieldKind : std::uint8_t { Float, Int, Bool, Jack };

struct PatchFieldBinding
{
    const char* id;
    FieldKind kind;
    float Sys1mPatch::* fPtr { nullptr };
    int Sys1mPatch::* iPtr { nullptr };
    bool Sys1mPatch::* bPtr { nullptr };
    Sys1mPatch::JackSource Sys1mPatch::* jPtr { nullptr };
    int minInt { 0 };
    int maxInt { 0 };
};

consteval PatchFieldBinding bindF(const char* id, float Sys1mPatch::* p) { return { id, FieldKind::Float, p, nullptr, nullptr, nullptr, 0, 0 }; }
consteval PatchFieldBinding bindI(const char* id, int Sys1mPatch::* p, int lo, int hi) { return { id, FieldKind::Int, nullptr, p, nullptr, nullptr, lo, hi }; }
consteval PatchFieldBinding bindB(const char* id, bool Sys1mPatch::* p) { return { id, FieldKind::Bool, nullptr, nullptr, p, nullptr, 0, 1 }; }
consteval PatchFieldBinding bindJ(const char* id, Sys1mPatch::JackSource Sys1mPatch::* p) { return { id, FieldKind::Jack, nullptr, nullptr, nullptr, p, 0, 8 }; }

inline constexpr std::array<PatchFieldBinding, ABDRSYS1M::Registry::kParameterCount> kBindings {{
    bindI("osc1_wave", &Sys1mPatch::osc1Wave, 0, 5), bindB("osc1_variant", &Sys1mPatch::osc1Variant),
    bindI("osc1_range", &Sys1mPatch::osc1Range, 0, 5), bindF("osc1_color", &Sys1mPatch::osc1ColorPct),
    bindF("osc1_cross_mod", &Sys1mPatch::osc1CrossModPct), bindI("osc1_color_mod", &Sys1mPatch::osc1ColorMod, 0, 5),
    bindI("osc2_wave", &Sys1mPatch::osc2Wave, 0, 5), bindB("osc2_variant", &Sys1mPatch::osc2Variant),
    bindI("osc2_range", &Sys1mPatch::osc2Range, 0, 5), bindF("osc2_color", &Sys1mPatch::osc2ColorPct),
    bindF("osc2_fine", &Sys1mPatch::osc2FineCents), bindI("osc2_color_mod", &Sys1mPatch::osc2ColorMod, 0, 5),
    bindB("osc2_ring", &Sys1mPatch::osc2Ring), bindB("osc2_sync", &Sys1mPatch::osc2Sync),
    bindI("osc2_coarse", &Sys1mPatch::osc2CoarseSt, -24, 24),
    bindF("mix_osc1", &Sys1mPatch::mixOsc1Pct), bindF("mix_osc2", &Sys1mPatch::mixOsc2Pct),
    bindF("mix_sub", &Sys1mPatch::mixSubPct), bindF("mix_noise", &Sys1mPatch::mixNoisePct),
    bindB("sub_type", &Sys1mPatch::subOneOct), bindB("noise_type", &Sys1mPatch::noiseWhite),
    bindF("lpf_cutoff", &Sys1mPatch::lpfCutoffHz), bindF("lpf_res", &Sys1mPatch::lpfResPct),
    bindF("hpf_cutoff", &Sys1mPatch::hpfCutoffHz), bindB("lpf_type", &Sys1mPatch::lpf12dB),
    bindF("filter_env_depth", &Sys1mPatch::filterEnvDepthPct), bindF("filter_key_follow", &Sys1mPatch::filterKeyFollowPct),
    bindF("filter_attack", &Sys1mPatch::filterAttackSec), bindF("filter_decay", &Sys1mPatch::filterDecaySec),
    bindF("filter_sustain", &Sys1mPatch::filterSustainPct), bindF("filter_release", &Sys1mPatch::filterReleaseSec),
    bindF("pitch_env_depth", &Sys1mPatch::pitchEnvDepthSt), bindF("pitch_env_attack", &Sys1mPatch::pitchEnvAttackSec),
    bindF("pitch_env_decay", &Sys1mPatch::pitchEnvDecaySec),
    bindF("amp_attack", &Sys1mPatch::ampAttackSec), bindF("amp_decay", &Sys1mPatch::ampDecaySec),
    bindF("amp_sustain", &Sys1mPatch::ampSustainPct), bindF("amp_release", &Sys1mPatch::ampReleaseSec),
    bindI("lfo_wave", &Sys1mPatch::lfoWave, 0, 5), bindF("lfo_rate", &Sys1mPatch::lfoRateHz),
    bindF("lfo_fade_time", &Sys1mPatch::lfoFadeSec), bindF("lfo_pitch_depth", &Sys1mPatch::lfoPitchDepthPct),
    bindF("lfo_filter_depth", &Sys1mPatch::lfoFilterDepthPct), bindF("lfo_amp_depth", &Sys1mPatch::lfoAmpDepthPct),
    bindB("lfo_key_trig", &Sys1mPatch::lfoKeyTrig),
    bindF("amp_tone", &Sys1mPatch::ampTonePct), bindF("amp_crusher", &Sys1mPatch::ampCrusherPct),
    bindF("delay_level", &Sys1mPatch::delayLevelPct), bindF("delay_time", &Sys1mPatch::delayTimeMs),
    bindF("reverb_level", &Sys1mPatch::reverbLevelPct), bindF("patch_level_db", &Sys1mPatch::patchLevelDb),
    bindI("delay_type", &Sys1mPatch::delayType, 0, 2), bindF("delay_lpf", &Sys1mPatch::delayLpfHz),
    bindI("reverb_type", &Sys1mPatch::reverbType, 0, 4), bindF("reverb_predelay", &Sys1mPatch::reverbPreDelayMs),
    bindF("master_volume", &Sys1mPatch::masterVolumePct), bindF("master_pan", &Sys1mPatch::panpotPct),
    bindF("portamento", &Sys1mPatch::portamentoSec), bindB("legato", &Sys1mPatch::legato),
    bindB("tempo_sync", &Sys1mPatch::tempoSync), bindI("voice_mode", &Sys1mPatch::voiceMode, 0, 2),
    bindI("bend_range", &Sys1mPatch::bendRangeSt, 0, 24), bindI("mod_assign", &Sys1mPatch::modAssign, 0, 6),
    bindI("transpose_st", &Sys1mPatch::transposeSemitones, -24, 24),
    bindJ("jack_osc1_sync_in", &Sys1mPatch::osc1SyncIn), bindJ("jack_ring_in", &Sys1mPatch::ringIn),
    bindJ("jack_ext_in", &Sys1mPatch::extIn), bindJ("jack_filter_lfo_in", &Sys1mPatch::filterLfoIn),
    bindJ("jack_filter_env_in", &Sys1mPatch::filterEnvIn), bindJ("jack_amp_env_in", &Sys1mPatch::ampEnvIn),
    bindJ("jack_lfo_sync_in", &Sys1mPatch::lfoSyncIn),
}};

[[nodiscard]] inline abd::synth::CddParamLaw toCddLaw(const ABDRSYS1M::Registry::ParamLawEntry& e) noexcept
{
    return { e.wireMin, e.wireMax, e.wireZeroCenter, e.hostMin, e.hostMax, e.hostDefault,
             e.domainMin, e.domainMax, e.curveP0, e.curveP1, e.byteOffset, e.bitShift, e.bitMask,
             static_cast<abd::synth::CddCurve>(e.curveType), e.hasWireZeroCenter };
}

[[nodiscard]] inline std::span<const float> lutSpanForId(std::string_view id) noexcept
{
    if (id == "lpf_cutoff") return ABDRSYS1M::Registry::kSys1mLpfCutoffLut;
    if (id == "lfo_rate") return ABDRSYS1M::Registry::kSys1mLfoRateLut;
    return {};
}
} // namespace cdd_bridge_detail

[[nodiscard]] inline int findParamIndexById(std::string_view id) noexcept
{
    for (std::size_t i = 0; i < ABDRSYS1M::Registry::kParameterCount; ++i)
        if (id == ABDRSYS1M::Registry::kParameters[i].id) return static_cast<int>(i);
    return -1;
}

[[nodiscard]] inline float getPatchDomainByIndex(const Sys1mPatch& p, std::size_t idx) noexcept
{
    if (idx >= ABDRSYS1M::Registry::kParameterCount) return 0.0f;
    const auto& b = cdd_bridge_detail::kBindings[idx];
    switch (b.kind)
    {
    case cdd_bridge_detail::FieldKind::Float: return p.*(b.fPtr);
    case cdd_bridge_detail::FieldKind::Int:   return static_cast<float>(p.*(b.iPtr));
    case cdd_bridge_detail::FieldKind::Bool:  return (p.*(b.bPtr)) ? 1.0f : 0.0f;
    case cdd_bridge_detail::FieldKind::Jack:  return static_cast<float>(static_cast<int>(p.*(b.jPtr)));
    }
    return 0.0f;
}

inline void setPatchDomainByIndex(Sys1mPatch& p, std::size_t idx, float val) noexcept
{
    if (idx >= ABDRSYS1M::Registry::kParameterCount || !std::isfinite(val)) return;
    const auto& s = ABDRSYS1M::Registry::kParameters[idx];
    const auto& b = cdd_bridge_detail::kBindings[idx];
    const float clamped = std::clamp(val, s.minValue, s.maxValue);
    switch (b.kind)
    {
    case cdd_bridge_detail::FieldKind::Float: p.*(b.fPtr) = clamped; break;
    case cdd_bridge_detail::FieldKind::Int:   p.*(b.iPtr) = std::clamp(static_cast<int>(std::lround(clamped)), b.minInt, b.maxInt); break;
    case cdd_bridge_detail::FieldKind::Bool:  p.*(b.bPtr) = (clamped >= 0.5f); break;
    case cdd_bridge_detail::FieldKind::Jack:  p.*(b.jPtr) = static_cast<Sys1mPatch::JackSource>(std::clamp(static_cast<int>(std::lround(clamped)), 0, 8)); break;
    }
}

[[nodiscard]] inline float domainToNormalizedByIndex(std::size_t idx, float domainVal) noexcept
{
    if (idx >= ABDRSYS1M::Registry::kParameterCount) return 0.0f;
    const auto law = cdd_bridge_detail::toCddLaw(ABDRSYS1M::Registry::kParamLaws[idx]);
    return abd::synth::domainToNormalized(law, domainVal, cdd_bridge_detail::lutSpanForId(ABDRSYS1M::Registry::kParameters[idx].id));
}

[[nodiscard]] inline float normalizedToDomainByIndex(std::size_t idx, float t01) noexcept
{
    if (idx >= ABDRSYS1M::Registry::kParameterCount) return 0.0f;
    const auto law = cdd_bridge_detail::toCddLaw(ABDRSYS1M::Registry::kParamLaws[idx]);
    return abd::synth::normalizedToDomain(law, t01, cdd_bridge_detail::lutSpanForId(ABDRSYS1M::Registry::kParameters[idx].id));
}

inline int applyWireCcToPatch(Sys1mPatch& p, std::uint8_t cc, std::uint8_t value) noexcept
{
    const int v = std::clamp<int>(value, 0, 127);
    if (cc == 1u) { p.modWheel = static_cast<float>(v) / 127.0f; return -1; }
    if (cc == 11u) { p.expression = static_cast<float>(v) / 127.0f; return -1; }

    const char* legacyId = nullptr;
    switch (cc)
    {
    case 25u: legacyId = "lfo_wave"; break;
    case 48u: legacyId = "osc1_wave"; break;
    case 49u: legacyId = "osc1_range"; break;
    case 51u: legacyId = "osc1_color_mod"; break;
    case 53u: legacyId = "osc2_wave"; break;
    case 54u: legacyId = "osc2_range"; break;
    case 57u: legacyId = "osc2_color_mod"; break;
    default: break;
    }

    int targetIdx = legacyId ? findParamIndexById(legacyId) : -1;
    if (targetIdx < 0)
    {
        for (std::size_t i = 0; i < ABDRSYS1M::Registry::kParameterCount; ++i)
        {
            if (ABDRSYS1M::Registry::kParameters[i].cc == static_cast<int>(cc))
            {
                targetIdx = static_cast<int>(i);
                break;
            }
        }
    }
    if (targetIdx < 0) return -1;

    const std::size_t idx = static_cast<std::size_t>(targetIdx);
    const auto& spec = ABDRSYS1M::Registry::kParameters[idx];
    const auto law = cdd_bridge_detail::toCddLaw(ABDRSYS1M::Registry::kParamLaws[idx]);
    float domainVal = 0.0f;
    if (spec.isDiscrete && spec.valueType == 2u)
    {
        const int maxOpt = static_cast<int>(spec.maxValue);
        const int opt = (legacyId && v <= maxOpt) ? v
            : ((cc == 119u) ? ((v < 42) ? 1 : (v < 85 ? 2 : 0))
                : std::clamp((v * maxOpt + 63) / 127, 0, maxOpt));
        domainVal = static_cast<float>(opt);
    }
    else if (spec.valueType == 3u)
    {
        const int thresh = (cc == 105u || cc == 106u) ? 1 : 64;
        domainVal = (v >= thresh) ? 1.0f : 0.0f;
    }
    else if (law.hasWireZeroCenter && law.domainMin < 0.0f && law.domainMax > 0.0f)
    {
        const float zc = law.wireZeroCenter;
        if (v == static_cast<int>(zc)) domainVal = 0.0f;
        else if (v > static_cast<int>(zc)) domainVal = std::min(law.domainMax, law.domainMax * ((static_cast<float>(v) - zc) / std::max(1.0f, 127.0f - zc)));
        else domainVal = std::max(law.domainMin, law.domainMin * ((zc - std::max(1.0f, static_cast<float>(v))) / std::max(1.0f, zc - 1.0f)));
    }
    else
    {
        domainVal = normalizedToDomainByIndex(idx, static_cast<float>(v) / 127.0f);
    }
    setPatchDomainByIndex(p, idx, domainVal);
    return targetIdx;
}

} // namespace abd::sys1m::dsp
