/*
  AkaiS3KSoundEngineRt.cpp — eventos y bucle de audio. Cero heap, cero locks.

  La configuracion de la partial se construye en la pila al entrar la nota; el
  barrido del bloque solo delega en RomplerVoicePool y, si procede, en el filtro
  2 propio. No hay lectura de disco, formateo de texto ni asignacion en renderBlock.
*/
#include "AkaiS3KSoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::synth::akai_s3k
{
namespace
{
int envPanel(const GlobalParams& params, GlobalParamId base, int envSelect) noexcept
{
    const auto index = static_cast<std::size_t>(base) + static_cast<std::size_t>(
        std::clamp(envSelect, 0, kEnvelopeCount - 1)) * 4;
    return static_cast<int>(std::lround(params[index]));
}

float msFromSeconds(float seconds) noexcept
{
    return std::clamp(seconds * 1000.0f, 0.1f, 20000.0f);
}

/** Envolvente 4T4L con las tres leyes derivadas: ataque, decaimiento, release. */
abd::rompler::Env4T4L derivedEnv(int env, int attack, int decay,
                                 int sustain, int release) noexcept
{
    const float sustainLevel = env == 0
        ? levelGainFromDb(derivedEnvSustain(0, sustain))
        : std::clamp(derivedEnvSustain(env, sustain), 0.0f, 1.0f);
    const float t1 = msFromSeconds(derivedEnvSeconds(env, 0, attack));
    const float t2 = msFromSeconds(derivedEnvSeconds(env, 1, decay));
    const float t4 = msFromSeconds(derivedEnvSeconds(env, 2, release));
    return abd::rompler::makeEnv4T4L(0.0f, 0.0f, t1, t2, t2, t4,
                                     1.0f, sustainLevel, sustainLevel, 0.0f);
}

bool isEnvelopeSource(int source) noexcept { return source >= 3 && source <= 5; }

DerivedId centsLawFor(int source) noexcept
{
    if (source == 6) return DerivedId::ModWheelCents;
    if (source == 7) return DerivedId::AftertouchCents;
    if (source == 8) return DerivedId::VelocityPitchCents;
    return DerivedId::VelocityPitchCents; // tecla: misma escala declarada
}

float staticSource(int source, int note, float velocity,
                   const abd::engines::EngineTransportContext& transport) noexcept
{
    if (source == 6) return std::clamp(transport.modWheel01, 0.0f, 1.0f);
    if (source == 7) return std::clamp(transport.aftertouch01, 0.0f, 1.0f);
    if (source == 8) return std::clamp(velocity, 0.0f, 1.0f);
    if (source == 9) return std::clamp(static_cast<float>(note - 21) / 106.0f, 0.0f, 1.0f);
    return 0.0f;
}

/** Panel -99..99 al dominio en cents declarado en el CDD. */
float panelCents(int panel, float domainMax) noexcept
{
    return static_cast<float>(std::clamp(panel, -99, 99)) / 99.0f * domainMax;
}
} // namespace

void AkaiS3KSoundEngine::startVoice(int group, int zone, int note,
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

    // Profundidades de zona: dominio propio de cents, con ley derivada para LFO.
    if (z.lfoToPitch != 0)
    {
        const float cents = panelCents(z.lfoToPitch, 200.0f);
        const bool fine = std::fabs(cents) <= 50.0f;
        cfg.lfo1.target = fine ? 1 : 0;
        cfg.lfo1.depth = std::clamp(std::fabs(cents) / (fine ? 50.0f : 2000.0f),
                                    0.0f, 1.0f) * (cents < 0.0f ? -1.0f : 1.0f);
    }
    if (z.lfoToFilter != 0)
    {
        const float cents = std::fabs(panelCents(z.lfoToFilter, 9600.0f));
        cfg.lfo2.target = 0;
        cfg.lfo2.depth = std::clamp(cents / 3600.0f, 0.0f, 1.0f)
            * (z.lfoToFilter < 0 ? -1.0f : 1.0f);
    }

    float pitchModCents = 0.0f;
    float pitchEnvSemitones = 0.0f;
    float filterModOctaves = 0.0f;
    float ampModDb = 0.0f;
    float panMod = 0.0f;
    for (const auto& slot : modSlots_)
    {
        const int source = slot.source;
        if (source <= 0) continue;
        const float amount = std::clamp(slot.amount, -1.0f, 1.0f);
        if (amount == 0.0f) continue;

        if (source == 1 || source == 2) // LFO1/LFO2 enrutadas por la matriz
        {
            auto& lfo1 = cfg.lfo1;
            auto& lfo2 = cfg.lfo2;
            if (slot.destination == 0)
            {
                lfo1.target = std::fabs(amount) <= 0.25f ? 1 : 0;
                lfo1.depth = amount * (lfo1.target == 1 ? 1.0f : 0.5f);
            }
            else if (slot.destination == 1)
            {
                lfo2.target = 0;
                lfo2.depth = amount * 0.75f;
            }
            else if (slot.destination == 2)
            {
                lfo2.target = 2;
                lfo2.depth = amount;
            }
            else if (slot.destination == 3)
            {
                lfo1.target = 2;
                lfo1.depth = amount;
            }
            continue;
        }

        if (isEnvelopeSource(source)) // fuentes dinamicas: las da el pool de voces
        {
            if (slot.destination == 0) pitchEnvSemitones += amount * 12.0f;
            else if (slot.destination == 1) filterModOctaves += amount * 4.0f;
            else if (slot.destination == 2) ampModDb += amount * 12.0f;
            else if (slot.destination == 3) panMod += amount * 0.5f;
            continue;
        }

        const float value = staticSource(source, note, velocity, transport_);
        const int panel = static_cast<int>(std::lround(std::clamp(value, 0.0f, 1.0f) * 99.0f));
        const float cents = derivedModCents(centsLawFor(source), panel);
        if (slot.destination == 0) pitchModCents += amount * cents;
        else if (slot.destination == 1) filterModOctaves += amount * cents / 1200.0f;
        else if (slot.destination == 2) ampModDb += amount * 12.0f * value;
        else if (slot.destination == 3) panMod += amount * value;
    }

    pc.fineCents = z.fineCents + g.tuneCents + pitchModCents
        + fineCentsFromWire(static_cast<int>(std::lround(param(GlobalParamId::ProgramTune))));
    const int cutoffPanel = static_cast<int>(std::lround(
        param(GlobalParamId::Filter1Cutoff) + controlInputs_[1] * 49.0f));
    const float keyTrack = derivedKeyTrack(static_cast<int>(std::lround(
        param(GlobalParamId::Filter1KeyTrack)))) / 12.0f;
    const float keyFollow = std::pow(2.0f, static_cast<float>(note - 60) / 12.0f * keyTrack);
    const bool filter2Selected = g.filterSelect == 1 && param(GlobalParamId::Filter2Enable) > 0.5f;
    if (filter2Selected)
    {
        pc.filterMode = 3; // el filtro 2 se aplica como inserto en renderBlock
        pc.cutoffHz = 18000.0f;
        pc.resonance = 0.0f;
    }
    else
    {
        pc.cutoffHz = std::clamp(derivedFilterHz(cutoffPanel) * keyFollow, 8.0f, 18000.0f);
        pc.resonance = derivedFilterResonance(static_cast<int>(std::lround(
            param(GlobalParamId::Filter1Resonance) + controlInputs_[2] * 49.0f)));
    }
    lastFilterMode_ = AkaiS3KFilter2::kModeLpLp;
    lastFilterNote_ = note;

    const float velocityGain = std::clamp(std::pow(10.0f, ampModDb / 20.0f), 0.0f, 2.0f);
    pc.level = std::clamp(levelGainFromDb(z.levelDb + g.levelDb) * velocityGain, 0.0f, 2.0f);
    pc.pan = std::clamp(z.pan + g.pan + panMod, -1.0f, 1.0f);
    pc.coarseSemitones = static_cast<std::int8_t>(std::clamp(
        static_cast<int>(std::lround(z.coarseSemitones)), -24, 24));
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
    pc.ampEnv = derivedEnv(env,
        envPanel(globalParams_, GlobalParamId::Env1Attack, env)
            + static_cast<int>(std::lround(controlInputs_[3] * 49.0f)),
        envPanel(globalParams_, GlobalParamId::Env1Decay, env),
        envPanel(globalParams_, GlobalParamId::Env1Sustain, env),
        envPanel(globalParams_, GlobalParamId::Env1Release, env)
            + static_cast<int>(std::lround(controlInputs_[4] * 49.0f)));
    pc.filterEnv = derivedEnv(1,
        static_cast<int>(std::lround(param(GlobalParamId::Env2Attack))),
        static_cast<int>(std::lround(param(GlobalParamId::Env2Decay))),
        static_cast<int>(std::lround(param(GlobalParamId::Env2Sustain))),
        static_cast<int>(std::lround(param(GlobalParamId::Env2Release))));
    pc.pitchEnv = derivedEnv(2,
        static_cast<int>(std::lround(param(GlobalParamId::Env3Attack))),
        static_cast<int>(std::lround(param(GlobalParamId::Env3Decay))),
        static_cast<int>(std::lround(param(GlobalParamId::Env3Sustain))),
        static_cast<int>(std::lround(param(GlobalParamId::Env3Release))));
    pc.filterEnvOctaves = std::clamp(panelCents(z.filterEnvDepth, 9600.0f) / 1200.0f
                                     + filterModOctaves, -8.0f, 8.0f);
    pc.pitchEnvSemitones = std::clamp(pitchEnvSemitones, -12.0f, 12.0f);

    voicePool_.triggerMelodic(0, note, velocity, accent, cfg);
}

void AkaiS3KSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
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

void AkaiS3KSoundEngine::noteOff(int midiNote) noexcept
{
    voicePool_.releaseNote(0, midiNote, false, nullptr, sustainDown_);
}

void AkaiS3KSoundEngine::allNotesOff() noexcept
{
    voicePool_.chokeOwner(0);
}

void AkaiS3KSoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down)
        voicePool_.releaseSustainedNotes(0);
}

int AkaiS3KSoundEngine::getActiveVoiceCount() const noexcept
{
    return voicePool_.getOwnerActiveVoiceCount(0);
}

bool AkaiS3KSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;
    std::fill_n(outL, static_cast<std::size_t>(numSamples), 0.0f);
    std::fill_n(outR, static_cast<std::size_t>(numSamples), 0.0f);
    const bool active = voicePool_.renderOwner(0, outL, outR, numSamples, renderConfig_);
    if (filter2InUse_ && param(GlobalParamId::Filter2Enable) > 0.5f)
        applyFilter2(outL, outR, numSamples);
    return active;
}

} // namespace abd::synth::akai_s3k
