/*
  AkaiS950Core.h — parametros, geometria de voz y primitivas RT del S950.

  Los 38 campos del keygroup y los 18 trims de Perform viven aqui como parametros
  del motor, con las claves del contrato `s950_patch_fields.json`. Las claves de
  los trims llevan el sufijo `Trim` para no colisionar con el campo que mueven
  (el S950 tiene un `vcfAmount` de keygroup y un trim `vcfAmount` distinto).
  Cero heap, C++20, noexcept en todo lo que puede tocar el hilo de audio.
*/
#pragma once

#include "AkaiS950Curves.h"
#include "AkaiS950Filter.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace abd::synth::akai_s950
{

inline constexpr int kZoneCount = 64;   // keygroups por programa en el contrato
inline constexpr int kMaxVoices = 8;    // polifonia del S900/S950 (8 voces)
inline constexpr int kPresetCount = 4;
inline constexpr int kFilterStages = 3; // filtro resonante de 6. orden
inline constexpr std::uint64_t kQ32One = std::uint64_t{1} << 32;

/** Orden: los 38 campos de `patchFields[]` y luego los 18 de `performTrims[]`. */
enum class ParamId : int
{
    LowKey, HighKey, VelocitySwitch,
    VcaAttack, VcaDecay, VcaSustain, VcaRelease,
    VelToFilter, KeyToFilter, VelToAttack, VelToRelease, VelToLoudness,
    WarpVelocity, WarpDepth, WarpTime,
    LfoDelay, LfoRate, LfoDepth, LfoAftertouch, LfoModwheel,
    OutputPort, VcfAmount, VcfAttack, VcfDecay, VcfSustain, VcfRelease,
    SoftFine, SoftTranspose, SoftFilter, SoftLoudness,
    LoudFine, LoudTranspose, LoudFilter, LoudLoudness,
    ConstantPitch, LfoDesync, OneShot, VelocityReleaseOn,
    VcfCutoffTrim, VcfAmountTrim, VcaAttackTrim, VcaDecayTrim,
    VcaSustainTrim, VcaReleaseTrim, VcfAttackTrim, VcfDecayTrim,
    VcfSustainTrim, VcfReleaseTrim, LfoRateTrim, LfoDelayTrim,
    LfoDepthTrim, VelToFilterTrim, VelToLoudnessTrim,
    LfoToFilter, Resonance, LfoShape,
    Count
};

inline constexpr int kParamCount = static_cast<int>(ParamId::Count);

struct ParamInfo
{
    const char* key;
    float lo;
    float hi;
    float def;
};

inline constexpr ParamInfo kParamInfo[kParamCount] = {
    {"lowKey",0,127,0}, {"highKey",0,127,127}, {"velocitySwitch",1,128,128},
    {"vcaAttack",0,99,10}, {"vcaDecay",0,99,30}, {"vcaSustain",0,99,80}, {"vcaRelease",0,99,20},
    {"velToFilter",0,99,0}, {"keyToFilter",0,99,50}, {"velToAttack",0,99,0},
    {"velToRelease",-50,50,0}, {"velToLoudness",0,99,20},
    {"warpVelocity",0,99,0}, {"warpDepth",-50,50,0}, {"warpTime",0,99,0},
    {"lfoDelay",0,99,0}, {"lfoRate",0,99,30}, {"lfoDepth",0,99,0},
    {"lfoAftertouch",0,50,0}, {"lfoModwheel",0,50,0},
    {"outputPort",0,10,0}, {"vcfAmount",-50,50,0},
    {"vcfAttack",0,99,10}, {"vcfDecay",0,99,30}, {"vcfSustain",0,99,60}, {"vcfRelease",0,99,20},
    {"softFine",0,255,0}, {"softTranspose",-50,50,0}, {"softFilter",0,99,70}, {"softLoudness",-50,50,0},
    {"loudFine",0,255,0}, {"loudTranspose",-50,50,0}, {"loudFilter",0,99,80}, {"loudLoudness",-50,50,0},
    {"constantPitch",0,1,0}, {"lfoDesync",0,1,0}, {"oneShot",0,1,0}, {"velocityReleaseOn",0,1,0},
    {"vcfCutoffTrim",-99,99,0}, {"vcfAmountTrim",-50,50,0},
    {"vcaAttackTrim",-99,99,0}, {"vcaDecayTrim",-99,99,0},
    {"vcaSustainTrim",-99,99,0}, {"vcaReleaseTrim",-99,99,0},
    {"vcfAttackTrim",-99,99,0}, {"vcfDecayTrim",-99,99,0},
    {"vcfSustainTrim",-99,99,0}, {"vcfReleaseTrim",-99,99,0},
    {"lfoRateTrim",-99,99,0}, {"lfoDelayTrim",-99,99,0},
    {"lfoDepthTrim",0,99,0}, {"velToFilterTrim",0,99,0}, {"velToLoudnessTrim",0,99,0},
    {"lfoToFilter",0,99,0}, {"resonance",0,99,0}, {"lfoShape",0,3,0},
};
static_assert(sizeof(kParamInfo) / sizeof(kParamInfo[0]) == kParamCount,
              "La tabla y el enum de parametros deben avanzar juntos");

struct EnvState
{
    float value {0.0f};
    float elapsed {0.0f};
    int stage {0}; // 0 apagada, 1 ataque, 2 decay, 3 sustain, 4 release
};

struct LfoState
{
    double phase {0.0};
    float elapsed {0.0f};
};

using ParamArray = std::array<float, kParamCount>;

struct Zone
{
    // Un keygroup del S950 tiene SUS PROPIAS envolventes, LFO, warpeo y filtro.
    // Copiar solo el keygroup 0 a parametros globales borraria la diferencia
    // entre keygroups, que es justo lo que hace que un programa suene como suena.
    ParamArray params {};
    bool hasParams {false};
    int lowKey {0};
    int highKey {-1}; // no configurada
    int velocitySwitch {128}; // 128 = una sola zona, como en el disco
    abd::rompler::WaveHandle soft {abd::rompler::kInvalidWaveHandle};
    abd::rompler::WaveHandle loud {abd::rompler::kInvalidWaveHandle};
    // Cada zona de velocidad tiene su PROPIA afinacion, corte y ganancia.
    // Compartirlos borraria la diferencia que el 54% de los keygroups de dos
    // zonas guarda en el disco.
    float fineCents {0.0f};
    int transpose {0};
    int filterPanel {70};
    float loudness {0.0f};
    float loudFineCents {0.0f};
    int loudTranspose {0};
    int loudFilterPanel {70};
    float loudLoudness {0.0f};
    bool constantPitch {false};
    bool lfoDesync {false};
    bool oneShot {false};
    bool velocityReleaseOn {false};
};

struct Voice
{
    bool active {false};
    bool gate {false};
    bool oneShot {false};
    bool finished {false};
    int note {-1};
    int age {0};
    int zoneIndex {-1};
    abd::rompler::WaveHandle handle {abd::rompler::kInvalidWaveHandle};
    float velocity {1.0f};
    float fineCents {0.0f};
    int filterPanel {70};
    float level {1.0f};
    std::uint64_t phaseQ32 {0};
    EnvState amp {};
    EnvState filt {};
    LfoState lfo {};
    float warpElapsed {0.0f};
    int filterUpdate {0}; // los coeficientes se retunan cada unos cuantos samples
    AkaiS950ButterworthFilter filters[kFilterStages] {};
};

using ZoneArray = std::array<Zone, kZoneCount>;

//---- Primivas RT: todas noexcept, sin asignacion --------------------------------
int paramIndex(std::string_view key) noexcept;
float paramValue(const ParamArray& params, ParamId id) noexcept;
int effectivePanel(const ParamArray& params, ParamId field, ParamId trim) noexcept;
int findZone(const ZoneArray& zones, int note, int velocity) noexcept;
float lfoValue(int shape, double phase) noexcept;
void outputGains(int port, float& left, float& right) noexcept;
float advancePcm(const abd::rompler::WaveAsset& wave, std::uint64_t& phaseQ32,
                 std::uint64_t increment, bool looping, int loopStart, int loopEnd) noexcept;
void advanceEnvelope(EnvState& env, float attackS, float decayS, float sustain,
                     float releaseS, float dt, bool gate, bool stepped) noexcept;

} // namespace abd::synth::akai_s950
