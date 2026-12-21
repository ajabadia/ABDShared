#include "RolandS7xxSoundEngine.h"
#include "../../DspCore/DspRolandSpInterp.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace abd::synth::roland_s7xx
{
namespace
{
constexpr float kPi = 3.14159265358979323846f;
constexpr const char* kPresetNames[RolandS7xxSoundEngine::kPresetCount] = {
    "roland_s7xx_init", "roland_s7xx_strings", "roland_s7xx_bass", "roland_s550_vintage"
};

float readPcmSample(const abd::rompler::WaveAsset& wave, std::uint64_t& phaseQ32,
                    std::uint64_t incQ32, bool looping, int loopStart, int loopEnd) noexcept
{
    const float* data = wave.dataL();
    const int frames = wave.frameCount();
    if (data == nullptr || frames < 2) return 0.0f;

    const int i0 = static_cast<int>(phaseQ32 >> 32);
    if (i0 >= frames) return 0.0f;
    const auto fracQ32 = static_cast<std::uint32_t>(phaseQ32 & 0xFFFFFFFFu);
    const float s = abd::dsp::RolandSpInterp::interpolate(
        data, frames, i0, fracQ32, looping, loopStart, loopEnd);

    phaseQ32 += incQ32;
    if (looping && loopEnd > loopStart && loopEnd < frames)
    {
        const std::uint64_t endQ32 = static_cast<std::uint64_t>(loopEnd) << 32;
        if (phaseQ32 >= endQ32)
        {
            const std::uint64_t lenQ32 = static_cast<std::uint64_t>(loopEnd - loopStart) << 32;
            phaseQ32 = (static_cast<std::uint64_t>(loopStart) << 32) + ((phaseQ32 - endQ32) % lenQ32);
        }
    }
    return s;
}

float computeSmtVelGain(int vel, const SmtLayer& layer) noexcept
{
    if (vel < layer.velLow || vel > layer.velHigh) return 0.0f;
    float g = 1.0f;
    if (layer.fadeLow > 0 && vel < layer.velLow + layer.fadeLow)
        g = std::min(g, static_cast<float>(vel - layer.velLow + 1) / static_cast<float>(layer.fadeLow + 1));
    if (layer.fadeHigh > 0 && vel > layer.velHigh - layer.fadeHigh)
        g = std::min(g, static_cast<float>(layer.velHigh - vel + 1) / static_cast<float>(layer.fadeHigh + 1));
    return std::clamp(g, 0.0f, 1.0f) * layer.level;
}
} // namespace

RolandS7xxSoundEngine::RolandS7xxSoundEngine() noexcept
{
    fillDefaultParams(params_);
    setCurrentPresetName(kPresetNames[0]);
}

void RolandS7xxSoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    maxBlockSize_ = std::max(1, maxBlockSize);
    for (auto& v : voices_)
    {
        v.filterL.prepare(sampleRate_);
        v.filterR.prepare(sampleRate_);
    }
}

void RolandS7xxSoundEngine::reset() noexcept
{
    allNotesOff();
    sustainDown_ = false;
    lfoPhase_ = 0.0;
    controlInputs_.fill(0.0f);
    for (auto& v : voices_)
    {
        v.filterL.reset();
        v.filterR.reset();
    }
}

abd::engines::EngineDescriptor RolandS7xxSoundEngine::getDescriptor() const noexcept
{
    return { getEngineTypeId(), getEngineDisplayName(), false, true, 64 };
}

void RolandS7xxSoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept { waveHandles_.attachPool(pool); }

void RolandS7xxSoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    waveHandles_.releaseAll();
    for (auto& z : zones_)
    {
        z.highNote = -1;
        for (auto& l : z.smt) l.wave = abd::rompler::kInvalidWaveHandle;
    }
}

void RolandS7xxSoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) noexcept
{
    waveHandles_.adopt(std::move(handles));
}

void RolandS7xxSoundEngine::setZoneRange(int zoneIndex, int lowNote, int highNote, int rootKey) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return;
    zones_[static_cast<std::size_t>(zoneIndex)].lowNote = lowNote;
    zones_[static_cast<std::size_t>(zoneIndex)].highNote = highNote;
    zones_[static_cast<std::size_t>(zoneIndex)].rootKey = rootKey;
}

bool RolandS7xxSoundEngine::setZoneSmtLayer(int zoneIndex, int layerIndex, const SmtLayer& layer) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount || layerIndex < 0 || layerIndex >= kSmtLayers) return false;
    zones_[static_cast<std::size_t>(zoneIndex)].smt[static_cast<std::size_t>(layerIndex)] = layer;
    return true;
}

void RolandS7xxSoundEngine::setZoneShape(int zoneIndex, float fineCents, int loopStart, int loopEnd, bool loopEnable) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return;
    auto& z = zones_[static_cast<std::size_t>(zoneIndex)];
    z.fineCents = fineCents;
    z.loopStart = loopStart;
    z.loopEnd = loopEnd;
    z.loopEnable = loopEnable;
}

const char* RolandS7xxSoundEngine::getFactoryPresetName(int index) const noexcept
{
    return (index >= 0 && index < kPresetCount) ? kPresetNames[index] : nullptr;
}

int RolandS7xxSoundEngine::getFactoryPresetCategory(int) const noexcept { return 0; }

bool RolandS7xxSoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= kPresetCount) return false;
    activePresetIndex_ = index;
    fillDefaultParams(params_);
    if (index == 1) { setParamByKey("cutoff", 88.0f); setParamByKey("tvaT1", 92.0f); setParamByKey("tvaT4", 60.0f); setParamByKey("analogFeel", 24.0f); }
    else if (index == 2) { setParamByKey("cutoff", 62.0f); setParamByKey("resonance", 45.0f); setParamByKey("tvaT1", 127.0f); setParamByKey("tvaT2", 78.0f); }
    else if (index == 3) { setParamByKey("hardwareMode", 1.0f); setParamByKey("cutoff", 78.0f); setParamByKey("resonance", 32.0f); }
    setCurrentPresetName(kPresetNames[index]);
    return true;
}

void RolandS7xxSoundEngine::setCurrentPresetName(std::string_view name) noexcept
{
    currentPresetName_.fill('\0');
    const std::size_t n = std::min(name.size(), currentPresetName_.size() - 1);
    std::memcpy(currentPresetName_.data(), name.data(), n);
}

const abd::engines::EngineControlInputDescriptor* RolandS7xxSoundEngine::getControlInputDescriptors(std::size_t& outCount) const noexcept
{
    outCount = 0;
    return nullptr;
}

void RolandS7xxSoundEngine::setControlInputs(const float* valuesByDestId, std::size_t arraySize) noexcept
{
    if (!valuesByDestId) return;
    const std::size_t n = std::min(arraySize, controlInputs_.size());
    for (std::size_t i = 0; i < n; ++i) controlInputs_[i] = valuesByDestId[i];
}

void RolandS7xxSoundEngine::clearControlInputs() noexcept { controlInputs_.fill(0.0f); }
void RolandS7xxSoundEngine::setTransportContext(const abd::engines::EngineTransportContext& ctx) noexcept { transport_ = ctx; }

int RolandS7xxSoundEngine::findZone(int note) const noexcept
{
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& z = zones_[static_cast<std::size_t>(i)];
        if (z.highNote >= z.lowNote && note >= z.lowNote && note <= z.highNote)
            return i;
    }
    return -1;
}

int RolandS7xxSoundEngine::allocateVoice() noexcept
{
    for (int i = 0; i < kMaxVoices; ++i)
        if (!voices_[static_cast<std::size_t>(i)].active) return i;
    int oldest = 0;
    for (int i = 1; i < kMaxVoices; ++i)
        if (voices_[static_cast<std::size_t>(i)].age < voices_[static_cast<std::size_t>(oldest)].age) oldest = i;
    return oldest;
}

void RolandS7xxSoundEngine::noteOn(int midiNote, float velocity01, float) noexcept
{
    const int zi = findZone(midiNote);
    if (zi < 0) return;
    const int vi = allocateVoice();
    auto& v = voices_[static_cast<std::size_t>(vi)];
    const auto& z = zones_[static_cast<std::size_t>(zi)];

    v.active = true;
    v.releasing = false;
    v.note = midiNote;
    v.velocity = std::clamp(velocity01, 0.0f, 1.0f);
    v.zoneIndex = zi;
    v.age = ++ageCounter_;
    const float driftSeed = static_cast<float>((v.age * 73u) % 100u) / 50.0f - 1.0f;
    v.analogDriftCents = driftSeed * (param(ParamId::AnalogFeel) / 127.0f) * 8.0f;

    const int vel7 = std::clamp(static_cast<int>(std::lround(v.velocity * 127.0f)), 1, 127);
    for (int l = 0; l < kSmtLayers; ++l)
    {
        v.phaseQ32[static_cast<std::size_t>(l)] = 0;
        v.layerGain[static_cast<std::size_t>(l)] = computeSmtVelGain(vel7, z.smt[static_cast<std::size_t>(l)]);
    }

    v.tvaEnv.trigger(param(ParamId::TvaL1) / 127.0f, rateToMs(static_cast<int>(param(ParamId::TvaT1))) * 0.001f);
    v.tvfEnv.trigger(param(ParamId::TvfL1) / 127.0f, rateToMs(static_cast<int>(param(ParamId::TvfT1))) * 0.001f);
    v.filterL.reset();
    v.filterR.reset();
}

void RolandS7xxSoundEngine::noteOff(int midiNote) noexcept
{
    if (sustainDown_) return;
    const float t4Tva = rateToMs(static_cast<int>(param(ParamId::TvaT4))) * 0.001f;
    const float t4Tvf = rateToMs(static_cast<int>(param(ParamId::TvfT4))) * 0.001f;
    const float l4Tvf = param(ParamId::TvfL4) / 127.0f;
    for (auto& v : voices_)
    {
        if (v.active && !v.releasing && v.note == midiNote)
        {
            v.releasing = true;
            v.tvaEnv.release(t4Tva, 0.0f);
            v.tvfEnv.release(t4Tvf, l4Tvf);
        }
    }
}

void RolandS7xxSoundEngine::allNotesOff() noexcept
{
    for (auto& v : voices_) { v.active = false; v.releasing = false; }
}

void RolandS7xxSoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down)
    {
        const float t4 = rateToMs(static_cast<int>(param(ParamId::TvaT4))) * 0.001f;
        for (auto& v : voices_) if (v.active && v.releasing) v.tvaEnv.release(t4, 0.0f);
    }
}

int RolandS7xxSoundEngine::getActiveVoiceCount() const noexcept
{
    int c = 0;
    for (const auto& v : voices_) if (v.active) ++c;
    return c;
}

bool RolandS7xxSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (!outL || !outR || numSamples <= 0) return false;
    std::fill_n(outL, static_cast<std::size_t>(numSamples), 0.0f);
    std::fill_n(outR, static_cast<std::size_t>(numSamples), 0.0f);

    const auto* pool = waveHandles_.pool();
    if (!pool) return false;

    const float dt = 1.0f / static_cast<float>(sampleRate_);
    const bool twelveBit = param(ParamId::HardwareMode) >= 0.5f;
    const int filterMode = twelveBit ? std::min(1, static_cast<int>(param(ParamId::FilterMode)))
                                     : static_cast<int>(param(ParamId::FilterMode));
    const float baseCutoffHz = tvfToHz(static_cast<int>(param(ParamId::Cutoff)));
    const float reso01 = param(ParamId::Resonance) / 127.0f;
    const float envDepth = (param(ParamId::TvfEnvDepth) / 64.0f) * 3.0f;
    const float patchGain = (param(ParamId::PatchLevel) / 127.0f) * (param(ParamId::PartialLevel) / 127.0f);
    const float lfoHz = 0.2f + (param(ParamId::LfoRate) / 127.0f) * 14.0f;
    const float lfoTvfDepth = (param(ParamId::LfoTvfDepth) / 64.0f) * 2.0f;

    const float tvaT2 = rateToMs(static_cast<int>(param(ParamId::TvaT2))) * 0.001f;
    const float tvaL2 = param(ParamId::TvaL2) / 127.0f;
    const float tvaT3 = rateToMs(static_cast<int>(param(ParamId::TvaT3))) * 0.001f;
    const float tvaL3 = param(ParamId::TvaL3) / 127.0f;

    const float tvfT2 = rateToMs(static_cast<int>(param(ParamId::TvfT2))) * 0.001f;
    const float tvfL2 = param(ParamId::TvfL2) / 127.0f;
    const float tvfT3 = rateToMs(static_cast<int>(param(ParamId::TvfT3))) * 0.001f;
    const float tvfL3 = param(ParamId::TvfL3) / 127.0f;

    bool renderedAny = false;
    for (int s = 0; s < numSamples; ++s)
    {
        lfoPhase_ += static_cast<double>(lfoHz * dt);
        if (lfoPhase_ >= 1.0) lfoPhase_ -= 1.0;
        const float lfoVal = std::sin(static_cast<float>(lfoPhase_) * 2.0f * kPi);

        for (auto& v : voices_)
        {
            if (!v.active) continue;
            const float tva = v.tvaEnv.step(dt, tvaL2, tvaT2, tvaL3, tvaT3);
            const float tvf = v.tvfEnv.step(dt, tvfL2, tvfT2, tvfL3, tvfT3);
            if (v.tvaEnv.stage == Env4T4L::Stage::Idle) { v.active = false; continue; }

            const auto& z = zones_[static_cast<std::size_t>(v.zoneIndex)];
            float sumL = 0.0f, sumR = 0.0f;
            for (int l = 0; l < kSmtLayers; ++l)
            {
                const float lg = v.layerGain[static_cast<std::size_t>(l)];
                if (lg <= 0.0f) continue;
                const auto* wave = pool->get(z.smt[static_cast<std::size_t>(l)].wave);
                if (!wave) continue;

                const float st = static_cast<float>(v.note - z.rootKey)
                    + param(ParamId::CoarseTune) + (param(ParamId::FineTune) + z.fineCents + v.analogDriftCents) * 0.01f
                    + transport_.pitchBendSemitones;
                const double inc = (wave->sampleRate / sampleRate_) * std::pow(2.0, static_cast<double>(st) / 12.0);
                const auto incQ32 = static_cast<std::uint64_t>(std::llround(inc * static_cast<double>(kQ32One)));
                const float pcm = readPcmSample(*wave, v.phaseQ32[static_cast<std::size_t>(l)],
                                                std::max<std::uint64_t>(1, incQ32), z.loopEnable, z.loopStart, z.loopEnd);

                const float pan = std::clamp(z.smt[static_cast<std::size_t>(l)].pan, -1.0f, 1.0f);
                sumL += pcm * lg * std::cos((pan + 1.0f) * kPi * 0.25f);
                sumR += pcm * lg * std::sin((pan + 1.0f) * kPi * 0.25f);
            }

            if ((s & 7) == 0)
            {
                const float effHz = baseCutoffHz * std::pow(2.0f, tvf * envDepth + lfoVal * lfoTvfDepth);
                v.filterL.setParams(filterMode, effHz, reso01);
                v.filterR.setParams(filterMode, effHz, reso01);
            }
            const float fL = v.filterL.process(sumL, twelveBit) * tva * v.velocity * patchGain;
            const float fR = v.filterR.process(sumR, twelveBit) * tva * v.velocity * patchGain;
            outL[s] += fL;
            outR[s] += fR;
            renderedAny = true;
        }
    }
    return renderedAny;
}

} // namespace abd::synth::roland_s7xx
