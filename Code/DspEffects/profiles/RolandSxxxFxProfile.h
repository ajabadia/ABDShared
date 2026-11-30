/*
  ==============================================================================
    RolandSxxxFxProfile.h
    Perfil data-only de efectos Roland para la familia S-xxx (S-50/550/750/760/770/SP-700).

    UBICACION CANONICA: ABDShared/Code/DspEffects/profiles/RolandSxxxFxProfile.h
    NAMESPACE: abd::dsp

    Los samplers Roland S-xxx no incluian DSP de efectos integrado de serie;
    en estudio se emparejan con procesadores Roland/Boss (JV Chorus, Boss Reverb,
    GS Delay, Dimension D). Este perfil mapea presets de estudio sobre los
    motores ya existentes en ABDShared/Code/DspEffects/ sin duplicar DSP.
  ==============================================================================
*/
#pragma once

#include <cstdint>

namespace abd::dsp
{
namespace roland_sxxx_fx_detail
{

struct ReverbVariant
{
    int id;
    const char* name;
    int bossProgram;       // Programa equivalente en DspRolandBossReverb (0..31)
    float decayNorm;       // [0..1]
    float hfDampNorm;      // [0..1]
    float levelNorm;       // [0..1]
};

struct ChorusVariant
{
    int id;
    const char* name;
    int mode;              // 0 = JV Chorus 1, 1 = JV Chorus 3, 2 = Dimension D, 3 = MultiChorus
    float rateNorm;
    float depthNorm;
    float levelNorm;
};

struct DelayVariant
{
    int id;
    const char* name;
    float timeMs;
    float feedbackNorm;
    float hiCutNorm;
    float levelNorm;
};

inline constexpr ReverbVariant kReverbVariants[] = {
    { 0, "S-7xx Studio Hall",     3, 0.72f, 0.35f, 0.45f },
    { 1, "S-7xx Warm Room",       8, 0.45f, 0.48f, 0.40f },
    { 2, "S-7xx Bright Plate",   17, 0.65f, 0.20f, 0.42f },
    { 3, "S-550 Vintage Gate",   26, 0.38f, 0.55f, 0.50f },
};

inline constexpr ChorusVariant kChorusVariants[] = {
    { 0, "S-7xx Dimension Soft",  2, 0.28f, 0.55f, 0.50f },
    { 1, "S-7xx JV Stereo",       1, 0.35f, 0.65f, 0.55f },
    { 2, "S-550 Ensemble",        3, 0.42f, 0.72f, 0.60f },
};

inline constexpr DelayVariant kDelayVariants[] = {
    { 0, "S-7xx Stereo 320ms",   320.0f, 0.35f, 0.45f, 0.40f },
    { 1, "S-7xx Ping-Pong 450ms",450.0f, 0.42f, 0.50f, 0.42f },
    { 2, "S-550 Slapback 110ms", 110.0f, 0.22f, 0.60f, 0.35f },
};

} // namespace roland_sxxx_fx_detail

struct RolandSxxxFxProfile
{
    static constexpr bool kMeasuredHardware = false;

    static const roland_sxxx_fx_detail::ReverbVariant* findReverb(int id) noexcept
    {
        for (const auto& v : roland_sxxx_fx_detail::kReverbVariants)
            if (v.id == id) return &v;
        return nullptr;
    }

    static const roland_sxxx_fx_detail::ChorusVariant* findChorus(int id) noexcept
    {
        for (const auto& v : roland_sxxx_fx_detail::kChorusVariants)
            if (v.id == id) return &v;
        return nullptr;
    }

    static const roland_sxxx_fx_detail::DelayVariant* findDelay(int id) noexcept
    {
        for (const auto& v : roland_sxxx_fx_detail::kDelayVariants)
            if (v.id == id) return &v;
        return nullptr;
    }
};

} // namespace abd::dsp
