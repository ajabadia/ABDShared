#include "MikroViusVoiceInternal.h"
#include "MikroViusTuning.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius
{

void MikroViusVoice::prepare(double sr) noexcept
{
    voiceSampleRate = (sr > 8000.0) ? sr : 44100.0;
    f1.prepare(voiceSampleRate);
    f2a.prepare(voiceSampleRate);
    f2b.prepare(voiceSampleRate);
    ladder.prepare(voiceSampleRate);

    cut1Smoother.reset(voiceSampleRate, 0.003);
    cut2Smoother.reset(voiceSampleRate, 0.003);
    res1Smoother.reset(voiceSampleRate, 0.003);
    res2Smoother.reset(voiceSampleRate, 0.003);
    reset();
}

void MikroViusVoice::reset() noexcept
{
    active = false;
    gate = false;
    sustained = false;
    midiNote = 60;
    velocity01 = 0.8f;
    age = 0;
    unisonIndex = 0;
    unisonCount = 1;
    currentPitchNote = 60.0f;
    targetPitchNote = 60.0f;
    noteTimeSec = 0.0f;
    ph1 = ph2 = ph3 = phSub = 0.0;
    noiseLp = noiseHp = oscLp = oscLp2 = 0.0f;
    f1.reset();
    f2a.reset();
    f2b.reset();
    ladder.reset();
    snapFilterSmoothers = true;
    satState.reset();
    ampEnv.reset();
    filtEnv.reset();
    for (auto& l : lfos)
        l.reset(0.0f, 0x12345678u);
    lastGainL = lastGainR = 0.0f;
    firstBlock = true;
}

void MikroViusVoice::startNote(int note, float vel01, int uniIdx, int uniCount, float startNotePitch,
                               bool legato, const MikroViusPatch& patch, std::uint32_t seed, std::uint32_t ageStamp) noexcept
{
    active = true;
    gate = true;
    sustained = false;
    midiNote = note;
    velocity01 = std::clamp(vel01, 0.0f, 1.0f);
    age = ageStamp;
    unisonIndex = uniIdx;
    unisonCount = std::max(1, uniCount);
    targetPitchNote = static_cast<float>(note);
    if (!legato)
        currentPitchNote = startNotePitch;
    noteTimeSec = 0.0f;
    firstBlock = true;
    rng = seed ? seed : 0x6D2B79F5u;

    const bool resetPhase = patch.bytes[param::kInitPhase] > 0 || !legato;
    if (resetPhase && patch.bytes[param::kInitPhase] > 0)
    {
        const float initP = static_cast<float>(patch.bytes[param::kInitPhase]) / 128.0f;
        ph1 = initP;
        ph2 = initP;
        ph3 = initP;
        phSub = 0.25;
    }
    else if (!legato)
    {
        // Criterio del unison (escrito ANTES de tocar la fase).
        // A N=1 Osirus y Ostirus coinciden dentro de 0.2 dB en todas las
        // ventanas, asi que la referencia base es comun. A N=8 con detune 0 los
        // dos baten: Osirus a 0.70 Hz con 13.2 dB de recorrido y Ostirus a
        // 1.75 Hz con 7.2 dB, de modo que su nivel depende del momento de la
        // medida (Osirus: +8.5 dB sobre Ostirus en el ataque 0.05-0.10 s y solo
        // +2.2 dB en el sostenido 1.0-2.0 s). Un pico de batido no es un objetivo
        // copiable, asi que no manda el ataque.
        // Se compara la subida del stack sobre una sola voz (N8 menos N1) en el
        // sostenido, que anula el desfase de nivel entre motores.
        // Decision: en N=8 MV sigue a OSIRUS (+8.3 dB sobre una voz), no al tope
        // de 4 voces de Ostirus (+6.3). MV si crea 8 voces con el byte 97 = 7, y
        // un motor que crea 8 voces tiene que sonar como 8, no como 4. Ostirus
        // se queda en +6.3 porque topa el unison, no porque esa sea la ley.
        // La diferencia entre referencias no es una ley de ganancia: Ostirus
        // topa el unison en 4 voces. Medido a detune 127 y spread 0 (sin
        // recorte, byte 91 a 64), el byte 5 y todos los siguientes dan el mismo
        // nivel, +6.2 dB, y el render es identico; Osirus sigue sumando (+8.7 a
        // N=8, +11.4 a N=16). Por eso Osirus da +8.4 a N=8: 4 voces contra 8.
        // Las fases de la tabla reparten el arranque de las 8 voces para que la
        // suma quede en ese +8.3 (medido: 8.34).
        // Unison stack: cada voz arranca en una fase distinta, sacada del RNG de
        // la voz. La referencia no suma en fase: medido en Osirus, unison 8 da
        // +10 dB y unison 2 +3 dB sobre una voz, no los +18 / +6 de una suma
        // coherente. Con fases iguales el stack detuneado se anulaba al batir
        // (Devlish SV quedaba 9 dB por debajo de Osirus).
        // Con mas de una voz, cada una saca su fase de una tabla fija
        // (tuning::unisonStartPhase), tambien la voz 0. Antes salia del RNG de la
        // voz, que cambia en cada nota: el nivel del stack variaba de nota a nota
        // y no habia forma de fijarlo. La tabla esta calibrada a detune 0 para que
        // la subida del stack sobre una voz sea +3.6 dB a N=2, +4.8 a N=4 y +8.3 a
        // N=8. Con una sola voz no se reparte nada: el arranque queda en las fases
        // base (ph1 = 0.17), asi los patches monofonicos no cambian.
        const float spread = (unisonCount > 1) ? tuning::unisonStartPhase(unisonIndex) : 0.0f;
        ph1 = std::fmod(0.17f + spread, 1.0f);
        ph2 = ph1;
        ph3 = std::fmod(0.38f + spread, 1.0f);
        phSub = std::fmod(0.75 + spread, 1.0);
    }

    if (!legato)
    {
        f1.reset();
        f2a.reset();
        f2b.reset();
        ladder.reset();
        snapFilterSmoothers = true;
        ampEnv.trigger(true);
        filtEnv.trigger(true);
    }

    const float lfoPhaseSpread = (unisonCount > 1)
        ? (static_cast<float>(patch.bytes[param::kUnisonLfoPhase]) - 64.0f) / 64.0f
          * static_cast<float>(uniIdx) / static_cast<float>(unisonCount)
        : 0.0f;
    for (int i = 0; i < 3; ++i)
    {
        const int trigParam = (i == 0) ? patch.bytes[param::kLfo1Trig]
                            : (i == 1) ? patch.bytes[param::kLfo2Trig] : 1;
        if (!legato && (trigParam > 0 || i == 2))
            lfos[static_cast<std::size_t>(i)].reset(
                std::fmod(0.527f + std::fabs(lfoPhaseSpread) + 0.17f * static_cast<float>(i), 1.0f),
                rng ^ static_cast<std::uint32_t>(i * 7919 + 17));
    }
}

bool MikroViusVoice::processBlock(float* outL, float* outR, int numSamples, float sampleRate,
                                  const MikroViusPatch& patch, const ControlOffsets& ctrl,
                                  const MikroViusSharedTables& tables) noexcept
{
    if (!active || numSamples <= 0)
        return false;

    const float fs = std::max(8000.0f, sampleRate);
    const float invFs = 1.0f / fs;
    const float blockSec = static_cast<float>(numSamples) * invFs;
    noteTimeSec += blockSec;

    const auto mod = detail::evaluateVoiceModulation(*this, blockSec, patch, ctrl, tables);
    if (mod.ampIdle)
    {
        active = false;
        return false;
    }

    detail::renderVoiceBlock(*this, outL, outR, numSamples, fs, invFs, blockSec, patch, ctrl, tables, mod);
    return true;
}

} // namespace abd::mikrovius
