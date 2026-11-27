/*
  AkaiZ48SoundEngineRt.cpp — eventos y bucle de audio. Cero heap, cero locks.

  La configuracion de la partial se construye en la pila al entrar la nota; el
  barrido del bloque solo delega en RomplerVoicePool. No hay lectura de disco,
  formateo de texto ni asignacion dentro de renderBlock.
*/
#include "AkaiZ48SoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_z48
{
namespace
{
float msFromPanel(int panel) noexcept
{
    return std::clamp(envelopeSeconds(panel) * 1000.0f, 1.0f, 20000.0f);
}

int envPanel(const GlobalParams& params, GlobalParamId base, int envSelect) noexcept
{
    const auto index = static_cast<std::size_t>(base) + static_cast<std::size_t>(
        std::clamp(envSelect, 0, kEnvelopeCount - 1)) * 4;
    return static_cast<int>(std::lround(params[index]));
}
} // namespace

void AkaiZ48SoundEngine::startVoice(int group, int zone, int note,
                                    float velocity, float accent) noexcept
{
    const auto& g = keygroups_[static_cast<std::size_t>(group)];
    const auto& z = g.zones[static_cast<std::size_t>(zone)];
    if (z.asset == nullptr || z.asset->dataL() == nullptr)
        return;

    abd::rompler::VoiceRenderConfig cfg = renderConfig_;
    cfg.maxPartialsAllowed = 1;
    auto& pc = cfg.partials[0];
    pc = {};
    pc.enabled = true;
    pc.sourceKind = abd::rompler::OscSourceKind::PcmZone;
    pc.filterModel = abd::rompler::FilterModel::SvfClean;
    pc.level = std::clamp(levelGainFromDb(z.levelDb + g.levelDb), 0.0f, 2.0f);
    pc.pan = std::clamp(z.pan + g.pan, -1.0f, 1.0f);
    pc.coarseSemitones = static_cast<std::int8_t>(std::clamp(
        static_cast<int>(std::lround(z.coarseSemitones)), -24, 24));
    pc.fineCents = z.fineCents + g.tuneCents
        + fineCentsFromWire(static_cast<int>(std::lround(param(GlobalParamId::ProgramTune))));
    pc.cutoffHz = filterHz(static_cast<int>(std::lround(
        param(GlobalParamId::Filter1Cutoff))));
    pc.resonance = ownLinear(0, 99, static_cast<int>(std::lround(
        param(GlobalParamId::Filter1Resonance))), 0.05f, 0.65f);
    pc.filterMode = 0; // LPF propio derivado; el segundo filtro sigue sin ley
    pc.velLo = static_cast<std::uint8_t>(std::clamp(z.velLow, 0, 127));
    pc.velHi = static_cast<std::uint8_t>(std::clamp(z.velHigh, 0, 127));
    pc.externalRootKey = static_cast<std::uint8_t>(std::clamp(z.rootKey, 0, 127));
    pc.externalSampleData = z.asset->dataL();
    pc.externalSampleDataR = z.asset->isStereo ? z.asset->dataR() : nullptr;
    pc.externalSampleLength = z.asset->frameCount();
    pc.externalSampleRate = static_cast<float>(z.asset->sampleRate);
    pc.oneShotMode = z.oneShot;
    if (z.loopEnd > z.loopStart && z.loopEnd <= z.asset->frameCount())
    {
        pc.externalLoopStart = std::clamp(z.loopStart, 0, z.asset->frameCount() - 1);
        pc.externalLoopEnd = std::clamp(z.loopEnd, pc.externalLoopStart + 1,
                                        z.asset->frameCount());
    }

    const int env = std::clamp(g.envSelect, 0, kEnvelopeCount - 1);
    const int attack = envPanel(globalParams_, GlobalParamId::Env1Attack, env);
    const int decay = envPanel(globalParams_, GlobalParamId::Env1Decay, env);
    const int release = envPanel(globalParams_, GlobalParamId::Env1Release, env);
    const int sustain = envPanel(globalParams_, GlobalParamId::Env1Sustain, env);
    pc.ampEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, msFromPanel(attack), msFromPanel(decay),
                            msFromPanel(decay), msFromPanel(release), 1.0f,
                            static_cast<float>(sustain) / 99.0f,
                            static_cast<float>(sustain) / 99.0f, 0.0f);
    pc.filterEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, 1.0f, 40.0f, 120.0f, 200.0f,
                               0.0f, 0.0f, 0.0f, 0.0f);
    pc.pitchEnv = pc.filterEnv;
    pc.filterEnvOctaves = 0.0f;  // sin ley validada, no se inventa barrido
    pc.pitchEnvSemitones = 0.0f;

    voicePool_.triggerMelodic(0, note, velocity, accent, cfg);
}

void AkaiZ48SoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    if (midiNote < 0 || midiNote > 127)
        return;
    const int vel = std::clamp(static_cast<int>(std::lround(velocity01 * 127.0f)), 0, 127);
    const int group = findKeygroup(keygroups_, midiNote, vel);
    if (group < 0)
        return;
    const int zone = findZone(keygroups_[static_cast<std::size_t>(group)], vel);
    if (zone < 0)
        return;
    startVoice(group, zone, midiNote, std::clamp(velocity01, 0.0f, 1.0f),
               std::clamp(accent01, 0.0f, 1.0f));
}

void AkaiZ48SoundEngine::noteOff(int midiNote) noexcept
{
    voicePool_.releaseNote(0, midiNote, false, nullptr, sustainDown_);
}

void AkaiZ48SoundEngine::allNotesOff() noexcept
{
    voicePool_.chokeOwner(0);
}

void AkaiZ48SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down)
        voicePool_.releaseSustainedNotes(0);
}

int AkaiZ48SoundEngine::getActiveVoiceCount() const noexcept
{
    return voicePool_.getOwnerActiveVoiceCount(0);
}

int AkaiZ48SoundEngine::getMaxPolyphony() const noexcept
{
    return voicePool_.getMaxPolyphony();
}

bool AkaiZ48SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;
    std::fill_n(outL, static_cast<std::size_t>(numSamples), 0.0f);
    std::fill_n(outR, static_cast<std::size_t>(numSamples), 0.0f);
    return voicePool_.renderOwner(0, outL, outR, numSamples, renderConfig_);
}

} // namespace abd::synth::akai_z48
