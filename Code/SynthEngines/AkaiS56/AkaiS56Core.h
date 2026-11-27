/*
  AkaiS56Core.h — tipos, tabla de parametros y primitivas del port S5000/S6000.

  Clean-room: la tabla de parametros viene del contrato funcional, no de bytes
  ni tablas de la ROM. Toda conversion al dominio fisico vive en AkaiS56Curves.
  Sin heap, sin locks, C++20, noexcept.
*/
#pragma once

#include "AkaiS56Curves.h"
#include "AkaiS56Filter.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace abd::synth::akai_s56
{

inline constexpr int kZoneCount = 99;      // keygroups soportados por el editor
inline constexpr int kMaxVoices = 64;
inline constexpr int kLoopGuardFrames = 15;
inline constexpr std::uint64_t kQ32One = std::uint64_t{ 1 } << 32;

/** Unico indice de los 46 parametros del contrato. El orden es el del contrato. */
enum class ParamId : int
{
    RootNote, TuneFine, PlaybackMode, LoopStart, LoopEnd, LoopGuardFrames,
    CutoffFreq, Resonance, FilterType, FilterKeyTrack,
    AmpAttack, AmpDecay, AmpSustain, AmpRelease,
    FiltAttack, FiltDecay, FiltSustain, FiltRelease,
    AuxAttack, AuxDecay, AuxSustain, AuxRelease,
    Lfo1Rate, Lfo1Depth, Lfo1Delay, Lfo1Sync, Lfo1Retrigger,
    Lfo2Rate, Lfo2Depth, Lfo2Delay, Lfo2Sync, Lfo2Retrigger,
    ReverbType, ReverbDecay, ReverbLevel, ReverbPan, ReverbPreDelay,
    DelayType, DelayTime, DelayFeedback,
    ChorusType, ChorusRate, ChorusDepth, Fx1Send, Fx2Send,
    PitchBend,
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
    { "rootNote", 21.0f, 127.0f, 60.0f },
    { "tuneFine", 0.0f, 127.0f, 64.0f },
    { "playbackMode", 0.0f, 2.0f, 1.0f },
    { "loopStart", 0.0f, 65535.0f, 0.0f },
    { "loopEnd", 0.0f, 65535.0f, 1023.0f },
    { "loopGuardFrames", 15.0f, 15.0f, 15.0f },
    { "cutoffFreq", 0.0f, 100.0f, 70.0f },
    { "resonance", 0.0f, 100.0f, 25.0f },
    { "filterType", 0.0f, 2.0f, 0.0f },
    { "filterKeyTrack", 0.0f, 100.0f, 100.0f },
    { "ampAttack", 0.0f, 100.0f, 5.0f },
    { "ampDecay", 0.0f, 100.0f, 35.0f },
    { "ampSustain", 0.0f, 100.0f, 80.0f },
    { "ampRelease", 0.0f, 100.0f, 30.0f },
    { "filtAttack", 0.0f, 100.0f, 5.0f },
    { "filtDecay", 0.0f, 100.0f, 35.0f },
    { "filtSustain", 0.0f, 100.0f, 50.0f },
    { "filtRelease", 0.0f, 100.0f, 30.0f },
    { "auxAttack", 0.0f, 100.0f, 5.0f },
    { "auxDecay", 0.0f, 100.0f, 35.0f },
    { "auxSustain", 0.0f, 100.0f, 50.0f },
    { "auxRelease", 0.0f, 100.0f, 30.0f },
    { "lfo1Rate", 0.0f, 100.0f, 30.0f },
    { "lfo1Depth", 0.0f, 100.0f, 0.0f },
    { "lfo1Delay", 0.0f, 100.0f, 0.0f },
    { "lfo1Sync", 0.0f, 1.0f, 0.0f },
    { "lfo1Retrigger", 0.0f, 1.0f, 0.0f },
    { "lfo2Rate", 0.0f, 100.0f, 30.0f },
    { "lfo2Depth", 0.0f, 100.0f, 0.0f },
    { "lfo2Delay", 0.0f, 100.0f, 0.0f },
    { "lfo2Sync", 0.0f, 1.0f, 0.0f },
    { "lfo2Retrigger", 0.0f, 1.0f, 0.0f },
    { "reverbType", 0.0f, 10.0f, 2.0f },
    { "reverbDecay", 0.0f, 100.0f, 50.0f },
    { "reverbLevel", 0.0f, 100.0f, 0.0f },
    { "reverbPan", 0.0f, 100.0f, 50.0f },
    { "reverbPreDelay", 0.0f, 100.0f, 0.0f },
    { "delayType", 0.0f, 3.0f, 0.0f },
    { "delayTime", 0.0f, 100.0f, 35.0f },
    { "delayFeedback", 0.0f, 100.0f, 30.0f },
    { "chorusType", 0.0f, 5.0f, 0.0f },
    { "chorusRate", 0.0f, 100.0f, 30.0f },
    { "chorusDepth", 0.0f, 100.0f, 25.0f },
    { "fx1Send", 0.0f, 100.0f, 0.0f },
    { "fx2Send", 0.0f, 100.0f, 0.0f },
    { "pitchBend", 0.0f, 127.0f, 64.0f },
};

static_assert(sizeof(kParamInfo) / sizeof(kParamInfo[0]) == kParamCount,
              "La tabla de parametros y el enum deben avanzar juntos");

/** -1 si la clave no pertenece al contrato. */
int paramIndex(std::string_view key) noexcept;

enum class PlaybackMode : int { OneShot = 0, ForwardLoop = 1, ForwardUntilRelease = 2 };
enum class LfoWave : int { Sine = 0, Triangle = 1, Square = 2, SquarePlus = 3,
                           SquareMinus = 4, SawUp = 5, SawDown = 6, Random = 7 };

struct EnvState
{
    float value { 0.0f };
    float elapsed { 0.0f };
    int stage { 0 }; // 0 idle, 1 attack, 2 decay, 3 sustain, 4 release
};

struct LfoState
{
    double phase { 0.0 };
    float elapsed { 0.0f };
};

struct Zone
{
    int lowNote { 0 };
    int highNote { -1 }; // zona no configurada: no responde a ninguna nota
    int lowVel { 1 };    // capas por velocidad del .AKP; 1..127 por defecto
    int highVel { 127 };
    int rootKey { 60 };
    float fineCents { 0.0f };
    int loopStart { 0 };
    int loopEnd { 1023 };
    PlaybackMode mode { PlaybackMode::ForwardLoop };
    abd::rompler::WaveHandle primary { abd::rompler::kInvalidWaveHandle };
    abd::rompler::WaveHandle secondary { abd::rompler::kInvalidWaveHandle };
};

struct Layer
{
    abd::rompler::WaveHandle handle { abd::rompler::kInvalidWaveHandle };
    std::uint64_t phaseQ32 { 0 };
    EnvState amp {};
    EnvState filt {};
    EnvState aux {};
    LfoState lfo1 {};
    LfoState lfo2 {};
    AkaiFilter filter {};
    float level { 1.0f };
    float pan { 0.0f };
    float delaySeconds { 0.0f };
    float delayElapsed { 0.0f };
    bool hasPcm { false };
    bool finished { false }; // one-shot / forward-release ya han llegado al final
};

struct Voice
{
    bool active { false };
    bool gate { false };
    int note { -1 };
    int age { 0 };
    float velocity { 1.0f };
    float fineCents { 0.0f };
    Layer layers[2] {};
};

//---- Primivas RT: todas noexcept y sin asignacion --------------------------------
float envTime(float param01) noexcept;
float lfoRateHz(float param01, double bpm, bool sync) noexcept;
float lfoValue(LfoWave wave, double phase) noexcept;
int loopEndFrames(const abd::rompler::WaveAsset& wave, int requestedEnd) noexcept;
float advancePcm(const abd::rompler::WaveAsset& wave, std::uint64_t& phaseQ32,
                 std::uint64_t incQ32, bool looping, int loopStart, int loopEnd) noexcept;
void advanceEnvelope(EnvState& env, float attackS, float decayS, float sustain,
                     float releaseS, float dt, bool gate) noexcept;

} // namespace abd::synth::akai_s56
