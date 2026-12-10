#include "MikroViusVoiceInternal.h"
#include "DspCore/DspSafety.h"
#include "DspEffects/DspVirusSaturation.h"
#include "SynthCore/PolyBLEP.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{

inline float evalMorphOsc(double phase, double inc, float shapeVal, float pw01, int waveId,
                          int mipLevel, const MikroViusSharedTables& tables) noexcept
{
    const float p = static_cast<float>(phase);
    const float dt = static_cast<float>(inc);
    const float saw = static_cast<float>(2.0 * phase - 1.0) - abd::synth::PolyBLEP::getResidual(p, dt);

    if (shapeVal <= 64.0f)
    {
        const float a = tables.lookup(TableId::ShapeA, shapeVal);
        const float base = (waveId >= 2 && waveId <= 63)
            ? tables.lookupWave(waveId, mipLevel, p) * 1.4f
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

inline float runTptFilter(abd::dsp::FilterTpt& flt, float x, int virusMode) noexcept
{
    const double y = flt.processSample(static_cast<double>(x));
    if ((virusMode & 3) == 3)
    {
        const double k = 1.0 / std::max(0.1, flt.getQ());
        return static_cast<float>(static_cast<double>(x) - k * y);
    }
    return static_cast<float>(y);
}

inline float applySaturation(float x, int satType, float shaperK, MikroViusVoice& v) noexcept
{
    if (satType >= 0 && satType <= 11)
        return abd::dsp::DspVirusSaturation::processModeSample(
            x, static_cast<abd::dsp::DspVirusSaturation::Mode>(satType), shaperK, v.satState, false);
    return abd::dsp::tanh(x * 1.8f);
}

} // namespace

void renderVoiceBlock(
    MikroViusVoice& v, float* outL, float* outR, int numSamples, float fs,
    float invFs, float blockSec, const MikroViusPatch& patch,
    const ControlOffsets& ctrl, const MikroViusSharedTables& tables,
    const VoiceModResult& m) noexcept
{
    const auto& b = patch.bytes;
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
        uniPan = norm * (static_cast<float>(b[param::kUnisonSpread]) / 127.0f) * 0.85f;
    }

    const float baseNote = v.currentPitchNote + transpose + bendSemi + uniCents * 0.01f;
    const float kf1 = (static_cast<float>(b[param::kOsc1Keyfollow]) - 64.0f) / 32.0f;
    const float kf2 = (static_cast<float>(b[param::kOsc2Keyfollow]) - 64.0f) / 32.0f;

    const float note1 = 60.0f + (baseNote - 60.0f) * kf1 + (static_cast<float>(b[param::kOsc1Semi]) - 64.0f) + m.modPitch1;
    const float det2Cents = tables.lookup(TableId::Detune2, std::clamp(static_cast<float>(b[param::kOsc2Detune]) + m.modDetune2, 0.0f, 127.0f));
    const float fenvPitch2 = (static_cast<float>(b[param::kOsc2FenvPitch]) - 64.0f) * m.fEnvLvl * 0.375f;
    const float note2 = 60.0f + (baseNote - 60.0f) * kf2 + (static_cast<float>(b[param::kOsc2Semi]) - 64.0f) + det2Cents * 0.01f + fenvPitch2 + m.modPitch2;
    const float det3Cents = -tables.lookup(TableId::Detune3, static_cast<float>(b[param::kOsc3Detune]));
    const float note3 = baseNote + (static_cast<float>(b[param::kOsc3Semi]) - 64.0f) + det3Cents * 0.01f + m.modOsc3Pitch;

    const float nyquistCeiling = abd::dsp::kNyquistMargin * fs;
    const double inc1 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note1 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    const double inc2 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note2 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    const double inc3 = static_cast<double>(std::clamp(440.0f * abd::dsp::exp2((note3 - 69.0f) / 12.0f), 8.0f, nyquistCeiling) * invFs);
    const double incSub = inc1 * 0.5;

    const float sh1 = std::clamp(static_cast<float>(b[param::kOsc1Shape]) + m.modShape1 + (static_cast<float>(b[param::kVelOsc1Shape]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);
    const float sh2 = std::clamp(static_cast<float>(b[param::kOsc2Shape]) + m.modShape2 + (static_cast<float>(b[param::kVelOsc2Shape]) - 64.0f) * v.velocity01 * 0.5f, 0.0f, 127.0f);
    const float velPw = (static_cast<float>(b[param::kVelPw]) - 64.0f) * v.velocity01 * 0.5f;
    const float pw1 = 0.5f - 0.46f * std::clamp((static_cast<float>(b[param::kOsc1Pw]) + m.modPw1 + velPw) / 127.0f, 0.0f, 1.0f);
    const float pw2 = 0.5f - 0.46f * std::clamp((static_cast<float>(b[param::kOsc2Pw]) + m.modPw2 + velPw) / 127.0f, 0.0f, 1.0f);

    const int w1 = b[param::kOsc1Wave], w2 = b[param::kOsc2Wave];
    const int mip1 = tables.selectMipLevel(static_cast<float>(inc1));
    const int mip2 = tables.selectMipLevel(static_cast<float>(inc2));
    const int mip3 = tables.selectMipLevel(static_cast<float>(inc3));

    const float bal = std::clamp(static_cast<float>(b[param::kOscBalance]) + m.modOscBal, 0.0f, 127.0f) / 127.0f;
    const float g1 = abd::dsp::cos(bal * 1.5707963f) * tables.lookup(TableId::ShapeGain, sh1) * 1.9f;
    const float g2 = abd::dsp::sin(bal * 1.5707963f) * tables.lookup(TableId::ShapeGain, sh2) * 1.9f;
    const float oscDrive = tables.lookup(TableId::OscVol, std::min(64.0f, static_cast<float>(b[param::kOscVol])));
    const float subG = std::clamp(static_cast<float>(b[param::kSubVol]) / 127.0f + m.modSubVol, 0.0f, 1.5f) * 0.28f;
    const float subTri = static_cast<float>(b[param::kSubShape]) / 127.0f;
    const float noiseG = std::clamp(static_cast<float>(b[param::kNoiseVol]) / 127.0f + m.modNoiseVol, 0.0f, 1.5f) * 0.35f;
    const float ringG = std::clamp(static_cast<float>(b[param::kRingVol]) / 127.0f + m.modRingVol, 0.0f, 1.5f) * 0.55f;

    const float fmAmt = std::clamp(static_cast<float>(b[param::kOsc2Fm]) + m.modFm
        + (static_cast<float>(b[param::kOsc2FenvFm]) - 64.0f) * m.fEnvLvl
        + (static_cast<float>(b[param::kVelFm]) - 64.0f) * v.velocity01, 0.0f, 127.0f);
    const float fmIdx = tables.lookup(TableId::FmIndex, fmAmt) * 0.35f;
    const int fmMode = b[param::kFmMode], o3Mode = b[param::kOsc3Mode];
    const bool syncOn = b[param::kOsc2Sync] > 0, o3On = o3Mode > 0;
    const float o3G = o3On ? (static_cast<float>(b[param::kOsc3Vol]) / 127.0f) * 0.35f : 0.0f;

    const float ncol = static_cast<float>(b[param::kNoiseColor]);
    const float nCut = (ncol < 64.0f) ? 290.0f * abd::dsp::exp2((ncol / 32.0f) * 2.418f) : 400.0f * abd::dsp::exp2(((ncol - 96.0f) / 31.0f) * 2.75f);
    const float nAlpha = std::clamp(2.0f * kPi * nCut * invFs, 0.01f, 0.9f);

    const float noteOffKf = static_cast<float>(v.midiNote) - static_cast<float>(b[param::kKfBaseNote]);
    const float fkf1 = ((static_cast<float>(b[param::kFilterKf1]) - 64.0f) / 63.0f) * noteOffKf;
    const float fkf2 = ((static_cast<float>(b[param::kFilterKf2]) - 64.0f) / 63.0f) * noteOffKf;
    const float punchAmt = static_cast<float>(b[param::kPunch]) / 127.0f;
    const float punchEnv = (punchAmt > 0.005f) ? abd::dsp::exp2((-v.noteTimeSec / 0.014f) * kInvLn2) : 0.0f;

    const float fpol1 = (b[param::kFenvPol1] > 0) ? 1.0f : -1.0f, fpol2 = (b[param::kFenvPol2] > 0) ? 1.0f : -1.0f;
    const float fenv1Step = fpol1 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv1Amt]) + m.modFenv1, 0.0f, 127.0f)) * m.fEnvLvl;
    const float fenv2Step = fpol2 * tables.lookup(TableId::FenvGain, std::clamp(static_cast<float>(b[param::kFenv2Amt]) + m.modFenv2, 0.0f, 127.0f)) * m.fEnvLvl;
    const float cut1Step = static_cast<float>(b[param::kCutoff1]) + m.modCut1 + fkf1 + fenv1Step + 18.0f * punchAmt * punchEnv;
    const float cut2Base = (b[param::kCutoffLink] > 0)
        ? (cut1Step + (static_cast<float>(b[param::kCutoff2]) - 64.0f))
        : (static_cast<float>(b[param::kCutoff2]) * 2.0f + m.modCut2 + fkf2 + fenv2Step);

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

    const int m1 = std::min<int>(7, b[param::kFilter1Mode]), m2 = b[param::kFilter2Mode] & 3, route = b[param::kFilterRouting] & 3;
    const float fbal = std::clamp(static_cast<float>(b[param::kFilterBalance]) / 127.0f + m.modFilterBal, 0.0f, 1.0f);
    const int satType = (b[param::kSatType] <= 14) ? b[param::kSatType] : 0;

    v.f1.setMode(MikroViusParamMapper::toTptFilterMode(m1));
    v.f2a.setMode(MikroViusParamMapper::toTptFilterMode(m2));
    v.f2b.setMode(MikroViusParamMapper::toTptFilterMode(m2));
    v.ladder.setPoleMode(MikroViusParamMapper::toLadderPoleMode(m1));
    v.ladder.setSubMode(0);
    const float pg1 = tables.lookup(TableId::ResoPassGain, r1Val), pg2 = tables.lookup(TableId::ResoPassGain, r2Val);

    const float velDb = tables.lookup(TableId::VelAmpDb, v.velocity01 * 127.0f) * std::max(0.0f, (static_cast<float>(b[param::kVelAmp]) - 64.0f) / 63.0f);
    const float patchVol = (static_cast<float>(b[param::kPatchVolume]) / 127.0f) * (static_cast<float>(b[param::kPartVolume]) / 127.0f);
    const float totalGain = std::max(0.0f, patchVol * dbToLin(velDb) * dbToLin(ctrl.volume * 12.0f)
        * std::max(0.1f, 1.0f + m.modAmp) / std::sqrt(static_cast<float>(v.unisonCount)) * 0.55f * (1.0f + 0.55f * punchAmt * punchEnv));

    const float panAngle = (std::clamp((static_cast<float>(b[param::kPan]) - 64.0f) / 64.0f + m.modPan + uniPan, -1.0f, 1.0f) + 1.0f) * 0.78539816f;
    const float cosP = abd::dsp::cos(panAngle), sinP = abd::dsp::sin(panAngle);
    const float targetGainL = totalGain * cosP * m.aEnvLvl, targetGainR = totalGain * sinP * m.aEnvLvl;

    if (v.firstBlock) { v.lastGainL = totalGain * cosP * v.ampEnv.prevLevel; v.lastGainR = totalGain * sinP * v.ampEnv.prevLevel; v.firstBlock = false; }
    const float invN = 1.0f / static_cast<float>(numSamples);
    const float stepGainL = (targetGainL - v.lastGainL) * invN, stepGainR = (targetGainR - v.lastGainR) * invN;
    float curGL = v.lastGainL, curGR = v.lastGainR;

    for (int i = 0; i < numSamples; ++i)
    {
        v.ph1 += inc1;
        bool osc1Wrapped = false;
        if (v.ph1 >= 1.0) { v.ph1 -= std::floor(v.ph1); osc1Wrapped = true; }
        if (syncOn && osc1Wrapped) v.ph2 = v.ph1 * (inc2 / std::max(inc1, 1e-9));
        const float o1 = evalMorphOsc(v.ph1, inc1, sh1, pw1, w1, mip1, tables);

        float fmSig = o1;
        if (fmMode == 1) fmSig = std::max(0.0f, o1);
        else if (fmMode == 3) fmSig = nextRandBipolar(v.rng) * 0.7f;
        const double ph2Mod = v.ph2 + static_cast<double>(fmIdx * fmSig);
        const float o2 = evalMorphOsc(ph2Mod - std::floor(ph2Mod), inc2, sh2, pw2, w2, mip2, tables);
        v.ph2 += inc2; if (v.ph2 >= 1.0) v.ph2 -= std::floor(v.ph2);

        float sub = 0.0f;
        if (subG > 1e-5f)
        {
            sub = ((v.phSub < 0.5) ? 1.0f : -1.0f) * (1.0f - subTri) + (1.0f - 4.0f * static_cast<float>(std::fabs(v.phSub - 0.5))) * subTri;
            v.phSub += incSub; if (v.phSub >= 1.0) v.phSub -= std::floor(v.phSub);
        }

        float o3 = 0.0f;
        if (o3On)
        {
            o3 = (o3Mode == 1) ? o1 : evalMorphOsc(v.ph3, inc3, (o3Mode == 2) ? 64.0f : 96.0f, 0.5f, std::max(0, o3Mode - 2), mip3, tables);
            v.ph3 += inc3; if (v.ph3 >= 1.0) v.ph3 -= std::floor(v.ph3);
        }

        float nz = 0.0f;
        if (noiseG > 1e-5f)
        {
            const float w = nextRandBipolar(v.rng);
            if (ncol < 63.5f) { v.noiseLp += nAlpha * (w - v.noiseLp); nz = v.noiseLp; }
            else if (ncol > 64.5f) { v.noiseLp += nAlpha * (w - v.noiseLp); nz = w - v.noiseLp; }
            else nz = w;
        }

        const float ring = (ringG > 1e-5f) ? (o1 * o2 * ringG) : 0.0f;
        const float mix = (o1 * g1 + o2 * g2) * oscDrive + sub * subG + o3 * o3G + nz * noiseG + ring;
        const float curCut1 = v.cut1Smoother.getNextValue(), curCut2 = v.cut2Smoother.getNextValue();
        const float curRes1 = v.res1Smoother.getNextValue(), curRes2 = v.res2Smoother.getNextValue();

        if (m1 >= 4) { v.ladder.setCutoff(curCut1); v.ladder.setResonance(MikroViusParamMapper::toLadderResonance01(curRes1)); }
        else { v.f1.setCutoff(curCut1); v.f1.setResonance(MikroViusParamMapper::toTptResonance01(curRes1)); }
        auto runF1 = [&](float x) noexcept -> float { return (m1 >= 4) ? v.ladder.process(x) * pg1 * 1.4f : runTptFilter(v.f1, x, m1) * pg1; };

        float sigL = 0.0f, sigR = 0.0f;
        if (route <= 1)
        {
            v.f2a.setCutoff(curCut2); v.f2a.setResonance(MikroViusParamMapper::toTptResonance01(curRes2));
            const float y1 = applySaturation(runF1(mix), satType, 1.5f, v);
            const float y2 = runTptFilter(v.f2a, y1, m2) * pg2;
            sigL = sigR = y1 * (1.0f - fbal) + y2 * fbal;
        }
        else if (route == 2)
        {
            v.f2a.setCutoff(curCut2); v.f2a.setResonance(MikroViusParamMapper::toTptResonance01(curRes2));
            const float satIn = applySaturation(mix, satType, 1.5f, v);
            sigL = sigR = runF1(satIn) * (1.0f - fbal) + runTptFilter(v.f2a, satIn, m2) * pg2 * fbal;
        }
        else
        {
            v.f2b.setCutoff(curCut2); v.f2b.setResonance(MikroViusParamMapper::toTptResonance01(curRes2));
            const float y1 = applySaturation(runF1(o1 * g1 + sub * subG + nz * noiseG), satType, 1.5f, v);
            const float y2 = runTptFilter(v.f2b, o2 * g2 + o3 * o3G, m2) * pg2;
            sigL = y1 * (1.0f - fbal) + y2 * 0.25f;
            sigR = y2 * fbal + y1 * 0.25f;
        }

        curGL += stepGainL; curGR += stepGainR;
        outL[i] += sigL * curGL;
        outR[i] += sigR * curGR;
    }

    v.lastGainL = targetGainL;
    v.lastGainR = targetGainR;
}

} // namespace abd::mikrovius::detail
