/*
  AkaiS950SoundEngineVoice.cpp — una voz, un bloque. Cero heap, cero locks.

  Todas las curvas se resuelven UNA VEZ por voz y bloque. Dentro del bucle solo
  hay aritmetica, lectura de PCM, envolventes escalonadas y la cascada del
  filtro Butterworth de tres secciones. El evento y el barrido del bloque viven
  en `...Rt.cpp`.
*/
#include "AkaiS950SoundEngine.h"
#include "AkaiS950RtHelpers.h"

#include <algorithm>
#include <cmath>
#include <cstdint>

namespace abd::synth::akai_s950
{
using detail::clip01;
using detail::quantise;

namespace
{
// El filtro del S950 corre mas rapido que el VCA: factor 0.71 sobre la curva
// comun, ajustado contra el oraculo sin guardar puntos en el repo.
constexpr float kVcfTimeScale = 0.71f;
// Un LFO a fondo mueve +-150 cents, no +-medio semitono.
constexpr float kLfoPitchSemitones = 1.5f;
// Cada unidad de WARP depth son 6.44 cents; la escala la decide WarpVelocity.
constexpr float kWarpCentsPerUnit = 6.44f;
constexpr int kFilterCoefficientStride = 8;
} // namespace

void AkaiS950SoundEngine::renderVoice(Voice& voice, float* outL, float* outR,
                                      int numSamples, float dt) noexcept
{
    auto* pool = waveHandles_.pool();
    if (pool == nullptr || voice.handle == abd::rompler::kInvalidWaveHandle)
    {
        voice.active = false;
        return;
    }
    const auto* wave = pool->get(voice.handle);
    if (wave == nullptr || wave->frameCount() < 2 || wave->dataL() == nullptr)
    {
        voice.active = false;
        return;
    }

    const auto& zone = zones_[static_cast<std::size_t>(voice.zoneIndex)];
    const float v = voice.velocity;
    // Cada keygroup trae sus propios 38 campos. Si no hay programa cargado se
    // usan los parametros globales del host, como en un preset de fabrica.
    const ParamArray& p = zone.hasParams ? zone.params : params_;
    const auto prm = [&p](ParamId id) noexcept
    {
        return p[static_cast<std::size_t>(id)];
    };
    // Los tres controles que la maquina NO tenia en el keygroup (resonancia,
    // LFO->filtro, forma de LFO) y los trims viven solo en Perform.
    const auto live = [this](ParamId id) noexcept
    {
        return params_[static_cast<std::size_t>(id)];
    };
    // El campo viene del keygroup; el TRIM viene de los controles en vivo del
    // host, que deben mover el programa cargado sin reescribirlo.
    const auto panel = [&p, this](ParamId f, ParamId t) noexcept
    {
        const auto fi = static_cast<std::size_t>(f);
        const int base = static_cast<int>(std::lround(p[fi]));
        const int offset = static_cast<int>(std::lround(params_[static_cast<std::size_t>(t)]));
        return std::clamp(base + offset,
                          static_cast<int>(kParamInfo[fi].lo),
                          static_cast<int>(kParamInfo[fi].hi));
    };

    //--- Envolventes --------------------------------------------------------
    const float vToAtk = clip01(prm(ParamId::VelToAttack) / 99.0f);
    float attack = vcaAttackTime(panel(ParamId::VcaAttack, ParamId::VcaAttackTrim))
        * (1.0f - vToAtk * v);
    float decay = envelopeTime(panel(ParamId::VcaDecay, ParamId::VcaDecayTrim));
    const float sustain = sustainLevel(panel(ParamId::VcaSustain, ParamId::VcaSustainTrim));
    float release = envelopeTime(panel(ParamId::VcaRelease, ParamId::VcaReleaseTrim))
        * (1.0f + prm(ParamId::VelToRelease) / 100.0f * (1.0f - v));
    attack = std::max(attack, 0.0005f);
    decay = std::max(decay, 0.0005f);
    release = std::max(release, 0.0005f);

    const float fAttack = std::max(0.0005f, kVcfTimeScale
        * envelopeTime(panel(ParamId::VcfAttack, ParamId::VcfAttackTrim)));
    const float fDecay = std::max(0.0005f, kVcfTimeScale
        * envelopeTime(panel(ParamId::VcfDecay, ParamId::VcfDecayTrim)));
    const float fSustain = sustainLevel(panel(ParamId::VcfSustain, ParamId::VcfSustainTrim));
    const float fRelease = std::max(0.0005f, kVcfTimeScale
        * envelopeTime(panel(ParamId::VcfRelease, ParamId::VcfReleaseTrim)));

    //--- Filtro -------------------------------------------------------------
    const int cutoffPanel = std::clamp(voice.filterPanel
        + static_cast<int>(std::lround(live(ParamId::VcfCutoffTrim))), 0, 99);
    const float cutoff = filterCutoffHz(cutoffPanel);
    const float envOct = filterEnvOctaves(static_cast<int>(std::lround(
        prm(ParamId::VcfAmount) + live(ParamId::VcfAmountTrim))));
    // keyToFilter 50 es seguimiento 1:1 y la nota 62 no anade nada.
    const float keyOct = (voice.note - 62) / 12.0f
        * clip01(prm(ParamId::KeyToFilter) / 50.0f);
    const float resonance = clip01(live(ParamId::Resonance) / 99.0f);

    //--- LFO y WARP ---------------------------------------------------------
    const float lfoRate = lfoRateHz(panel(ParamId::LfoRate, ParamId::LfoRateTrim));
    const float lfoDelay = lfoDelaySeconds(panel(ParamId::LfoDelay, ParamId::LfoDelayTrim));
    const float lfoDepth = velocityDepth(panel(ParamId::LfoDepth, ParamId::LfoDepthTrim));
    const float atDepth = clip01(prm(ParamId::LfoAftertouch) / 50.0f)
        * transport_.aftertouch01;
    const float mwDepth = clip01(prm(ParamId::LfoModwheel) / 50.0f)
        * transport_.modWheel01;
    const float lfoToFilter = clip01(live(ParamId::LfoToFilter) / 99.0f);
    const int shape = static_cast<int>(std::lround(live(ParamId::LfoShape))) & 3;
    const float warpDepth = prm(ParamId::WarpDepth);
    const int warpVelocity = static_cast<int>(std::lround(prm(ParamId::WarpVelocity)));
    // WarpVelocity 0 quiere decir "sin escalado por velocity", no "sin WARP".
    const float warpScale = warpVelocity == 0
        ? 1.0f : clip01(warpVelocity / 99.0f) * v;
    const float warpSeconds = warpTime(static_cast<int>(std::lround(prm(ParamId::WarpTime))));

    //--- Altura: como se afina ----------------------------------------------
    const float keyOffset = zone.constantPitch ? 0.0f
        : static_cast<float>(voice.note - 60);
    const float baseSemitones = keyOffset + voice.fineCents / 100.0f
        + transport_.pitchBendSemitones + controlInputs_[6];
    const double ratio = std::pow(2.0, static_cast<double>(baseSemitones) / 12.0);
    const auto incQ32 = static_cast<std::uint64_t>(std::llround(
        (wave->sampleRate / sampleRate_) * ratio * static_cast<double>(kQ32One)));

    //--- Salida -------------------------------------------------------------
    float portL = 1.0f, portR = 1.0f;
    outputGains(static_cast<int>(std::lround(prm(ParamId::OutputPort))), portL, portR);
    const float lfoPitchDepth = lfoDepth * kLfoPitchSemitones;
    for (auto& filter : voice.filters)
        filter.setResonance(resonance);

    for (int s = 0; s < numSamples; ++s)
    {
        const bool gate = voice.gate || voice.oneShot;
        advanceEnvelope(voice.amp, attack, decay, sustain, release, dt, gate, true);
        advanceEnvelope(voice.filt, fAttack, fDecay, fSustain, fRelease, dt, gate, true);

        voice.lfo.elapsed += dt;
        voice.lfo.phase += static_cast<double>(lfoRate * dt);
        if (voice.lfo.phase >= 1.0) voice.lfo.phase -= 1.0;
        const float delayGain = lfoDelay > 0.0f
            ? clip01(voice.lfo.elapsed / lfoDelay) : 1.0f;
        const float lfo = lfoValue(shape, voice.lfo.phase) * delayGain
            * std::clamp(lfoDepth + atDepth + mwDepth, 0.0f, 1.0f);

        voice.warpElapsed += dt;
        const float warpLeft = warpSeconds > 0.0f
            ? clip01(1.0f - voice.warpElapsed / warpSeconds) : 0.0f;
        const float warpSemi = (kWarpCentsPerUnit * warpDepth * warpScale / 100.0f)
            * warpLeft;

        const float pitchMod = std::pow(2.0f, (lfoPitchDepth * lfo + warpSemi) / 12.0f);
        const auto inc = static_cast<std::uint64_t>(std::llround(
            static_cast<double>(std::max<std::uint64_t>(1, incQ32)) *
            static_cast<double>(pitchMod)));
        const bool looping = !voice.oneShot && (wave->isLooping
            || wave->loopEnd > wave->loopStart);
        const float sample = advancePcm(*wave, voice.phaseQ32, inc, looping,
                                        wave->loopStart, wave->loopEnd);

        const float cutoffNow = static_cast<float>(static_cast<double>(cutoff)
            * std::pow(2.0, static_cast<double>(envOct * voice.filt.value
                + keyOct + lfo * lfoToFilter)));
        // Recalcular los biquads cuesta trigonometria: se hace cada 8 samples,
        // no en cada muestra. La modulacion del corte es lenta comparada con eso.
        if (--voice.filterUpdate <= 0)
        {
            for (auto& filter : voice.filters)
                filter.setCutoff(cutoffNow);
            voice.filterUpdate = kFilterCoefficientStride;
        }
        float filtered = sample;
        for (auto& filter : voice.filters)
            filtered = static_cast<float>(filter.processSample(filtered));

        const float amp = quantise(voice.amp.value) * voice.velocity * voice.level
            * level_ * std::max(0.0f, 1.0f + controlInputs_[8]);
        outL[s] += filtered * portL * amp;
        outR[s] += filtered * portR * amp;

        if (!looping && voice.phaseQ32 >= (static_cast<std::uint64_t>(wave->frameCount()) << 32))
        {
            voice.finished = true;
            voice.gate = false;
            break;
        }
    }
    if (voice.finished)
        voice.active = false;
    else if (voice.amp.stage == 0)
        voice.active = false;
}

} // namespace abd::synth::akai_s950
