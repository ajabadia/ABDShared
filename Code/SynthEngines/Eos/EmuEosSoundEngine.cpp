#include "EmuEosSoundEngine.h"

#include <algorithm>
#include <cmath>
#include <vector>

namespace abd::eos
{

void EmuEosSoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept
{
    waveHandles_.attachPool(pool);
}

void EmuEosSoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles)
{
    waveHandles_.adopt(std::move(handles));
}

void EmuEosSoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    waveHandles_.releaseAll();
    sampleHandles_.fill(abd::rompler::kInvalidWaveHandle);
    for (auto& zone : zones_) zone.handle = abd::rompler::kInvalidWaveHandle;
}

bool EmuEosSoundEngine::setSampleHandle(int sampleIndex, abd::rompler::WaveHandle handle) noexcept
{
    if (sampleIndex < 0 || sampleIndex >= kSampleCount) return false;
    sampleHandles_[static_cast<std::size_t>(sampleIndex)] = handle;
    return true;
}

bool EmuEosSoundEngine::setZoneWaveHandle(int zoneIndex, abd::rompler::WaveHandle handle) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return false;
    zones_[static_cast<std::size_t>(zoneIndex)].handle = handle;
    collectZoneHandles();
    return true;
}

abd::rompler::WaveHandle EmuEosSoundEngine::getZoneWaveHandle(int zoneIndex) const noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return abd::rompler::kInvalidWaveHandle;
    return zones_[static_cast<std::size_t>(zoneIndex)].handle;
}

bool EmuEosSoundEngine::applyE5P1Zone(int zoneIndex, const E5P1ZoneFields& fields)
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return false;
    if (fields.sampleIndex < 0 || fields.sampleIndex >= kSampleCount) return false;

    auto& zone = zones_[static_cast<std::size_t>(zoneIndex)];
    zone.lowNote = std::clamp(fields.keyLow, 0, 127);
    zone.highNote = std::clamp(fields.keyHigh, zone.lowNote, 127);
    zone.lowVel = std::clamp(fields.velLow, 1, 127);
    zone.highVel = std::clamp(fields.velHigh, zone.lowVel, 127);
    zone.rootKey = std::clamp(fields.rootKey, 0, 127);
    zone.coarseTune = std::clamp(fields.coarseTune, -24, 24);
    zone.volumeDb = std::clamp(fields.volumeDb, -96, 10);
    zone.fineTuneCents = std::clamp(fields.fineTuneCents, -100.0f, 100.0f);
    zone.pan50 = std::clamp(fields.pan50, -50.0f, 50.0f);
    zone.loop = fields.loop;
    zone.loopStart = std::max(0, fields.loopStart);
    zone.loopEnd = std::max(zone.loopStart + 1, fields.loopEnd);
    zone.layer = fields.layer;
    zone.flags = fields.flags;
    zone.velToLevel = std::clamp(fields.velToLevel, -1.0f, 1.0f);
    zone.velToPitchCents = std::clamp(fields.velToPitchCents, -1200.0f, 1200.0f);
    zone.velToCutoff = std::clamp(fields.velToCutoff, -1.0f, 1.0f);
    zone.handle = sampleHandles_[static_cast<std::size_t>(fields.sampleIndex)];
    collectZoneHandles();
    return true;
}

void EmuEosSoundEngine::collectZoneHandles()
{
    std::vector<abd::rompler::WaveHandle> handles;
    handles.reserve(static_cast<std::size_t>(kZoneCount));
    for (const auto& zone : zones_)
        if (zone.handle != abd::rompler::kInvalidWaveHandle) handles.push_back(zone.handle);
    std::sort(handles.begin(), handles.end());
    handles.erase(std::unique(handles.begin(), handles.end()), handles.end());
    waveHandles_.adopt(std::move(handles));
}

bool EmuEosSoundEngine::setCord(int slot, int source, int destination, float amount) noexcept
{
    if (slot < 0 || slot >= kCordCount) return false;
    auto& cord = cords_[static_cast<std::size_t>(slot)];
    cord.source = source;
    cord.destination = destination;
    cord.amount = std::clamp(amount, -1.0f, 1.0f);
    return true;
}

float EmuEosSoundEngine::getCordAmount(int slot) const noexcept
{
    if (slot < 0 || slot >= kCordCount) return 0.0f;
    return cords_[static_cast<std::size_t>(slot)].amount;
}

EosCord EmuEosSoundEngine::getCord(int slot) const noexcept
{
    if (slot < 0 || slot >= kCordCount) return {};
    return cords_[static_cast<std::size_t>(slot)];
}

void EmuEosSoundEngine::prepare(double sampleRate, int /*maxBlockSize*/) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    voicePool_.prepare(sampleRate_);
    voicePool_.setMaxPolyphony(std::clamp(params_.polyphony, 1, kMaxVoices));
    controlInputs_.fill(0.0f);
}

void EmuEosSoundEngine::reset() noexcept
{
    voicePool_.reset();
    renderCfg_ = {};
    controlInputs_.fill(0.0f);
    sustainDown_ = false;
}

abd::engines::EngineDescriptor EmuEosSoundEngine::getDescriptor() const noexcept
{
    return { getEngineTypeId(), getEngineDisplayName(), false, true, 16 };
}

int EmuEosSoundEngine::findZone(int note, int velocity) const noexcept
{
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& zone = zones_[static_cast<std::size_t>(i)];
        if (zone.handle == abd::rompler::kInvalidWaveHandle) continue;
        if (note >= zone.lowNote && note <= zone.highNote &&
            velocity >= zone.lowVel && velocity <= zone.highVel)
            return i;
    }
    return -1;
}

void EmuEosSoundEngine::rebuildVoiceConfig(int note, int velocity) noexcept
{
    std::array<EosZoneRule, kZoneCount> rules {};
    std::array<int, kZoneCount> zoneByRule {};
    int ruleCount = 0;
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& zone = zones_[static_cast<std::size_t>(i)];
        if (zone.handle == abd::rompler::kInvalidWaveHandle) continue;
        if (note < zone.lowNote || note > zone.highNote) continue;
        zoneByRule[static_cast<std::size_t>(ruleCount)] = i;
        rules[static_cast<std::size_t>(ruleCount++)] = {
            zone.lowVel, zone.highVel, zone.layer, zone.flags,
            zone.velToLevel, zone.velToPitchCents, zone.velToCutoff
        };
    }
    const auto mix = selectZoneMix(rules.data(), ruleCount, velocity);
    const auto mod = routeEosCords(cords_.data(), kCordCount, velocity, note);
    const auto amp = mapAmpEnvelope(params_.ampRate.data(), params_.ampLevel.data());
    const auto aux = mapAuxEnvelope(params_.ampRate.data(), params_.ampLevel[4],
                                    std::fabs(params_.auxEnvDepth) / 1200.0f);

    const auto toEnv = [](const EosEnvelopeShape& s) noexcept
    {
        abd::rompler::Env4T4L e {};
        e.t1Ms = s.t1Ms; e.t2Ms = s.t2Ms; e.t3Ms = s.t3Ms; e.t4Ms = s.t4Ms;
        e.l0 = s.l0; e.l1 = s.l1; e.l2 = s.l2; e.l3 = s.l3; e.l4 = s.l4;
        return e;
    };

    renderCfg_ = {};
    renderCfg_.partLevel = eosDbToGain(params_.levelDb + mod.levelDb);
    renderCfg_.partPan = std::clamp((params_.pan50 + mod.pan) / 50.0f, -1.0f, 1.0f);
    renderCfg_.masterTuneSemitones = transport_.masterTuneSemitones + transport_.pitchBendSemitones
                                     + mod.pitchCents / 100.0f;
    renderCfg_.maxPartialsAllowed = mix.secondary >= 0 ? 2 : 1;
    renderCfg_.forcedFilterModel = abd::rompler::FilterModel::EmuHChipDerived;
    renderCfg_.forcePartFilterModel = true;
    renderCfg_.hostBpm = transport_.bpm;
    renderCfg_.lfo1 = { 0, false, 0, params_.lfoRate, 0.0f, params_.lfoDepth * 0.5f, 0 };
    renderCfg_.lfo2 = { 1, false, 0, params_.lfoRate * 1.5f, 0.0f, params_.lfoDepth * 0.5f, 0 };

    const auto* pool = waveHandles_.pool();
    const auto setupPartial = [&](int partIndex, int zoneIndex, float mixGain) noexcept
    {
        if (zoneIndex < 0 || zoneIndex >= ruleCount) return;
        const auto& zone = zones_[static_cast<std::size_t>(zoneByRule[static_cast<std::size_t>(zoneIndex)])];
        const auto& rule = rules[static_cast<std::size_t>(zoneIndex)];
        const auto* wave = (pool != nullptr && zone.handle != abd::rompler::kInvalidWaveHandle)
                               ? pool->get(zone.handle) : nullptr;
        auto& pc = renderCfg_.partials[static_cast<std::size_t>(partIndex)];
        pc = {};
        pc.enabled = true;
        pc.sourceKind = abd::rompler::OscSourceKind::PcmZone;
        pc.filterModel = abd::rompler::FilterModel::EmuHChipDerived;
        pc.level = mixGain * velocityLevelGain(rule, velocity);
        pc.pan = partIndex == 0 ? -0.2f * mixGain : 0.2f * mixGain;
        pc.coarseSemitones = static_cast<std::int8_t>(zone.coarseTune);
        pc.fineCents = zone.fineTuneCents + velocityPitchCents(rule, velocity) + mod.pitchCents;
        pc.externalRootKey = static_cast<std::uint8_t>(zone.rootKey);
        pc.externalSampleRate = (wave != nullptr) ? static_cast<float>(wave->sampleRate) : 44100.0f;
        pc.externalSampleData = (wave != nullptr) ? wave->dataL() : nullptr;
        pc.externalSampleDataR = (wave != nullptr) ? wave->dataR() : nullptr;
        pc.externalSampleLength = (wave != nullptr) ? wave->frameCount() : 0;
        pc.externalLoopStart = zone.loopStart;
        pc.externalLoopEnd = zone.loopEnd;
        pc.oneShotMode = !zone.loop;
        pc.velLo = static_cast<std::uint8_t>(zone.lowVel);
        pc.velHi = static_cast<std::uint8_t>(zone.highVel);
        const float stops = params_.velToCutoff * (2.0f * static_cast<float>(velocity) / 127.0f - 1.0f)
                            + velocityCutoffStops(rule, velocity) + mod.cutoffStops;
        pc.cutoffHz = std::clamp(params_.cutoffHz * std::pow(2.0f, stops), 20.0f, 18000.0f);
        pc.resonance = std::clamp(params_.resonance + mod.resonance, 0.0f, 0.98f);
        pc.filterEnvOctaves = (params_.filterEnvDepth + params_.auxEnvDepth) / 1200.0f;
        pc.ampEnv = toEnv(amp);
        pc.filterEnv = toEnv(aux);
        const auto slot = static_cast<std::size_t>(partIndex);
        baseCutoffHz_[slot] = pc.cutoffHz;
        baseResonance_[slot] = pc.resonance;
        baseFineCents_[slot] = pc.fineCents;
        basePan_[slot] = pc.pan;
        baseAttackMs_[slot] = pc.ampEnv.t1Ms;
    };

    setupPartial(0, mix.primary, mix.primaryGain);
    setupPartial(1, mix.secondary, mix.secondaryGain);
    lastCutoffHz_ = renderCfg_.partials[0].cutoffHz;
}

void EmuEosSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const int velocity = std::clamp(static_cast<int>(std::lround(velocity01 * 127.0f)), 1, 127);
    if (findZone(note, velocity) < 0) return;
    lastVelocity_ = std::clamp(velocity01, 0.0f, 1.0f);
    rebuildVoiceConfig(note, velocity);
    voicePool_.triggerMelodic(0, note, lastVelocity_, std::clamp(accent01, 0.0f, 1.0f), renderCfg_);
}

void EmuEosSoundEngine::noteOff(int midiNote) noexcept
{
    voicePool_.releaseNote(0, midiNote, false, nullptr, sustainDown_);
}

void EmuEosSoundEngine::allNotesOff() noexcept { voicePool_.chokeOwner(0); }

void EmuEosSoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (!down) voicePool_.releaseSustainedNotes(0);
}

bool EmuEosSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return false;
    std::fill_n(outL, numSamples, 0.0f);
    std::fill_n(outR, numSamples, 0.0f);

    std::array<float, kNumControlInputs + 1> byId {};
    for (std::size_t i = 0; i < kNumControlInputs; ++i)
        byId[i + 1] = controlInputs_[i];
    const auto rt = routeEosRealtimeInputs(byId.data(), byId.size());
    renderCfg_.partLevel = eosDbToGain(params_.levelDb) * rt.levelGain;
    renderCfg_.masterTuneSemitones = transport_.masterTuneSemitones + transport_.pitchBendSemitones;
    renderCfg_.lfo1.depth = std::clamp(params_.lfoDepth * 0.5f * rt.lfoDepthScale, -1.0f, 1.0f);
    renderCfg_.lfo2.depth = renderCfg_.lfo1.depth;

    for (std::size_t i = 0; i < renderCfg_.partials.size(); ++i)
    {
        auto& pc = renderCfg_.partials[i];
        if (!pc.enabled) continue;
        pc.cutoffHz = std::clamp(baseCutoffHz_[i] * std::pow(2.0f, rt.cutoffStops), 20.0f, 18000.0f);
        pc.resonance = std::clamp(baseResonance_[i] + rt.resonance, 0.0f, 0.98f);
        pc.fineCents = baseFineCents_[i] + rt.fineCents;
        pc.pan = std::clamp(basePan_[i] + rt.pan50 / 50.0f, -1.0f, 1.0f);
        pc.ampEnv.t1Ms = std::clamp(baseAttackMs_[i] * rt.attackScale, 0.5f, 20000.0f);
    }
    lastCutoffHz_ = renderCfg_.partials[0].cutoffHz;
    return voicePool_.renderOwner(0, outL, outR, numSamples, renderCfg_);
}

int EmuEosSoundEngine::getActiveVoiceCount() const noexcept { return voicePool_.getOwnerActiveVoiceCount(0); }

} // namespace abd::eos
