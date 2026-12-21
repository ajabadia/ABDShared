#pragma once

#include <cstdint>
#include <string_view>

namespace abd::dsp
{

enum class PolymorphicFxEngine : int
{
    Bypass = 0,
    ZitaReverb = 1,
    SpaceEcho = 2,
    BbdChorus = 3,
    StereoDelay = 4,
    Saturation = 5,
    Flanger = 6,
    MidasEq = 7,
    FairComp = 8,
    MoodFilter = 9,
    RolandBossReverb = 10,
    RolandMt32Reverb = 11,
    RolandMultiChorus = 12,
    RolandToneEq = 13,
    RolandJvReverb = 14,
    RolandJvChorus = 15,
    RolandGsDelay = 16,
    Ms2000ChorusFlanger = 17,
    Ms2000Ensemble = 18,
    Ms2000Phaser = 19,
    Ms2000Delay = 20,
    Ms2000Distortion = 21,
    Ms2000Eq = 22,
    NeuronSilverFilter = 23,
    NeuronSilverFreq = 24,
    NeuronSilverTime = 25,
    NeuronSlicer = 26,
    GolanaReverb = 27,
    IterumDelay = 28,
    Re201Wdf = 29,
    Kr106Chorus = 30,
    Count = 31,
    // Derivados propios de la familia Akai. Se numeran fuera del rango
    // historico 0..30 para no cambiar ningun id guardado: `Count` sigue
    // contando los motores base y el normalize() resuelve estos ids a mano.
    AkaiDerivedReverb = 90,
    AkaiDerivedChorus = 91,
    AkaiDerivedDelay = 92,
    // Dominio L7A1045 de la S2000: quinto motor derivado, sin medicion propia.
    AkaiS2000Delay = 93,
    VirusSaturation = 94,
    RolandDac32k = 95
};

struct PolymorphicFxSlotTelemetry
{
    float peakInL { 0.0f };
    float peakInR { 0.0f };
    float peakOutL { 0.0f };
    float peakOutR { 0.0f };
    bool isClipIn { false };
    bool isClipOut { false };
    bool isSleeping { false };
};

struct PolymorphicFxSlotState
{
    int slotIndex { 0 };
    PolymorphicFxEngine engineType { PolymorphicFxEngine::Bypass };
    char algoId[32] { "" };
    char customName[32] { "" };
    bool bypassed { false };
    bool sleeping { true };
    float inGain { 1.0f };
    float dryWetMix { 1.0f };
    int presetIdx { 0 };
    bool scDuckEnabled { false };
    float scDuckAmount { 0.6f };
    float p1 { 0.5f };
    float p2 { 0.5f };
    float p3 { 0.5f };
    float p4 { 0.8f };
    float p5 { 0.5f };
    float p6 { 0.5f };
    float p7 { 0.5f };
    float p8 { 0.5f };
    float p9 { 0.5f };
    float p10 { 0.5f };
    float p11 { 0.5f };
    float p12 { 0.5f };
    int mode { 0 };
    int chainTargetSlot { -1 }; // -1 = Master Return, 0..7 = Chain into Slot N
};

[[nodiscard]] constexpr std::string_view getPolymorphicEngineName(PolymorphicFxEngine type) noexcept
{
    switch (type)
    {
        case PolymorphicFxEngine::ZitaReverb:  return "Zita Reverb";
        case PolymorphicFxEngine::SpaceEcho:   return "Space Echo RE-201";
        case PolymorphicFxEngine::BbdChorus:   return "Roland BBD Chorus";
        case PolymorphicFxEngine::StereoDelay: return "Stereo Delay";
        case PolymorphicFxEngine::Saturation:  return "Tape Saturation";
        case PolymorphicFxEngine::Flanger:     return "Stereo Flanger";
        case PolymorphicFxEngine::MidasEq:     return "Midas 3-Band EQ";
        case PolymorphicFxEngine::FairComp:          return "Fairchild Comp";
        case PolymorphicFxEngine::MoodFilter:        return "Mood Filter LPF";
        case PolymorphicFxEngine::RolandBossReverb:  return "Roland LA-50 Boss Reverb";
        case PolymorphicFxEngine::RolandMt32Reverb:  return "Roland MT-32 / CM-32L Reverb";
        case PolymorphicFxEngine::RolandMultiChorus: return "Roland LA-50 Multi-Chorus";
        case PolymorphicFxEngine::RolandToneEq:      return "Roland LA-50 Tone EQ";
        case PolymorphicFxEngine::RolandJvReverb:    return "Roland JV-880 / GS Reverb";
        case PolymorphicFxEngine::RolandJvChorus:    return "Roland JV-880 / GS Chorus";
        case PolymorphicFxEngine::RolandGsDelay:     return "Roland GS / MC-303 3-Tap Delay";
        case PolymorphicFxEngine::Ms2000ChorusFlanger: return "Korg MS2000 Chorus / Flanger";
        case PolymorphicFxEngine::Ms2000Ensemble:      return "Korg MS2000 3-Phase Ensemble";
        case PolymorphicFxEngine::Ms2000Phaser:        return "Korg MS2000 4-Stage Phaser";
        case PolymorphicFxEngine::Ms2000Delay:         return "Korg MS2000 Stereo / Cross Delay";
        case PolymorphicFxEngine::Ms2000Distortion:    return "Korg MS2000 Voice Distortion";
        case PolymorphicFxEngine::Ms2000Eq:            return "Korg MS2000 2-Band Shelf EQ";
        case PolymorphicFxEngine::NeuronSilverFilter:  return "Hartmann Neuron Silver Filter";
        case PolymorphicFxEngine::NeuronSilverFreq:    return "Hartmann Neuron Silver FreqFX";
        case PolymorphicFxEngine::NeuronSilverTime:    return "Hartmann Neuron Silver TimeFX";
        case PolymorphicFxEngine::NeuronSlicer:        return "Hartmann Neuron 2D/3D Slicer";
        case PolymorphicFxEngine::GolanaReverb:        return "Hugelton Golana Reverb";
        case PolymorphicFxEngine::IterumDelay:         return "Krate Iterum 11-Mode Delay";
        case PolymorphicFxEngine::Re201Wdf:            return "Roland RE-201 WDF Tape & Spring";
        case PolymorphicFxEngine::Kr106Chorus:         return "Juno-6/106 KR-106 BBD Chorus";
        case PolymorphicFxEngine::AkaiDerivedReverb:   return "Akai Derived Reverb";
        case PolymorphicFxEngine::AkaiDerivedChorus:   return "Akai Derived Chorus";
        case PolymorphicFxEngine::AkaiDerivedDelay:    return "Akai Derived Delay";
        case PolymorphicFxEngine::AkaiS2000Delay:      return "Akai S2000 L7A1045 Delay";
        case PolymorphicFxEngine::VirusSaturation:     return "Access Virus 12-Mode Saturation";
        case PolymorphicFxEngine::RolandDac32k:        return "Roland DAC 32kHz (PCM54HP)";
        case PolymorphicFxEngine::Bypass:
        default:                                   return "Bypass / Empty";
    }
}

[[nodiscard]] constexpr const char* getPolymorphicEngineDefaultAlgoId(PolymorphicFxEngine type) noexcept
{
    switch (type)
    {
        case PolymorphicFxEngine::ZitaReverb:        return "zita";
        case PolymorphicFxEngine::SpaceEcho:         return "space_echo";
        case PolymorphicFxEngine::BbdChorus:         return "bbd_chorus";
        case PolymorphicFxEngine::StereoDelay:       return "stereo_delay";
        case PolymorphicFxEngine::Saturation:        return "saturation";
        case PolymorphicFxEngine::Flanger:           return "flanger";
        case PolymorphicFxEngine::MidasEq:           return "midas_eq";
        case PolymorphicFxEngine::FairComp:          return "fair_comp";
        case PolymorphicFxEngine::MoodFilter:        return "mood_filter";
        case PolymorphicFxEngine::RolandBossReverb:  return "roland_boss_reverb";
        case PolymorphicFxEngine::RolandMt32Reverb:  return "roland_mt32_reverb";
        case PolymorphicFxEngine::RolandMultiChorus: return "roland_multi_chorus";
        case PolymorphicFxEngine::RolandToneEq:      return "roland_tone_eq";
        case PolymorphicFxEngine::RolandJvReverb:    return "roland_jv_reverb";
        case PolymorphicFxEngine::RolandJvChorus:    return "roland_jv_chorus";
        case PolymorphicFxEngine::RolandGsDelay:     return "roland_gs_delay";
        case PolymorphicFxEngine::Ms2000ChorusFlanger: return "ms2000_chorus_flanger";
        case PolymorphicFxEngine::Ms2000Ensemble:      return "ms2000_ensemble";
        case PolymorphicFxEngine::Ms2000Phaser:        return "ms2000_phaser";
        case PolymorphicFxEngine::Ms2000Delay:         return "ms2000_delay";
        case PolymorphicFxEngine::Ms2000Distortion:    return "ms2000_distortion";
        case PolymorphicFxEngine::Ms2000Eq:            return "ms2000_eq";
        case PolymorphicFxEngine::NeuronSilverFilter:  return "neuron_silver_filter";
        case PolymorphicFxEngine::NeuronSilverFreq:    return "neuron_silver_freq";
        case PolymorphicFxEngine::NeuronSilverTime:    return "neuron_silver_time";
        case PolymorphicFxEngine::NeuronSlicer:        return "neuron_slicer";
        case PolymorphicFxEngine::GolanaReverb:        return "golana_reverb";
        case PolymorphicFxEngine::IterumDelay:         return "iterum_delay";
        case PolymorphicFxEngine::Re201Wdf:            return "re201_wdf";
        case PolymorphicFxEngine::Kr106Chorus:         return "kr106_chorus";
        case PolymorphicFxEngine::AkaiDerivedReverb:   return "akai_eb16_reverb";
        case PolymorphicFxEngine::AkaiDerivedChorus:   return "akai_eb16_mod";
        case PolymorphicFxEngine::AkaiDerivedDelay:    return "akai_eb16_delay";
        case PolymorphicFxEngine::AkaiS2000Delay:      return "akai_s2000_delay";
        case PolymorphicFxEngine::VirusSaturation:     return "virus_saturation";
        case PolymorphicFxEngine::RolandDac32k:        return "roland_dac_32k";
        case PolymorphicFxEngine::Bypass:
        default:                                   return "";
    }
}

[[nodiscard]] constexpr PolymorphicFxEngine normalizePolymorphicEngineType(int rawId) noexcept
{
    if (rawId >= 0 && rawId < static_cast<int>(PolymorphicFxEngine::Count))
        return static_cast<PolymorphicFxEngine>(rawId);
    switch (rawId)
    {
        case 61: return PolymorphicFxEngine::RolandBossReverb;
        case 62: return PolymorphicFxEngine::RolandMt32Reverb;
        case 63: return PolymorphicFxEngine::RolandMultiChorus;
        case 64: return PolymorphicFxEngine::RolandToneEq;
        case 65: return PolymorphicFxEngine::RolandJvReverb;
        case 66: return PolymorphicFxEngine::RolandJvChorus;
        case 67: return PolymorphicFxEngine::RolandGsDelay;
        case 68: return PolymorphicFxEngine::Ms2000ChorusFlanger;
        case 69: return PolymorphicFxEngine::Ms2000Ensemble;
        case 70: return PolymorphicFxEngine::Ms2000Phaser;
        case 71: return PolymorphicFxEngine::Ms2000Delay;
        case 72: return PolymorphicFxEngine::Ms2000Distortion;
        case 73: return PolymorphicFxEngine::Ms2000Eq;
        case 74: return PolymorphicFxEngine::NeuronSilverFilter;
        case 75: return PolymorphicFxEngine::NeuronSilverFreq;
        case 76: return PolymorphicFxEngine::NeuronSilverTime;
        case 77: return PolymorphicFxEngine::NeuronSlicer;
        case 78: return PolymorphicFxEngine::GolanaReverb;
        case 79: return PolymorphicFxEngine::IterumDelay;
        case 80: return PolymorphicFxEngine::Re201Wdf;
        case 81: return PolymorphicFxEngine::Kr106Chorus;
        // Akai Z4/Z8: IDs de matriz (no bytes SysEx) mapeados a motores DSP ya presentes.
        case 84: return PolymorphicFxEngine::ZitaReverb;
        case 85: return PolymorphicFxEngine::StereoDelay;
        case 86: return PolymorphicFxEngine::BbdChorus;
        case 87: return PolymorphicFxEngine::FairComp;
        case 88: return PolymorphicFxEngine::MidasEq;
        case 89: return PolymorphicFxEngine::RolandGsDelay;
        // EB16: los tres efectos derivados propios, no una copia del DSP.
        // 82/83 son ids de matriz; 90/91/92 son los ids reservados del rack.
        // El id de matriz 90 (delay S3K) se resuelve a rack 92 en el picker,
        // aqui 90 significa el motor de rack AkaiDerivedReverb.
        case 82: return PolymorphicFxEngine::AkaiDerivedReverb;
        case 83: return PolymorphicFxEngine::AkaiDerivedChorus;
        case 90: return PolymorphicFxEngine::AkaiDerivedReverb;
        case 91: return PolymorphicFxEngine::AkaiDerivedChorus;
        case 92: return PolymorphicFxEngine::AkaiDerivedDelay;
        case 93: return PolymorphicFxEngine::AkaiS2000Delay;
        case 94: return PolymorphicFxEngine::VirusSaturation;
        case 95: return PolymorphicFxEngine::RolandDac32k;
        case 53: return PolymorphicFxEngine::ZitaReverb;
        case 39: return PolymorphicFxEngine::SpaceEcho;
        case 36: return PolymorphicFxEngine::BbdChorus;
        case 58: return PolymorphicFxEngine::Saturation;
        case 30: return PolymorphicFxEngine::MidasEq;
        case 31: return PolymorphicFxEngine::FairComp;
        default: return PolymorphicFxEngine::Bypass;
    }
}


[[nodiscard]] inline PolymorphicFxEngine polymorphicEngineFromAlgoId(std::string_view id, int fxId = 0) noexcept
{
    const auto has = [id](std::string_view s) noexcept { return id == s; };
    if (has("space_echo")) return PolymorphicFxEngine::SpaceEcho;
    if (has("zita") || has("hall") || has("plate") || has("rich_plate") || has("ambience") || has("gated") || has("reverse")
        || has("chamber") || has("room") || has("vintage_verb") || has("deep_verb") || has("flang_verb") || has("chorus_verb")
        || has("delay_verb") || has("fdn") || has("spring") || has("akai_s56_reverb") || has("akai_z48_reverb")) return PolymorphicFxEngine::ZitaReverb;
    if (has("roland_boss_reverb")) return PolymorphicFxEngine::RolandBossReverb;
    if (has("roland_mt32_reverb")) return PolymorphicFxEngine::RolandMt32Reverb;
    if (has("roland_multi_chorus")) return PolymorphicFxEngine::RolandMultiChorus;
    if (has("roland_tone_eq")) return PolymorphicFxEngine::RolandToneEq;
    if (has("roland_jv_reverb")) return PolymorphicFxEngine::RolandJvReverb;
    if (has("roland_jv_chorus")) return PolymorphicFxEngine::RolandJvChorus;
    if (has("roland_gs_delay")) return PolymorphicFxEngine::RolandGsDelay;
    if (has("ms2000_chorus_flanger")) return PolymorphicFxEngine::Ms2000ChorusFlanger;
    if (has("ms2000_ensemble")) return PolymorphicFxEngine::Ms2000Ensemble;
    if (has("ms2000_phaser")) return PolymorphicFxEngine::Ms2000Phaser;
    if (has("ms2000_delay")) return PolymorphicFxEngine::Ms2000Delay;
    if (has("ms2000_distortion")) return PolymorphicFxEngine::Ms2000Distortion;
    if (has("ms2000_eq")) return PolymorphicFxEngine::Ms2000Eq;
    if (has("neuron_silver_filter")) return PolymorphicFxEngine::NeuronSilverFilter;
    if (has("neuron_silver_freq")) return PolymorphicFxEngine::NeuronSilverFreq;
    if (has("neuron_silver_time")) return PolymorphicFxEngine::NeuronSilverTime;
    if (has("neuron_slicer")) return PolymorphicFxEngine::NeuronSlicer;
    if (has("golana_reverb")) return PolymorphicFxEngine::GolanaReverb;
    if (has("iterum_delay")) return PolymorphicFxEngine::IterumDelay;
    if (has("re201_wdf")) return PolymorphicFxEngine::Re201Wdf;
    if (has("kr106_chorus")) return PolymorphicFxEngine::Kr106Chorus;
    if (has("akai_eb16_reverb")) return PolymorphicFxEngine::AkaiDerivedReverb;
    if (has("akai_eb16_mod")) return PolymorphicFxEngine::AkaiDerivedChorus;
    if (has("akai_eb16_delay")) return PolymorphicFxEngine::AkaiDerivedDelay;
    if (has("akai_s2000_delay")) return PolymorphicFxEngine::AkaiS2000Delay;
    if (has("virus_saturation")) return PolymorphicFxEngine::VirusSaturation;
    if (has("roland_dac_32k") || has("dac_32k")) return PolymorphicFxEngine::RolandDac32k;
    if (has("stereo_delay") || has("tc_2290_3tap") || has("tc_2290_4tap") || has("mod_delay_verb") || has("telray_delay")
        || has("decim_delay") || has("analog_tape") || has("shimmer_delay") || has("granular_delay") || has("ducking_delay")
        || has("spectral_delay") || has("akai_s56_delay") || has("akai_z48_delay")) return PolymorphicFxEngine::StereoDelay;
    if (has("stereo_chorus") || has("bbd_chorus") || has("dimension_d") || has("solina") || has("rotary") || has("auto_pan")
        || has("roland_jv_chorus") || has("akai_s56_mod") || has("akai_z48_modulation")) return PolymorphicFxEngine::BbdChorus;
    if (has("stereo_flanger") || has("stereo_phaser") || has("ring_mod")) return PolymorphicFxEngine::Flanger;
    if (has("midas_eq") || has("shelf_filter") || has("vitalizer")) return PolymorphicFxEngine::MidasEq;
    if (has("fair_comp")) return PolymorphicFxEngine::FairComp;
    if (has("mood_filter")) return PolymorphicFxEngine::MoodFilter;
    if (has("tape_sat") || has("rack_amp") || has("multiband_dist") || has("oversampled_dist") || has("wave_shaper")) return PolymorphicFxEngine::Saturation;
    return normalizePolymorphicEngineType(fxId);
}

} // namespace abd::dsp
