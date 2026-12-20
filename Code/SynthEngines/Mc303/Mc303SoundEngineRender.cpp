#include "Mc303SoundEngine.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstring>

#if defined(__SSE__) || defined(_M_X64) || (defined(_M_IX86_FP) && _M_IX86_FP >= 1)
#include <xmmintrin.h>
#endif
#if defined(__SSE3__) || defined(_M_X64)
#include <pmmintrin.h>
#endif

namespace abd::synth::mc303
{
namespace
{
struct ScopedFtzDaz
{
#if defined(__SSE__) || defined(_M_X64) || (defined(_M_IX86_FP) && _M_IX86_FP >= 1)
    unsigned int prevMxcsr { 0 };
    ScopedFtzDaz() noexcept : prevMxcsr(_mm_getcsr()) { _mm_setcsr(prevMxcsr | 0x8040u); }
    ~ScopedFtzDaz() noexcept { _mm_setcsr(prevMxcsr); }
#else
    ScopedFtzDaz() noexcept = default;
#endif
};

int stealVoiceSlot(const std::array<Mc303Voice, kMaxVoices>& voices,
                   abd::synth::VoiceAllocator<kMaxVoices>& alloc, int note) noexcept
{
    std::array<abd::synth::StealHint, kMaxVoices> hints {};
    for (int i = 0; i < kMaxVoices; ++i)
    {
        const auto& v = voices[static_cast<std::size_t>(i)];
        hints[static_cast<std::size_t>(i)] = {
            i, v.getMidiNote(), v.isActive(), v.isKeyHeld(), v.isSustained(),
            v.isReleasing(), v.getEnvLevel(), v.getTriggerStamp()
        };
    }
    const int slot = alloc.findVoiceToSteal(hints.data(), kMaxVoices, note);
    alloc.commitAllocation(slot, note);
    return slot;
}
} // namespace

const abd::rompler::WaveAsset* Mc303SoundEngine::resolvePartialWave(
    const Mc303PartialParams& pp, int midiNote, int& outRootKey) const noexcept
{
    outRootKey = 60;
    if (vaFallbackActive_ || !bankIndex_.isValid()) return nullptr;
    std::uint16_t waveIdx = pp.waveIndex;
    const int nSplits = std::min<int>(pp.splitCount, kMaxSplits);
    for (int i = 0; i < nSplits; ++i)
    {
        const auto& sp = pp.splits[static_cast<std::size_t>(i)];
        if (midiNote >= sp.lowNote && midiNote <= sp.highNote) { waveIdx = sp.waveSlot; outRootKey = sp.rootKey; break; }
    }
    if (waveIdx >= melodicHandles_.size()) return nullptr;
    const auto h = melodicHandles_[waveIdx];
    return (h != abd::rompler::kInvalidWaveHandle) ? wavePool_.get(h) : nullptr;
}

const abd::rompler::WaveAsset* Mc303SoundEngine::resolveDrumWave(const Mc303DrumPadParams& pad) const noexcept
{
    if (vaFallbackActive_ || !bankIndex_.isValid() || pad.waveIndex >= drumHandles_.size()) return nullptr;
    const auto h = drumHandles_[pad.waveIndex];
    return (h != abd::rompler::kInvalidWaveHandle) ? wavePool_.get(h) : nullptr;
}

void Mc303SoundEngine::noteOn(int midiNote, float velocity01, float /*accent01*/) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    if (vel <= 0.0f) { noteOff(note); return; }
    if (arpeggiator_.isEnabled() && !state_.drumMode)
    {
        arpeggiator_.noteOn(note, vel);
        return;
    }
    triggerNoteOnDirect(note, vel);
}

void Mc303SoundEngine::triggerNoteOnDirect(int midiNote, float velocity01) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    if (vel <= 0.0f) { triggerNoteOffDirect(note); return; }

    ++triggerCounter_;
    fxTailSilentSamples_ = 0;
    if (state_.drumMode)
    {
        const auto& pad = state_.drumPads[static_cast<std::size_t>(note)];
        if (pad.muteGroup > 0)
            for (auto& v : voices_)
                if (v.isActive() && v.getMuteGroup() == pad.muteGroup) v.startChoke();
        const int slot = stealVoiceSlot(voices_, allocator_, note);
        voices_[static_cast<std::size_t>(slot)].startDrum(pad, note, vel, triggerCounter_, resolveDrumWave(pad));
        lastNote_ = note;
        return;
    }

    int slot = 0;
    bool legatoReuse = false;
    if (state_.voiceMono)
    {
        legatoReuse = state_.voiceLegato && voices_[0].isActive() && voices_[0].isKeyHeld();
        allocator_.commitAllocation(0, note);
    }
    else
        slot = stealVoiceSlot(voices_, allocator_, note);

    int root1 = 60, root2 = 60;
    const auto* w1 = resolvePartialWave(state_.partials[0], note, root1);
    const auto* w2 = resolvePartialWave(state_.partials[1], note, root2);
    const bool usePorta = state_.voicePortaOn && (!state_.voiceLegato || legatoReuse);
    voices_[static_cast<std::size_t>(slot)].startTone(
        state_, note, vel, triggerCounter_, w1, root1, w2, root2, usePorta, legatoReuse);
    lastNote_ = note;
}

void Mc303SoundEngine::noteOff(int midiNote) noexcept {
    const int note = std::clamp(midiNote, 0, 127);
    if (arpeggiator_.isEnabled() && !state_.drumMode)
    {
        arpeggiator_.noteOff(note);
        return;
    }
    triggerNoteOffDirect(note);
}

void Mc303SoundEngine::triggerNoteOffDirect(int midiNote) noexcept {
    const int note = std::clamp(midiNote, 0, 127);
    for (int i = 0; i < kMaxVoices; ++i) {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (!v.isActive() || v.getMidiNote() != note) continue;
        if (sustainDown_ && !state_.drumMode) { v.setSustained(true); continue; }
        v.noteOff(state_); allocator_.markSlotReleased(i);
    }
}

void Mc303SoundEngine::allNotesOff() noexcept {
    arpeggiator_.allNotesOff();
    sustainDown_ = false;
    for (int i = 0; i < kMaxVoices; ++i) { voices_[i].noteOff(state_); voices_[i].setSustained(false); }
    allocator_.allNotesOff();
}

void Mc303SoundEngine::setSustainPedal(bool down) noexcept {
    sustainDown_ = down;
    if (down) return;
    for (int i = 0; i < kMaxVoices; ++i) {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (v.isActive() && v.isSustained()) { v.setSustained(false); v.noteOff(state_); allocator_.markSlotReleased(i); }
    }
}

int Mc303SoundEngine::getActiveVoiceCount() const noexcept {
    int count = 0;
    for (const auto& v : voices_) if (v.isActive()) ++count;
    return count;
}

std::uint32_t Mc303SoundEngine::getVoiceActivityMask() const noexcept {
    std::uint32_t mask = 0;
    for (int i = 0; i < kMaxVoices; ++i) if (voices_[i].isActive()) mask |= (1u << i);
    return mask;
}

bool Mc303SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept {
    return renderBlockWithMidi(outL, outR, numSamples, nullptr, 0);
}

bool Mc303SoundEngine::renderBlockWithMidi(float* outL, float* outR, int numSamples,
                                           const abd::synth::MidiEvent* events, std::size_t eventCount) noexcept {
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return false;
    ScopedFtzDaz ftzGuard; (void)ftzGuard;
    if (events != nullptr && eventCount > 0) {
        int cursor = 0; bool anyProduced = false;
        for (std::size_t i = 0; i < eventCount; ++i) {
            const int evPos = std::clamp(events[i].samplePosition, cursor, numSamples);
            if (evPos > cursor) { anyProduced = renderSubBlock(outL + cursor, outR + cursor, evPos - cursor) || anyProduced; cursor = evPos; }
            processMidiEvent(events[i]);
        }
        if (cursor < numSamples) anyProduced = renderSubBlock(outL + cursor, outR + cursor, numSamples - cursor) || anyProduced;
        return anyProduced;
    }
    return renderSubBlock(outL, outR, numSamples);
}

bool Mc303SoundEngine::renderSubBlock(float* outL, float* outR, int numSamples) noexcept {
    if (arpeggiator_.isEnabled() || arpeggiator_.hasSoundingNotes())
    {
        arpeggiator_.generate(numSamples, [&](const abd::synth::GrooveArpeggiator::NoteEvent& ev) noexcept {
            if (ev.isNoteOn) triggerNoteOnDirect(ev.note, ev.velocity);
            else triggerNoteOffDirect(ev.note);
        });
    }
    nrpnTimeoutSamples_ += numSamples;
    if (nrpnTimeoutSamples_ > static_cast<int>(sampleRate_ * 0.5)) { nrpn_.reset(); nrpnTimeoutSamples_ = 0; }
    const int activeVoices = getActiveVoiceCount();
    const bool fxIdle = state_.fxBypassInternal || (fxTailSilentSamples_ >= static_cast<int>(sampleRate_ * 0.25));
    if (activeVoices == 0 && fxIdle && !circuitBreakerTripped_) {
        std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        return false;
    }

    const float masterPitchSt = transport_.masterTuneSemitones + transport_.pitchBendSemitones + midiPitchBendSt_
        + modInputs_[static_cast<std::size_t>(ControlInputId::PitchOffset)] * 24.0f;
    const float cutoffScale = abd::dsp::exp2(modInputs_[static_cast<std::size_t>(ControlInputId::CutoffOffset)] * 4.0f);
    const float resoAdd = modInputs_[static_cast<std::size_t>(ControlInputId::ResonanceOffset)] * 0.5f;
    const float envDepthAdd = modInputs_[static_cast<std::size_t>(ControlInputId::FilterEnvDepth)];
    const float modWheel = std::clamp(modWheel01_ + transport_.modWheel01, 0.0f, 1.0f);
    const float panMod = std::clamp(modInputs_[static_cast<std::size_t>(ControlInputId::PanOffset)], -1.0f, 1.0f);
    const float panL = (panMod > 0.0f) ? (1.0f - panMod) : 1.0f, panR = (panMod < 0.0f) ? (1.0f + panMod) : 1.0f;
    const float masterGain = std::clamp(state_.toneLevel * expression01_ * (1.0f + modInputs_[static_cast<std::size_t>(ControlInputId::LevelOffset)]), 0.0f, 2.0f);
    float effLfoHz = state_.lfoRateHz;
    if (state_.lfoBpmSync) {
        static constexpr float kDivs[8] = { 0.25f, 0.5f, 1.0f, 2.0f, 3.0f, 4.0f, 6.0f, 8.0f };
        const float bpm = (transport_.bpm > 10.0) ? static_cast<float>(transport_.bpm) : 120.0f;
        const float norm = std::clamp(std::log(std::max(state_.lfoRateHz, 0.05f) / 0.05f) / std::log(400.0f), 0.0f, 1.0f);
        effLfoHz = (std::max(bpm, 20.0f) / 60.0f) * kDivs[std::clamp(static_cast<int>(std::lround(norm * 7.0f)), 0, 7)];
    }

    int offset = 0;
    float blockPeak = 0.0f;
    while (offset < numSamples) {
        const int chunk = std::min(numSamples - offset, kMaxBlockSamples);
        const std::size_t bytes = static_cast<std::size_t>(chunk) * sizeof(float);
        std::memset(dryL_.data(), 0, bytes);   std::memset(dryR_.data(), 0, bytes);
        std::memset(revInL_.data(), 0, bytes); std::memset(revInR_.data(), 0, bytes);
        std::memset(choInL_.data(), 0, bytes); std::memset(choInR_.data(), 0, bytes);
        std::memset(dlyInL_.data(), 0, bytes); std::memset(dlyInR_.data(), 0, bytes);
        for (int s = 0; s < chunk; ++s)
            for (auto& v : voices_)
                if (v.isActive())
                    v.renderSample(state_, masterPitchSt, modWheel, cutoffScale, resoAdd, envDepthAdd, effLfoHz,
                                   dryL_[s], dryR_[s], revInL_[s], revInR_[s], choInL_[s], choInR_[s], dlyInL_[s], dlyInR_[s]);

        const bool revOn = !state_.fxBypassInternal && (state_.fxReverbSend > 1e-5f);
        bool choInputNonZero = false;
        if (!state_.fxBypassInternal && state_.drumMode && state_.fxChorusSend <= 1e-5f)
            for (int s = 0; s < chunk; ++s)
                if (std::fabs(choInL_[s]) > 1e-7f || std::fabs(choInR_[s]) > 1e-7f) { choInputNonZero = true; break; }
        const bool choOn = !state_.fxBypassInternal && (state_.fxChorusSend > 1e-5f || choInputNonZero);
        const bool dlyOn = !state_.fxBypassInternal && (state_.fxDelaySend > 1e-5f);

        if (revOn) { reverb_.setParameters(state_.fxReverbMacro, state_.fxReverbTime, 1.0f); reverb_.process(revInL_.data(), revInR_.data(), revOutL_.data(), revOutR_.data(), chunk); }
        else if (revWasActive_) reverb_.reset();
        revWasActive_ = revOn;

        if (choOn) { chorus_.setParameters(state_.fxChorusMacro, 0.35f, 0.5f, 0.25f, 1.0f); chorus_.process(choInL_.data(), choInR_.data(), choOutL_.data(), choOutR_.data(), chunk); }
        else if (choWasActive_) chorus_.reset();
        choWasActive_ = choOn;

        if (dlyOn) {
            delay_.setParameters(state_.fxDelayMacro, std::clamp(state_.fxDelayTimeMs / 1000.0f, 0.0f, 1.0f),
                                 0.5f + 0.5f * std::clamp(state_.fxDelayFeedback, 0.0f, 1.0f), 0.25f, 1.0f);
            delay_.process(dlyInL_.data(), dlyInR_.data(), dlyOutL_.data(), dlyOutR_.data(), chunk);
        } else if (dlyWasActive_) delay_.reset();
        dlyWasActive_ = dlyOn;

        bool tripped = false;
        for (int s = 0; s < chunk; ++s) {
            float l = dryL_[s], r = dryR_[s];
            if (revOn) { l += revOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kReverbSend127; r += revOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kReverbSend127; }
            if (choOn) { l += choOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kChorusSend127; r += choOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kChorusSend127; }
            if (dlyOn) { l += dlyOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kDelaySend127;  r += dlyOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kDelaySend127; }
            l = sanitizeSample(l * masterGain * panL, tripped);
            r = sanitizeSample(r * masterGain * panR, tripped);
            outL[offset + s] = l; outR[offset + s] = r;
            blockPeak = std::max(blockPeak, std::max(std::fabs(l), std::fabs(r)));
        }
        if (tripped) {
            circuitBreakerTripped_ = true; reverb_.reset(); chorus_.reset(); delay_.reset();
            revWasActive_ = choWasActive_ = dlyWasActive_ = false;
            for (auto& v : voices_) v.reset(); allocator_.reset();
        }
        offset += chunk;
    }

    if (activeVoices == 0 && blockPeak < 1e-6f) {
        fxTailSilentSamples_ += numSamples;
        if (fxTailSilentSamples_ >= static_cast<int>(sampleRate_ * 0.25)) { reverb_.reset(); chorus_.reset(); delay_.reset(); revWasActive_ = choWasActive_ = dlyWasActive_ = false; }
    }
    else fxTailSilentSamples_ = 0;
    return true;
}

void Mc303SoundEngine::processBlockBypassed(float* outL, float* outR, int numSamples) noexcept {
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return;
    std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
    std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
    if (state_.fxBypassInternal) return;
    for (int offset = 0; offset < numSamples;) {
        const int chunk = std::min(numSamples - offset, kMaxBlockSamples);
        std::memset(revInL_.data(), 0, static_cast<std::size_t>(chunk) * sizeof(float));
        std::memset(revInR_.data(), 0, static_cast<std::size_t>(chunk) * sizeof(float));
        reverb_.process(revInL_.data(), revInR_.data(), revOutL_.data(), revOutR_.data(), chunk);
        chorus_.process(revInL_.data(), revInR_.data(), choOutL_.data(), choOutR_.data(), chunk);
        delay_.process(revInL_.data(), revInR_.data(), dlyOutL_.data(), dlyOutR_.data(), chunk);
        offset += chunk;
    }
}

} // namespace abd::synth::mc303
