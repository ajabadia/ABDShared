#include "SynthCore/ModSequencer.h"

#include <algorithm>
#include <array>
#include <cstdint>

namespace abd::synth
{

namespace
{
// MS2000 canonical Mod Seq Resolution -> steps per beat (indice 0..15).
constexpr std::array<float, 16> kResolutionStepsPerBeat{
    12.0f,        // 1/48
    8.0f,         // 1/32
    6.0f,         // 1/24
    4.0f,         // 1/16
    3.0f,         // 1/12
    8.0f / 3.0f,  // 3/32
    2.0f,         // 1/8
    1.5f,         // 1/6
    4.0f / 3.0f,  // 3/16
    1.0f,         // 1/4
    0.75f,        // 1/3
    2.0f / 3.0f,  // 3/8
    0.5f,         // 1/2
    0.375f,       // 2/3
    1.0f / 3.0f,  // 3/4
    0.25f         // 1/1
};

constexpr std::array<float, 16> kDefaultTrack1{
    0.15f, 0.40f, 0.75f, 0.30f, 0.90f, 0.55f, 0.20f, 0.85f,
    0.35f, 0.65f, 0.45f, 0.95f, 0.25f, 0.70f, 0.50f, 0.10f};
constexpr std::array<float, 16> kDefaultTrack2{
    0.50f, 0.50f, 0.75f, 0.50f, 0.62f, 0.50f, 0.83f, 0.50f,
    0.50f, 0.75f, 0.50f, 0.62f, 0.83f, 0.75f, 0.62f, 0.50f};
constexpr std::array<float, 16> kDefaultTrack3{
    0.20f, 0.80f, 0.30f, 0.70f, 0.10f, 0.90f, 0.40f, 0.60f,
    0.25f, 0.75f, 0.35f, 0.65f, 0.15f, 0.85f, 0.50f, 0.50f};

constexpr std::array<ControlSeqDirection, 4> kDirections{
    ControlSeqDirection::Forward,
    ControlSeqDirection::Backward,
    ControlSeqDirection::Bounce,
    ControlSeqDirection::Random};
} // namespace

float ModSequencer::syncResolutionToStepsPerBeat(int index) noexcept
{
    if (index < 0 || index > 15)
        return kResolutionStepsPerBeat[3];
    return kResolutionStepsPerBeat[static_cast<std::size_t>(index)];
}

void ModSequencer::syncTrackCore(std::size_t trackIndex) noexcept
{
    const std::size_t timbre = trackIndex / kTracksPerTimbre;
    const ModSeqTrack& track = tracks_[trackIndex];
    ControlSequencer& core = cores_[trackIndex];

    core.setEnabled(enabled_);
    core.setStraightSwing(true);
    core.setMasterBpm(bpm_);
    core.setStepQuarters(1.0f / syncStepsPerBeat_[timbre]);
    core.setLength(std::clamp(track.length, 1, 16));
    core.setOneShot(track.oneShot, true);

    const int direction = std::clamp(static_cast<int>(track.mode), 0, 3);
    core.setDirection(kDirections[static_cast<std::size_t>(direction)]);
    core.setMotion(track.motion == ModSeqMotion::Smooth ? ControlSeqMotion::SmoothLinear
                                                        : ControlSeqMotion::Step);

    for (std::size_t step = 0; step < kNumSteps; ++step)
        core.setStep(static_cast<int>(step) + 1, track.steps[step]);
}

void ModSequencer::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;

    for (std::size_t track = 0; track < kNumTracks; ++track)
    {
        const std::array<float, 16>* defaults = &kDefaultTrack1;
        if ((track % kTracksPerTimbre) == 1)
            defaults = &kDefaultTrack2;
        else if ((track % kTracksPerTimbre) == 2)
            defaults = &kDefaultTrack3;

        tracks_[track].length = static_cast<int>(kNumSteps);
        tracks_[track].steps = *defaults;
        cores_[track].setRandomSeed(0x12345678u + static_cast<std::uint32_t>(track) * 1013u);
        cores_[track].prepare(sampleRate_);
        syncTrackCore(track);
    }
    reset();
}

void ModSequencer::reset() noexcept
{
    for (std::size_t track = 0; track < kNumTracks; ++track)
    {
        syncTrackCore(track);
        cores_[track].reset();
    }
}

void ModSequencer::setTempoBPM(float bpm) noexcept
{
    bpm_ = std::clamp(bpm, 20.0f, 300.0f);
    for (std::size_t track = 0; track < kNumTracks; ++track)
        cores_[track].setMasterBpm(bpm_);
}

void ModSequencer::setSyncResolution(int index) noexcept
{
    const float stepsPerBeat = syncResolutionToStepsPerBeat(index);
    syncStepsPerBeat_[0] = stepsPerBeat;
    syncStepsPerBeat_[1] = stepsPerBeat;
    for (std::size_t track = 0; track < kNumTracks; ++track)
        cores_[track].setStepQuarters(1.0f / stepsPerBeat);
}

void ModSequencer::setTimbreSyncResolution(bool second, int index) noexcept
{
    const std::size_t timbre = second ? 1u : 0u;
    syncStepsPerBeat_[timbre] = syncResolutionToStepsPerBeat(index);
    const std::size_t first = timbre * kTracksPerTimbre;
    for (std::size_t track = first; track < first + kTracksPerTimbre; ++track)
        cores_[track].setStepQuarters(1.0f / syncStepsPerBeat_[timbre]);
}

void ModSequencer::triggerKeySync(std::size_t firstTrack, std::size_t count) noexcept
{
    const std::size_t end = std::min(kNumTracks, firstTrack + count);
    for (std::size_t track = firstTrack; track < end; ++track)
    {
        syncTrackCore(track);
        cores_[track].reset();
    }
}

void ModSequencer::advanceClock(int numSamples) noexcept
{
    if (!enabled_)
        return;
    for (std::size_t track = 0; track < kNumTracks; ++track)
    {
        syncTrackCore(track);
        cores_[track].advanceBlock(numSamples);
    }
}

float ModSequencer::getTrackOutput(std::size_t trackIndex) const noexcept
{
    if (!enabled_)
        return 0.0f;
    return cores_[trackIndex % kNumTracks].getCurrentValue();
}

} // namespace abd::synth
