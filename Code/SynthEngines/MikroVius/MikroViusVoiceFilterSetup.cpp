#include "MikroViusVoiceRenderSetup.h"
#include "MikroViusTuning.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{
inline float dbToLin(float db) noexcept
{
    return abd::dsp::exp2(db * 0.166096405f);
}
} // namespace

void finalizeVoiceFilterAndGain(
    VoiceRenderParams& p, MikroViusVoice& v, int numSamples,
    const MikroViusPatch& patch, const ControlOffsets& ctrl,
    const MikroViusSharedTables& tables, const VoiceModResult& m,
    float r1Val, float r2Val, float mpePress, float punchAmt, float punchEnv, float uniPan) noexcept
{
    const auto& b = patch.bytes;
    p.m1 = std::min<int>(7, b[param::kFilter1Mode]);
    p.m2 = b[param::kFilter2Mode] & 3;
    p.route = b[param::kFilterRouting] & 3;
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
    p.f1Tap = p.m1 & 3;
    p.f1TapGain = (p.f1Tap == 2) ? 1.39f : 1.0f;
    p.f2TapGain = ((p.m2 & 3) == 2) ? 1.39f : 1.0f;

    const float velDb = tables.lookup(TableId::VelAmpDb, v.velocity01 * 127.0f) * std::max(0.0f, (static_cast<float>(b[param::kVelAmp]) - 64.0f) / 63.0f);
    const float patchVol = dbToLin(tuning::patchVolumeDb(static_cast<int>(b[param::kPatchVolume])));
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
}

} // namespace abd::mikrovius::detail
