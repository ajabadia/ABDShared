/*
  AkaiZ48Core.h — geometria y primitivas RT del motor Z4/Z8.

  Jerarquia del contrato `akai_z48_parameter_spec.json`: 128 keygroups, hasta
  4 zonas de velocidad por keygroup, 8 loops, 3 envolventes, 2 LFOs, 3 filtros
  y 8 ranuras de modulacion. Los offsets del CDD son del bloque `.abdbank`
  nuestro; aqui no hay offsets de disco ni de ROM.
*/
#pragma once

#include "AkaiZ48Curves.h"
#include "../StructuredRompler/RomplerWavePool.h"

#include <array>
#include <cstddef>
#include <cstdint>
#include <string_view>

namespace abd::synth::akai_z48
{

inline constexpr int kKeygroupCount = 128;
inline constexpr int kZonesPerKeygroup = 4;
inline constexpr int kLoopCount = 8;
inline constexpr int kMaxVoices = 64;
inline constexpr int kClock96kHz = 96000;
inline constexpr int kEnvelopeCount = 3;
inline constexpr int kLfoCount = 2;
inline constexpr int kFilterCount = 3;
inline constexpr int kModSlotCount = 8;
inline constexpr std::size_t kNumControlInputs = 8;

enum class GlobalParamId : int
{
    ProgramNumber, Polyphony, ProgramLoudness, ProgramTune, OutputPort,
    Fx1Send, Fx2Send, KeygroupCount, CrossfadeEnable, MuteGroup,
    Filter1Enable, Filter2Enable, Filter3Enable,
    PitchBendRange, ModWheelDepth, AftertouchDepth,
    Lfo1Shape, Lfo1Rate, Lfo1Depth, Lfo1Delay,
    Lfo2Shape, Lfo2Rate, Lfo2Depth, Lfo2Delay,
    MasterLevel, MasterPan,
    Env1Attack, Env1Decay, Env1Sustain, Env1Release,
    Env2Attack, Env2Decay, Env2Sustain, Env2Release,
    Env3Attack, Env3Decay, Env3Sustain, Env3Release,
    Filter1Cutoff, Filter1Resonance, Filter1KeyTrack,
    Filter2Cutoff, Filter2Resonance, Filter2KeyTrack,
    Filter3Cutoff, Filter3Resonance, Filter3KeyTrack,
    FilterMode, KeygroupXfadeTime, SampleFormat,
    StretchMode, StretchAmount, StretchQuality,
    OriginalTempo, TargetTempo, StretchAttack, StretchFilterClose,
    ResampleRate,
    Count
};

inline constexpr int kGlobalParamCount = static_cast<int>(GlobalParamId::Count);

struct ParamInfo
{
    const char* key;
    float lo;
    float hi;
    float def;
};

extern const ParamInfo kGlobalParamInfo[kGlobalParamCount];

struct Zone
{
    bool configured {false};
    int lowKey {0};
    int highKey {127};
    int velLow {0};
    int velHigh {127};
    int sampleId {0};
    int rootKey {60};
    int sampleStart {0};
    int sampleEnd {0};
    int loopStart {0};
    int loopEnd {0};
    int loopIndex {0};
    int playbackMode {1};
    bool oneShot {false};
    float fineCents {0.0f};
    float coarseSemitones {0.0f};
    float levelDb {0.0f};
    float pan {0.0f};
    float crossfadeIn {0.0f};
    float crossfadeOut {0.0f};
    float filterEnvDepth {0.0f};
    int lfoToPitch {0};
    int lfoToFilter {0};
    std::array<int, kLoopCount> loopStarts {};
    std::array<int, kLoopCount> loopEnds {};
    int sampleBits {24};
    int sampleChannels {2};
    int sampleRate {44100};
    int sampleLevel {80};
    abd::rompler::WaveHandle handle {abd::rompler::kInvalidWaveHandle};
    const abd::rompler::WaveAsset* asset {nullptr}; // puntero estable del pool, no duplicado
};

struct Keygroup
{
    bool configured {false};
    int lowKey {0};
    int highKey {-1};
    float tuneCents {0.0f};
    float levelDb {0.0f};
    float pan {0.0f};
    int outputPort {0};
    int muteGroup {0};
    float crossfade {0.0f};
    int envSelect {0};
    int filterSelect {0};
    std::array<Zone, kZonesPerKeygroup> zones {};
};

struct ModSlot
{
    int source {0};
    int destination {0};
    float amount {0.0f};
};

using GlobalParams = std::array<float, kGlobalParamCount>;
using KeygroupArray = std::array<Keygroup, kKeygroupCount>;
using ModSlotArray = std::array<ModSlot, kModSlotCount>;

int globalParamIndex(std::string_view key) noexcept;
float globalParam(const GlobalParams& params, GlobalParamId id) noexcept;

/** Keygroup mas estrecho que responde a la nota; -1 si ninguno la cubre. */
int findKeygroup(const KeygroupArray& keygroups, int note, int velocity) noexcept;
/** Zona de velocidad dentro del keygroup; -1 si no hay ninguna cargada. */
int findZone(const Keygroup& group, int velocity) noexcept;

/** Salidas funcionales: ALL/MONO1..8 son duales, LEFT/RIGHT son duros. */
void outputGains(int port, float& left, float& right) noexcept;

/** Dominio de los CDD: 0..99 -> -50..+50 cents, -96..0 dB -> ganancia lineal. */
float fineCentsFromWire(int wire) noexcept;
int fineWireFromCents(float cents) noexcept;
float levelGainFromDb(float db) noexcept;

/** Claves indexadas: `kg0.lowKey`, `kg0.z1.velLow`, `mod2.amount`. */
bool parseKgKey(std::string_view key, int& group, std::string_view& field) noexcept;
bool parseZoneKey(std::string_view key, int& group, int& zone,
                  std::string_view& field) noexcept;
bool parseModKey(std::string_view key, int& slot, std::string_view& field) noexcept;

} // namespace abd::synth::akai_z48
