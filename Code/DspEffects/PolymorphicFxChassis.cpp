#include "PolymorphicFxChassis.h"

#include <algorithm>
#include <cmath>
#include <cstdio>
#include <cstring>

namespace abd::dsp
{

namespace
{
float slotTailSeconds(PolymorphicFxEngine t) noexcept
{
    if (t == PolymorphicFxEngine::ZitaReverb || t == PolymorphicFxEngine::SpaceEcho || t == PolymorphicFxEngine::RolandJvReverb) return 5.0f;
    if (t == PolymorphicFxEngine::RolandBossReverb || t == PolymorphicFxEngine::RolandMt32Reverb || t == PolymorphicFxEngine::GolanaReverb) return 4.5f;
    if (t == PolymorphicFxEngine::StereoDelay || t == PolymorphicFxEngine::RolandGsDelay || t == PolymorphicFxEngine::Ms2000Delay || t == PolymorphicFxEngine::IterumDelay) return 4.0f;
    if (t == PolymorphicFxEngine::AkaiDerivedReverb) return 5.0f;
    if (t == PolymorphicFxEngine::AkaiDerivedDelay || t == PolymorphicFxEngine::AkaiS2000Delay) return 4.0f;
    if (t == PolymorphicFxEngine::AkaiDerivedChorus) return 1.2f;
    if (t == PolymorphicFxEngine::Re201Wdf) return 2.5f;
    if (t == PolymorphicFxEngine::NeuronSilverTime) return 1.5f;
    if (t == PolymorphicFxEngine::BbdChorus || t == PolymorphicFxEngine::Flanger || t == PolymorphicFxEngine::RolandMultiChorus || t == PolymorphicFxEngine::RolandJvChorus || t == PolymorphicFxEngine::Ms2000ChorusFlanger || t == PolymorphicFxEngine::Ms2000Ensemble || t == PolymorphicFxEngine::Ms2000Phaser) return 1.2f;
    if (t == PolymorphicFxEngine::NeuronSlicer || t == PolymorphicFxEngine::NeuronSilverFreq || t == PolymorphicFxEngine::Kr106Chorus) return 0.8f;
    return 0.25f;
}

float nextNoise(std::uint32_t& state) noexcept
{
    state = state * 1664525u + 1013904223u;
    return (static_cast<float>(state >> 16) / 32768.0f) - 1.0f;
}

float processSatSample(float x, const PolymorphicFxSlotState& st) noexcept
{
    const float drive = 1.0f + st.p1 * 3.0f;
    if (st.mode == 1) return std::tanh(x * drive * 0.9f);
    if (st.mode == 2) return std::tanh((x + (st.p3 - 0.5f) * 0.25f) * drive * 1.15f);
    if (st.mode == 3) return std::clamp(x * drive, -0.95f, 0.95f);
    return abd::dsp::Saturation::processSample(x, drive);
}
} // namespace

PolymorphicFxChassis::PolymorphicFxChassis(int slotCount)
    : slotCount_(std::clamp(slotCount, 1, kMaxSlots)), dsp_(std::make_unique<std::array<SlotDsp, kMaxSlots>>())
{
    for (int i = 0; i < kMaxSlots; ++i)
    {
        states_[static_cast<std::size_t>(i)].slotIndex = i;
        states_[static_cast<std::size_t>(i)].engineType = PolymorphicFxEngine::Bypass;
    }
}

void PolymorphicFxChassis::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    limiter_.prepare(sampleRate_);
    if (dsp_)
    {
        for (auto& s : *dsp_)
        {
            s.zita.prepare(sampleRate_); s.zita.setMixNorm(1.0f);
            s.delay.prepare(sampleRate_); s.chorus.prepare(sampleRate_); s.flanger.prepare(sampleRate_);
            s.midasEq.prepare(sampleRate_); s.fairComp.prepare(sampleRate_); s.moodFilter.prepare(sampleRate_);
            s.bossReverb.prepare(sampleRate_); s.rolandChorus.prepare(sampleRate_); s.rolandEq.prepare(sampleRate_);
            s.jvReverb.prepare(sampleRate_); s.jvChorus.prepare(sampleRate_); s.gsDelay.prepare(sampleRate_);
            s.ms2000ChoFlg.prepare(sampleRate_); s.ms2000Ens.prepare(sampleRate_); s.ms2000Phaser.prepare(sampleRate_); s.ms2000Delay.prepare(sampleRate_); s.ms2000DistL.prepare(sampleRate_); s.ms2000DistR.prepare(sampleRate_); s.ms2000Eq.prepare(sampleRate_);
            s.neuronFilter.prepare(sampleRate_); s.neuronFreq.prepare(sampleRate_); s.neuronTime.prepare(sampleRate_); s.neuronSlicer.prepare(sampleRate_);
            s.golanaReverb.prepare(sampleRate_); s.iterumDelay.prepare(sampleRate_); s.re201Wdf.prepare(sampleRate_); s.kr106Chorus.prepare(sampleRate_);
            s.akaiReverb.prepare(sampleRate_); s.akaiChorus.prepare(sampleRate_); s.akaiDelay.prepare(sampleRate_);
            s.akaiS2000Delay.prepare(sampleRate_);
            s.dac32k.prepare(sampleRate_);
            s.neuronFreq.setEnabled(true); s.neuronTime.setEnabled(true);
        }
    }
    reset();
}

void PolymorphicFxChassis::reset() noexcept
{
    limiter_.reset();
    fbL_.fill(0.0f);
    fbR_.fill(0.0f);
    if (!dsp_) return;
    for (auto& s : *dsp_)
    {
        s.zita.reset(); s.delay.reset(); s.chorus.reset(); s.flanger.reset();
        s.midasEq.reset(); s.fairComp.reset(); s.moodFilter.reset();
        s.bossReverb.reset(); s.rolandChorus.reset(); s.rolandEq.reset();
        s.jvReverb.reset(); s.jvChorus.reset(); s.gsDelay.reset();
        s.ms2000ChoFlg.reset(); s.ms2000Ens.reset(); s.ms2000Phaser.reset(); s.ms2000Delay.reset(); s.ms2000DistL.reset(); s.ms2000DistR.reset(); s.ms2000Eq.reset();
        s.neuronFilter.reset(); s.neuronFreq.reset(); s.neuronTime.reset(); s.neuronSlicer.reset();
        s.golanaReverb.reset(); s.iterumDelay.reset(); s.re201Wdf.reset(); s.kr106Chorus.reset();
        s.akaiReverb.reset(); s.akaiChorus.reset(); s.akaiDelay.reset(); s.akaiS2000Delay.reset();
        s.virusSat.reset();
        s.dac32k.reset();
        s.neuronFreq.setEnabled(true); s.neuronTime.setEnabled(true);
        s.tailSamplesRemaining = 0; s.smoothBypassGain = s.smoothDuckGain = 1.0f;
        s.toneStateL = s.toneStateR = 0.0f;
        s.peakInL = s.peakInR = s.peakOutL = s.peakOutR = 0.0f;
        s.clipHoldIn = s.clipHoldOut = 0.0f;
    }
}

void PolymorphicFxChassis::setSlotEngine(int slotIdx, PolymorphicFxEngine type, const char* customName) noexcept
{
    if (slotIdx < 0 || slotIdx >= slotCount_) return;
    type = normalizePolymorphicEngineType(static_cast<int>(type));
    auto& st = states_[static_cast<std::size_t>(slotIdx)];
    st.engineType = type;
    std::snprintf(st.algoId, sizeof(st.algoId), "%s", getPolymorphicEngineDefaultAlgoId(type));
    std::snprintf(st.customName, sizeof(st.customName), "%s", (customName && customName[0]) ? customName : getPolymorphicEngineName(type).data());
    st.bypassed = false; st.sleeping = false; st.presetIdx = 0;
    st.p3 = (type == PolymorphicFxEngine::SpaceEcho) ? 0.8f : (type == PolymorphicFxEngine::ZitaReverb) ? 0.7f : (type == PolymorphicFxEngine::BbdChorus) ? 0.85f : (type == PolymorphicFxEngine::RolandMt32Reverb) ? 1.0f : (type == PolymorphicFxEngine::RolandMultiChorus) ? 0.0f : (type == PolymorphicFxEngine::StereoDelay || type == PolymorphicFxEngine::Saturation) ? 0.3f : 0.5f;
    st.p4 = (type == PolymorphicFxEngine::BbdChorus) ? 0.1f : (type == PolymorphicFxEngine::ZitaReverb) ? 0.2f : (type == PolymorphicFxEngine::RolandMt32Reverb) ? 0.85f : (type == PolymorphicFxEngine::RolandToneEq) ? 0.57f : (type == PolymorphicFxEngine::StereoDelay || type == PolymorphicFxEngine::Saturation) ? 0.8f : 0.5f;
    st.p5 = (type == PolymorphicFxEngine::ZitaReverb) ? 0.15f : (type == PolymorphicFxEngine::RolandToneEq) ? 0.25f : 0.5f;
    st.dryWetMix = (type == PolymorphicFxEngine::RolandBossReverb || type == PolymorphicFxEngine::RolandJvReverb || type == PolymorphicFxEngine::RolandGsDelay) ? 0.5f : (type == PolymorphicFxEngine::RolandMt32Reverb) ? 0.45f : (type == PolymorphicFxEngine::RolandMultiChorus || type == PolymorphicFxEngine::RolandJvChorus) ? 0.65f : 1.0f;
    st.mode = (type == PolymorphicFxEngine::SpaceEcho || type == PolymorphicFxEngine::BbdChorus) ? 3 : (type == PolymorphicFxEngine::StereoDelay ? 1 : 0);
    applyPresetToSlot(slotIdx, 0);
}

void PolymorphicFxChassis::removeSlotEngine(int slotIdx) noexcept
{
    if (slotIdx < 0 || slotIdx >= slotCount_) return;
    auto& st = states_[static_cast<std::size_t>(slotIdx)];
    st.engineType = PolymorphicFxEngine::Bypass;
    st.algoId[0] = st.customName[0] = '\0';
    st.bypassed = false; st.sleeping = true; st.chainTargetSlot = -1;
    if (dsp_) (*dsp_)[static_cast<std::size_t>(slotIdx)].tailSamplesRemaining = 0;
    for (auto& other : states_)
        if (other.chainTargetSlot == slotIdx) other.chainTargetSlot = -1;
}

void PolymorphicFxChassis::moveSlot(int fromIdx, int toIdx) noexcept
{
    if (fromIdx < 0 || fromIdx >= slotCount_ || toIdx < 0 || toIdx >= slotCount_ || fromIdx == toIdx) return;
    std::swap(states_[static_cast<std::size_t>(fromIdx)], states_[static_cast<std::size_t>(toIdx)]);
    if (dsp_) std::swap((*dsp_)[static_cast<std::size_t>(fromIdx)], (*dsp_)[static_cast<std::size_t>(toIdx)]);
    states_[static_cast<std::size_t>(fromIdx)].slotIndex = fromIdx;
    states_[static_cast<std::size_t>(toIdx)].slotIndex = toIdx;
    for (int i = 0; i < kMaxSlots; ++i)
    {
        auto& ch = states_[static_cast<std::size_t>(i)].chainTargetSlot;
        if (ch == fromIdx) ch = toIdx;
        else if (ch == toIdx) ch = fromIdx;
        if (ch == i) ch = -1;
    }
}

void PolymorphicFxChassis::setSlotBypass(int slotIdx, bool bypassed) noexcept { if (slotIdx >= 0 && slotIdx < slotCount_) states_[static_cast<std::size_t>(slotIdx)].bypassed = bypassed; }
void PolymorphicFxChassis::setSlotCustomName(int slotIdx, const char* name) noexcept { if (slotIdx >= 0 && slotIdx < slotCount_ && name) std::snprintf(states_[static_cast<std::size_t>(slotIdx)].customName, sizeof(states_[static_cast<std::size_t>(slotIdx)].customName), "%s", name); }
void PolymorphicFxChassis::setSlotPreset(int slotIdx, int presetIdx) noexcept { if (slotIdx >= 0 && slotIdx < slotCount_) { states_[static_cast<std::size_t>(slotIdx)].presetIdx = presetIdx; applyPresetToSlot(slotIdx, presetIdx); } }
void PolymorphicFxChassis::setSlotDucking(int slotIdx, bool enabled, float amount) noexcept { if (slotIdx >= 0 && slotIdx < slotCount_) { states_[static_cast<std::size_t>(slotIdx)].scDuckEnabled = enabled; states_[static_cast<std::size_t>(slotIdx)].scDuckAmount = std::clamp(amount, 0.0f, 1.0f); } }
void PolymorphicFxChassis::setSidechainProfile(float depthDb, float attackMs, float releaseMs) noexcept { scDepthDb_ = std::clamp(depthDb, -48.0f, -3.0f); scAttackMs_ = std::clamp(attackMs, 1.0f, 100.0f); scReleaseMs_ = std::clamp(releaseMs, 20.0f, 1500.0f); }
void PolymorphicFxChassis::setSlotChainTarget(int slotIdx, int targetSlotIdx) noexcept { if (slotIdx >= 0 && slotIdx < slotCount_) states_[static_cast<std::size_t>(slotIdx)].chainTargetSlot = (targetSlotIdx >= 0 && targetSlotIdx < slotCount_ && targetSlotIdx != slotIdx) ? targetSlotIdx : -1; }
int PolymorphicFxChassis::getSlotChainTarget(int slotIdx) const noexcept { return (slotIdx >= 0 && slotIdx < slotCount_) ? states_[static_cast<std::size_t>(slotIdx)].chainTargetSlot : -1; }

PolymorphicFxSlotTelemetry PolymorphicFxChassis::getSlotTelemetry(int slotIdx) const noexcept
{
    PolymorphicFxSlotTelemetry t {};
    if (slotIdx < 0 || slotIdx >= slotCount_ || !dsp_) return t;
    const auto& d = (*dsp_)[static_cast<std::size_t>(slotIdx)];
    t.peakInL = d.peakInL; t.peakInR = d.peakInR; t.peakOutL = d.peakOutL; t.peakOutR = d.peakOutR;
    t.isClipIn = d.clipHoldIn > 0.0f; t.isClipOut = d.clipHoldOut > 0.0f; t.isSleeping = states_[static_cast<std::size_t>(slotIdx)].sleeping;
    return t;
}

const PolymorphicFxSlotState& PolymorphicFxChassis::getSlotState(int slotIdx) const noexcept { static const PolymorphicFxSlotState kDummy {}; return (slotIdx >= 0 && slotIdx < slotCount_) ? states_[static_cast<std::size_t>(slotIdx)] : kDummy; }
bool PolymorphicFxChassis::isSlotActive(int slotIdx) const noexcept { return (slotIdx >= 0 && slotIdx < slotCount_) && (states_[static_cast<std::size_t>(slotIdx)].engineType != PolymorphicFxEngine::Bypass); }
bool PolymorphicFxChassis::hasSlotActivity(int slotIdx) const noexcept { if (!isSlotActive(slotIdx) || !dsp_) return false; const auto idx = static_cast<std::size_t>(slotIdx); return !states_[idx].bypassed && (*dsp_)[idx].tailSamplesRemaining > 0; }
bool PolymorphicFxChassis::hasAnySlotActivity() const noexcept { for (int i = 0; i < slotCount_; ++i) if (hasSlotActivity(i)) return true; return false; }

void PolymorphicFxChassis::processSlot(int slotIdx, const float* inL, const float* inR, float* outL, float* outR, int numSamples, bool sidechainDuck) noexcept
{
    if (slotIdx < 0 || slotIdx >= slotCount_ || !outL || !outR || numSamples <= 0) return;
    auto& st = states_[static_cast<std::size_t>(slotIdx)];
    if (!dsp_ || st.engineType == PolymorphicFxEngine::Bypass || st.bypassed || !inL || !inR) {
        if (inL && inR && inL != outL) { std::memcpy(outL, inL, sizeof(float) * numSamples); std::memcpy(outR, inR, sizeof(float) * numSamples); }
        st.sleeping = true; return;
    }
    const int n = std::min(numSamples, kMaxChunk);
    auto& d = (*dsp_)[static_cast<std::size_t>(slotIdx)];
    float pIn = 0.0f;
    for (int i = 0; i < n; ++i) { tempL_[i] = inL[i] * st.inGain; tempR_[i] = inR[i] * st.inGain; pIn = std::max(pIn, std::max(std::abs(inL[i]), std::abs(inR[i]))); }
    d.peakInL = std::max(pIn, d.peakInL * 0.88f); d.peakInR = std::max(pIn, d.peakInR * 0.88f);
    if (pIn >= 1.0f) d.clipHoldIn = 1.5f;
    else if (d.clipHoldIn > 0.0f) d.clipHoldIn = std::max(0.0f, d.clipHoldIn - static_cast<float>(n) / static_cast<float>(sampleRate_));

    if (pIn < 1e-4f) {
        if (d.tailSamplesRemaining > 0) d.tailSamplesRemaining = std::max(0, d.tailSamplesRemaining - n);
        else { st.sleeping = true; if (inL != outL) { std::memcpy(outL, tempL_.data(), sizeof(float) * n); std::memcpy(outR, tempR_.data(), sizeof(float) * n); } return; }
    } else { if (st.sleeping) d.bossReverb.noteActivity(); st.sleeping = false; d.tailSamplesRemaining = static_cast<int>(sampleRate_ * slotTailSeconds(st.engineType)); }

    const float depthMin = std::clamp(std::pow(10.0f, scDepthDb_ / 20.0f), 0.0f, 1.0f);
    const float targetDuck = (st.scDuckEnabled && sidechainDuck) ? (1.0f - st.scDuckAmount * (1.0f - depthMin)) : 1.0f;
    const float scTimeMs = (targetDuck < d.smoothDuckGain) ? scAttackMs_ : scReleaseMs_;
    const float scCoef = 1.0f - std::exp(-static_cast<float>(n) / std::max(1.0f, static_cast<float>(sampleRate_) * (scTimeMs * 0.001f)));
    d.smoothDuckGain += (targetDuck - d.smoothDuckGain) * std::clamp(scCoef, 0.01f, 1.0f);
    const float *srcL = tempL_.data(), *srcR = tempR_.data();

    if (st.engineType == PolymorphicFxEngine::ZitaReverb) {
        d.zita.process(srcL, srcR, outL, outR, n);
        if (st.p5 > 0.01f) { const float c = 0.005f + st.p5 * 0.08f; for (int i = 0; i < n; ++i) { d.toneStateL += c * (outL[i] - d.toneStateL); d.toneStateR += c * (outR[i] - d.toneStateR); outL[i] -= d.toneStateL; outR[i] -= d.toneStateR; } }
    } else if (st.engineType == PolymorphicFxEngine::SpaceEcho) {
        if (st.mode == 11) d.zita.process(srcL, srcR, outL, outR, n);
        else { d.delay.process(srcL, srcR, outL, outR, n); const float ev = 0.2f + st.p3 * 1.0f; for (int i = 0; i < n; ++i) { outL[i] *= ev; outR[i] *= ev; } }
    } else if (st.engineType == PolymorphicFxEngine::StereoDelay) d.delay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::BbdChorus) {
        if (st.mode == 0) { std::memcpy(outL, srcL, sizeof(float) * n); std::memcpy(outR, srcR, sizeof(float) * n); }
        else { d.chorus.process(srcL, srcR, outL, outR, n); const float na = st.p4 * 0.0015f; for (int i = 0; i < n; ++i) { outL[i] += nextNoise(d.noiseRng) * na; outR[i] += nextNoise(d.noiseRng) * na; } }
    } else if (st.engineType == PolymorphicFxEngine::Flanger) d.flanger.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Saturation) {
        const float lvl = st.p4 * 1.25f, lp = 0.15f + st.p2 * 0.80f;
        for (int i = 0; i < n; ++i) { d.toneStateL += lp * (processSatSample(srcL[i], st) - d.toneStateL); d.toneStateR += lp * (processSatSample(srcR[i], st) - d.toneStateR); outL[i] = d.toneStateL * lvl; outR[i] = d.toneStateR * lvl; }
    } else if (st.engineType == PolymorphicFxEngine::MidasEq) d.midasEq.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::FairComp) d.fairComp.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::MoodFilter) d.moodFilter.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::RolandBossReverb || st.engineType == PolymorphicFxEngine::RolandMt32Reverb) {
        for (int i = 0; i < n; ++i) d.bossReverb.processD50Mix(0.5f * (srcL[i] + srcR[i]), 0.0f, 0.0f, outL[i], outR[i]);
    } else if (st.engineType == PolymorphicFxEngine::RolandMultiChorus) {
        for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.rolandChorus.processStereo(outL[i], outR[i]); }
    } else if (st.engineType == PolymorphicFxEngine::RolandToneEq) {
        for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.rolandEq.processFrame(outL[i], outR[i]); }
    } else if (st.engineType == PolymorphicFxEngine::RolandJvReverb) d.jvReverb.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::RolandJvChorus) d.jvChorus.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::RolandGsDelay) d.gsDelay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Ms2000ChorusFlanger) d.ms2000ChoFlg.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Ms2000Ensemble) d.ms2000Ens.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Ms2000Phaser) d.ms2000Phaser.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Ms2000Delay) d.ms2000Delay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Ms2000Distortion) {
        const float drv = st.p1, lvl = 0.25f + st.p2 * 1.25f; for (int i = 0; i < n; ++i) { outL[i] = d.ms2000DistL.processSample(srcL[i], drv) * lvl; outR[i] = d.ms2000DistR.processSample(srcR[i], drv) * lvl; }
    } else if (st.engineType == PolymorphicFxEngine::Ms2000Eq) d.ms2000Eq.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::NeuronSilverFilter) { for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.neuronFilter.process(outL[i], outR[i]); } }
    else if (st.engineType == PolymorphicFxEngine::NeuronSilverFreq) { for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.neuronFreq.process(outL[i], outR[i]); } }
    else if (st.engineType == PolymorphicFxEngine::NeuronSilverTime) { for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.neuronTime.process(outL[i], outR[i]); } }
    else if (st.engineType == PolymorphicFxEngine::NeuronSlicer) { for (int i = 0; i < n; ++i) { outL[i] = srcL[i]; outR[i] = srcR[i]; d.neuronSlicer.process(outL[i], outR[i]); } }
    else if (st.engineType == PolymorphicFxEngine::GolanaReverb) d.golanaReverb.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::IterumDelay) d.iterumDelay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Re201Wdf) d.re201Wdf.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::Kr106Chorus) d.kr106Chorus.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::AkaiDerivedReverb) d.akaiReverb.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::AkaiDerivedChorus) d.akaiChorus.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::AkaiDerivedDelay) d.akaiDelay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::AkaiS2000Delay) d.akaiS2000Delay.process(srcL, srcR, outL, outR, n);
    else if (st.engineType == PolymorphicFxEngine::VirusSaturation) {
        const int mIdx = std::clamp(static_cast<int>(std::lround(st.p1 * 11.0f)), 0, 11);
        const auto mode = static_cast<abd::dsp::DspVirusSaturation::Mode>(mIdx);
        const float drv = 0.5f + st.p2 * 3.5f, lvl = 0.25f + st.p3 * 1.25f;
        for (int i = 0; i < n; ++i) { outL[i] = abd::dsp::DspVirusSaturation::processModeSample(srcL[i] * drv, mode, drv, d.virusSat, false) * lvl; outR[i] = abd::dsp::DspVirusSaturation::processModeSample(srcR[i] * drv, mode, drv, d.virusSat, true) * lvl; }
    } else if (st.engineType == PolymorphicFxEngine::RolandDac32k) {
        const double dacRate = 8000.0 + st.p1 * 40000.0, reconCut = 4000.0 + st.p2 * 16000.0;
        d.dac32k.setEnabled(true); d.dac32k.setParameters(dacRate, reconCut);
        d.dac32k.process(srcL, srcR, outL, outR, n);
    } else { std::memcpy(outL, srcL, sizeof(float) * n); std::memcpy(outR, srcR, sizeof(float) * n); }

    const float wet = st.dryWetMix, dry = 1.0f - wet;
    float pOut = 0.0f;
    for (int i = 0; i < n; ++i) {
        outL[i] = (srcL[i] * dry + outL[i] * wet) * d.smoothDuckGain;
        outR[i] = (srcR[i] * dry + outR[i] * wet) * d.smoothDuckGain;
        pOut = std::max(pOut, std::max(std::abs(outL[i]), std::abs(outR[i])));
    }
    d.peakOutL = std::max(pOut, d.peakOutL * 0.88f); d.peakOutR = std::max(pOut, d.peakOutR * 0.88f);
    if (pOut >= 1.0f) d.clipHoldOut = 1.5f;
    else if (d.clipHoldOut > 0.0f) d.clipHoldOut = std::max(0.0f, d.clipHoldOut - static_cast<float>(n) / static_cast<float>(sampleRate_));
}

} // namespace abd::dsp
