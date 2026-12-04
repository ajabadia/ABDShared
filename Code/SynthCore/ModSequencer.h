/*
  ==============================================================================

    ModSequencer.h
    Mod sequencer de 6 pistas x 16 pasos (2 timbres x 3 filas) sobre
    ControlSequencer. Promovido desde ABDMS2000 sin dependencias de JUCE.

  ==============================================================================
*/

#pragma once

#include "SynthCore/ControlSequencer.h"

#include <array>
#include <cstddef>
#include <cstdint>

namespace abd::synth
{

enum class ModSeqMotion : std::uint8_t
{
    Step = 0,
    Smooth
};

enum class ModSeqMode : std::uint8_t
{
    Forward = 0,
    Backward,
    Bounce,
    Random
};

/** 31 destinos reales del MS2000, en el orden del hardware. */
enum class ModSeqDest : std::uint8_t
{
    None = 0,
    Pitch,
    StepLength,
    Portamento,
    Osc1Ctrl1,
    Osc1Ctrl2,
    Osc2Semi,
    Osc2Tune,
    Osc1Level,
    Osc2Level,
    NoiseLevel,
    Cutoff,
    Resonance,
    Eg1Int,
    KbdTrk,
    AmpLevel,
    Panpot,
    Eg1Attack,
    Eg1Decay,
    Eg1Sustain,
    Eg1Release,
    Eg2Attack,
    Eg2Decay,
    Eg2Sustain,
    Eg2Release,
    Lfo1Freq,
    Lfo2Freq,
    Patch1Int,
    Patch2Int,
    Patch3Int,
    Patch4Int
};

struct ModSeqTrack
{
    ModSeqDest destination{ModSeqDest::None};
    ModSeqMotion motion{ModSeqMotion::Step};
    ModSeqMode mode{ModSeqMode::Forward};
    bool oneShot{false};
    int length{16};
    std::array<float, 16> steps{};
};

/**
 * @brief Seis filas de 16 pasos con reloj comun (timbre 1: 0-2, timbre 2: 3-5).
 */
class ModSequencer
{
public:
    static constexpr std::size_t kTracksPerTimbre = 3;
    static constexpr std::size_t kNumTracks = kTracksPerTimbre * 2;
    static constexpr std::size_t kNumSteps = 16;

    ModSequencer() = default;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;

    void setEnabled(bool enabled) noexcept { enabled_ = enabled; }
    [[nodiscard]] bool isEnabled() const noexcept { return enabled_; }

    void setTempoBPM(float bpm) noexcept;
    void setSyncResolution(int index) noexcept;
    void setTimbreSyncResolution(bool second, int index) noexcept;
    [[nodiscard]] static float syncResolutionToStepsPerBeat(int index) noexcept;

    [[nodiscard]] ModSeqTrack& getTrack(std::size_t index) noexcept { return tracks_[index % kNumTracks]; }
    [[nodiscard]] const ModSeqTrack& getTrack(std::size_t index) const noexcept
    {
        return tracks_[index % kNumTracks];
    }

    /** Reinicia las filas indicadas (por defecto, todas). */
    void triggerKeySync(std::size_t firstTrack = 0, std::size_t count = kNumTracks) noexcept;
    void advanceClock(int numSamples) noexcept;

    [[nodiscard]] float getTrackOutput(std::size_t trackIndex) const noexcept;
    [[nodiscard]] int getCurrentStepIndex(std::size_t trackIndex) const noexcept
    {
        return cores_[trackIndex % kNumTracks].getCurrentStep();
    }

private:
    void syncTrackCore(std::size_t trackIndex) noexcept;

    double sampleRate_{44100.0};
    bool enabled_{false};
    float bpm_{120.0f};
    std::array<float, 2> syncStepsPerBeat_{4.0f, 4.0f};

    std::array<ModSeqTrack, kNumTracks> tracks_{};
    std::array<ControlSequencer, kNumTracks> cores_{};
};

} // namespace abd::synth
