#include "MikroViusVoiceRenderSetup.h"
#include "MikroViusTuning.h"
#include "DspCore/DspSafety.h"
#include "DspEffects/DspVirusSaturation.h"
#include "SynthCore/PolyBLEP.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

// Residual BLEP de 4 puntos (spline cubico): 2 muestras a cada lado del salto.
// Misma forma que la de 2 puntos, con orden 4 (menos aliasing en HF).
inline float polyBlep4(float t, float dt) noexcept
{
    if (dt <= 0.0f) return 0.0f;
    float r = 0.0f;
    if (t < 2.0f * dt)
    {
        const float u = t / dt;
        if (u < 1.0f)
            r += -1.0f + (4.0f / 3.0f) * u - (2.0f / 3.0f) * u * u * u + 0.25f * u * u * u * u;
        else
        {
            const float w = 2.0f - u;
            r -= w * w * w * w * (1.0f / 12.0f);
        }
    }
    if (t > 1.0f - 2.0f * dt)
    {
        const float u = (1.0f - t) / dt;
        if (u < 1.0f)
            r += 1.0f - (4.0f / 3.0f) * u + (2.0f / 3.0f) * u * u * u - 0.25f * u * u * u * u;
        else
        {
            const float w = 2.0f - u;
            r += w * w * w * w * (1.0f / 12.0f);
        }
    }
    return r;
}

float evalMorphOsc(double phase, double inc, float shapeVal, float pw01, int waveId,
                   int mipLevel, const MikroViusSharedTables& tables) noexcept
{
    const float p = static_cast<float>(phase);
    const float dt = static_cast<float>(inc);
    const float saw = static_cast<float>(2.0 * phase - 1.0) - polyBlep4(p, dt);

    if (shapeVal <= 64.0f)
    {
        const float a = tables.lookup(TableId::ShapeA, shapeVal);
        const float base = (waveId >= 2 && waveId <= 63)
            ? tables.lookupWave(waveId, mipLevel, p)
            : abd::dsp::sin(kTwoPi * p);
        return (1.0f - a) * base + a * saw;
    }

    const float c = tables.lookup(TableId::ShapeC, shapeVal);
    const double shifted = phase + static_cast<double>(pw01);
    const double ph2 = shifted - std::floor(shifted);
    const float saw2 = static_cast<float>(2.0 * ph2 - 1.0)
                     - polyBlep4(static_cast<float>(ph2), dt);
    return (saw - c * saw2) * 0.55f;
}

float runTptFilter(abd::dsp::FilterTpt& flt, float x, int virusMode) noexcept
{
    const double y = flt.processSample(static_cast<double>(x));
    if ((virusMode & 3) == 3)
    {
        const double k = 1.0 / std::max(0.1, flt.getQ());
        return static_cast<float>(static_cast<double>(x) - k * y);
    }
    return static_cast<float>(y);
}

namespace
{

float evalSatCurveUnity(float x, abd::dsp::DspVirusSaturation::Curve curve, float preDrive) noexcept
{
    const auto& tbl = abd::dsp::DspVirusSaturation::kCurves[static_cast<std::size_t>(curve)];
    const float slope = std::max(0.1f, (tbl[257] - tbl[255]) * 128.0f);
    return abd::dsp::DspVirusSaturation::processSample(x, curve, preDrive, false) / (preDrive * slope);
}

} // namespace

float applySaturation(float x, int satType, float shaperK, float satDrive01, MikroViusVoice& v) noexcept
{
    using Sat = abd::dsp::DspVirusSaturation;
    switch (satType)
    {
    case 0:  return x;
    case 1:  return evalSatCurveUnity(x, Sat::Curve::Light, 0.045f) * 1.114f;
    case 2:  return evalSatCurveUnity(x, Sat::Curve::Soft,  0.15f);
    case 3:  return evalSatCurveUnity(x, Sat::Curve::Warm,  0.045f) * 1.36f;
    case 4:  return evalSatCurveUnity(x, Sat::Curve::Hard,  0.15f) * 1.42f;
    case 5:  return Sat::processModeSample(x, Sat::Mode::Digital, shaperK, v.satState, false) * 0.451f;
    case 6:
    {
        // Tipo 6 (shaper): ley medida de la referencia (InfeKt-FM1, sy_voice.c):
        // y = altura * sin(2*pi * periodo * x), con periodo y altura tabulados
        // por el mando de saturacion (volumen de oscilador 64..127, pasos de 4).
        static const float K6[17] = { 3.4138f, 3.9185f, 4.4232f, 5.0772f, 5.7317f, 6.5784f, 7.4257f, 8.5232f,
                                      9.6214f, 11.0433f, 12.4663f, 14.3113f, 16.1517f, 18.5400f, 20.9318f, 24.0247f, 26.3452f };
        static const float A6[17] = { 0.04778f, 0.04703f, 0.04628f, 0.04553f, 0.04478f, 0.04403f, 0.04328f, 0.04252f,
                                      0.04177f, 0.04100f, 0.04025f, 0.03947f, 0.03870f, 0.03793f, 0.03713f, 0.03633f, 0.03569f };
        const float dv = 64.0f + 63.0f * std::clamp(satDrive01, 0.0f, 1.0f);
        float q = (dv - 64.0f) * 0.25f;
        int k = static_cast<int>(q);
        float f = q - static_cast<float>(k);
        if (k >= 15) { k = 15; f = (dv - 124.0f) / 3.0f; }
        const float period = K6[k] + f * (K6[k + 1] - K6[k]);
        // 1.38: ajuste de nivel medido contra Osirus (saw init, volumen de oscilador 64).
        const float amp = (A6[k] + f * (A6[k + 1] - A6[k])) * (0.081f * 1.036f * 0.905f / 0.04957f) * 1.38f;
        (void) v;
        return amp * std::sin(6.2831853f * period * x);
    }
    case 7:  return Sat::processModeSample(x, Sat::Mode::Rectifier, shaperK, v.satState, false) * 1.766f;
    case 8: case 9:
        return Sat::processModeSample(x, static_cast<Sat::Mode>(satType), shaperK, v.satState, false);
    case 10: return Sat::processModeSample(x, Sat::Mode::RateReduce, shaperK, v.satState, false);
    case 11: case 12:
        return Sat::processModeSample(x, Sat::Mode::LowPass, shaperK, v.satState, false) * 0.554f;
    case 13: case 14:
        return Sat::processModeSample(x, Sat::Mode::HighPass, shaperK, v.satState, false) * 1.667f;
    default: return x;
    }
}

VoiceRenderParams prepareVoiceRender(
    MikroViusVoice& v, const MikroViusPatch& patch, const ControlOffsets& ctrl,
    const MikroViusSharedTables& tables, const VoiceModResult& m,
    float fs, float invFs, float blockSec, int numSamples) noexcept
{
    const auto& b = patch.bytes;
    VoiceRenderParams p;

    const float portaVal = std::clamp(static_cast<float>(b[param::kPortamento]) + ctrl.glide * 48.0f, 0.0f, 127.0f);
    const float portaTau = tables.lookup(TableId::PortaTau, portaVal);
    if (portaTau <= 1e-4f) v.currentPitchNote = v.targetPitchNote;
    else v.currentPitchNote += (v.targetPitchNote - v.currentPitchNote) * (1.0f - abd::dsp::exp2((-blockSec / portaTau) * kInvLn2));

    // MPE adds the per-note bend of this voice to the master bend.
    const float bendNorm = std::clamp(ctrl.pitchBend + ctrl.mpePitchBend, -1.0f, 1.0f);
    const float bendSemi = (bendNorm >= 0.0f)
        ? bendNorm * std::max(0.0f, static_cast<float>(b[param::kBendUp]) - 64.0f)
        : bendNorm * std::max(0.0f, 64.0f - static_cast<float>(b[param::kBendDown]));
    // Per-note pressure opens both filters and lifts the level. It is zero for
    // master-channel notes, so a normal render keeps its samples.
    const float mpePress = std::clamp(ctrl.mpePressure, 0.0f, 1.0f);
    const float pressCut = mpePress * 24.0f;
    const float transpose = static_cast<float>(b[param::kTranspose]) - 64.0f;

    float uniCents = 0.0f, uniPan = 0.0f;
    if (v.unisonCount > 1)
    {
        const float norm = (2.0f * static_cast<float>(v.unisonIndex) / static_cast<float>(v.unisonCount - 1)) - 1.0f;
        uniCents = norm * tables.lookup(TableId::UniDetune, static_cast<float>(b[param::kUnisonDetune]));
        uniPan = norm * std::clamp(static_cast<float>(b[param::kUnisonSpread]) / 127.0f * 1.6f, 0.0f, 1.0f);
    }

    const float baseNote = v.currentPitchNote + transpose + bendSemi + uniCents * 0.01f;
    const float kf1 = tuning::oscKeyfollowCurve(b[param::kOsc1Keyfollow]);
    const float kf2 = tuning::oscKeyfollowCurve(b[param::kOsc2Keyfollow]);

    const float note1 = 60.0f + (baseNote - 60.0f) * kf1 + (static_cast<float>(b[param::kOsc1Semi]) - 64.0f) + m.modPitch1;
    const float det2Cents = tables.lookup(TableId::Detune2, std::clamp(static_cast<float>(b[param::kOsc2Detune]) + m.modDetune2, 0.0f, 127.0f));
    const float fenvPitch2 = (static_cast<float>(b[param::kOsc2FenvPitch]) - 64.0f) * m.fEnvLvl * 0.375f;
    const float note2 = 60.0f + (baseNote - 60.0f) * kf2 + (static_cast<float>(b[param::kOsc2Semi]) - 64.0f) + det2Cents * 0.01f + fenvPitch2 + m.modPitch2;
    const float det3Cents = -tables.lookup(TableId::Detune3, static_cast<float>(b[param::kOsc3Detune]));
    const float note3 = baseNote + (static_cast<float>(b[param::kOsc3Semi]) - 64.0f) + det3Cents * 0.01f + m.modOsc3Pitch;

    const float nyquistCeiling = abd::dsp::kNyquistMargin * fs;
    // Techo interno del filtro. Se toma del propio DspFilterTpt para que la
    // mezcla a seco no se quede atras si cambia el techo.
    p.dryHi = static_cast<float>(abd::dsp::FilterTpt::maxCutoffFraction) * 0.5f * fs;
    p.inc1 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note1 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    p.inc2 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note2 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    p.inc3 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note3 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    p.incSub = p.inc1 * 0.5;

    p.sh1 = std::clamp(static_cast<float>(b[param::kOsc1Shape]) + m.modShape1 + (static_cast<float>(b[param::kVelOsc1Shape]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);
    p.sh2 = std::clamp(static_cast<float>(b[param::kOsc2Shape]) + m.modShape2 + (static_cast<float>(b[param::kVelOsc2Shape]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);
    const float velPw = (static_cast<float>(b[param::kVelPw]) - 64.0f) * v.velocity01 * 0.5f;
    p.pw1 = 0.5f - 0.46f * std::clamp((static_cast<float>(b[param::kOsc1Pw]) + m.modPw1 + velPw) / 127.0f, 0.0f, 1.0f);
    p.pw2 = 0.5f - 0.46f * std::clamp((static_cast<float>(b[param::kOsc2Pw]) + m.modPw2 + velPw) / 127.0f, 0.0f, 1.0f);

    p.w1 = b[param::kOsc1Wave];
    p.w2 = b[param::kOsc2Wave];
    p.mip1 = tables.selectMipLevel(static_cast<float>(p.inc1));
    p.mip2 = tables.selectMipLevel(static_cast<float>(p.inc2));
    p.mip3 = tables.selectMipLevel(static_cast<float>(p.inc3));

    const float bal = std::clamp(static_cast<float>(b[param::kOscBalance]) + m.modOscBal, 0.0f, 127.0f) / 127.0f;
    p.g1 = abd::dsp::cos(bal * 1.5707963f) * tables.lookup(TableId::ShapeGain, p.sh1) * 1.9f;
    p.g2 = abd::dsp::sin(bal * 1.5707963f) * tables.lookup(TableId::ShapeGain, p.sh2) * 1.9f;
    p.oscDrive = tables.lookup(TableId::OscVol, std::min(64.0f, static_cast<float>(b[param::kOscVol])));
    p.subG = std::clamp(static_cast<float>(b[param::kSubVol]) / 127.0f + m.modSubVol, 0.0f, 1.5f) * 0.183f;
    p.subTri = static_cast<float>(b[param::kSubShape]) / 127.0f;
    p.noiseG = std::clamp(static_cast<float>(b[param::kNoiseVol]) / 127.0f + m.modNoiseVol, 0.0f, 1.5f) * 0.35f;
    p.ringG = std::clamp(static_cast<float>(b[param::kRingVol]) / 127.0f + m.modRingVol, 0.0f, 1.5f) * 0.417f;

    const float fmAmt = std::clamp(static_cast<float>(b[param::kOsc2Fm]) + m.modFm
        + (static_cast<float>(b[param::kOsc2FenvFm]) - 64.0f) * m.fEnvLvl
        + (static_cast<float>(b[param::kVelFm]) - 64.0f) * v.velocity01, 0.0f, 127.0f);
    p.fmIdx = tables.lookup(TableId::FmIndex, fmAmt) * 0.35f;
    p.fmMode = b[param::kFmMode];
    p.o3Mode = b[param::kOsc3Mode];
    p.syncOn = b[param::kOsc2Sync] > 0;
    p.o3On = p.o3Mode > 0;
    p.o3G = p.o3On ? (static_cast<float>(b[param::kOsc3Vol]) / 127.0f) * 0.35f : 0.0f;

    p.ncol = static_cast<float>(b[param::kNoiseColor]);
    const float nCut = (p.ncol < 64.0f) ? 290.0f * abd::dsp::exp2((p.ncol / 32.0f) * 2.418f) : 400.0f * abd::dsp::exp2(((p.ncol - 96.0f) / 31.0f) * 2.75f);
    p.nAlpha = std::clamp(2.0f * kPi * nCut * invFs, 0.01f, 0.9f);

    // Keyfollow del filtro: la nota que suena (tecla + transpose + bend), sin el
    // detune de unison por voz. Medido en Da Funk BC (transpose byte 93 = 40, o
    // sea -24 semitonos; kf1 byte 46 = 127; pivote byte 161 = 36, la nota 36):
    // con la nota MIDI el filtro subia 24 bytes de mas y el preset quedaba 14 dB
    // por debajo de Osirus. Con la nota que suena el desvio medido contra Osirus
    // es -3.9 dB a nota 60 y -11.0 dB a nota 48 (RMS de 0.25 a 1.45 s); segun la
    // ventana de medida, el 60 va de -3.0 a -4.1 y el 48 de -10.3 a -11.6. Lo
    // que queda no es el mando del corte: la tabla byte->Hz esta a menos de 0.75
    // semitonos de Osirus y la pendiente del keyfollow da 0.935 octavas por
    // octava contra 1.006 de Osirus.
    // Con el bend al maximo (+2 semitonos en Osirus) el corte sube lo mismo que
    // dos bytes de cutoff (1527 -> 1811 Hz contra 1793 Hz del byte 62), y el
    // detune de unison no lo mueve (pico de resonancia igual con detune 0 y 127).
    const float noteOffKf = static_cast<float>(v.midiNote) + transpose + bendSemi
                          - static_cast<float>(b[param::kKfBaseNote]);
    // El paso va corregido por la pendiente de la tabla (kFilterKfStepScale):
    // un semitono de nota tiene que mover el corte un semitono, y un byte de la
    // tabla vale 0.935 semitonos.
    const float fkf1 = ((static_cast<float>(b[param::kFilterKf1]) - 64.0f) / 63.0f) * noteOffKf *
                       tuning::kFilterKfStepScale;
    const float fkf2 = ((static_cast<float>(b[param::kFilterKf2]) - 64.0f) / 63.0f) * noteOffKf *
                       tuning::kFilterKfStepScale;
    const float punchAmt = static_cast<float>(b[param::kPunch]) / 127.0f;
    const float punchEnv = (punchAmt > 0.005f) ? abd::dsp::exp2((-v.noteTimeSec / 0.014f) * kInvLn2) : 0.0f;

    const float fpol1 = (b[param::kFenvPol1] > 0) ? 1.0f : -1.0f, fpol2 = (b[param::kFenvPol2] > 0) ? 1.0f : -1.0f;
    const float fenv1Step = fpol1 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv1Amt]) + m.modFenv1, 0.0f, 127.0f)) * m.fEnvLvl;
    const float fenv2Step = fpol2 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv2Amt]) + m.modFenv2, 0.0f, 127.0f)) * m.fEnvLvl;
    const float cut1Base = static_cast<float>(b[param::kCutoff1]) + m.modCut1
        + 18.0f * punchAmt * punchEnv;
    const float cut1Step = cut1Base + fkf1 + fenv1Step + pressCut;
    // Con Cutoff Link el filtro 2 toma el corte base del filtro 1 (mando, modulacion
    // y punch) y le suma el offset del byte 41. Su envolvente y su keyfollow siguen
    // aplicandose: medido en Osirus con el enlace activo, la envolvente 2 lleva el
    // filtro 2 de c 323 a 337 (y a -41 dB en la fase inicial con polaridad negativa)
    // y el byte 47 de c 323 a 491, mientras que la envolvente 1 y el byte 46 no lo
    // tocan. Antes se descartaban fenv2 y kf2 cuando habia enlace.
    const float cut2Base = ((b[param::kCutoffLink] > 0)
        ? (cut1Base + (static_cast<float>(b[param::kCutoff2]) - 64.0f) + fkf2 + fenv2Step)
        : (static_cast<float>(b[param::kCutoff2]) + m.modCut2 + fkf2 + fenv2Step)) + pressCut;

    const float hz1 = std::clamp(tables.cutoffHz(cut1Step), 20.0f, nyquistCeiling);
    const float hz2 = std::clamp(tables.cutoffHz(cut2Base), 20.0f, nyquistCeiling);
    const float r1Val = std::clamp(static_cast<float>(b[param::kReso1]) + m.modReso1 + (static_cast<float>(b[param::kVelReso1]) - 64.0f) * v.velocity01, 0.0f, 127.0f);
    const float r2Val = std::clamp(static_cast<float>(b[param::kReso2]) + m.modReso2 + (static_cast<float>(b[param::kVelReso2]) - 64.0f) * v.velocity01, 0.0f, 127.0f);

    if (v.snapFilterSmoothers)
    {
        v.cut1Smoother.setCurrentAndTargetValue(hz1); v.cut2Smoother.setCurrentAndTargetValue(hz2);
        v.res1Smoother.setCurrentAndTargetValue(r1Val); v.res2Smoother.setCurrentAndTargetValue(r2Val);
        v.snapFilterSmoothers = false;
    }
    else
    {
        v.cut1Smoother.setTargetValue(hz1); v.cut2Smoother.setTargetValue(hz2);
        v.res1Smoother.setTargetValue(r1Val); v.res2Smoother.setTargetValue(r2Val);
    }

    p.m1 = std::min<int>(7, b[param::kFilter1Mode]);
    p.m2 = b[param::kFilter2Mode] & 3;
    p.route = b[param::kFilterRouting] & 3;
    // Balance de filtros (byte 48): mando bipolar con centro en 64. La ley es la
    // medida en la referencia (InfeKt-FM1, PROVENANCE 10): una curva P(n) sobre
    // la distancia n al centro, P/256 = 2n (0..16), 32+4(n-16) (16..32) y
    // 96+5(n-32) (32..64). En serie reparte filtro 1 contra filtro 2 y, por
    // encima del centro, mete esa parte del mix directa al filtro 2. En
    // paralelo y split da las dos ganancias (0.5 en el centro, 0.7071 en los
    // extremos) y el split escala x2.523 por lado.
    {
        const float fb = std::clamp(static_cast<float>(b[param::kFilterBalance]) + m.modFilterBal * 127.0f, 0.0f, 127.0f);
        p.fbal = fb * (1.0f / 127.0f);
        const float n = (fb <= 64.0f) ? 64.0f - fb : fb - 64.0f;
        float share = (n <= 16.0f) ? 2.0f * n
                    : (n <= 32.0f) ? 32.0f + 4.0f * (n - 16.0f)
                                   : 96.0f + 5.0f * (n - 32.0f);
        if (fb > 126.0f) share += 5.0f * (fb - 126.0f);
        share *= 1.0f / 256.0f;
        if (p.route <= 1)
        {
            if (fb <= 64.0f) { p.balA = share; p.balB = 1.0f - share; p.balC = 0.0f; }
            else { p.balA = 0.0f; p.balB = 1.0f; p.balC = share; }
        }
        else
        {
            const float gs = (p.route == 3) ? 2.523f : 1.0f;
            p.balC = 1.0f;
            if (fb <= 64.0f) { p.balA = gs * (0.5f + 0.20711f * share); p.balB = gs * 0.5f * (1.0f - share); }
            else { p.balA = gs * 0.5f * (1.0f - share); p.balB = gs * (0.5f + 0.20711f * share); }
        }
    }
    p.satType = (b[param::kSatType] <= 14) ? b[param::kSatType] : 0;
    p.satDrive01 = std::clamp((static_cast<float>(b[param::kOscVol]) - 64.0f) / 63.0f, 0.0f, 1.0f);

    v.f1.setMode(MikroViusParamMapper::toTptFilterMode(p.m1));
    v.f2a.setMode(MikroViusParamMapper::toTptFilterMode(p.m2));
    v.f2b.setMode(MikroViusParamMapper::toTptFilterMode(p.m2));
    v.ladder.setPoleMode(MikroViusParamMapper::toLadderPoleMode(p.m1));
    v.ladder.setSubMode(0);
    p.pg1 = tables.lookup(TableId::ResoPassGain, r1Val);
    p.pg2 = tables.lookup(TableId::ResoPassGain, r2Val);
    p.f1Tap = p.m1 & 3; // band-pass level trim (same law for both filters)
    p.f1TapGain = (p.f1Tap == 2) ? 1.39f : 1.0f;
    p.f2TapGain = ((p.m2 & 3) == 2) ? 1.39f : 1.0f;

    const float velDb = tables.lookup(TableId::VelAmpDb, v.velocity01 * 127.0f) * std::max(0.0f, (static_cast<float>(b[param::kVelAmp]) - 64.0f) / 63.0f);
    // Recta en dB por encima del byte 64 y tabla medida por debajo (ver
    // tuning::patchVolumeDb). El byte 7 (part volume) queda fuera: en modo single
    // Osirus no lo aplica (medido: de 16 a 127 el nivel no cambia).
    const float patchVol = dbToLin(tuning::patchVolumeDb(static_cast<int>(b[param::kPatchVolume])));
    // Ganancia por voz = A, sin 1/sqrt(N). Las fases de arranque se reparten por
    // voz (MikroViusVoice::startNote), asi que el stack queda decorrelado y suma
    // ~sqrt(N) como la referencia: medido en Osirus, unison 8 da +10 dB y 4 da
    // +4.6 dB sobre una voz. Con 1/sqrt(N) el stack detuneado caia a 0 dB
    // (Devlish SV quedaba 9 dB por debajo) y el detune 0 sumaba en fase +18 dB.
    const float pressGain = dbToLin(mpePress * 9.0f);
    const float stackGain = dbToLin(tuning::unisonStackGainDb(v.unisonCount));
    const float totalGain = std::max(0.0f, stackGain * patchVol * dbToLin(velDb) * dbToLin(ctrl.volume * 12.0f)
        * std::max(0.1f, 1.0f + m.modAmp) * 0.95f * (1.0f + 2.75f * punchAmt * punchEnv) * pressGain);

    const float panAngle = (std::clamp((static_cast<float>(b[param::kPan]) - 64.0f) / 64.0f + m.modPan + uniPan, -1.0f, 1.0f) + 1.0f) * 0.78539816f;
    const float cosP = abd::dsp::cos(panAngle), sinP = abd::dsp::sin(panAngle);
    p.targetGainL = totalGain * cosP * m.aEnvLvl;
    p.targetGainR = totalGain * sinP * m.aEnvLvl;

    if (v.firstBlock)
    {
        v.lastGainL = totalGain * cosP * v.ampEnv.prevLevel;
        v.lastGainR = totalGain * sinP * v.ampEnv.prevLevel;
        v.firstBlock = false;
    }
    const float invN = 1.0f / static_cast<float>(numSamples);
    p.stepGainL = (p.targetGainL - v.lastGainL) * invN;
    p.stepGainR = (p.targetGainR - v.lastGainR) * invN;
    p.curGL = v.lastGainL;
    p.curGR = v.lastGainR;
    return p;
}

} // namespace abd::mikrovius::detail
