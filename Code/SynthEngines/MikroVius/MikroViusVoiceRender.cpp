#include "MikroViusVoiceRenderSetup.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

void renderVoiceBlock(
    MikroViusVoice& v, float* outL, float* outR, int numSamples, float fs,
    float invFs, float blockSec, const MikroViusPatch& patch,
    const ControlOffsets& ctrl, const MikroViusSharedTables& tables,
    const VoiceModResult& m) noexcept
{
    const VoiceRenderParams p = prepareVoiceRender(v, patch, ctrl, tables, m, fs, invFs, blockSec, numSamples);

    const bool syncOn = p.syncOn, o3On = p.o3On;
    const double inc1 = p.inc1, inc2 = p.inc2, inc3 = p.inc3, incSub = p.incSub;
    const float g1 = p.g1, g2 = p.g2, subG = p.subG, subTri = p.subTri;
    const float o3G = p.o3G, noiseG = p.noiseG, ringG = p.ringG, nAlpha = p.nAlpha;
    const float fmIdx = p.fmIdx, f1TapGain = p.f1TapGain, f2TapGain = p.f2TapGain;
    const float balA = p.balA, balB = p.balB, balC = p.balC, fbal = p.fbal;
    const float satDrive01 = p.satDrive01;
    const float pg1 = p.pg1, pg2 = p.pg2, oscDrive = p.oscDrive;
    const float ncol = p.ncol, stepGainL = p.stepGainL, stepGainR = p.stepGainR;
    const int w1 = p.w1, w2 = p.w2, mip1 = p.mip1, mip2 = p.mip2, mip3 = p.mip3;
    const int fmMode = p.fmMode, o3Mode = p.o3Mode, m1 = p.m1, m2 = p.m2;
    const int route = p.route, satType = p.satType, f1Tap = p.f1Tap;
    const float sh1 = p.sh1, sh2 = p.sh2, pw1 = p.pw1, pw2 = p.pw2;
    float curGL = p.curGL, curGR = p.curGR;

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
            // Osc3 modes: 1 Slave, 2 Saw, 3 Pulse, 4 Sine
            const float o3Sh = (o3Mode == 2) ? 64.0f : (o3Mode == 3) ? 127.0f : 0.0f;
            o3 = (o3Mode == 1) ? o1 : evalMorphOsc(v.ph3, inc3, o3Sh, 0.5f, 0, mip3, tables);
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
        const float mix = (o1 * g1 + o2 * g2 + o3 * o3G) * oscDrive + sub * subG + nz * noiseG + ring;
        const float curCut1 = v.cut1Smoother.getNextValue(), curCut2 = v.cut2Smoother.getNextValue();
        const float curRes1 = v.res1Smoother.getNextValue(), curRes2 = v.res2Smoother.getNextValue();
        // Corte pedido por encima del techo del TPT: el filtro se vuelve transparente.
        const float dry1 = std::clamp((curCut1 - p.dryLo) / (p.dryHi - p.dryLo), 0.0f, 1.0f);
        const float dry2 = std::clamp((curCut2 - p.dryLo) / (p.dryHi - p.dryLo), 0.0f, 1.0f);

        if (m1 >= 4) { v.ladder.setCutoff(curCut1); v.ladder.setResonance(MikroViusParamMapper::toLadderResonance01(curRes1)); }
        else { v.f1.setCutoff(curCut1); v.f1.setResonance(MikroViusParamMapper::toTptResonance01(curRes1, tables)); }
        auto runF1 = [&](float x) noexcept -> float
        {
            if (m1 >= 4)
                return v.ladder.process(x) * pg1 * 1.4f;
            const float y = runTptFilter(v.f1, x, m1); // band-stop keeps its own gain (notch narrows)
            const float yMix = y + (x - y) * dry1;
            return (f1Tap == 3) ? yMix : yMix * pg1 * f1TapGain;
        };

        float sigL = 0.0f, sigR = 0.0f;
        const bool m2Bs = ((m2 & 3) == 3);
        if (route <= 1)
        {
            v.f2a.setCutoff(curCut2); v.f2a.setResonance(MikroViusParamMapper::toTptResonance01(curRes2, tables));
            const float y1 = applySaturation(runF1(mix), satType, 1.5f, satDrive01, v);
            // Por encima del centro (balC > 0) el filtro 2 recibe parte del mix
            // sin pasar por el filtro 1; en el centro y por debajo es serie pura.
            const float f2in = balC * mix + (1.0f - balC) * y1;
            const float y2raw = runTptFilter(v.f2a, f2in, m2);
            const float y2Mix = y2raw + (f2in - y2raw) * dry2;
            const float y2 = m2Bs ? y2Mix : (y2Mix * pg2 * f2TapGain);
            sigL = sigR = balA * y1 + balB * y2;
        }
        else if (route == 2)
        {
            v.f2a.setCutoff(curCut2); v.f2a.setResonance(MikroViusParamMapper::toTptResonance01(curRes2, tables));
            const float satIn = applySaturation(mix, satType, 1.5f, satDrive01, v);
            const float y2raw = runTptFilter(v.f2a, satIn, m2);
            const float y2Mix = y2raw + (satIn - y2raw) * dry2;
            const float y2 = m2Bs ? y2Mix : (y2Mix * pg2 * f2TapGain);
            sigL = sigR = balA * runF1(satIn) + balB * y2;
        }
        else
        {
            v.f2b.setCutoff(curCut2); v.f2b.setResonance(MikroViusParamMapper::toTptResonance01(curRes2, tables));
            const float f1in = (o1 * g1) * oscDrive + sub * subG + nz * noiseG;
            const float y1 = applySaturation(runF1(f1in), satType, 1.5f, satDrive01, v);
            const float f2in = (o2 * g2 + o3 * o3G) * oscDrive + ring;
            const float y2raw = runTptFilter(v.f2b, f2in, m2);
            const float y2Mix = y2raw + (f2in - y2raw) * dry2;
            const float y2 = m2Bs ? y2Mix : (y2Mix * pg2 * f2TapGain);
            const float angle = fbal * 1.5707963f;
            sigL = sigR = (y1 * abd::dsp::cos(angle) + y2 * abd::dsp::sin(angle)) * 1.12f;
        }

        curGL += stepGainL; curGR += stepGainR;
        outL[i] += sigL * curGL;
        outR[i] += sigR * curGR;
    }

    v.lastGainL = p.targetGainL;
    v.lastGainR = p.targetGainR;
}

} // namespace abd::mikrovius::detail
