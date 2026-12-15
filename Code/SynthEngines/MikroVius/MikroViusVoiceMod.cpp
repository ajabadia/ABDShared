#include "MikroViusVoiceInternal.h"
#include "MikroViusTuning.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{

inline float stepEnvelope(EnvelopeState& env, float blockSec,
                          float atkSec, float decSec, float susLvl, float slopeVal, float relSec) noexcept
{
    env.prevLevel = env.level;
    switch (env.stage)
    {
    case EnvelopeState::Stage::Idle:
        env.level = 0.0f;
        return 0.0f;

    case EnvelopeState::Stage::Attack:
        if (atkSec <= 1e-4f)
        {
            env.level = 1.0f;
            env.stage = EnvelopeState::Stage::Decay;
        }
        else
        {
            env.level = std::min(1.0f, env.level + (blockSec / atkSec));
            if (env.level >= 0.9999f) { env.level = 1.0f; env.stage = EnvelopeState::Stage::Decay; }
        }
        break;

    case EnvelopeState::Stage::Decay:
    {
        if (susLvl >= 0.9999f) { env.level = 1.0f; env.stage = EnvelopeState::Stage::Sustain; break; }
        const float t60 = std::max(0.005f, decSec);
        const float coeff = abd::dsp::exp2((-6.907755f * blockSec / t60) * kInvLn2);
        env.level *= coeff;
        if (env.level <= susLvl) { env.level = susLvl; env.stage = EnvelopeState::Stage::Sustain; }
        break;
    }

    case EnvelopeState::Stage::Sustain:
        if (slopeVal < -1e-4f) env.level *= dbToLin(slopeVal * blockSec);
        else if (slopeVal > 1e-4f) env.level = std::min(1.0f, env.level + slopeVal * blockSec * 0.25f);
        else env.level += (susLvl - env.level) * 0.25f;
        if (env.level < 1e-5f && susLvl < 1e-5f) env.level = 0.0f;
        break;

    case EnvelopeState::Stage::Release:
    {
        const float t60 = std::max(0.005f, relSec);
        env.level *= abd::dsp::exp2((-6.907755f * blockSec / t60) * kInvLn2);
        if (env.level < 2e-5f) { env.level = 0.0f; env.stage = EnvelopeState::Stage::Idle; }
        break;
    }
    }
    return env.level;
}

inline void stepLfo(LfoState& lfo, float phaseInc, int shape, float sym01, bool envMode,
                    const MikroViusSharedTables& tables) noexcept
{
    if (envMode && lfo.done) { lfo.out = 0.0f; return; }

    const float prevPhase = lfo.phase;
    lfo.phase += phaseInc;
    if (lfo.phase >= 1.0f)
    {
        if (envMode) { lfo.phase = 1.0f; lfo.done = true; }
        else lfo.phase -= std::floor(lfo.phase);
    }

    if (lfo.phase < prevPhase || prevPhase == 0.0f)
    {
        lfo.shValue = lfo.shNext;
        lfo.shNext = nextRandBipolar(lfo.rng);
    }

    float sh = lfo.shValue;
    if (shape == 5)
        sh = lfo.shValue + (lfo.shNext - lfo.shValue) * lfo.phase;

    lfo.out = tables.evalLfoShape(shape, lfo.phase, sym01, sh);
}

} // namespace

VoiceModResult evaluateVoiceModulation(
    MikroViusVoice& v, float blockSec, const MikroViusPatch& patch,
    const ControlOffsets& ctrl, const MikroViusSharedTables& tables) noexcept
{
    VoiceModResult m {};
    const auto& b = patch.bytes;

    const float lfoRates[3] = {
        static_cast<float>(b[param::kLfo1Rate]),
        static_cast<float>(b[param::kLfo2Rate]),
        static_cast<float>(b[param::kLfo3Rate]),
    };
    const int lfoShapes[3] = { b[param::kLfo1Shape], b[param::kLfo2Shape], b[param::kLfo3Shape] };
    const float lfoSyms[3] = {
        static_cast<float>(b[param::kLfo1Symmetry]) / 127.0f,
        static_cast<float>(b[param::kLfo2Symmetry]) / 127.0f,
        0.5f,
    };
    const bool lfoEnv[3] = { b[param::kLfo1EnvMode] > 0, b[param::kLfo2EnvMode] > 0, false };

    // Keyfollow de LFO1 (byte 72) y LFO2 (byte 84). La referencia no toca la profundidad:
    // sube la velocidad del LFO con la nota, x2 con el byte a 64 y x4 con 127 en la 84,
    // y nada en la 60 ni por debajo. La ley sale de las medidas de Ostirus (ver
    // kLfoKfBaseNote en MikroViusTuning.h).
    const float kfNote = static_cast<float>(v.midiNote);
    const auto calcKfMul = [kfNote](int kfByte) -> float
    {
        const float kf = static_cast<float>(kfByte) / 127.0f;
        if (kfNote > tuning::kLfoKfBaseNote)
            return std::clamp(
                abd::dsp::exp2(((kfNote - tuning::kLfoKfBaseNote) / tuning::kLfoKfOctaveSpan) * kf),
                1.0f, 64.0f);
        if (kfNote < tuning::kLfoKfBaseNote)
            // Por debajo de la nota base la referencia no sigue bajando: se queda en
            // la mitad con el mando al maximo (medido en 36, 40, 48 y 54).
            return 1.0f - tuning::kLfoKfLowHalf * kf;
        return 1.0f;
    };
    const float lfoRateMuls[3] = {
        calcKfMul(b[param::kLfo1Keyfollow]),
        calcKfMul(b[param::kLfo2Keyfollow]),
        1.0f
    };

    for (int i = 0; i < 3; ++i)
    {
        stepLfo(v.lfos[static_cast<std::size_t>(i)],
                tables.lookup(TableId::LfoHz, lfoRates[i]) * blockSec * lfoRateMuls[i],
                lfoShapes[i], lfoSyms[i], lfoEnv[i], tables);
    }

    m.lfo1 = v.lfos[0].out;
    m.lfo2 = v.lfos[1].out;
    m.lfo3 = v.lfos[2].out;

    const float fadeDelay = tables.lookup(TableId::FadeDelay, static_cast<float>(b[param::kLfo3Fade]));
    const float fadeRamp = tables.lookup(TableId::FadeRamp, static_cast<float>(b[param::kLfo3Fade]));
    if (v.noteTimeSec < fadeDelay) m.lfo3 = 0.0f;
    else if (fadeRamp > 1e-4f && v.noteTimeSec < fadeDelay + fadeRamp)
        m.lfo3 *= (v.noteTimeSec - fadeDelay) / fadeRamp;

    const float aAtk = tables.lookup(TableId::Attack, std::clamp(static_cast<float>(b[param::kAmpEnvAttack]) + ctrl.ampAttack * 48.0f, 0.0f, 127.0f));
    const float aDec = tables.lookup(TableId::T60, std::clamp(static_cast<float>(b[param::kAmpEnvDecay]) + ctrl.ampDecay * 48.0f, 0.0f, 127.0f));
    const float aSus = tables.lookup(TableId::Sustain, std::clamp(static_cast<float>(b[param::kAmpEnvSustain]) + ctrl.ampSustain * 64.0f, 0.0f, 127.0f));
    const float aSlp = tables.lookup(TableId::Slope, static_cast<float>(b[param::kAmpEnvSlope]));
    const float aRel = tables.lookup(TableId::T60, std::clamp(static_cast<float>(b[param::kAmpEnvRelease]) + ctrl.ampRelease * 48.0f, 0.0f, 127.0f));

    const float fAtk = tables.lookup(TableId::Attack, static_cast<float>(b[param::kFiltEnvAttack]));
    const float fDec = tables.lookup(TableId::T60, static_cast<float>(b[param::kFiltEnvDecay]));
    const float fSus = tables.lookup(TableId::Sustain, static_cast<float>(b[param::kFiltEnvSustain]));
    const float fSlp = tables.lookup(TableId::Slope, static_cast<float>(b[param::kFiltEnvSlope]));
    const float fRel = tables.lookup(TableId::T60, static_cast<float>(b[param::kFiltEnvRelease]));

    m.aEnvLvl = stepEnvelope(v.ampEnv, blockSec, aAtk, aDec, aSus, aSlp, aRel);
    m.fEnvLvl = stepEnvelope(v.filtEnv, blockSec, fAtk, fDec, fSus, fSlp, fRel);
    if (v.ampEnv.stage == EnvelopeState::Stage::Idle) { m.ampIdle = true; return m; }

    m.modCut1 = ctrl.cutoff * 64.0f;
    m.modCut2 = ctrl.cutoff * 64.0f;
    m.modReso1 = ctrl.resonance * 64.0f;
    m.modReso2 = ctrl.resonance * 64.0f;
    m.modFenv1 = ctrl.filterEnv * 64.0f;
    m.modPan = ctrl.pan;

    auto readModSource = [&](int srcId) noexcept -> float {
        switch (srcId)
        {
        case 1: return ctrl.pitchBend;
        case 2: return ctrl.aftertouch;
        case 3: return ctrl.modWheel;
        case 19: return m.aEnvLvl;
        case 20: return m.fEnvLvl;
        case 21: return m.lfo1;
        case 22: return m.lfo2;
        case 23: return m.lfo3;
        case 24: return v.velocity01 * 2.0f - 1.0f;
        case 25: return (static_cast<float>(v.midiNote) - 64.0f) / 64.0f;
        case 26: return v.gate ? 1.0f : 0.0f;
        default: return 0.0f;
        }
    };

    auto applyMatrixDest = [&](int dstId, float d) noexcept {
        switch (dstId)
        {
        case 1: case 2: m.modAmp += d / 127.0f; break;
        case 3: m.modPan += d / 64.0f; break;
        case 6: m.modShape1 += d; break;
        case 7: m.modPw1 += d; break;
        case 9: m.modPitch1 += d; break;
        case 10: m.modPitch1 += d; m.modPitch2 += d; break;
        case 11: m.modShape2 += d; break;
        case 12: m.modPw2 += d; break;
        case 14: m.modPitch2 += d; break;
        case 15: m.modDetune2 += d; break;
        case 16: m.modFm += d; break;
        case 17: m.modOsc3Pitch += d; break;
        case 18: m.modSubVol += d / 127.0f; break;
        case 19: m.modNoiseVol += d / 127.0f; break;
        case 20: m.modOscBal += d; break;
        case 21: m.modRingVol += d / 127.0f; break;
        case 24: m.modCut1 += d; break;
        case 25: m.modCut2 += d; break;
        case 26: m.modReso1 += d; break;
        case 27: m.modReso2 += d; break;
        case 28: m.modFenv1 += d; break;
        case 29: m.modFenv2 += d; break;
        case 30: m.modFilterBal += d / 127.0f; break;
        default: break;
        }
    };

    const struct { int src; int dst; int amt; } slots[11] = {
        { param::kMod1Src, param::kMod1Dst, param::kMod1Amt },
        { param::kMod2Src, param::kMod2Dst1, param::kMod2Amt1 },
        { param::kMod2Src, param::kMod2Dst2, param::kMod2Amt2 },
        { param::kMod3Src, param::kMod3Dst1, param::kMod3Amt1 },
        { param::kMod3Src, param::kMod3Dst2, param::kMod3Amt2 },
        { param::kMod3Src, param::kMod3Dst3, param::kMod3Amt3 },
        { param::kMod4Src, param::kMod4Dst, param::kMod4Amt },
        { param::kMod5Src, param::kMod5Dst, param::kMod5Amt },
        { param::kMod6Src, param::kMod6Dst, param::kMod6Amt },
        { -1, param::kLfo1AssignDest, param::kLfo1AssignAmt },
        { -2, param::kLfo2AssignDest, param::kLfo2AssignAmt },
    };
    for (const auto& s : slots)
    {
        const int srcId = (s.src == -1) ? 21 : (s.src == -2) ? 22 : b[static_cast<std::size_t>(s.src)];
        const int dstId = b[static_cast<std::size_t>(s.dst)];
        const float amt = static_cast<float>(b[static_cast<std::size_t>(s.amt)]);
        if (srcId <= 0 || dstId <= 0 || std::fabs(amt - 64.0f) < 0.5f) continue;
        applyMatrixDest(dstId, readModSource(srcId) * ((amt >= 127.0f) ? 64.0f : (amt - 64.0f)) * 2.0f);
    }

    const float lfoDepthMul = std::clamp(1.0f + ctrl.lfoDepth, 0.0f, 2.0f);
    const float l1o1 = (static_cast<float>(b[param::kLfo1Osc1]) - 64.0f) * lfoDepthMul;
    const float l1o2 = (static_cast<float>(b[param::kLfo1Osc2]) - 64.0f) * lfoDepthMul;
    const float l1pw = (static_cast<float>(b[param::kLfo1Pw]) - 64.0f) * lfoDepthMul;
    const float l1res = (static_cast<float>(b[param::kLfo1Reso]) - 64.0f) * lfoDepthMul;
    const float l1amp = (static_cast<float>(b[param::kLfo1Fgain]) - 64.0f) * lfoDepthMul;
    const float l2sh = (static_cast<float>(b[param::kLfo2ShapeAmt]) - 64.0f) * lfoDepthMul;
    const float l2fm = (static_cast<float>(b[param::kLfo2Fm]) - 64.0f) * lfoDepthMul;
    const float l2c1 = (static_cast<float>(b[param::kLfo2Cut1]) - 64.0f) * lfoDepthMul;
    const float l2c2 = (static_cast<float>(b[param::kLfo2Cut2]) - 64.0f) * lfoDepthMul;
    const float l2pan = (static_cast<float>(b[param::kLfo2Pan]) - 64.0f) * lfoDepthMul;

    if (std::fabs(l1o1) > 0.1f)
        m.modPitch1 += m.lfo1 * (tables.lookup(TableId::LfoCents, std::fabs(l1o1)) / 100.0f) * (l1o1 >= 0.0f ? 1.0f : -1.0f);
    if (std::fabs(l1o2) > 0.1f)
        m.modPitch2 += m.lfo1 * (tables.lookup(TableId::LfoCents, std::fabs(l1o2)) / 100.0f) * (l1o2 >= 0.0f ? 1.0f : -1.0f);
    m.modPw1 += m.lfo1 * l1pw * 0.5f; m.modPw2 += m.lfo1 * l1pw * 0.5f;
    m.modReso1 += m.lfo1 * l1res * 0.5f; m.modReso2 += m.lfo1 * l1res * 0.5f;
    m.modAmp += m.lfo1 * (l1amp / 64.0f) * 0.5f;

    m.modShape1 += m.lfo2 * l2sh * 0.5f; m.modShape2 += m.lfo2 * l2sh * 0.5f;
    m.modFm += m.lfo2 * l2fm * 0.5f; m.modCut1 += m.lfo2 * l2c1 * 0.5f; m.modCut2 += m.lfo2 * l2c2 * 0.5f;
    m.modPan += m.lfo2 * (tables.lookup(TableId::PanLfo, std::fabs(l2pan)) / 64.0f) * (l2pan >= 0.0f ? 1.0f : -1.0f);

    if (b[param::kLfo3Amount] > 0)
    {
        const float l3Semi = m.lfo3 * (tables.lookup(TableId::L3Cents, static_cast<float>(b[param::kLfo3Amount])) / 100.0f);
        const int d = b[param::kLfo3Dest];
        if (d == 0 || d == 1) m.modPitch1 += l3Semi;
        if (d == 1 || d == 2) m.modPitch2 += l3Semi;
    }
    return m;
}

} // namespace abd::mikrovius::detail
