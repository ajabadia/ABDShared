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
} // namespace

bool Mc303SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    return renderBlockWithMidi(outL, outR, numSamples, nullptr, 0);
}

bool Mc303SoundEngine::renderBlockWithMidi(float* outL, float* outR, int numSamples,
                                           const abd::synth::MidiEvent* events, std::size_t eventCount) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return false;
    ScopedFtzDaz ftzGuard; (void)ftzGuard;
    if (events != nullptr && eventCount > 0)
    {
        int cursor = 0;
        bool anyProduced = false;
        for (std::size_t i = 0; i < eventCount; ++i)
        {
            const int evPos = std::clamp(events[i].samplePosition, cursor, numSamples);
            if (evPos > cursor)
            {
                anyProduced = renderSubBlock(outL + cursor, outR + cursor, evPos - cursor) || anyProduced;
                cursor = evPos;
            }
            processMidiEvent(events[i]);
        }
        if (cursor < numSamples)
            anyProduced = renderSubBlock(outL + cursor, outR + cursor, numSamples - cursor) || anyProduced;
        return anyProduced;
    }
    return renderSubBlock(outL, outR, numSamples);
}

bool Mc303SoundEngine::renderSubBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (arpeggiator_.isEnabled() || arpeggiator_.hasSoundingNotes())
    {
        std::array<abd::synth::GrooveArpeggiator::NoteEvent, 64> evBuf {};
        std::size_t evCount = 0;
        arpeggiator_.generate(numSamples, [&](const abd::synth::GrooveArpeggiator::NoteEvent& ev) noexcept {
            if (evCount < evBuf.size()) evBuf[evCount++] = ev;
        });
        if (evCount > 0)
        {
            std::sort(evBuf.begin(), evBuf.begin() + static_cast<std::ptrdiff_t>(evCount),
                [](const auto& a, const auto& b) { return a.sampleOffset < b.sampleOffset; });
            int cursor = 0;
            bool anyProduced = false;
            for (std::size_t i = 0; i < evCount; ++i)
            {
                const int evPos = std::clamp(evBuf[i].sampleOffset, cursor, numSamples);
                if (evPos > cursor)
                {
                    anyProduced = renderAudioSpan(outL + cursor, outR + cursor, evPos - cursor) || anyProduced;
                    cursor = evPos;
                }
                if (evBuf[i].isNoteOn) triggerNoteOnDirect(evBuf[i].note, evBuf[i].velocity);
                else triggerNoteOffDirect(evBuf[i].note);
            }
            if (cursor < numSamples)
                anyProduced = renderAudioSpan(outL + cursor, outR + cursor, numSamples - cursor) || anyProduced;
            return anyProduced;
        }
    }
    return renderAudioSpan(outL, outR, numSamples);
}

bool Mc303SoundEngine::renderAudioSpan(float* outL, float* outR, int numSamples) noexcept
{
    nrpnTimeoutSamples_ += numSamples;
    if (nrpnTimeoutSamples_ > static_cast<int>(sampleRate_ * 0.5)) { nrpn_.reset(); nrpnTimeoutSamples_ = 0; }
    const int activeVoices = getActiveVoiceCount();
    const bool fxIdle = state_.fxBypassInternal || (fxTailSilentSamples_ >= static_cast<int>(sampleRate_ * 0.25));
    if (activeVoices == 0 && fxIdle && !circuitBreakerTripped_)
    {
        std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        return false;
    }

    const float cutoffScale = abd::dsp::exp2(modInputs_[static_cast<std::size_t>(ControlInputId::CutoffOffset)] * 4.0f);
    const float resoAdd = modInputs_[static_cast<std::size_t>(ControlInputId::ResonanceOffset)] * 0.5f;
    const float envDepthAdd = modInputs_[static_cast<std::size_t>(ControlInputId::FilterEnvDepth)];
    const float lfoDepthAdd = modInputs_[static_cast<std::size_t>(ControlInputId::LfoDepth)];
    const float modWheel = std::clamp(modWheel01_ + transport_.modWheel01, 0.0f, 1.0f);
    const float panMod = std::clamp(modInputs_[static_cast<std::size_t>(ControlInputId::PanOffset)], -1.0f, 1.0f);
    const float panL = (panMod > 0.0f) ? (1.0f - panMod) : 1.0f, panR = (panMod < 0.0f) ? (1.0f + panMod) : 1.0f;
    const float targetLevel = std::clamp(state_.toneLevel * expression01_ * (1.0f + modInputs_[static_cast<std::size_t>(ControlInputId::LevelOffset)]), 0.0f, 2.0f);
    float effLfoHz = state_.lfoRateHz * std::clamp(abd::dsp::exp2(modInputs_[static_cast<std::size_t>(ControlInputId::LfoRate)] * 2.0f), 0.25f, 4.0f);
    if (state_.lfoBpmSync)
    {
        static constexpr float kDivs[8] = { 0.25f, 0.5f, 1.0f, 2.0f, 3.0f, 4.0f, 6.0f, 8.0f };
        const float bpm = (transport_.bpm > 10.0) ? static_cast<float>(transport_.bpm) : 120.0f;
        const float norm = std::clamp(std::log(std::max(effLfoHz, 0.05f) / 0.05f) / std::log(400.0f), 0.0f, 1.0f);
        effLfoHz = (std::max(bpm, 20.0f) / 60.0f) * kDivs[std::clamp(static_cast<int>(std::lround(norm * 7.0f)), 0, 7)];
    }

    int offset = 0;
    float blockPeak = 0.0f;
    while (offset < numSamples)
    {
        const int chunk = std::min(numSamples - offset, kMaxBlockSamples);
        const std::size_t bytes = static_cast<std::size_t>(chunk) * sizeof(float);
        std::memset(dryL_.data(), 0, bytes);   std::memset(dryR_.data(), 0, bytes);
        std::memset(revInL_.data(), 0, bytes); std::memset(revInR_.data(), 0, bytes);
        std::memset(choInL_.data(), 0, bytes); std::memset(choInR_.data(), 0, bytes);
        std::memset(dlyInL_.data(), 0, bytes); std::memset(dlyInR_.data(), 0, bytes);
        for (int s = 0; s < chunk; ++s)
        {
            smoothCutoffHz_ += (state_.tvfCutoffHz - smoothCutoffHz_) * smoothAlpha_;
            smoothReso_ += (state_.tvfResonance - smoothReso_) * smoothAlpha_;
            smoothPan_ += (state_.tonePan - smoothPan_) * smoothAlpha_;
            smoothPitchBendSt_ += (midiPitchBendSt_ - smoothPitchBendSt_) * smoothAlpha_;
            const float masterPitchSt = transport_.masterTuneSemitones + transport_.pitchBendSemitones + smoothPitchBendSt_
                + modInputs_[static_cast<std::size_t>(ControlInputId::PitchOffset)] * 24.0f;
            for (auto& v : voices_)
            {
                if (!v.isActive()) continue;
                const float at = std::max(channelAftertouch01_, polyAftertouch_[static_cast<std::size_t>(v.getMidiNote())]);
                const VoiceModFrame mf { masterPitchSt, modWheel, cutoffScale, resoAdd, envDepthAdd, effLfoHz,
                                         lfoDepthAdd, smoothCutoffHz_, smoothReso_, smoothPan_, at };
                v.renderSample(state_, mf, dryL_[s], dryR_[s], revInL_[s], revInR_[s], choInL_[s], choInR_[s], dlyInL_[s], dlyInR_[s]);
            }
        }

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

        if (choOn) { chorus_.setParameters(state_.fxChorusMacro, state_.fxChorusRate, state_.fxChorusDepth, state_.fxChorusFeedback, 1.0f); chorus_.process(choInL_.data(), choInR_.data(), choOutL_.data(), choOutR_.data(), chunk); }
        else if (choWasActive_) chorus_.reset();
        choWasActive_ = choOn;

        if (dlyOn)
        {
            delay_.setParameters(state_.fxDelayMacro, std::clamp(state_.fxDelayTimeMs / 1000.0f, 0.0f, 1.0f),
                                 0.5f + 0.5f * std::clamp(state_.fxDelayFeedback, 0.0f, 1.0f), 0.25f, 1.0f);
            delay_.process(dlyInL_.data(), dlyInR_.data(), dlyOutL_.data(), dlyOutR_.data(), chunk);
        } else if (dlyWasActive_) delay_.reset();
        dlyWasActive_ = dlyOn;

        bool tripped = false;
        for (int s = 0; s < chunk; ++s)
        {
            smoothLevel_ += (targetLevel - smoothLevel_) * smoothAlpha_;
            float l = dryL_[s], r = dryR_[s];
            if (revOn) { l += revOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kReverbSend127; r += revOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kReverbSend127; }
            if (choOn) { l += choOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kChorusSend127; r += choOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kChorusSend127; }
            if (dlyOn) { l += dlyOutL_[s] * abd::dsp::RolandGsMc303FxProfile::kDelaySend127;  r += dlyOutR_[s] * abd::dsp::RolandGsMc303FxProfile::kDelaySend127; }
            l = sanitizeSample(softClipMaster(l * smoothLevel_ * panL), tripped);
            r = sanitizeSample(softClipMaster(r * smoothLevel_ * panR), tripped);
            outL[offset + s] = l; outR[offset + s] = r;
            blockPeak = std::max(blockPeak, std::max(std::fabs(l), std::fabs(r)));
        }
        if (tripped)
        {
            circuitBreakerTripped_ = true; reverb_.reset(); chorus_.reset(); delay_.reset();
            revWasActive_ = choWasActive_ = dlyWasActive_ = false;
            for (auto& v : voices_) v.reset(); allocator_.reset();
        }
        offset += chunk;
    }

    if (activeVoices == 0 && blockPeak < 1e-6f)
    {
        fxTailSilentSamples_ += numSamples;
        if (fxTailSilentSamples_ >= static_cast<int>(sampleRate_ * 0.25))
        {
            reverb_.reset(); chorus_.reset(); delay_.reset();
            revWasActive_ = choWasActive_ = dlyWasActive_ = false;
            circuitBreakerTripped_ = false;
        }
    }
    else fxTailSilentSamples_ = 0;
    return true;
}

void Mc303SoundEngine::processBlockBypassed(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return;
    std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
    std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
    if (state_.fxBypassInternal) return;
    for (int offset = 0; offset < numSamples;)
    {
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
