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

void Emulator1SoundEngine::startVoice(int note, int zoneIdx, int half) noexcept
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
    v.zoneIndex = zoneIdx;
    v.half = half;
    v.phase = 0.0;
    v.stage = VoiceStage::Attack;
    v.cutGain = 1.0f;
    v.age = ageCounter_++;
}

void Emulator1SoundEngine::noteOn(int midiNote, float, float) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const int zIdx = findZone(note);
    if (zIdx < 0 && hasMountedZones()) return;
    const int half = (zIdx >= 0) ? std::clamp(zones_[static_cast<std::size_t>(zIdx)].fields.half, 0, 1) : (note >= 60 ? 1 : 0);
    const auto& bank = banks_[static_cast<std::size_t>(half)];

    if (bank.soundType == 1)
    {
        for (auto& v : voices_)
        {
            if (!v.active || v.half != half || !v.gateHeld) continue;
            v.note = note;
            v.zoneIndex = zIdx;
            if (v.stage == VoiceStage::Tail) { v.phase = 0.0; v.stage = VoiceStage::Attack; v.fadingOut = false; v.cutGain = 1.0f; }
            if (params_.doublingMode && half == 0)
            {
                const int up = findZoneForHalf(note, 1);
                if (up >= 0) startVoice(note, up, 1);
            }
            return;
        }
    }
    startVoice(note, zIdx, half);
    if (params_.doublingMode && half == 0)
    {
        const int up = findZoneForHalf(note, 1);
        if (up >= 0) startVoice(note, up, 1);
    }
}

void Emulator1SoundEngine::noteOff(int midiNote) noexcept
{
    for (auto& v : voices_)
    {
        if (!v.active || v.note != midiNote || !v.gateHeld) continue;
        v.gateHeld = false;
        if (sustainDown_) v.sustHeld = true;
        else releaseVoice(v);
    }
}

void Emulator1SoundEngine::allNotesOff() noexcept
{
    for (auto& v : voices_)
    {
        v.active = false;
        v.gateHeld = false;
        v.sustHeld = false;
        v.fadingOut = false;
        v.stage = VoiceStage::Idle;
        v.cutGain = 1.0f;
    }
    sustainDown_ = false;
}

void Emulator1SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (down) return;
    for (auto& v : voices_)
    {
        if (v.active && v.sustHeld)
        {
            v.sustHeld = false;
            if (!v.gateHeld) releaseVoice(v);
        }
    }
}

int Emulator1SoundEngine::getActiveVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& v : voices_) if (v.active) ++count;
    return count;
}

bool Emulator1SoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0 || getActiveVoiceCount() == 0)
        return false;

    const float masterGain = dbToGain(params_.mixLevelDb);
    const double lfoInc = static_cast<double>(params_.vibratoRateHz) / sampleRate_;
    const float cutStep = static_cast<float>(1.0 / (sampleRate_ * 0.002));
    const float vibratoDepth = std::clamp(params_.vibratoDepth, 0.0f, 1.0f);
    const float bendCents = params_.pitchBendSemitones * 100.0f + transport_.pitchBendSemitones * 100.0f;
    const bool routingSplit = params_.outputRouting == 1;

    for (int s = 0; s < numSamples; ++s)
    {
        lfoPhase_ += lfoInc;
        if (lfoPhase_ >= 1.0) lfoPhase_ -= 1.0;
        const float lfoTri = 4.0f * std::abs(static_cast<float>(lfoPhase_) - 0.5f) - 1.0f;
        const float modL = params_.vibratoLowerEnable ? vibratoDepth * static_cast<float>(kDepthMaxSemis) * lfoTri : 0.0f;
        const float modU = params_.vibratoUpperEnable ? vibratoDepth * static_cast<float>(kDepthMaxSemis) * lfoTri : 0.0f;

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

            if (zf != nullptr)
            {
                if (zf->hasPitchTable)
                {
                    const int lk = localKeyFor(*zf, v.note);
                    const auto& entry = zf->pitchTable[static_cast<std::size_t>(lk)];
                    const int timer = (banks_[static_cast<std::size_t>(v.half)].soundType == 2)
                        ? static_cast<int>(std::lround(0x400 - kHfvcoHz / kNominalSr))
                        : static_cast<int>(entry.timer);
                    const double period = static_cast<double>(0x400 - timer);
                    speedRatio = (period > 1.0) ? (kHfvcoHz / period) / kNominalSr : 1.0;
                    ctl = static_cast<int>(entry.vcf) + ((zf->flags1 >> 5) & 7);
                }
                else
                {
                    if (banks_[static_cast<std::size_t>(v.half)].soundType == 2)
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
            }
            ctl = std::clamp(ctl, 0, 7);

            const float tuneCents = (v.half == 0) ? params_.tuneLowerCents : params_.tuneUpperCents;
            const float controlTune = (v.half == 0 ? controlInputs_[1] : controlInputs_[2]) * 100.0f;
            const float modSemis = (v.half == 0 ? modL : modU) + controlInputs_[3] * 2.0f;
            const float totalCents = tuneCents + controlTune + bendCents + modSemis * 100.0f;
            const double speedMul = std::exp2(static_cast<double>(totalCents) / 1200.0);
            const double phaseInc = speedRatio * (kNominalSr / sampleRate_) * speedMul;

            const float raw = readSample(v, v.phase);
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
