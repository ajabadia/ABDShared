#include "../Eos/EmuEosCordRouter.h"
#include "../Eos/EmuEosEnvelopeMap.h"
#include "../Eos/EmuEosRealtimeRouter.h"
#include "../Eos/EmuEosSoundEngine.h"
#include "../Eos/EmuEosZoneRules.h"
#include "../StructuredRompler/RomplerWavePool.h"
#include "DspCore/DspEmaxHChipFilter.h"

#include <array>
#include <cmath>
#include <iostream>
#include <string_view>
#include <vector>

namespace
{
int checks = 0;
int failures = 0;

void check(bool ok, std::string_view label)
{
    ++checks;
    if (!ok)
    {
        ++failures;
        std::cerr << "FAIL: " << label << '\n';
    }
}

std::vector<float> makeSineWave()
{
    std::vector<float> wave(4096);
    for (int i = 0; i < 4096; ++i)
        wave[static_cast<std::size_t>(i)] = 0.2f * static_cast<float>(
            std::sin(2.0 * 3.141592653589793 * 220.0 * i / 44100.0));
    return wave;
}
} // namespace

int main()
{
    using namespace abd::eos;

    // Conmutación: rangos disjuntos, una sola zona suena.
    const std::array<EosZoneRule, 2> switched {{
        { 1, 64, 0, 0, 0.0f, 0.0f, 0.0f },
        { 65, 127, 1, 0, 0.0f, 0.0f, 0.0f },
    }};
    const auto low = selectZoneMix(switched.data(), 2, 40);
    const auto high = selectZoneMix(switched.data(), 2, 100);
    check(low.primary == 0 && low.secondary == -1, "velocity switch selects primary");
    check(high.primary == 1 && high.secondary == -1, "velocity switch selects secondary");

    // Crossfade: dos zonas solapadas, potencia constante.
    const std::array<EosZoneRule, 2> layered {{
        { 1, 127, 0, 0, 0.0f, 0.0f, 0.0f },
        { 1, 127, 1, 0, 0.0f, 0.0f, 0.0f },
    }};
    const auto middle = selectZoneMix(layered.data(), 2, 64);
    check(middle.primary == 0 && middle.secondary == 1, "overlap keeps two zones");
    const float power = middle.primaryGain * middle.primaryGain +
                        middle.secondaryGain * middle.secondaryGain;
    check(std::fabs(power - 1.0f) < 1.0e-5f, "equal-power crossfade");
    check(std::fabs(middle.primaryGain - middle.secondaryGain) < 1.0e-5f,
          "layers are balanced at mid velocity");
    const auto lowLayer = selectZoneMix(layered.data(), 2, 40);
    const auto highLayer = selectZoneMix(layered.data(), 2, 100);
    check(lowLayer.primaryGain > lowLayer.secondaryGain, "lower layer wins at low velocity");
    check(highLayer.secondaryGain > highLayer.primaryGain, "upper layer wins at high velocity");

    // Flags propios: mute calla; solo aísla; switch evita el crossfade.
    const std::array<EosZoneRule, 2> muted {{
        { 1, 127, 0, kZoneMute, 0.0f, 0.0f, 0.0f },
        { 1, 127, 1, 0, 0.0f, 0.0f, 0.0f },
    }};
    check(selectZoneMix(muted.data(), 2, 64).primary == 1, "mute removes zone");
    const std::array<EosZoneRule, 2> switchedFlags {{
        { 1, 127, 0, kZoneSwitch, 0.0f, 0.0f, 0.0f },
        { 1, 127, 1, 0, 0.0f, 0.0f, 0.0f },
    }};
    const auto strict = selectZoneMix(switchedFlags.data(), 2, 100);
    check(strict.secondary == -1 && strict.primaryGain == 1.0f, "switch flag disables crossfade");

    // Sensibilidad a velocity: leyes propias, monótonas.
    EosZoneRule sens { 1, 127, 0, 0, 0.5f, 60.0f, 0.4f };
    check(velocityLevelGain(sens, 120) > velocityLevelGain(sens, 8), "velocity raises level");
    check(velocityPitchCents(sens, 127) > velocityPitchCents(sens, 1), "velocity raises pitch");
    check(velocityCutoffStops(sens, 127) > velocityCutoffStops(sens, 1), "velocity opens filter");

    // Envolventes: tiempos crecientes y auxiliar separada de la de amplitud.
    const std::array<std::uint8_t, 6> rates { 20, 40, 60, 70, 90, 110 };
    const std::array<float, 6> levels { 0.0f, 1.0f, 0.8f, 0.7f, 0.5f, 0.0f };
    const auto amp = mapAmpEnvelope(rates.data(), levels.data());
    const auto aux = mapAuxEnvelope(rates.data(), 0.5f, 0.75f);
    check(amp.t1Ms > 0.0f && amp.t2Ms > amp.t1Ms && amp.t4Ms > amp.t3Ms, "amp times ordered");
    check(std::fabs(amp.l1 - 1.0f) < 1.0e-6f && std::fabs(amp.l3 - 0.5f) < 1.0e-6f,
          "amp levels mapped");
    check(aux.l1 != amp.l1 && aux.l4 == 0.0f, "aux envelope is independent");
    check(eosRateToMs(127) / eosRateToMs(0) > 1000.0f, "rate range spans seconds");

    // Cords: fuentes declaradas y destinos declarados; lo demás se ignora.
    const std::array<EosCord, 4> cords {{
        { kSourceVelocity, kDestFilterFreq, 0.5f },
        { kSourceKey, kDestPitch, 0.25f },
        { 200, kDestLevel, 1.0f },
        { kSourceVelocity, 200, 1.0f },
    }};
    const auto mod = routeEosCords(cords.data(), 4, 120, 100);
    check(mod.cutoffStops > 0.0f && mod.pitchCents > 0.0f, "declared cords route");
    check(mod.levelDb == 0.0f, "unknown source ignored");

    // Matriz documentada: las fuentes con señal propia y los destinos publicados
    // se acumulan; los que requieren estado o controladores quedan inertes.
    const std::array<EosCord, 3> documentedCords {{
        { kSourceReleaseVelocity, kDestSampleStart, 0.5f },
        { kSourcePitchWheel, kDestChorusAmount, 1.0f },
        { kSourceQuantizer, kDestLfo1Rate, 1.0f },
    }};
    const auto documented = routeEosCords(documentedCords.data(), 3, 120, 100);
    check(documented.documented[kDestSampleStart] < 0.0f, "documented destination accumulates");
    check(documented.documented[kDestChorusAmount] == 0.0f, "source without signal stays inert");
    check(documented.documented[kDestLfo1Rate] == 0.0f, "stateful source stays inert");
    const std::array<EosCord, 1> gateCord {{ { kSourceGate, kDestChorusAmount, 0.5f } }};
    const auto gated = routeEosCords(gateCord.data(), 1, 120, 100);
    check(gated.documented[kDestChorusAmount] > 0.0f, "gate has a derived own signal");
    check(gated.documented[kDestFilterFreq] == 0.0f, "unrelated destination stays neutral");

    // Tiempo real: neutral deja la voz intacta y los ids declarados son monótonos.
    const std::array<float, 8> neutral {};
    const auto rtNeutral = routeEosRealtimeInputs(neutral.data(), neutral.size());
    check(rtNeutral.attackScale == 1.0f && rtNeutral.levelGain == 1.0f &&
          rtNeutral.cutoffStops == 0.0f && rtNeutral.lfoDepthScale == 1.0f,
          "neutral realtime inputs are transparent");
    const std::array<float, 8> moved { 0.0f, 0.5f, 0.25f, 0.5f, 0.5f, 0.25f, -0.5f, 0.75f };
    const auto rtMoved = routeEosRealtimeInputs(moved.data(), moved.size());
    check(rtMoved.cutoffStops > 0.0f && rtMoved.resonance > 0.0f &&
          rtMoved.levelGain > 1.0f && rtMoved.attackScale < 1.0f,
          "declared realtime destinations respond");
    check(rtMoved.fineCents > 0.0f && rtMoved.pan50 < 0.0f && rtMoved.lfoDepthScale > 1.0f,
          "pitch, pan and LFO depth respond");
    check(routeEosRealtimeInputs(nullptr, 8).cutoffStops == 0.0f,
          "missing realtime inputs are neutral");

    // Integración: dos zonas solapadas no rompen el disparo ni el render.
    abd::rompler::RomplerWavePool pool;
    abd::rompler::WaveAsset asset;
    asset.waveId = "eos_fidelity_sine";
    asset.sampleRate = 44100.0;
    asset.rootKey = 60;
    asset.sampleDataL = makeSineWave();
    const auto handle = pool.registerOrAcquire(std::move(asset));
    EmuEosSoundEngine engine;
    engine.attachWavePool(&pool);
    engine.prepare(44100.0, 256);
    engine.setSampleHandle(3, handle);
    EmuEosSoundEngine::E5P1ZoneFields zone;
    zone.rootKey = 60;
    zone.sampleIndex = 3;
    zone.loop = true;
    zone.loopStart = 128;
    zone.loopEnd = 4095;
    zone.velToLevel = 0.4f;
    check(engine.applyE5P1Zone(0, zone), "apply primary");
    zone.layer = 1;
    zone.flags = kZoneSwitch;
    check(engine.applyE5P1Zone(1, zone), "apply secondary");
    check(engine.setParamByKey("auxEnvDepth", 300.0f), "set auxEnvDepth");
    engine.noteOn(60, 0.7f);
    std::array<float, 128> outL {};
    std::array<float, 128> outR {};
    check(engine.renderBlock(outL.data(), outR.data(), 128), "render layered voice");
    bool silent = true;
    for (const float s : outL) silent = silent && std::fabs(s) < 1.0e-8f;
    check(!silent, "layered voice produces audio");

    const float beforeRt = engine.getLastCutoffHz();
    const std::array<float, 8> opened { 0.0f, 0.5f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f, 0.0f };
    engine.setControlInputs(opened.data(), opened.size());
    check(engine.renderBlock(outL.data(), outR.data(), 128), "render with realtime cutoff");
    check(engine.getLastCutoffHz() > beforeRt, "realtime cutoff opens the filter");
    std::size_t inputCount = 0;
    check(engine.getControlInputDescriptors(inputCount) != nullptr && inputCount == 7,
          "seven realtime destinations are published");
    engine.clearControlInputs();
    engine.allNotesOff();

    // H-chip compartido (Emax + EOS): codificación logarítmica, DC=1, sin tablas copiadas.
    abd::dsp::EmaxHChipFilter hchip;
    for (const float fc : { 40.0f, 440.0f, 8000.0f, 17000.0f })
    {
        for (int stage = 0; stage < 2; ++stage)
        {
            const auto c = hchip.computeStageCoeffs(fc, 2.0f, stage);
            check(std::abs(c.b0 + c.b1 + c.b2 - (16384 + c.a1 + c.a2)) <= 3,
                  "H-chip mantiene ganancia DC unitaria");
        }
    }
    abd::dsp::EmaxHChipFilter::DualState ds {};
    hchip.initDualState(200.0f, 1.5f, ds);
    const int a1Start = ds.current[0].a1;
    hchip.computeTargets(9000.0f, 1.5f, ds);
    float previous = 0.0f;
    float maxStep = 0.0f;
    bool finiteSweep = true;
    for (int i = 0; i < 512; ++i)
    {
        const float y = abd::dsp::EmaxHChipFilter::processDual(0.1f * std::sin(0.05f * i), ds);
        finiteSweep = finiteSweep && std::isfinite(y) && std::fabs(y) < 1.0f;
        maxStep = std::max(maxStep, std::fabs(y - previous));
        previous = y;
    }
    check(finiteSweep, "H-chip encoded sweep stays finite and bounded");
    check(ds.current[0].a1 > a1Start, "H-chip encoded sweep moves pole angle");
    check(std::abs(ds.current[0].a1 - ds.target[0].a1) < 8, "H-chip encoded coefficients converge");
    check(maxStep < 0.2f, "H-chip encoded sweep has no sample jump");

    std::cout << "EmuEosFidelityTests: " << checks << " checks, " << failures << " failures\n";
    return failures == 0 ? 0 : 1;
}
