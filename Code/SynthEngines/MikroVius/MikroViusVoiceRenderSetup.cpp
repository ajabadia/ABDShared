#include "MikroViusVoiceRenderSetup.h"
#include "MikroViusTuning.h"
#include "DspCore/DspSafety.h"
#include "DspEffects/DspVirusSaturation.h"
#include "SynthCore/PolyBLEP.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

float evalMorphOsc(double phase, double inc, float shapeVal, float pw01, int waveId,
                   int mipLevel, const MikroViusSharedTables& tables) noexcept
{
    const float p = static_cast<float>(phase);
    const float dt = static_cast<float>(inc);
    const float saw = static_cast<float>(2.0 * phase - 1.0) - abd::synth::PolyBLEP::getResidual(p, dt);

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
                     - abd::synth::PolyBLEP::getResidual(static_cast<float>(ph2), dt);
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

float applySaturation(float x, int satType, float shaperK, MikroViusVoice& v) noexcept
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
    case 6:  return Sat::processModeSample(x, Sat::Mode::Shaper, shaperK, v.satState, false) * 0.460f;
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

    const float bendSemi = (ctrl.pitchBend >= 0.0f)
        ? ctrl.pitchBend * std::max(0.0f, static_cast<float>(b[param::kBendUp]) - 64.0f)
        : ctrl.pitchBend * std::max(0.0f, 64.0f - static_cast<float>(b[param::kBendDown]));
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
    p.dryHi = 0.49f * 0.5f * fs; // techo interno de DspFilterTpt (maxCutoffFraction)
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

    const float noteOffKf = static_cast<float>(v.midiNote) - static_cast<float>(b[param::kKfBaseNote]);
    const float fkf1 = ((static_cast<float>(b[param::kFilterKf1]) - 64.0f) / 63.0f) * noteOffKf;
    const float fkf2 = ((static_cast<float>(b[param::kFilterKf2]) - 64.0f) / 63.0f) * noteOffKf;
    const float punchAmt = static_cast<float>(b[param::kPunch]) / 127.0f;
    const float punchEnv = (punchAmt > 0.005f) ? abd::dsp::exp2((-v.noteTimeSec / 0.014f) * kInvLn2) : 0.0f;

    const float fpol1 = (b[param::kFenvPol1] > 0) ? 1.0f : -1.0f, fpol2 = (b[param::kFenvPol2] > 0) ? 1.0f : -1.0f;
    const float fenv1Step = fpol1 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv1Amt]) + m.modFenv1, 0.0f, 127.0f)) * m.fEnvLvl;
    const float fenv2Step = fpol2 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv2Amt]) + m.modFenv2, 0.0f, 127.0f)) * m.fEnvLvl;
    const float cut1Base = static_cast<float>(b[param::kCutoff1]) + m.modCut1
        + 18.0f * punchAmt * punchEnv;
    const float cut1Step = cut1Base + fkf1 + fenv1Step;
    // Con Cutoff Link el filtro 2 toma el corte base del filtro 1 (mando, modulacion
    // y punch) y le suma el offset del byte 41. Su envolvente y su keyfollow siguen
    // aplicandose: medido en Osirus con el enlace activo, la envolvente 2 lleva el
    // filtro 2 de c 323 a 337 (y a -41 dB en la fase inicial con polaridad negativa)
    // y el byte 47 de c 323 a 491, mientras que la envolvente 1 y el byte 46 no lo
    // tocan. Antes se descartaban fenv2 y kf2 cuando habia enlace.
    const float cut2Base = (b[param::kCutoffLink] > 0)
        ? (cut1Base + (static_cast<float>(b[param::kCutoff2]) - 64.0f) + fkf2 + fenv2Step)
        : (static_cast<float>(b[param::kCutoff2]) + m.modCut2 + fkf2 + fenv2Step);

    const float hz1 = std::clamp(tables.cutoffHz(cut1Step), 20.0f, nyquistCeiling);
    const float hz2 = std::clamp(tables.cutoffHz(cut2Base), 20.0f, nyquistCeiling);
    const float r1Val = std::clamp(static_cast<float>(b[param::kReso1]) + m.modReso1 + (static_cast<float>(b[param::kVelReso1]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);
    const float r2Val = std::clamp(static_cast<float>(b[param::kReso2]) + m.modReso2 + (static_cast<float>(b[param::kVelReso2]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);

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
    p.fbal = std::clamp(static_cast<float>(b[param::kFilterBalance]) / 127.0f + m.modFilterBal, 0.0f, 1.0f);
    p.satType = (b[param::kSatType] <= 14) ? b[param::kSatType] : 0;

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
    const float patchVol = (static_cast<float>(b[param::kPatchVolume]) / 127.0f) * (static_cast<float>(b[param::kPartVolume]) / 127.0f);
    // Ganancia por voz = A, sin 1/sqrt(N). Las fases de arranque se reparten por
    // voz (MikroViusVoice::startNote), asi que el stack queda decorrelado y suma
    // ~sqrt(N) como la referencia: medido en Osirus, unison 8 da +10 dB y 4 da
    // +4.6 dB sobre una voz. Con 1/sqrt(N) el stack detuneado caia a 0 dB
    // (Devlish SV quedaba 9 dB por debajo) y el detune 0 sumaba en fase +18 dB.
    const float totalGain = std::max(0.0f, patchVol * dbToLin(velDb) * dbToLin(ctrl.volume * 12.0f)
        * std::max(0.1f, 1.0f + m.modAmp) * 0.95f * (1.0f + 0.55f * punchAmt * punchEnv));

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
