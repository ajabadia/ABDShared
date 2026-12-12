#include "MikroViusPatch.h"

namespace abd::mikrovius
{

namespace
{
constexpr std::uint8_t kNeutral = 64;
} // namespace

MikroViusPatch makeInitPatch() noexcept
{
    MikroViusPatch p {};
    auto& b = p.bytes;
    b.fill(0);

    b[param::kVersion] = 7; b[param::kPortamento] = 0; b[param::kPartVolume] = 127; b[param::kPan] = kNeutral;

    b[param::kOsc1Shape] = 64; b[param::kOsc1Pw] = 0; b[param::kOsc1Wave] = 0;
    b[param::kOsc1Semi] = kNeutral; b[param::kOsc1Keyfollow] = 96;

    b[param::kOsc2Shape] = 64; b[param::kOsc2Pw] = 0; b[param::kOsc2Wave] = 0;
    b[param::kOsc2Semi] = kNeutral; b[param::kOsc2Detune] = 32; b[param::kOsc2Fm] = 0;
    b[param::kOsc2Sync] = 0; b[param::kOsc2FenvPitch] = kNeutral; b[param::kOsc2FenvFm] = kNeutral;
    b[param::kOsc2Keyfollow] = 96;

    b[param::kOscBalance] = 0; b[param::kSubVol] = 0; b[param::kSubShape] = 0; b[param::kOscVol] = 64;
    b[param::kNoiseVol] = 0; b[param::kRingVol] = 0; b[param::kNoiseColor] = kNeutral;

    b[param::kCutoff1] = 127; b[param::kCutoff2] = kNeutral; b[param::kReso1] = 0; b[param::kReso2] = 0;
    b[param::kFenv1Amt] = 0; b[param::kFenv2Amt] = 0; b[param::kFilterKf1] = kNeutral; b[param::kFilterKf2] = kNeutral;
    b[param::kFilterBalance] = kNeutral; b[param::kSatType] = 0;
    b[param::kFilter1Mode] = 0; b[param::kFilter2Mode] = 0; b[param::kFilterRouting] = 0;

    b[param::kFiltEnvAttack] = 0; b[param::kFiltEnvDecay] = 46; b[param::kFiltEnvSustain] = 0;
    b[param::kFiltEnvSlope] = kNeutral; b[param::kFiltEnvRelease] = 127;

    b[param::kAmpEnvAttack] = 0; b[param::kAmpEnvDecay] = 127; b[param::kAmpEnvSustain] = 127;
    b[param::kAmpEnvSlope] = kNeutral; b[param::kAmpEnvRelease] = 12;

    b[param::kLfo1Rate] = 48; b[param::kLfo1Shape] = 1; b[param::kLfo1Symmetry] = kNeutral;
    for (int i = param::kLfo1Osc1; i <= param::kLfo1Fgain; ++i) b[static_cast<std::size_t>(i)] = kNeutral;

    b[param::kLfo2Rate] = 48; b[param::kLfo2Shape] = 1; b[param::kLfo2Symmetry] = kNeutral;
    for (int i = param::kLfo2ShapeAmt; i <= param::kLfo2Pan; ++i) b[static_cast<std::size_t>(i)] = kNeutral;

    b[param::kPatchVolume] = 100; b[param::kTranspose] = kNeutral; b[param::kKeyMode] = 0;
    b[param::kUnison] = 0; b[param::kUnisonDetune] = 48; b[param::kUnisonSpread] = 127; b[param::kUnisonLfoPhase] = kNeutral;

    b[param::kChorusMix] = 0; b[param::kChorusRate] = 69; b[param::kChorusDepth] = 16;
    b[param::kChorusDelay] = 127; b[param::kChorusFeedback] = kNeutral; b[param::kChorusShape] = 1;

    b[param::kDelayReverbMode] = 0; b[param::kDelayReverbSend] = 0; b[param::kDelayTime] = kNeutral;
    b[param::kDelayFeedback] = 0; b[param::kDelayRateOrDecay] = 16; b[param::kDelayDepth] = 12;
    b[param::kDelayShape] = 1; b[param::kDelayColor] = kNeutral;

    b[param::kLfo3Rate] = 92; b[param::kLfo3Shape] = 1; b[param::kLfo3Dest] = 1; b[param::kLfo3Amount] = 0;
    b[param::kTempo] = 57; b[param::kBendUp] = 66; b[param::kBendDown] = 62;

    b[param::kFenvPol1] = 1; b[param::kFenvPol2] = 1; b[param::kCutoffLink] = 1;
    b[param::kKfBaseNote] = 36; b[param::kPunch] = kNeutral;

    b[param::kOsc3Mode] = 0; b[param::kOsc3Vol] = kNeutral; b[param::kOsc3Semi] = kNeutral; b[param::kOsc3Detune] = 40;

    b[param::kEqLowFreq] = 43; b[param::kEqHighFreq] = 85; b[param::kEqLowGain] = kNeutral;
    b[param::kEqMidGain] = kNeutral; b[param::kEqMidFreq] = 71; b[param::kEqMidQ] = 51; b[param::kEqHighGain] = kNeutral;

    for (int idx : { param::kVelOsc1Shape, param::kVelOsc2Shape, param::kVelPw, param::kVelFm,
                     param::kVelFenv1, param::kVelFenv2, param::kVelReso1, param::kVelReso2,
                     param::kVelAmp, param::kVelPan })
        b[static_cast<std::size_t>(idx)] = kNeutral;

    for (int idx : { param::kMod1Amt, param::kMod2Amt1, param::kMod2Amt2,
                     param::kMod3Amt1, param::kMod3Amt2, param::kMod3Amt3,
                     param::kLfo1AssignAmt, param::kLfo2AssignAmt,
                     param::kMod4Amt, param::kMod5Amt, param::kMod6Amt })
        b[static_cast<std::size_t>(idx)] = kNeutral;

    b[param::kPhaserMode] = 6; b[param::kPhaserMix] = 0; b[param::kPhaserRate] = 36; b[param::kPhaserDepth] = 112;
    b[param::kPhaserFreq] = 48; b[param::kPhaserFeedback] = kNeutral; b[param::kPhaserSpread] = 127;

    p.shim = { 0, 0, 100, 64, 0, 0, 0, 57 };
    p.setName("Init Saw");
    return p;
}

MikroViusPatch getFactoryPreset(int index) noexcept
{
    MikroViusPatch p = makeInitPatch();
    auto& b = p.bytes;
    switch (index)
    {
    default:
    case 0: break;
    case 1:
        p.setName("HyperLead");
        b[param::kOscBalance] = 64; b[param::kOsc2Detune] = 56; b[param::kSubVol] = 36;
        b[param::kCutoff1] = 104; b[param::kReso1] = 28; b[param::kFenv1Amt] = 40;
        b[param::kFiltEnvDecay] = 48; b[param::kFiltEnvSustain] = 52;
        b[param::kAmpEnvAttack] = 4; b[param::kAmpEnvRelease] = 28;
        b[param::kUnison] = 4; b[param::kUnisonDetune] = 68; b[param::kUnisonSpread] = 110;
        b[param::kChorusMix] = 58; b[param::kChorusDepth] = 48;
        b[param::kDelayReverbMode] = 2; b[param::kDelayReverbSend] = 42; b[param::kDelayRateOrDecay] = 64;
        break;
    case 2:
        p.setName("TrancePlk");
        b[param::kOscBalance] = 54; b[param::kOsc2Detune] = 44; b[param::kCutoff1] = 38;
        b[param::kReso1] = 34; b[param::kFenv1Amt] = 86;
        b[param::kFiltEnvAttack] = 0; b[param::kFiltEnvDecay] = 38; b[param::kFiltEnvSustain] = 0; b[param::kFiltEnvRelease] = 42;
        b[param::kAmpEnvAttack] = 0; b[param::kAmpEnvDecay] = 44; b[param::kAmpEnvSustain] = 0; b[param::kAmpEnvRelease] = 36;
        b[param::kUnison] = 2; b[param::kUnisonDetune] = 42;
        b[param::kDelayReverbMode] = 1; b[param::kDelayReverbSend] = 52;
        b[param::kDelayClock] = 8; b[param::kDelayFeedback] = 56; b[param::kDelayColor] = 48;
        break;
    case 3:
        p.setName("ReeseBass");
        b[param::kOscBalance] = 64; b[param::kOsc2Detune] = 74; b[param::kSubVol] = 72;
        b[param::kCutoff1] = 54; b[param::kReso1] = 40; b[param::kFilter1Mode] = 4; b[param::kSatType] = 2;
        b[param::kFenv1Amt] = 36; b[param::kFiltEnvDecay] = 56; b[param::kFiltEnvSustain] = 32;
        b[param::kKeyMode] = 2; b[param::kPortamento] = 34; b[param::kAmpEnvRelease] = 22;
        b[param::kDistType] = 1; b[param::kDistIntensity] = 38;
        break;
    case 4:
        p.setName("DarkWT_Pad");
        b[param::kOsc1Shape] = 24; b[param::kOsc1Wave] = 12; b[param::kOsc2Shape] = 28; b[param::kOsc2Wave] = 26;
        b[param::kOscBalance] = 64; b[param::kOsc2Detune] = 48; b[param::kCutoff1] = 66;
        b[param::kReso1] = 24; b[param::kFenv1Amt] = 32;
        b[param::kAmpEnvAttack] = 68; b[param::kAmpEnvDecay] = 90; b[param::kAmpEnvSustain] = 104; b[param::kAmpEnvRelease] = 78;
        b[param::kFiltEnvAttack] = 64; b[param::kFiltEnvDecay] = 86; b[param::kFiltEnvSustain] = 60;
        b[param::kLfo1Rate] = 36; b[param::kLfo1Osc1] = 78; b[param::kLfo2Rate] = 32; b[param::kLfo2Cut1] = 76;
        b[param::kPhaserMix] = 56; b[param::kPhaserRate] = 42;
        b[param::kDelayReverbMode] = 3; b[param::kDelayReverbSend] = 70; b[param::kDelayRateOrDecay] = 84;
        break;
    case 5:
        p.setName("AcidFMStab");
        b[param::kOsc1Shape] = 12; b[param::kOsc2Shape] = 0; b[param::kOsc2Semi] = 76; b[param::kOsc2Fm] = 58;
        b[param::kOscBalance] = 30; b[param::kCutoff1] = 42; b[param::kReso1] = 84;
        b[param::kFenv1Amt] = 78; b[param::kFiltEnvDecay] = 34; b[param::kFiltEnvSustain] = 12;
        b[param::kAmpEnvDecay] = 48; b[param::kAmpEnvSustain] = 24; b[param::kAmpEnvRelease] = 24;
        b[param::kSatType] = 3; b[param::kDistType] = 2; b[param::kDistIntensity] = 44;
        break;
    case 6:
        p.setName("ShimAtmos");
        b[param::kOsc1Shape] = 38; b[param::kOsc1Wave] = 18; b[param::kOsc2Shape] = 92; b[param::kOsc2Pw] = 80;
        b[param::kOscBalance] = 64; b[param::kOsc2Detune] = 46;
        b[param::kOsc3Mode] = 1; b[param::kOsc3Vol] = 84; b[param::kOsc3Semi] = 76;
        b[param::kCutoff1] = 74; b[param::kReso1] = 20;
        b[param::kAmpEnvAttack] = 72; b[param::kAmpEnvSustain] = 112; b[param::kAmpEnvRelease] = 88;
        b[param::kChorusMix] = 48; b[param::kDelayReverbMode] = 4; b[param::kDelayReverbSend] = 84; b[param::kDelayRateOrDecay] = 96;
        p.shim = { 82, 2, 100, 74, 48, 96, 1, 64 };
        break;
    case 7:
        p.setName("SyncBrass");
        b[param::kOsc1Shape] = 64; b[param::kOsc2Shape] = 64; b[param::kOsc2Semi] = 71; b[param::kOsc2Sync] = 1;
        b[param::kOsc2FenvPitch] = 96; b[param::kOscBalance] = 84;
        b[param::kCutoff1] = 56; b[param::kReso1] = 32; b[param::kFenv1Amt] = 68;
        b[param::kFiltEnvAttack] = 24; b[param::kFiltEnvDecay] = 52; b[param::kFiltEnvSustain] = 64;
        b[param::kAmpEnvAttack] = 18; b[param::kAmpEnvRelease] = 30; b[param::kChorusMix] = 36;
        break;
    }
    return p;
}

const char* getFactoryPresetName(int index) noexcept
{
    static constexpr const char* kNames[kFactoryPresetCount] = {
        "Init Saw", "HyperSaw Lead", "Trance Pluck", "Reese Bass",
        "Dark Wavetable Pad", "Acid FM Stab", "Shimmer Atmos", "Sync Brass",
    };
    return (index >= 0 && index < kFactoryPresetCount) ? kNames[index] : "Init Saw";
}

int getFactoryPresetCategory(int index) noexcept
{
    static constexpr int kCats[kFactoryPresetCount] = { 0, 1, 2, 3, 4, 3, 4, 5 };
    return (index >= 0 && index < kFactoryPresetCount) ? kCats[index] : 0;
}

} // namespace abd::mikrovius
