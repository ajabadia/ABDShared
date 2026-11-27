/*
  AkaiS56SoundEngineRt.cpp — eventos y bucle de audio. Cero heap, cero locks.

  La modulacion se calcula una vez por bloque siempre que es posible; dentro del
  bucle solo hay aritmetica, lectura de PCM y el filtro TPT. Las curvas ya estan
  convertidas a dominio fisico por AkaiS56Curves antes de llegar aqui.
*/
#include "AkaiS56SoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s56
{
namespace
{
constexpr float kPi = 3.14159265358979323846f;

float norm(float user, float max) noexcept
{
    return max > 0.0f ? std::clamp(user / max, 0.0f, 1.0f) : 0.0f;
}

float curved(CurveId id, float user01) noexcept
{
    const auto reading = readNormalized(id, user01);
    return reading.value.value_or(curveInfo(id).domainLo);
}

float bipolarPercent(float value, float max, CurveId id) noexcept
{
    const int q = bipolarWireByteToQ14(static_cast<int>(std::lround(value * 127.0f / max)));
    return readBipolarQ14(id, q).value.value_or(0.0f);
}
} // namespace

int AkaiS56SoundEngine::findZone(int note, float velocity01) const noexcept
{
    const int vel = std::clamp(static_cast<int>(std::lround(velocity01 * 127.0f)), 0, 127);
    int best = -1;
    int bestNoteSpan = 128;
    int bestVelSpan = 128;
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& zone = zones_[static_cast<std::size_t>(i)];
        if (zone.highNote < zone.lowNote || note < zone.lowNote || note > zone.highNote
            || vel < zone.lowVel || vel > zone.highVel
            || zone.primary == abd::rompler::kInvalidWaveHandle)
            continue;
        const int span = zone.highNote - zone.lowNote;
        const int velSpan = zone.highVel - zone.lowVel;
        if (span < bestNoteSpan || (span == bestNoteSpan && velSpan < bestVelSpan))
        {
            best = i;
            bestNoteSpan = span;
            bestVelSpan = velSpan;
        }
    }
    return best;
}

int AkaiS56SoundEngine::allocateVoice() noexcept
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

void AkaiS56SoundEngine::startVoice(Voice& voice, const Zone& zone, int note, float velocity) noexcept
{
    voice.active = true;
    voice.gate = true;
    voice.note = note;
    voice.age = 0;
    voice.velocity = std::clamp(velocity, 0.0f, 1.0f);
    voice.fineCents = zone.fineCents + bipolarPercent(param(ParamId::TuneFine), 127.0f, CurveId::BipolarCents);

    const abd::rompler::WaveHandle handles[2] = { zone.primary, zone.secondary };
    for (int i = 0; i < 2; ++i)
    {
        auto& layer = voice.layers[static_cast<std::size_t>(i)];
        layer.handle = handles[i];
        layer.hasPcm = layer.handle != abd::rompler::kInvalidWaveHandle;
        layer.finished = false;
        layer.phaseQ32 = 0;
        layer.level = (i == 0) ? 1.0f : 0.707f;
        layer.pan = (i == 0) ? -0.18f : 0.18f;
        layer.delaySeconds = 0.0f;
        layer.delayElapsed = 0.0f;
        // Una capa sin PCM no debe quedar en ataque eterno: nunca entra en render.
        const int initialStage = layer.hasPcm ? 1 : 0;
        layer.amp = { 0.0f, 0.0f, initialStage };
        layer.filt = { 0.0f, 0.0f, initialStage };
        layer.aux = { 0.0f, 0.0f, initialStage };
        layer.lfo1.phase = param(ParamId::Lfo1Retrigger) >= 0.5f ? 0.0 : lfoGlobal1_;
        layer.lfo2.phase = param(ParamId::Lfo2Retrigger) >= 0.5f ? 0.0 : lfoGlobal2_;
        layer.lfo1.elapsed = 0.0f;
        layer.lfo2.elapsed = 0.0f;
        layer.filter.reset();
    }
}

void AkaiS56SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    if (midiNote < 0 || midiNote > 127)
        return;
    const int zoneIndex = findZone(midiNote, velocity01 + 0.25f * accent01);
    if (zoneIndex < 0)
        return;
    const auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    auto& voice = voices_[static_cast<std::size_t>(allocateVoice())];
    startVoice(voice, zone, midiNote, velocity01 + 0.25f * accent01);
}

void AkaiS56SoundEngine::noteOff(int midiNote) noexcept
{
    for (auto& voice : voices_)
        if (voice.active && voice.note == midiNote && !sustainDown_)
            voice.gate = false;
}

void AkaiS56SoundEngine::allNotesOff() noexcept
{
    for (auto& voice : voices_)
    {
        voice.active = false;
        voice.gate = false;
    }
}

void AkaiS56SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down)
        for (auto& voice : voices_)
            if (voice.active) voice.gate = false;
}

int AkaiS56SoundEngine::getActiveVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& voice : voices_)
        if (voice.active) ++count;
    return count;
}

void AkaiS56SoundEngine::renderLayer(Layer& layer, const Voice& voice, const Zone& zone,
                                     float* outL, float* outR, int numSamples, float dt) noexcept
{
    const auto* pool = waveHandles_.pool();
    if (pool == nullptr || !layer.hasPcm)
        return;
    const auto* wave = pool->get(layer.handle);
    if (wave == nullptr || wave->frameCount() < 2 || wave->dataL() == nullptr)
        return;

    if (layer.finished)
        return;
    // Solo ForwardLoop repite; OneShot y ForwardUntilRelease se detienen al final.
    const bool looping = zone.mode == PlaybackMode::ForwardLoop;
    const int loopEnd = looping ? loopEndFrames(*wave, zone.loopEnd) : -1;
    const float pitch = static_cast<float>(voice.note - zone.rootKey) + voice.fineCents
        + transport_.pitchBendSemitones + controlInputs_[6]
        + bipolarPercent(param(ParamId::PitchBend), 127.0f, CurveId::BipolarSt);
    const double ratio = std::pow(2.0, static_cast<double>(pitch) / 12.0);
    const double increment = (wave->sampleRate / sampleRate_) * ratio;
    const auto incQ32 = static_cast<std::uint64_t>(std::llround(increment * static_cast<double>(kQ32One)));

    const float cutoff = curved(CurveId::CutoffHz, norm(param(ParamId::CutoffFreq), 100.0f));
    const float q = curved(CurveId::Resonance, norm(param(ParamId::Resonance), 100.0f));
    const float keyTrack = norm(param(ParamId::FilterKeyTrack), 100.0f)
        * static_cast<float>(voice.note - 60) / 12.0f;
    const float lfo1Rate = lfoRateHz(norm(param(ParamId::Lfo1Rate), 100.0f), transport_.bpm,
                                    param(ParamId::Lfo1Sync) >= 0.5f);
    const float lfo2Rate = lfoRateHz(norm(param(ParamId::Lfo2Rate), 100.0f), transport_.bpm,
                                    param(ParamId::Lfo2Sync) >= 0.5f);
    const float lfo1Delay = envTime(norm(param(ParamId::Lfo1Delay), 100.0f));
    const float lfo2Delay = envTime(norm(param(ParamId::Lfo2Delay), 100.0f));
    const float lfo1Depth = norm(param(ParamId::Lfo1Depth), 100.0f) * 0.5f
        + controlInputs_[5] * 0.25f;
    const float lfo2Depth = norm(param(ParamId::Lfo2Depth), 100.0f) * 0.35f;
    const float atk = envTime(norm(param(ParamId::AmpAttack), 100.0f));
    const float dec = envTime(norm(param(ParamId::AmpDecay), 100.0f));
    const float sus = norm(param(ParamId::AmpSustain), 100.0f);
    const float rel = envTime(norm(param(ParamId::AmpRelease), 100.0f));
    const float fatk = envTime(norm(param(ParamId::FiltAttack), 100.0f));
    const float fdec = envTime(norm(param(ParamId::FiltDecay), 100.0f));
    const float fsus = norm(param(ParamId::FiltSustain), 100.0f);
    const float frel = envTime(norm(param(ParamId::FiltRelease), 100.0f));
    const float aatk = envTime(norm(param(ParamId::AuxAttack), 100.0f));
    const float adec = envTime(norm(param(ParamId::AuxDecay), 100.0f));
    const float asus = norm(param(ParamId::AuxSustain), 100.0f);
    const float arel = envTime(norm(param(ParamId::AuxRelease), 100.0f));

    layer.filter.setType(static_cast<int>(param(ParamId::FilterType)));
    layer.filter.setQ(q);

    for (int s = 0; s < numSamples; ++s)
    {
        advanceEnvelope(layer.amp, atk, dec, sus, rel, dt, voice.gate);
        advanceEnvelope(layer.filt, fatk, fdec, fsus, frel, dt, voice.gate);
        advanceEnvelope(layer.aux, aatk, adec, asus, arel, dt, voice.gate);

        layer.lfo1.elapsed += dt;
        layer.lfo2.elapsed += dt;
        layer.lfo1.phase += static_cast<double>(lfo1Rate * dt);
        layer.lfo2.phase += static_cast<double>(lfo2Rate * dt);
        if (layer.lfo1.phase >= 1.0) layer.lfo1.phase -= 1.0;
        if (layer.lfo2.phase >= 1.0) layer.lfo2.phase -= 1.0;
        const float d1 = lfo1Delay > 0.0f ? std::min(1.0f, layer.lfo1.elapsed / lfo1Delay) : 1.0f;
        const float d2 = lfo2Delay > 0.0f ? std::min(1.0f, layer.lfo2.elapsed / lfo2Delay) : 1.0f;
        const float mod1 = lfoValue(LfoWave::Sine, layer.lfo1.phase) * d1 * lfo1Depth;
        const float mod2 = lfoValue(LfoWave::Triangle, layer.lfo2.phase) * d2 * lfo2Depth;

        const float pitchMod = std::pow(2.0f, mod1 / 12.0f);
        const auto inc = static_cast<std::uint64_t>(std::llround(
            static_cast<double>(incQ32) * static_cast<double>(pitchMod)));
        const float sample = advancePcm(*wave, layer.phaseQ32, std::max<std::uint64_t>(1, inc),
                                        loopEnd >= 0, zone.loopStart, loopEnd);

        const float envOct = (layer.filt.value - 0.5f) * 4.0f + keyTrack + mod1 * 0.5f;
        layer.filter.setFrequency(static_cast<double>(cutoff)
            * std::pow(2.0, static_cast<double>(envOct)));
        const float filtered = layer.filter.process(sample);

        const float pan = std::clamp(layer.pan + pan_ + controlInputs_[7]
            + layer.aux.value * mod2 * 0.5f, -1.0f, 1.0f);
        const float gainL = std::cos((pan + 1.0f) * kPi * 0.25f);
        const float gainR = std::sin((pan + 1.0f) * kPi * 0.25f);
        const float amp = layer.amp.value * voice.velocity * layer.level * level_
            * std::max(0.0f, 1.0f + controlInputs_[8]);
        outL[s] += filtered * gainL * amp;
        outR[s] += filtered * gainR * amp;

        if (!looping && layer.phaseQ32 >= (static_cast<std::uint64_t>(wave->frameCount()) << 32))
        {
            layer.finished = true;
            layer.amp = { 0.0f, 0.0f, 0 };
            layer.filt = { 0.0f, 0.0f, 0 };
            layer.aux = { 0.0f, 0.0f, 0 };
            break;
        }
    }
}

bool AkaiS56SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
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
    lfoGlobal1_ += lfoRateHz(norm(param(ParamId::Lfo1Rate), 100.0f), transport_.bpm, false) * dt;
    lfoGlobal2_ += lfoRateHz(norm(param(ParamId::Lfo2Rate), 100.0f), transport_.bpm, false) * dt;
    if (lfoGlobal1_ >= 1.0) lfoGlobal1_ -= 1.0;
    if (lfoGlobal2_ >= 1.0) lfoGlobal2_ -= 1.0;

    bool anyActive = false;
    for (auto& voice : voices_)
    {
        if (!voice.active)
            continue;
        ++voice.age;
        int zoneIndex = findZone(voice.note, voice.velocity);
        if (zoneIndex < 0)
        {
            voice.active = false;
            continue;
        }
        const auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
        for (auto& layer : voice.layers)
            renderLayer(layer, voice, zone, outL, outR, numSamples, dt);

        bool ringing = false;
        for (const auto& layer : voice.layers)
            if (layer.amp.stage != 0) ringing = true;
        voice.active = ringing;
        if (voice.active) anyActive = true;
    }
    return anyActive;
}

} // namespace abd::synth::akai_s56
