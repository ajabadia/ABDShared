/*
  AkaiS950SoundEngineRt.cpp — eventos y bucle de audio. Cero heap, cero locks.

  Las curvas se resuelven UNA VEZ por voz, en `AkaiS950SoundEngineVoice.cpp`.
  Aqui solo se reparten las voces y se barre el bloque; ninguna funcion asigna
  memoria ni toma un lock.
*/
#include "AkaiS950SoundEngine.h"
#include "AkaiS950RtHelpers.h"

#include <algorithm>

namespace abd::synth::akai_s950
{
using detail::clip01;
using detail::velocityTo127;

int AkaiS950SoundEngine::allocateVoice() noexcept
{
    for (int i = 0; i < kMaxVoices; ++i)
    {
        const int idx = (voiceCursor_ + i) % kMaxVoices;
        if (!voices_[static_cast<std::size_t>(idx)].active)
        {
            voiceCursor_ = (idx + 1) % kMaxVoices;
            return idx;
        }
    }
    int oldest = 0;
    for (int i = 1; i < kMaxVoices; ++i)
        if (voices_[static_cast<std::size_t>(i)].age > voices_[static_cast<std::size_t>(oldest)].age)
            oldest = i;
    voiceCursor_ = (oldest + 1) % kMaxVoices;
    voices_[static_cast<std::size_t>(oldest)].active = false;
    return oldest;
}

void AkaiS950SoundEngine::startVoice(Voice& voice, int zoneIndex, int note,
                                     float velocity) noexcept
{
    const auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    const bool loud = zone.velocitySwitch < 128
        && velocityTo127(velocity) >= zone.velocitySwitch;

    voice.active = true;
    voice.gate = true;
    voice.finished = false;
    voice.oneShot = zone.oneShot;
    voice.note = note;
    voice.age = 0;
    voice.zoneIndex = zoneIndex;
    voice.handle = loud ? zone.loud : zone.soft;
    voice.velocity = clip01(velocity);
    const float fine = loud ? zone.loudFineCents : zone.fineCents;
    const int transpose = loud ? zone.loudTranspose : zone.transpose;
    const float loudness = loud ? zone.loudLoudness : zone.loudness;
    voice.filterPanel = loud ? zone.loudFilterPanel : zone.filterPanel;
    voice.fineCents = fine + static_cast<float>(transpose) * 100.0f
        + transport_.masterTuneSemitones * 100.0f;

    const ParamArray& zoneParams = zone.hasParams ? zone.params : params_;
    const float depth = velocityDepth(static_cast<int>(std::lround(
        zoneParams[static_cast<std::size_t>(ParamId::VelToLoudness)])));
    voice.level = std::clamp((1.0f + loudness / 100.0f)
        * (1.0f - depth + depth * voice.velocity), 0.0f, 2.0f);

    voice.phaseQ32 = 0;
    voice.warpElapsed = 0.0f;
    voice.filterUpdate = 0;
    const int initialStage = voice.handle != abd::rompler::kInvalidWaveHandle ? 1 : 0;
    voice.amp = { 0.0f, 0.0f, initialStage };
    voice.filt = { 0.0f, 0.0f, initialStage };
    voice.lfo = {};
    for (auto& filter : voice.filters)
        filter.reset();
}

void AkaiS950SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    if (midiNote < 0 || midiNote > 127)
        return;
    const float velocity = clip01(velocity01 + 0.25f * accent01);
    const int zoneIndex = findZone(zones_, midiNote, velocityTo127(velocity));
    if (zoneIndex < 0)
        return;
    startVoice(voices_[static_cast<std::size_t>(allocateVoice())], zoneIndex,
               midiNote, velocity);
}

void AkaiS950SoundEngine::noteOff(int midiNote) noexcept
{
    for (auto& voice : voices_)
        if (voice.active && voice.note == midiNote && !voice.oneShot && !sustainDown_)
            voice.gate = false;
}

void AkaiS950SoundEngine::allNotesOff() noexcept
{
    for (auto& voice : voices_)
    {
        voice.active = false;
        voice.gate = false;
    }
}

void AkaiS950SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down)
        for (auto& voice : voices_)
            if (voice.active && !voice.oneShot) voice.gate = false;
}

int AkaiS950SoundEngine::getActiveVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& voice : voices_)
        if (voice.active) ++count;
    return count;
}

bool AkaiS950SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;
    std::fill_n(outL, static_cast<std::size_t>(numSamples), 0.0f);
    std::fill_n(outR, static_cast<std::size_t>(numSamples), 0.0f);

    bool anyVoice = false;
    for (const auto& voice : voices_)
        if (voice.active) { anyVoice = true; break; }
    if (!anyVoice)
        return false;

    const float dt = static_cast<float>(1.0 / sampleRate_);
    bool anyActive = false;
    for (auto& voice : voices_)
    {
        if (!voice.active)
            continue;
        ++voice.age;
        renderVoice(voice, outL, outR, numSamples, dt);
        if (voice.active) anyActive = true;
    }
    return anyActive;
}

} // namespace abd::synth::akai_s950
