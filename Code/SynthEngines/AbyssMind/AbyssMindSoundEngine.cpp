#include "AbyssMindSoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::engines
{
namespace
{
constexpr float kSilenceThreshold = 1.0e-5f;

constexpr EngineControlInputDescriptor kControlInputs[] = {
    { 1, "cutoff_offset",      "VCF Cutoff",    abd::synth::role::kFilterCutoff,       -1.0f, 1.0f, 1.0f },
    { 2, "resonance_offset",   "Resonance",     abd::synth::role::kFilterResonance,    -1.0f, 1.0f, 1.0f },
    { 3, "env_depth_offset",   "VCF Env Mod",   abd::synth::role::kFilterEnvDepth,     -1.0f, 1.0f, 1.0f },
    { 4, "pulse_width_offset", "Pulse Width",   abd::synth::role::kOsc1PulseWidth,     -1.0f, 1.0f, 1.0f },
    { 5, "lfo_depth_offset",   "LFO Depth",     abd::synth::role::kLfo1Depth,          -1.0f, 1.0f, 1.0f },
    { 6, "level_offset",       "Part Volume",   abd::synth::role::kPartVolume,         -1.0f, 1.0f, 1.0f },
    { 7, "pan_offset",         "Part Pan",      abd::synth::role::kPartPan,            -1.0f, 1.0f, 1.0f },
    { 8, "glide_offset",       "Portamento",    abd::synth::role::kPortamentoGlideTime,-1.0f, 1.0f, 1.0f },
};
} // namespace

AbyssMindSoundEngine::AbyssMindSoundEngine() noexcept
{
    chorus_.prepare(44100.0);
    fxRack_.prepare(44100.0, 512);
    controlSeq_.prepare(44100.0);
    controlSeq_.setStraightSwing(true);
    for (int i = 0; i < kMaxVoices; ++i)
    {
        voices_[static_cast<std::size_t>(i)].initializeVoicePersonality(i);
        voices_[static_cast<std::size_t>(i)].setCalibration(&calibration_);
    }
    (void)loadFactoryPreset(0);
}

void AbyssMindSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    chorus_.prepare(sampleRate_);
    fxRack_.prepare(sampleRate_, maxBlockSize);
    controlSeq_.prepare(sampleRate_);
    controlSeq_.setStraightSwing(true);
    for (int i = 0; i < kMaxVoices; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        v.prepare(sampleRate_);
        v.initializeVoicePersonality(i);
        v.setCalibration(&calibration_);
    }
    syncControlSeq();
    syncVoices();
}

void AbyssMindSoundEngine::reset() noexcept
{
    controlInputs_.fill(0.0f);
    chorus_.reset();
    fxRack_.reset();
    controlSeq_.reset();
    lastSeqStep_ = -1;
    fxTailSilentBlocks_ = kMaxFxTailSilentBlocks;
    transport_ = {};
    allNotesOff();
    syncVoices();
}

int AbyssMindSoundEngine::activeVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& v : voices_)
    {
        if (v.isActive())
            ++count;
    }
    return count;
}

float AbyssMindSoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto idx = static_cast<std::size_t>(id);
    return (idx < kControlSlotCount) ? controlInputs_[idx] : 0.0f;
}

int AbyssMindSoundEngine::allocateVoiceSlot(int midiNote) noexcept
{
    for (int i = 0; i < kMaxVoices; ++i)
    {
        const auto& v = voices_[static_cast<std::size_t>(i)];
        if (v.isActive() && v.getMidiNote() == midiNote)
            return i;
    }
    for (int i = 0; i < kMaxVoices; ++i)
    {
        if (!voices_[static_cast<std::size_t>(i)].isActive())
            return i;
    }
    int oldest = 0;
    for (int i = 1; i < kMaxVoices; ++i)
    {
        if (voiceAges_[static_cast<std::size_t>(i)] < voiceAges_[static_cast<std::size_t>(oldest)])
            oldest = i;
    }
    return oldest;
}

void AbyssMindSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01 * (1.0f + std::clamp(accent01, 0.0f, 1.0f) * 0.25f), 0.01f, 1.0f);
    const int slot = allocateVoiceSlot(note);
    voiceAges_[static_cast<std::size_t>(slot)] = ++noteCounter_;
    fxTailSilentBlocks_ = 0;
    if (seqState_.enabled && seqState_.keySync > 0)
    {
        controlSeq_.reset();
        lastSeqStep_ = -1;
    }
    voices_[static_cast<std::size_t>(slot)].startNote(note, vel, static_cast<float>(slot) / static_cast<float>(kMaxVoices));
}

void AbyssMindSoundEngine::noteOff(int midiNote) noexcept
{
    for (auto& v : voices_)
    {
        if (v.isActive() && v.getMidiNote() == midiNote)
            v.stopNote(false);
    }
}

void AbyssMindSoundEngine::allNotesOff() noexcept
{
    for (auto& v : voices_)
        v.stopNote(true);
}

bool AbyssMindSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;
    const int voicesActive = activeVoiceCount();
    const bool fxActive = fxRack_.hasActiveFx();
    if (voicesActive == 0 && (!fxActive || fxTailSilentBlocks_ >= kMaxFxTailSilentBlocks))
        return false;

    std::fill_n(outL, numSamples, 0.0f);
    std::fill_n(outR, numSamples, 0.0f);

    if (voicesActive > 0)
    {
        const float pitchBendNorm = std::clamp(transport_.pitchBendSemitones / 2.0f, -1.0f, 1.0f);
        const float modWheelNorm = std::clamp(transport_.modWheel01, 0.0f, 1.0f);
        const float touchNorm = std::clamp(transport_.aftertouch01, 0.0f, 1.0f);
        if (seqState_.enabled)
            controlSeq_.setMasterBpm(transport_.bpm > 20.0f ? transport_.bpm : 120.0f);

        int rendered = 0;
        while (rendered < numSamples)
        {
            const int n = std::min(numSamples - rendered, kSeqBufSize);
            const float* seqPtr = nullptr;
            const std::uint8_t* trigPtr = nullptr;
            if (seqState_.enabled)
            {
                for (int i = 0; i < n; ++i)
                {
                    controlSeqBuf_[static_cast<std::size_t>(i)] = controlSeq_.nextSample();
                    const int curStep = controlSeq_.getCurrentStep();
                    controlSeqTrigBuf_[static_cast<std::size_t>(i)] = (curStep != lastSeqStep_) ? 1u : 0u;
                    lastSeqStep_ = curStep;
                }
                seqPtr = controlSeqBuf_.data();
                trigPtr = controlSeqTrigBuf_.data();
            }
            for (auto& v : voices_)
            {
                if (v.isActive())
                {
                    v.setExternalModulation(ABD::ModSource::kPitchBend, pitchBendNorm);
                    v.setExternalModulation(ABD::ModSource::kModWheel, modWheelNorm);
                    v.setExternalModulation(ABD::ModSource::kKeyPressure, touchNorm);
                    v.process(outL, outR, rendered, n, modMatrix_, nullptr, nullptr, -1.0f, -1.0f, seqPtr, trigPtr);
                }
            }
            rendered += n;
        }
    }

    const float levelDb = std::clamp(patch_.levelDb + modOf(ControlInputId::LevelOffset) * 18.0f, -60.0f, 6.0f);
    const float masterGain = (levelDb <= -59.5f) ? 0.0f : std::pow(10.0f, levelDb / 20.0f);
    const float pan = std::clamp(patch_.pan + modOf(ControlInputId::PanOffset), -1.0f, 1.0f);
    const float gainL = masterGain * std::sqrt(0.5f * (1.0f - pan)) * 1.41421356f;
    const float gainR = masterGain * std::sqrt(0.5f * (1.0f + pan)) * 1.41421356f;
    const float driveAmt = std::clamp(patch_.drive, 0.0f, 1.0f);
    const float driveGain = 1.0f + driveAmt * 3.5f;
    const float chorusMix = std::clamp(patch_.chorusSend, 0.0f, 1.0f) * 0.65f;

    for (int i = 0; i < numSamples; ++i)
    {
        float l = outL[i] * gainL;
        float r = outR[i] * gainR;
        if (driveAmt > 0.001f)
        {
            l = std::tanh(l * driveGain) / std::tanh(driveGain);
            r = std::tanh(r * driveGain) / std::tanh(driveGain);
        }
        if (chorusMix > 0.001f)
        {
            l = chorus_.processSample(0, l, 0.45f, chorusMix);
            r = chorus_.processSample(1, r, 0.45f, chorusMix);
            chorus_.advance(0.65f);
        }
        outL[i] = l;
        outR[i] = r;
    }

    if (fxActive)
        fxRack_.process(outL, outR, numSamples);

    float peak = 0.0f;
    for (int i = 0; i < numSamples; ++i)
        peak = std::max(peak, std::max(std::fabs(outL[i]), std::fabs(outR[i])));

    if (voicesActive == 0)
        fxTailSilentBlocks_ = (peak <= kSilenceThreshold) ? (fxTailSilentBlocks_ + 1) : 0;
    else
        fxTailSilentBlocks_ = 0;

    return (voicesActive > 0) || (peak > kSilenceThreshold);
}

const EngineControlInputDescriptor* AbyssMindSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = sizeof(kControlInputs) / sizeof(kControlInputs[0]);
    return kControlInputs;
}

void AbyssMindSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (valuesByDestId == nullptr || arraySize == 0)
    {
        clearControlInputs();
        return;
    }
    controlInputs_.fill(0.0f);
    for (const auto& d : kControlInputs)
    {
        if (d.id < arraySize && d.id < kControlSlotCount)
            controlInputs_[d.id] = std::clamp(valuesByDestId[d.id], -1.0f, 1.0f);
    }
    syncVoices();
}

void AbyssMindSoundEngine::clearControlInputs() noexcept
{
    controlInputs_.fill(0.0f);
    syncVoices();
}

void AbyssMindSoundEngine::setTransportContext(const EngineTransportContext& ctx) noexcept
{
    transport_ = ctx;
    if (transport_.bpm > 20.0f)
        controlSeq_.setMasterBpm(transport_.bpm);
    syncVoices();
}

} // namespace abd::engines
