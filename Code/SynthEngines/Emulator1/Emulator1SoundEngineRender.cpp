#include "Emulator1SoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::emulator1
{
namespace
{
constexpr double kHfvcoHz = 11550000.0;
constexpr double kNominalSr = 27778.0;
constexpr double kDepthMaxSemis = 1.0; // derived vibrato full-scale depth (measured=false)
constexpr float kFilterOpenHz = 12000.0f;
constexpr float kFilterClosedHz = 800.0f;
constexpr float kFixedQ = 0.05f;

float quantizeDac76(float sample) noexcept
{
    const float clamped = std::clamp(sample, -1.0f, 1.0f);
    const int target = static_cast<int>(std::lround(std::abs(clamped) * 8031.0f));
    if (target <= 0) return 0.0f;
    int chord = 0;
    while (chord < 7 && (((33 + 30) << chord) - 33) < target) ++chord;
    const int base = (33 << chord) - 33;
    const int stepWidth = 2 << chord;
    const int step = std::clamp((target - base + (stepWidth >> 1)) / stepWidth, 0, 15);
    const int mag = ((2 * step + 33) << chord) - 33;
    const float out = static_cast<float>(mag) / 8031.0f;
    return (clamped < 0.0f) ? -out : out;
}

float dbToGain(float db) noexcept
{
    return (db <= -95.0f) ? 0.0f : std::pow(10.0f, db * 0.05f);
}
} // namespace

void Emulator1SoundEngine::startVoice(int note, int triggerNote, int zoneIdx, int half) noexcept
{
    if (zoneIdx < -1 || zoneIdx >= kZoneCount) return;
    const int idx = allocateVoice(half);
    if (idx < 0) return;
    auto& v = voices_[static_cast<std::size_t>(idx)];
    v = Voice{};
    v.filter.prepare(sampleRate_);
    v.filter.setPoleMode(0);
    v.filter.setSubMode(0);
    v.filter.setResonance(kFixedQ);
    v.active = true;
    v.gateHeld = true;
    v.sustHeld = false;
    v.fadingOut = false;
    v.note = std::clamp(note, 0, 127);
    v.triggerNote = std::clamp(triggerNote, 0, 127);
    v.zoneIndex = zoneIdx;
    v.half = half;
    v.phase = 0.0;
    v.stage = VoiceStage::Attack;
    v.cutGain = 1.0f;
    v.age = ageCounter_++;
}

void Emulator1SoundEngine::noteOn(int midiNote, float, float) noexcept
{
    const int trigNote = std::clamp(midiNote, 0, 127);
    int playNote = trigNote;
    int zIdx = findZone(playNote);
    if (zIdx < 0 && hasMountedZones()) return;
    int half = (zIdx >= 0) ? std::clamp(zones_[static_cast<std::size_t>(zIdx)].fields.half, 0, 1) : (trigNote >= 60 ? 1 : 0);

    if (params_.swapHalves && zIdx >= 0)
    {
        const int targetHalf = 1 - half;
        const int shifted = std::clamp(half == 0 ? trigNote + 24 : trigNote - 24, 0, 127);
        const int swapped = findZoneForHalf(shifted, targetHalf);
        if (swapped >= 0) { zIdx = swapped; half = targetHalf; playNote = shifted; }
    }

    const int soundType = (half == 0) ? params_.soundModeLower : params_.soundModeUpper;
    if (soundType == 1)
    {
        for (auto& v : voices_)
        {
            if (!v.active || v.half != half || !v.gateHeld) continue;
            v.note = playNote;
            v.triggerNote = trigNote;
            v.zoneIndex = zIdx;
            if (v.stage == VoiceStage::Tail) { v.phase = 0.0; v.stage = VoiceStage::Attack; v.fadingOut = false; v.cutGain = 1.0f; }
            break;
        }
    }
    else
    {
        startVoice(playNote, trigNote, zIdx, half);
    }

    if (params_.doublingMode && half == 0)
    {
        const int upperNote = std::clamp(trigNote + 24, 0, 127);
        int up = findZoneForHalf(upperNote, 1);
        int upNote = upperNote;
        if (up < 0) { up = findZoneForHalf(trigNote, 1); upNote = trigNote; }
        if (up >= 0) startVoice(upNote, trigNote, up, 1);
        else if (!hasMountedZones()) startVoice(upperNote, trigNote, -1, 1);
    }
}

bool Emulator1SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0 || getActiveVoiceCount() == 0)
        return false;

    const float masterGain = dbToGain(std::clamp(params_.mixLevelDb + controlInputs_[0] * 12.0f, -60.0f, 0.0f));
    const float effVibRate = std::clamp(params_.vibratoRateHz + controlInputs_[4] * 4.0f, 0.5f, 12.0f);
    const double lfoInc = static_cast<double>(effVibRate) / sampleRate_;
    const float cutStep = static_cast<float>(1.0 / (sampleRate_ * 0.002));
    const float vibratoDepth = std::clamp(params_.vibratoDepth + controlInputs_[5], 0.0f, 1.0f);
    const float upperVibDepth = std::clamp(vibratoDepth + controlInputs_[6] * 0.5f, 0.0f, 1.0f);
    const float bendCents = params_.pitchBendSemitones * 100.0f + transport_.pitchBendSemitones * 100.0f;
    const bool routingSplit = params_.outputRouting == 1;

    for (int s = 0; s < numSamples; ++s)
    {
        lfoPhase_ += lfoInc;
        if (lfoPhase_ >= 1.0) lfoPhase_ -= 1.0;
        const float lfoTri = 4.0f * std::abs(static_cast<float>(lfoPhase_) - 0.5f) - 1.0f;
        const float modL = params_.vibratoLowerEnable ? vibratoDepth * static_cast<float>(kDepthMaxSemis) * lfoTri : 0.0f;
        const float modU = params_.vibratoUpperEnable ? upperVibDepth * static_cast<float>(kDepthMaxSemis) * lfoTri : 0.0f;

        float sumL = 0.0f;
        float sumR = 0.0f;

        for (auto& v : voices_)
        {
            if (!v.active) continue;
            if (v.fadingOut)
            {
                v.cutGain -= cutStep;
                if (v.cutGain <= 0.0f) { v.cutGain = 0.0f; v.active = false; v.stage = VoiceStage::Idle; continue; }
            }

            const ZoneFields* zf = nullptr;
            if (v.zoneIndex >= 0 && v.zoneIndex < kZoneCount)
                zf = &zones_[static_cast<std::size_t>(v.zoneIndex)].fields;

            double speedRatio = 1.0;
            int ctl = 0;
            int endFrame = kFallbackFrames;
            int loopStart = 0;
            int loopEnd = kFallbackFrames;
            bool hasLoop = (zf == nullptr);

            const int soundType = (v.half == 0) ? params_.soundModeLower : params_.soundModeUpper;
            if (zf != nullptr)
            {
                if (zf->hasPitchTable)
                {
                    const int lk = localKeyFor(*zf, v.note);
                    const auto& entry = zf->pitchTable[static_cast<std::size_t>(lk)];
                    const int timer = (soundType == 2)
                        ? static_cast<int>(std::lround(0x400 - kHfvcoHz / kNominalSr))
                        : static_cast<int>(entry.timer);
                    const double period = static_cast<double>(0x400 - timer);
                    speedRatio = (period > 1.0) ? (kHfvcoHz / period) / kNominalSr : 1.0;
                    ctl = static_cast<int>(entry.vcf) + ((zf->flags1 >> 5) & 7);
                }
                else
                {
                    if (soundType == 2)
                    {
                        speedRatio = 1.0;
                    }
                    else
                    {
                        const float semis = static_cast<float>(v.note - zf->rootKey + zf->coarseTune) + zf->fineTuneCents * 0.01f;
                        speedRatio = std::exp2(static_cast<double>(semis) / 12.0);
                    }
                    ctl = (zf->flags1 >> 5) & 7;
                }
                hasLoop = zoneHasLoop(*zf);
                loopStart = std::max(0, zf->loopStart);
                loopEnd = std::max(loopStart + 1, zf->loopEnd);
                endFrame = (zf->endFrame > loopEnd) ? zf->endFrame : std::max(loopEnd + 1, zf->loopStart + 1);
                if (zf->hasPitchTable == false && zf->endFrame > 0) endFrame = zf->endFrame;
                const float startOff = (v.half == 0) ? params_.startPointLower : params_.startPointUpper;
                const float loopScale = (v.half == 0) ? params_.loopLengthLower : params_.loopLengthUpper;
                const float truncScale = (v.half == 0) ? params_.truncateLower : params_.truncateUpper;
                endFrame = std::max(4, static_cast<int>(std::lround(static_cast<float>(endFrame) * truncScale)));
                if (startOff >= 0.98f) hasLoop = false;
                else if (hasLoop && (startOff > 0.0f || loopScale < 0.999f || truncScale < 0.999f))
                {
                    const int span = std::max(1, endFrame - loopStart);
                    loopStart = std::min(endFrame - 4, loopStart + static_cast<int>(std::lround(startOff * static_cast<float>(span) * 0.5f)));
                    const int origLen = std::max(4, loopEnd - std::max(0, zf->loopStart));
                    loopEnd = std::clamp(loopStart + static_cast<int>(std::lround(static_cast<float>(origLen) * loopScale)), loopStart + 4, endFrame);
                    if (loopEnd - loopStart < 4) hasLoop = false;
                }
            }
            ctl = std::clamp(ctl + (v.half == 0 ? params_.filterOffsetLower : params_.filterOffsetUpper), 0, 7);

            const float tuneCents = (v.half == 0) ? params_.tuneLowerCents : params_.tuneUpperCents;
            const float controlTune = (v.half == 0 ? controlInputs_[1] : controlInputs_[2]) * 100.0f;
            const float modSemis = (v.half == 0 ? modL : modU) + controlInputs_[3] * 2.0f;
            const float totalCents = tuneCents + controlTune + bendCents + modSemis * 100.0f;
            const double speedMul = std::exp2(static_cast<double>(totalCents) / 1200.0);
            const double phaseInc = speedRatio * (kNominalSr / sampleRate_) * speedMul;

            const bool rev = (v.half == 0) ? params_.backwardsLower : params_.backwardsUpper;
            const double readPos = rev ? std::max(0.0, static_cast<double>(endFrame - 1) - v.phase) : v.phase;
            const float raw = readSample(v, readPos);
            const float dac = quantizeDac76(raw);
            const float fc = kFilterOpenHz * std::pow(kFilterClosedHz / kFilterOpenHz, static_cast<float>(ctl) / 7.0f);
            lastCutoffHz_ = fc;
            v.filter.setCutoff(fc);
            v.filter.setResonance(kFixedQ);
            const float zGain = (zf != nullptr) ? dbToGain(zf->volumeDb) : 1.0f;
            float out = v.filter.process(dac) * v.cutGain * zGain * masterGain;
            if (!routingSplit)
            {
                sumL += out;
                sumR += out;
            }
            else if (v.half == 0) sumL += out;
            else sumR += out;

            v.phase += phaseInc;
            if (v.stage == VoiceStage::Attack)
            {
                if (hasLoop)
                {
                    if (v.phase >= static_cast<double>(loopStart))
                    {
                        v.stage = VoiceStage::Loop;
                        if (v.phase >= static_cast<double>(loopEnd))
                            v.phase = loopStart + std::fmod(v.phase - loopStart, static_cast<double>(loopEnd - loopStart));
                    }
                }
                else if (v.phase >= static_cast<double>(endFrame))
                {
                    v.active = false;
                    v.stage = VoiceStage::Idle;
                }
            }
            else if (v.stage == VoiceStage::Loop)
            {
                if (v.phase >= static_cast<double>(loopEnd))
                    v.phase = loopStart + std::fmod(v.phase - loopStart, static_cast<double>(std::max(1, loopEnd - loopStart)));
            }
            else if (v.stage == VoiceStage::Tail)
            {
                if (!v.fadingOut && v.phase >= static_cast<double>(endFrame))
                {
                    v.active = false;
                    v.stage = VoiceStage::Idle;
                }
            }
            (void)out;
        }
        outL[s] += sumL;
        outR[s] += sumR;
    }
    return true;
}

} // namespace abd::emulator1
