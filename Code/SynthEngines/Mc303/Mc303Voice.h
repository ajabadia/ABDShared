#pragma once

#include "Mc303Types.h"
#include "DspCore/DspMath.h"
#include "StructuredRompler/RomplerEnvelope5Stage.h"
#include "StructuredRompler/RomplerFilterBank.h"
#include "StructuredRompler/RomplerWavePool.h"
#include "SynthCore/LfoAnalog.h"
#include "SynthCore/PolyBLEP.h"
#include "SynthCore/PortamentoGlide.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace abd::synth::mc303
{

class Mc303Voice
{
public:
    struct PartialState
    {
        abd::synth::PhaseReal phase { 0.0 };
        abd::synth::PhaseReal phaseSub1 { 0.0 };
        abd::synth::PhaseReal phaseSub2 { 0.0 };
        abd::rompler::RomplerFilterBank filter {};
        const abd::rompler::WaveAsset* pcm { nullptr };
        int rootKey { 60 };
        float pcmGain { 1.0f };
        std::uint32_t rng { 0x12345678u };
    };

    void prepare(double sr) noexcept
    {
        sampleRate_ = (sr >= 8000.0 && sr <= 384000.0) ? sr : 44100.0;
        for (auto& p : partials_) p.filter.prepare(sampleRate_);
        tvaEnv_.prepare(sampleRate_);
        tvfEnv_.prepare(sampleRate_);
        for (auto& pe : pitchEnv_) pe.prepare(sampleRate_);
        vibratoLfo_.prepare(sampleRate_);
        glide_.prepare(sampleRate_);
        reset();
    }

    void reset() noexcept
    {
        active_ = keyHeld_ = sustained_ = isDrum_ = choking_ = false;
        midiNote_ = 60; velocity_ = 0.0f; muteGroup_ = 0; triggerStamp_ = 0;
        stealFadeGain_ = 1.0f; stealFadeInc_ = 0.0f; chokeGain_ = 1.0f; chokeDec_ = 0.0f;
        for (int i = 0; i < 2; ++i)
        {
            partials_[i].phase = partials_[i].phaseSub1 = partials_[i].phaseSub2 = 0.0;
            partials_[i].filter.reset();
            partials_[i].pcm = nullptr;
            partials_[i].rootKey = 60;
            partials_[i].pcmGain = 1.0f;
            partials_[i].rng = 0x13579BDFu + static_cast<std::uint32_t>(i) * 0x9E3779B9u;
        }
        tvaEnv_.reset(); tvfEnv_.reset(); for (auto& pe : pitchEnv_) pe.reset();
        vibratoLfo_.reset(); glide_.reset(60.0f);
    }

    void startTone(const Mc303PatchState& patch, int note, float vel01, std::uint32_t stamp,
                   const abd::rompler::WaveAsset* p1Wave, int p1Root,
                   const abd::rompler::WaveAsset* p2Wave, int p2Root,
                   bool portaOn, bool legatoReuse,
                   float atkScale = 1.0f, float decScale = 1.0f, float relScale = 1.0f) noexcept
    {
        const bool wasActive = active_;
        active_ = true; keyHeld_ = true; sustained_ = false; isDrum_ = false; choking_ = false; chokeGain_ = 1.0f;
        midiNote_ = std::clamp(note, 0, 127);
        velocity_ = std::clamp(vel01, 0.0f, 1.0f);
        muteGroup_ = 0; triggerStamp_ = stamp;
        stealFadeGain_ = (wasActive && !legatoReuse) ? 0.0f : 1.0f;
        stealFadeInc_ = (wasActive && !legatoReuse)
            ? (1.0f / std::max(1.0f, static_cast<float>(sampleRate_) * (kStealFadeMs * 0.001f))) : 0.0f;

        if (!legatoReuse)
        {
            for (int i = 0; i < 2; ++i) { partials_[i].phase = partials_[i].phaseSub1 = partials_[i].phaseSub2 = 0.0; partials_[i].filter.reset(); pitchEnv_[i].reset(); }
            tvaEnv_.reset(); tvfEnv_.reset(); vibratoLfo_.trigger();
            auto modTva = patch.tvaEnv;
            modTva.t1Ms = std::clamp(modTva.t1Ms * atkScale, 0.5f, 10000.0f);
            modTva.t3Ms = std::clamp(modTva.t3Ms * decScale, 1.0f, 15000.0f);
            modTva.t4Ms = std::clamp(modTva.t4Ms * relScale, 1.0f, 20000.0f);
            tvaEnv_.noteOn(modTva, velocity_, 0.0f, 1.0f);
            tvfEnv_.noteOn(patch.tvfEnv, velocity_, 0.0f, 1.0f);
            for (int i = 0; i < 2; ++i)
            {
                const auto pEnv = abd::rompler::makeEnv4T4L(
                    0.0f, 0.0f, patch.partials[i].pitchAttackMs, patch.partials[i].pitchDecayMs, 1.0f, 10.0f, 1.0f, 0.0f, 0.0f, 0.0f);
                pitchEnv_[i].noteOn(pEnv, velocity_, 0.0f, 1.0f);
            }
        }
        partials_[0].pcm = p1Wave; partials_[0].rootKey = p1Root;
        partials_[0].pcmGain = computePcmMakeupGain(p1Wave, 0.85f, 24.0f);
        partials_[1].pcm = p2Wave; partials_[1].rootKey = p2Root;
        partials_[1].pcmGain = computePcmMakeupGain(p2Wave, 0.85f, 24.0f);
        glide_.setGlideTime(std::clamp(patch.voicePortaTimeMs / 5000.0f, 0.0f, 1.0f));
        glide_.setTargetNote(static_cast<float>(midiNote_), portaOn);
    }

    void startDrum(const Mc303DrumPadParams& pad, int note, float vel01, std::uint32_t stamp,
                   const abd::rompler::WaveAsset* wave) noexcept
    {
        const bool wasActive = active_;
        active_ = true; keyHeld_ = true; sustained_ = false; isDrum_ = true; choking_ = false; chokeGain_ = 1.0f;
        midiNote_ = std::clamp(note, 0, 127);
        velocity_ = std::clamp(vel01, 0.0f, 1.0f);
        muteGroup_ = pad.muteGroup; triggerStamp_ = stamp;
        stealFadeGain_ = wasActive ? 0.0f : 1.0f;
        stealFadeInc_ = wasActive ? (1.0f / std::max(1.0f, static_cast<float>(sampleRate_) * (kStealFadeMs * 0.001f))) : 0.0f;
        partials_[0].phase = 0.0; partials_[0].filter.reset(); partials_[0].pcm = wave; partials_[0].rootKey = pad.rootKey;
        partials_[0].pcmGain = computePcmMakeupGain(wave, 0.85f, 16.0f);
        partials_[1].pcm = nullptr;
        partials_[1].pcmGain = 1.0f;
        tvaEnv_.reset(); tvfEnv_.reset(); for (auto& pe : pitchEnv_) pe.reset();
        const float relMs = (pad.triggerMode == 0) ? pad.decayMs : 25.0f;
        const float susLvl = (pad.triggerMode == 0) ? 0.0f : 0.85f;
        tvaEnv_.noteOn(abd::rompler::makeEnv4T4L(0.0f, 0.0f, std::max(0.2f, pad.attackMs), pad.decayMs, 1.0f, relMs, 1.0f, susLvl, susLvl, 0.0f),
                       velocity_, 0.0f, 1.0f);
        glide_.reset(static_cast<float>(midiNote_));
    }

    void noteOff(const Mc303PatchState& patch) noexcept
    {
        keyHeld_ = false;
        if (isDrum_ && patch.drumPads[static_cast<std::size_t>(midiNote_)].triggerMode == 0) return;
        tvaEnv_.noteOff(); tvfEnv_.noteOff(); for (auto& pe : pitchEnv_) pe.noteOff();
    }

    void startChoke() noexcept
    {
        if (!active_ || choking_) return;
        choking_ = true;
        chokeDec_ = 1.0f / std::max(1.0f, static_cast<float>(sampleRate_) * (kMuteGroupFadeMs * 0.001f));
    }

    void renderSample(const Mc303PatchState& patch, const VoiceModFrame& mf,
                      float& outDryL, float& outDryR, float& outRevL, float& outRevR,
                      float& outChoL, float& outChoR, float& outDlyL, float& outDlyR) noexcept
    {
        if (!active_) return;
        if (stealFadeGain_ < 1.0f) stealFadeGain_ = std::min(1.0f, stealFadeGain_ + stealFadeInc_);
        if (choking_) { chokeGain_ -= chokeDec_; if (chokeGain_ <= 0.0f) { reset(); return; } }
        const float envAmp = tvaEnv_.processSample();
        if (!tvaEnv_.isActive()) { reset(); return; }
        if (isDrum_) { renderDrumSample(patch, envAmp, mf.masterPitchSt, outDryL, outDryR, outRevL, outRevR, outChoL, outChoR, outDlyL, outDlyR); return; }

        const float envFlt = tvfEnv_.processSample();
        const float envPit[2] = { pitchEnv_[0].processSample(), pitchEnv_[1].processSample() };
        vibratoLfo_.setRateHz(mf.effLfoHz);
        vibratoLfo_.setDelaySec(patch.lfoDelayMs * 0.001f);
        vibratoLfo_.setWaveform(static_cast<abd::synth::LfoAnalog::Shape>(
            patch.lfoWaveform == 0 ? 1 : (patch.lfoWaveform == 1 ? 0 : (patch.lfoWaveform == 2 ? 3 : (patch.lfoWaveform == 3 ? 2 : 5)))));
        const float lfoVal = vibratoLfo_.nextSample();
        const float vibDepth = std::clamp(patch.lfoDepth + mf.lfoDepthAdd + mf.modWheel01 * 0.35f + mf.aftertouch01 * 0.25f, 0.0f, 1.0f);
        const float baseNote = glide_.getNextPitchSemitones() + mf.masterPitchSt
            + static_cast<float>(patch.voiceOctaveShift * 12) + lfoVal * vibDepth * 1.5f;

        float sumL = 0.0f, sumR = 0.0f;
        const float vel127 = velocity_ * 127.0f, bal = patch.partBalance;
        const float pGain[2] = { std::clamp(1.0f - std::max(0.0f, bal), 0.0f, 1.0f), std::clamp(1.0f + std::min(0.0f, bal), 0.0f, 1.0f) };

        const float keyPan = ((static_cast<float>(midiNote_ - 60)) / 36.0f) * patch.tvaPanKeyfollow;
        for (int i = 0; i < 2; ++i)
        {
            const auto& pp = patch.partials[static_cast<std::size_t>(i)];
            if (!pp.enabled || vel127 < pp.velLo || vel127 > pp.velHi) continue;
            const float sig = renderPartialOsc(partials_[i], pp.vaWaveform,
                baseNote + static_cast<float>(pp.coarseSt) + pp.fineCents * 0.01f + envPit[i] * pp.pitchEnvDepthSt);
            const float envSt = (patch.tvfEnvDepth + mf.envDepthAdd) * envFlt * 48.0f
                + (velocity_ - 0.5f) * patch.tvfVelSens * 24.0f + lfoVal * patch.lfoToTvf * 24.0f + mf.aftertouch01 * 6.0f;
            const float cutHz = std::clamp(mf.smoothCutoffHz * mf.cutoffScale
                * semitonesToRatioFast(pp.cutoffOffsetSt + static_cast<float>(midiNote_ - 60) * patch.tvfKeyfollow + envSt), 20.0f, 20000.0f);
            partials_[i].filter.setParameters(abd::rompler::FilterModel::RolandTc6116Tvf, 0, cutHz,
                std::clamp(mf.smoothReso + mf.resoAdd, 0.0f, 0.98f), 0.0f, 0.0f);
            const float fSig = partials_[i].filter.processSample(sig) * pp.level * pGain[i];
            const float pPan = std::clamp(pp.pan + mf.smoothTonePan + keyPan, -1.0f, 1.0f);
            sumL += fSig * std::sqrt(0.5f * (1.0f - pPan));
            sumR += fSig * std::sqrt(0.5f * (1.0f + pPan));
        }

        const float velScale = (1.0f - std::abs(patch.tvaVelSens)) + std::abs(patch.tvaVelSens) * velocity_;
        const float g = envAmp * velScale * (1.0f + lfoVal * patch.lfoToTva * 0.5f) * stealFadeGain_ * chokeGain_ * 0.35f;
        const float sL = sumL * g, sR = sumR * g;
        outDryL += sL; outDryR += sR;
        outRevL += sL * patch.fxReverbSend; outRevR += sR * patch.fxReverbSend;
        outChoL += sL * patch.fxChorusSend; outChoR += sR * patch.fxChorusSend;
        outDlyL += sL * patch.fxDelaySend;  outDlyR += sR * patch.fxDelaySend;
    }

    [[nodiscard]] bool isActive() const noexcept { return active_; }
    [[nodiscard]] bool isKeyHeld() const noexcept { return keyHeld_; }
    [[nodiscard]] bool isSustained() const noexcept { return sustained_; }
    void setSustained(bool s) noexcept { sustained_ = s; }
    [[nodiscard]] bool isReleasing() const noexcept { return tvaEnv_.isReleasing(); }
    [[nodiscard]] float getEnvLevel() const noexcept { return tvaEnv_.getCurrentLevel(); }
    [[nodiscard]] int getMidiNote() const noexcept { return midiNote_; }
    [[nodiscard]] std::uint8_t getMuteGroup() const noexcept { return muteGroup_; }
    [[nodiscard]] std::uint32_t getTriggerStamp() const noexcept { return triggerStamp_; }

private:
    static float computePcmMakeupGain(const abd::rompler::WaveAsset* wave, float targetPeak, float maxGain) noexcept
    {
        if (wave == nullptr || wave->peakAmplitude < 1e-4f || wave->peakAmplitude >= targetPeak)
            return 1.0f;
        return std::min(targetPeak / wave->peakAmplitude, maxGain);
    }

    float renderPartialOsc(PartialState& ps, std::uint8_t vaWave, float note) noexcept
    {
        if (ps.pcm != nullptr && ps.pcm->frameCount() > 1 && ps.pcm->dataL() != nullptr)
        {
            const float ratio = semitonesToRatioFast(note - static_cast<float>(ps.rootKey));
            const double inc = (ps.pcm->sampleRate / sampleRate_) * static_cast<double>(ratio);
            const int len = ps.pcm->frameCount();
            if (ps.phase >= static_cast<double>(len - 1))
            {
                if (ps.pcm->isLooping && ps.pcm->loopEnd > ps.pcm->loopStart)
                    ps.phase = static_cast<double>(ps.pcm->loopStart) + std::fmod(ps.phase - ps.pcm->loopStart, static_cast<double>(ps.pcm->loopEnd - ps.pcm->loopStart));
                else return 0.0f;
            }
            const int idx0 = std::clamp(static_cast<int>(ps.phase), 0, len - 2);
            const float frac = static_cast<float>(ps.phase - static_cast<double>(idx0));
            const float* d = ps.pcm->dataL();
            ps.phase += inc;
            return (d[idx0] + (d[idx0 + 1] - d[idx0]) * frac) * ps.pcmGain;
        }
        const float hz = std::clamp(midiNoteToHzFast(note), 10.0f, static_cast<float>(sampleRate_ * 0.45));
        const float dt = hz / static_cast<float>(sampleRate_), ph = static_cast<float>(ps.phase);
        ps.phase += static_cast<double>(dt);
        if (ps.phase >= 1.0) ps.phase -= 1.0;
        if (vaWave == 1)
            return (ph < 0.5f ? 1.0f : -1.0f) + abd::synth::PolyBLEP::getResidual(ph, dt)
                 - abd::synth::PolyBLEP::getResidual(ph >= 0.5f ? ph - 0.5f : ph + 0.5f, dt);
        if (vaWave == 2) return 1.0f - 4.0f * std::fabs(ph - 0.5f);
        if (vaWave == 3) return abd::dsp::sin(ph * 6.28318530718f);
        if (vaWave == 4)
        {
            const float dt1 = dt * 0.99366f, dt2 = dt * 1.00638f;
            const float p1 = static_cast<float>(ps.phaseSub1), p2 = static_cast<float>(ps.phaseSub2);
            ps.phaseSub1 += static_cast<double>(dt1); if (ps.phaseSub1 >= 1.0) ps.phaseSub1 -= 1.0;
            ps.phaseSub2 += static_cast<double>(dt2); if (ps.phaseSub2 >= 1.0) ps.phaseSub2 -= 1.0;
            const float s0 = (2.0f * ph - 1.0f) - abd::synth::PolyBLEP::getResidual(ph, dt);
            const float s1 = (2.0f * p1 - 1.0f) - abd::synth::PolyBLEP::getResidual(p1, dt1);
            const float s2 = (2.0f * p2 - 1.0f) - abd::synth::PolyBLEP::getResidual(p2, dt2);
            return (s0 + s1 + s2) * 0.58f;
        }
        if (vaWave == 5) { ps.rng = ps.rng * 1664525u + 1013904223u; return static_cast<float>(ps.rng) * (2.0f / 4294967295.0f) - 1.0f; }
        return (2.0f * ph - 1.0f) - abd::synth::PolyBLEP::getResidual(ph, dt);
    }

    void renderDrumSample(const Mc303PatchState& patch, float envAmp, float masterPitchSt,
                          float& outDryL, float& outDryR, float& outRevL, float& outRevR,
                          float& outChoL, float& outChoR, float& outDlyL, float& outDlyR) noexcept
    {
        const auto& pad = patch.drumPads[static_cast<std::size_t>(midiNote_)];
        const float pitchNote = static_cast<float>(pad.rootKey + pad.coarseSt) + masterPitchSt;
        float sig = 0.0f;
        if (partials_[0].pcm != nullptr) sig = renderPartialOsc(partials_[0], 0, pitchNote);
        else
        {
            const std::uint8_t kind = (pad.waveIndex > 0u) ? static_cast<std::uint8_t>((pad.vaKind + pad.waveIndex) % 6u) : pad.vaKind;
            const float envPitch = (kind == 0) ? (envAmp * envAmp * 28.0f) : (kind == 4 ? envAmp * 12.0f : 0.0f);
            const float tone = renderPartialOsc(partials_[0], (kind == 2 || kind == 3) ? 5 : 3, pitchNote + envPitch);
            sig = (kind == 1) ? (0.55f * tone + 0.45f * renderPartialOsc(partials_[1], 5, 60.0f)) : tone;
        }
        partials_[0].filter.setParameters(abd::rompler::FilterModel::RolandTc6116Tvf, 0, pad.cutoffHz, pad.resonance, 0.0f, 0.0f);
        const float f = partials_[0].filter.processSample(sig) * envAmp * pad.level * velocity_ * stealFadeGain_ * chokeGain_ * 0.55f;
        const float pan = std::clamp(pad.pan + patch.tonePan, -1.0f, 1.0f);
        const float sL = f * std::sqrt(0.5f * (1.0f - pan)), sR = f * std::sqrt(0.5f * (1.0f + pan));
        const float revSend = (patch.fxReverbSend <= 1e-5f) ? 0.0f : std::clamp(pad.reverbSend * patch.fxReverbSend * 2.0f, 0.0f, 1.0f);
        const float choSend = std::clamp(pad.chorusSend + patch.fxChorusSend, 0.0f, 1.0f);
        outDryL += sL; outDryR += sR;
        outRevL += sL * revSend; outRevR += sR * revSend;
        outChoL += sL * choSend; outChoR += sR * choSend;
        outDlyL += sL * patch.fxDelaySend; outDlyR += sR * patch.fxDelaySend;
    }

    double sampleRate_ { 44100.0 };
    std::array<PartialState, 2> partials_ {};
    abd::rompler::RomplerEnvelope5Stage tvaEnv_ {}, tvfEnv_ {};
    std::array<abd::rompler::RomplerEnvelope5Stage, 2> pitchEnv_ {};
    abd::synth::LfoAnalog vibratoLfo_ {};
    abd::synth::PortamentoGlide glide_ {};
    bool active_ { false }, keyHeld_ { false }, sustained_ { false }, isDrum_ { false }, choking_ { false };
    int midiNote_ { 60 };
    float velocity_ { 0.0f };
    std::uint8_t muteGroup_ { 0 };
    std::uint32_t triggerStamp_ { 0 };
    float stealFadeGain_ { 1.0f }, stealFadeInc_ { 0.0f }, chokeGain_ { 1.0f }, chokeDec_ { 0.0f };
};

} // namespace abd::synth::mc303
