#pragma once

#include <array>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::mikrovius
{

inline constexpr int kPatchSize = 256;
inline constexpr int kShimmerSize = 8;
inline constexpr int kPatchNameLen = 10;
inline constexpr int kPageB = 128;

namespace param
{
// Page A (0..127)
inline constexpr int kVersion = 0;
inline constexpr int kPortamento = 5;
inline constexpr int kPartVolume = 7;
inline constexpr int kPan = 10;

inline constexpr int kOsc1Shape = 17;
inline constexpr int kOsc1Pw = 18;
inline constexpr int kOsc1Wave = 19;
inline constexpr int kOsc1Semi = 20;
inline constexpr int kOsc1Keyfollow = 21;

inline constexpr int kOsc2Shape = 22;
inline constexpr int kOsc2Pw = 23;
inline constexpr int kOsc2Wave = 24;
inline constexpr int kOsc2Semi = 25;
inline constexpr int kOsc2Detune = 26;
inline constexpr int kOsc2Fm = 27;
inline constexpr int kOsc2Sync = 28;
inline constexpr int kOsc2FenvPitch = 29;
inline constexpr int kOsc2FenvFm = 30;
inline constexpr int kOsc2Keyfollow = 31;

inline constexpr int kOscBalance = 33;
inline constexpr int kSubVol = 34;
inline constexpr int kSubShape = 35;
inline constexpr int kOscVol = 36;
inline constexpr int kNoiseVol = 37;
inline constexpr int kRingVol = 38;
inline constexpr int kNoiseColor = 39;

inline constexpr int kCutoff1 = 40;
inline constexpr int kCutoff2 = 41;
inline constexpr int kReso1 = 42;
inline constexpr int kReso2 = 43;
inline constexpr int kFenv1Amt = 44;
inline constexpr int kFenv2Amt = 45;
inline constexpr int kFilterKf1 = 46;
inline constexpr int kFilterKf2 = 47;
inline constexpr int kFilterBalance = 48;
inline constexpr int kSatType = 49;
inline constexpr int kFilter1Mode = 51;
inline constexpr int kFilter2Mode = 52;
inline constexpr int kFilterRouting = 53;

inline constexpr int kFiltEnvAttack = 54;
inline constexpr int kFiltEnvDecay = 55;
inline constexpr int kFiltEnvSustain = 56;
inline constexpr int kFiltEnvSlope = 57;
inline constexpr int kFiltEnvRelease = 58;

inline constexpr int kAmpEnvAttack = 59;
inline constexpr int kAmpEnvDecay = 60;
inline constexpr int kAmpEnvSustain = 61;
inline constexpr int kAmpEnvSlope = 62;
inline constexpr int kAmpEnvRelease = 63;

inline constexpr int kLfo1Rate = 67;
inline constexpr int kLfo1Shape = 68;
inline constexpr int kLfo1EnvMode = 69;
inline constexpr int kLfo1Mode = 70;
inline constexpr int kLfo1Symmetry = 71;
inline constexpr int kLfo1Keyfollow = 72;
inline constexpr int kLfo1Trig = 73;
inline constexpr int kLfo1Osc1 = 74;
inline constexpr int kLfo1Osc2 = 75;
inline constexpr int kLfo1Pw = 76;
inline constexpr int kLfo1Reso = 77;
inline constexpr int kLfo1Fgain = 78;

inline constexpr int kLfo2Rate = 79;
inline constexpr int kLfo2Shape = 80;
inline constexpr int kLfo2EnvMode = 81;
inline constexpr int kLfo2Mode = 82;
inline constexpr int kLfo2Symmetry = 83;
inline constexpr int kLfo2Keyfollow = 84;
inline constexpr int kLfo2Trig = 85;
inline constexpr int kLfo2ShapeAmt = 86;
inline constexpr int kLfo2Fm = 87;
inline constexpr int kLfo2Cut1 = 88;
inline constexpr int kLfo2Cut2 = 89;
inline constexpr int kLfo2Pan = 90;

inline constexpr int kPatchVolume = 91;
inline constexpr int kTranspose = 93;
inline constexpr int kKeyMode = 94;
inline constexpr int kUnison = 97;
inline constexpr int kUnisonDetune = 98;
inline constexpr int kUnisonSpread = 99;
inline constexpr int kUnisonLfoPhase = 100;

inline constexpr int kChorusMix = 105;
inline constexpr int kChorusRate = 106;
inline constexpr int kChorusDepth = 107;
inline constexpr int kChorusDelay = 108;
inline constexpr int kChorusFeedback = 109;
inline constexpr int kChorusShape = 110;

inline constexpr int kDelayReverbMode = 112;
inline constexpr int kDelayReverbSend = 113;
inline constexpr int kDelayTime = 114;
inline constexpr int kDelayFeedback = 115;
inline constexpr int kDelayRateOrDecay = 116;
inline constexpr int kDelayDepth = 117;
inline constexpr int kDelayShape = 118;
inline constexpr int kDelayColor = 119;

// Page B (128..255)
inline constexpr int kArpMode = kPageB + 1;
inline constexpr int kArpPattern = kPageB + 2;
inline constexpr int kArpOctaves = kPageB + 3;
inline constexpr int kArpHold = kPageB + 4;
inline constexpr int kArpNoteLength = kPageB + 5;
inline constexpr int kArpSwing = kPageB + 6;
inline constexpr int kLfo3Rate = kPageB + 7;
inline constexpr int kLfo3Shape = kPageB + 8;
inline constexpr int kLfo3Mode = kPageB + 9;
inline constexpr int kLfo3Keyfollow = kPageB + 10;
inline constexpr int kLfo3Dest = kPageB + 11;
inline constexpr int kLfo3Amount = kPageB + 12;
inline constexpr int kLfo3Fade = kPageB + 13;

inline constexpr int kTempo = kPageB + 16;
inline constexpr int kArpClock = kPageB + 17;
inline constexpr int kDelayClock = kPageB + 20;
inline constexpr int kSmooth = kPageB + 25;
inline constexpr int kBendUp = kPageB + 26;
inline constexpr int kBendDown = kPageB + 27;

inline constexpr int kFenvPol1 = kPageB + 30;
inline constexpr int kFenvPol2 = kPageB + 31;
inline constexpr int kCutoffLink = kPageB + 32;
inline constexpr int kKfBaseNote = kPageB + 33;
inline constexpr int kFmMode = kPageB + 34;
inline constexpr int kInitPhase = kPageB + 35;
inline constexpr int kPunch = kPageB + 36;

inline constexpr int kInputFollowerMode = kPageB + 38;
inline constexpr int kVocoderMode = kPageB + 39;

inline constexpr int kOsc3Mode = kPageB + 41;
inline constexpr int kOsc3Vol = kPageB + 42;
inline constexpr int kOsc3Semi = kPageB + 43;
inline constexpr int kOsc3Detune = kPageB + 44;

inline constexpr int kEqLowFreq = kPageB + 45;
inline constexpr int kEqHighFreq = kPageB + 46;
inline constexpr int kVelOsc1Shape = kPageB + 47;
inline constexpr int kVelOsc2Shape = kPageB + 48;
inline constexpr int kVelPw = kPageB + 49;
inline constexpr int kVelFm = kPageB + 50;
inline constexpr int kVelFenv1 = kPageB + 54;
inline constexpr int kVelFenv2 = kPageB + 55;
inline constexpr int kVelReso1 = kPageB + 56;
inline constexpr int kVelReso2 = kPageB + 57;
inline constexpr int kVelAmp = kPageB + 60;
inline constexpr int kVelPan = kPageB + 61;

// Mod matrix slots (Virus layout: 6 slots, slot 2 has 2 dests, slot 3 has 3 dests)
inline constexpr int kMod1Src = kPageB + 64;
inline constexpr int kMod1Dst = kPageB + 65;
inline constexpr int kMod1Amt = kPageB + 66;
inline constexpr int kMod2Src = kPageB + 67;
inline constexpr int kMod2Dst1 = kPageB + 68;
inline constexpr int kMod2Amt1 = kPageB + 69;
inline constexpr int kMod2Dst2 = kPageB + 70;
inline constexpr int kMod2Amt2 = kPageB + 71;
inline constexpr int kMod3Src = kPageB + 72;
inline constexpr int kMod3Dst1 = kPageB + 73;
inline constexpr int kMod3Amt1 = kPageB + 74;
inline constexpr int kMod3Dst2 = kPageB + 75;
inline constexpr int kMod3Amt2 = kPageB + 76;
inline constexpr int kMod3Dst3 = kPageB + 77;
inline constexpr int kMod3Amt3 = kPageB + 78;
inline constexpr int kLfo1AssignDest = kPageB + 79;
inline constexpr int kLfo1AssignAmt = kPageB + 80;
inline constexpr int kLfo2AssignDest = kPageB + 81;
inline constexpr int kLfo2AssignAmt = kPageB + 82;

inline constexpr int kPhaserMode = kPageB + 84;
inline constexpr int kPhaserMix = kPageB + 85;
inline constexpr int kPhaserRate = kPageB + 86;
inline constexpr int kPhaserDepth = kPageB + 87;
inline constexpr int kPhaserFreq = kPageB + 88;
inline constexpr int kPhaserFeedback = kPageB + 89;
inline constexpr int kPhaserSpread = kPageB + 90;

inline constexpr int kEqMidGain = kPageB + 92;
inline constexpr int kEqMidFreq = kPageB + 93;
inline constexpr int kEqMidQ = kPageB + 94;
// Byte crudo 223. El 95 es el desplazamiento dentro de la pagina B: escribir 95
// en el sysex no toca el EQ (Ostirus tampoco responde a ese byte).
inline constexpr int kEqLowGain = kPageB + 95;
inline constexpr int kEqHighGain = kPageB + 96;

// Byte crudo del EQ en el SysEx. Las constantes se escriben como
// kPageB + desplazamiento (kEqLowGain = kPageB + 95) y eso se confunde con el
// byte: 95 es el desplazamiento DENTRO de la pagina B, el byte crudo es 223.
// Escribir el 95 en el sysex no hace nada, ni aqui ni en Ostirus. Estos
// static_assert fijan el byte al lado de la constante, que es donde se lee al
// escribir un byte.
static_assert(kPageB == 128, "pagina B: base en el byte 128");
static_assert(kEqLowFreq == 173, "EQ graves: byte crudo 173 (45 + 128)");
static_assert(kEqLowGain == 223, "EQ graves: byte crudo 223 (95 + 128)");
static_assert(kEqMidGain == 220, "EQ medios: byte crudo 220 (92 + 128)");
static_assert(kEqMidFreq == 221, "EQ medios: byte crudo 221 (93 + 128)");
static_assert(kEqMidQ == 222, "EQ medios: byte crudo 222 (94 + 128)");
static_assert(kEqHighGain == 224, "EQ agudos: byte crudo 224 (96 + 128)");
static_assert(kEqHighFreq == 174, "EQ agudos: byte crudo 174 (46 + 128)");
inline constexpr int kAnalogBoostInt = kPageB + 97;
inline constexpr int kAnalogBoostTune = kPageB + 98;
inline constexpr int kDistType = kPageB + 100;
inline constexpr int kDistIntensity = kPageB + 101;

inline constexpr int kMod4Src = kPageB + 103;
inline constexpr int kMod4Dst = kPageB + 104;
inline constexpr int kMod4Amt = kPageB + 105;
inline constexpr int kMod5Src = kPageB + 106;
inline constexpr int kMod5Dst = kPageB + 107;
inline constexpr int kMod5Amt = kPageB + 108;
inline constexpr int kMod6Src = kPageB + 109;
inline constexpr int kMod6Dst = kPageB + 110;
inline constexpr int kMod6Amt = kPageB + 111;

inline constexpr int kNameStart = kPageB + 112; // 240..249
} // namespace param

namespace shimmer
{
inline constexpr int kAmount = 0;
inline constexpr int kLayers = 1;
inline constexpr int kGrain = 2;
inline constexpr int kTone = 3;
inline constexpr int kModulation = 4;
inline constexpr int kWidth = 5;
inline constexpr int kTail = 6;
inline constexpr int kSwell = 7;
} // namespace shimmer

struct MikroViusPatch
{
    std::array<std::uint8_t, kPatchSize> bytes {};
    std::array<std::uint8_t, kShimmerSize> shim { 0, 0, 100, 64, 0, 0, 0, 57 };

    void setName(std::string_view name) noexcept;
    std::size_t getNameInto(char* dst, std::size_t maxLen) const noexcept;
    [[nodiscard]] std::string getName() const;
};

[[nodiscard]] MikroViusPatch makeInitPatch() noexcept;

inline constexpr int kFactoryPresetCount = 8;
[[nodiscard]] MikroViusPatch getFactoryPreset(int index) noexcept;
[[nodiscard]] const char* getFactoryPresetName(int index) noexcept;
[[nodiscard]] int getFactoryPresetCategory(int index) noexcept;

bool setParamByKey(MikroViusPatch& patch, std::string_view key, float value) noexcept;
bool getParamByKey(const MikroViusPatch& patch, std::string_view key, float& outValue) noexcept;

[[nodiscard]] std::string serializePatchJson(const MikroViusPatch& patch);
bool deserializePatchJson(std::string_view jsonText, MikroViusPatch& outPatch);

} // namespace abd::mikrovius
