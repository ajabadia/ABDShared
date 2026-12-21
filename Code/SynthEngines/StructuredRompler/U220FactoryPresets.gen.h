// AUTO-GENERATED FILE — DO NOT EDIT MANUALLY.
// Source: Roland_U110_U220.abdbank (64 curated U-220 / U-110 RS-PCM factory tones)
#pragma once
#include <array>
#include <cstdint>

namespace abd::rompler::u220 {

struct U220ToneSpec {
    const char* name;
    const char* waveId;
    int category;
    std::int8_t coarse;
    std::uint16_t cutoffHz;
    std::uint16_t relMs;
};

inline constexpr int kNumFactoryTones = 64;

inline constexpr std::array<U220ToneSpec, kNumFactoryTones> kFactoryTones {{
    { "A.PIANO 1", "w_0_004", 5, 0, 16000u, 260u },
    { "A.PIANO 3", "w_0_003", 5, 0, 16000u, 260u },
    { "A.PIANO 5", "w_0_004", 5, 0, 16000u, 260u },
    { "A.PIANO 7", "w_0_013", 5, 0, 16000u, 260u },
    { "A.PIANO 9", "w_0_012", 5, 0, 16000u, 260u },
    { "E.PIANO 1", "w_0_030", 5, 0, 16000u, 260u },
    { "E.PIANO 3", "w_0_030", 5, 0, 16000u, 260u },
    { "E.PIANO 5", "w_0_039", 5, 0, 16000u, 260u },
    { "VIB 2", "w_0_047", 0, 0, 16000u, 260u },
    { "BELL 1", "w_0_055", 2, 0, 16000u, 260u },
    { "BELL 3", "w_0_055", 2, 0, 16000u, 260u },
    { "MARIMBA", "w_0_056", 2, 0, 16000u, 260u },
    { "A.GUITAR 2", "w_0_062", 3, 0, 16000u, 260u },
    { "A.GUITAR 4", "w_0_071", 3, 0, 16000u, 260u },
    { "E.GUITAR 1", "w_0_078", 3, 0, 16000u, 260u },
    { "E.GUITAR 3", "w_0_083", 3, 0, 16000u, 260u },
    { "SLAP 1", "w_0_087", 0, 0, 12000u, 180u },
    { "SLAP 3", "w_0_087", 0, 0, 12000u, 180u },
    { "SLAP 5", "w_0_087", 0, 0, 12000u, 180u },
    { "SLAP 7", "w_0_090", 0, 0, 12000u, 180u },
    { "SLAP 9", "w_0_090", 0, 0, 12000u, 180u },
    { "SLAP 11", "w_0_090", 0, 0, 12000u, 180u },
    { "FINGERED 1", "w_0_093", 0, 0, 16000u, 260u },
    { "PICKED 1", "w_0_094", 3, 0, 16000u, 260u },
    { "FRETLESS 1", "w_0_096", 0, 0, 12000u, 180u },
    { "AC.BASS", "w_0_100", 3, 0, 12000u, 180u },
    { "SYN.BASS 2", "w_0_102", 3, 0, 12000u, 180u },
    { "CHOIR 1", "w_0_105", 4, 0, 11000u, 650u },
    { "CHOIR 3", "w_0_105", 4, 0, 11000u, 650u },
    { "STRINGS 1", "w_0_117", 1, 0, 11000u, 650u },
    { "STRINGS 3", "w_0_117", 1, 0, 11000u, 650u },
    { "E.ORGAN 1", "w_0_126", 5, 0, 14000u, 120u },
    { "E.ORGAN 3", "w_0_127", 5, 0, 14000u, 120u },
    { "E.ORGAN 5", "w_0_129", 5, 0, 14000u, 120u },
    { "E.ORGAN 7", "w_0_131", 5, 0, 14000u, 120u },
    { "E.ORGAN 9", "w_0_127", 5, 0, 14000u, 120u },
    { "E.ORGAN 11", "w_0_131", 5, 0, 14000u, 120u },
    { "E.ORGAN 13", "w_0_129", 5, 0, 14000u, 120u },
    { "SOFT TP 2", "w_0_135", 0, 0, 16000u, 260u },
    { "TP / TRB 1", "w_0_141", 0, 0, 16000u, 260u },
    { "TP / TRB 3", "w_0_140", 0, 0, 16000u, 260u },
    { "TP / TRB 5", "w_0_141", 0, 0, 16000u, 260u },
    { "SAX 1", "w_0_161", 6, 0, 16000u, 260u },
    { "SAX 3", "w_0_159", 6, 0, 16000u, 260u },
    { "SAX 5", "w_0_161", 6, 0, 16000u, 260u },
    { "BRASS 2", "w_0_175", 6, 0, 16000u, 260u },
    { "BRASS 4", "w_0_167", 6, 0, 16000u, 260u },
    { "FLUTE 1", "w_0_181", 6, 0, 16000u, 260u },
    { "SHAKU 1", "w_0_185", 0, 0, 16000u, 260u },
    { "DRUMS", "w_0_190", 8, 0, 16000u, 260u },
    { "JIG", "w_0_212", 0, 0, 16000u, 260u },
    { "TABLE", "w_0_215", 0, 0, 16000u, 260u },
    { "FANTASIA", "w_4_001", 0, 0, 11000u, 650u },
    { "SYN CHOIR", "w_4_011", 4, 0, 11000u, 650u },
    { "L.CALLIOPE", "w_4_029", 0, 0, 16000u, 260u },
    { "METAL HIT", "w_4_039", 9, 0, 16000u, 260u },
    { "STRINGPAD1", "w_4_045", 0, 0, 11000u, 650u },
    { "PIZZAGOGO", "w_4_050", 0, 0, 16000u, 260u },
    { "SYNTH HARP", "w_4_083", 2, 0, 16000u, 260u },
    { "PULSEWAVE2", "w_4_095", 0, 0, 16000u, 260u },
    { "SAW WAVE 1", "w_4_103", 0, 0, 16000u, 260u },
    { "PIZZ", "w_4_056", 0, 0, 16000u, 260u },
    { "BREATH", "w_4_112", 0, 0, 16000u, 260u },
    { "SPECTRUM 1", "w_4_116", 0, 0, 16000u, 260u },
}};

} // namespace abd::rompler::u220
