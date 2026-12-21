#include "RomplerFactoryPatches.h"
#include "D70FactoryPresets.gen.h"

#include <algorithm>
#include <cstring>

namespace abd::rompler
{

const char* RomplerFactoryPatches::getD70ToneName(int index) noexcept
{
    return d70::kFactoryTones[static_cast<std::size_t>(std::clamp(index, 0, kNumD70FactoryTones - 1))].name;
}

int RomplerFactoryPatches::getD70ToneCategory(int index) noexcept
{
    return d70::kFactoryTones[static_cast<std::size_t>(std::clamp(index, 0, kNumD70FactoryTones - 1))].category;
}

static bool attachD70Partial(StructuredRomplerEngine& eng, int slot, const char* waveId,
    float level, std::uint8_t filterMode, float cutoffHz, float reso, float feOct,
    float atkMs, float relMs, std::int8_t coarse, float fine, float pan,
    std::uint16_t altStart, float loopTune) noexcept
{
    auto& pt = eng.patch().partials[static_cast<std::size_t>(slot)];
    pt = PartialConfig {};
    pt.enabled = true;
    pt.filterModel = FilterModel::RolandTvfZdf;
    pt.filterMode = filterMode;
    pt.level = level;
    pt.cutoffHz = cutoffHz;
    pt.resonance = reso;
    pt.filterEnvOctaves = feOct;
    pt.coarseSemitones = coarse;
    pt.fineCents = fine;
    pt.pan = pan;
    pt.altStartOffset = altStart;
    pt.loopTuneCents = loopTune;
    pt.ampEnv = makeEnv4T4L(0.0f, 0.0f, atkMs, 140.0f, 620.0f, relMs, 1.0f, 0.85f, 0.72f, 0.0f);
    pt.filterEnv = makeEnv4T4L(0.0f, 0.0f, 2.0f, 180.0f, 500.0f, relMs, 1.0f, 0.65f, 0.35f, 0.0f);
    pt.sourceKind = OscSourceKind::VaOsc;
    pt.vaWaveform = (slot == 0) ? 2u : 0u;

    if (auto* pool = eng.getWavePool(); pool != nullptr && waveId != nullptr && waveId[0] != '\0')
    {
        const WaveHandle h = pool->acquireExisting("roland_d70_v110", waveId);
        if (const auto* a = (h != kInvalidWaveHandle) ? pool->get(h) : nullptr)
        {
            pt.sourceKind = OscSourceKind::PcmZone;
            pt.externalSampleData = a->dataL();
            pt.externalSampleDataR = a->isStereo ? a->dataR() : nullptr;
            pt.externalSampleLength = a->frameCount();
            pt.externalLoopStart = a->loopStart;
            pt.externalLoopEnd = (a->loopEnd > a->loopStart) ? a->loopEnd : a->frameCount();
            pt.externalSampleRate = static_cast<float>(a->sampleRate > 0.0 ? a->sampleRate : 32000.0);
            pt.externalRootKey = static_cast<std::uint8_t>(std::clamp(a->rootKey, 0, 127));
            pt.oneShotMode = !a->isLooping;
            pt.pingPongLoop = a->isPingPong;
            pt.fineCents += a->fineTuneCents;
            pt.loopTuneCents += a->loopTuneCents;
            eng.assignManagedPartialWaveHandle(slot, h);
            return true;
        }
    }
    return slot == 0;
}

void RomplerFactoryPatches::applyD70FactoryTone(StructuredRomplerEngine& engine, int toneIndex) noexcept
{
    const auto& s = d70::kFactoryTones[static_cast<std::size_t>(std::clamp(toneIndex, 0, kNumD70FactoryTones - 1))];
    auto& p = engine.patch();
    p = RomplerPatch {};
    p.level = 0.88f;
    p.structureMode = StructureMode::Parallel;
    p.filterModel = FilterModel::RolandTvfZdf;
    p.forcePartFilterModel = true;

    const float reso = static_cast<float>(s.resoPct) * 0.01f;
    const float fe = static_cast<float>(s.feTenths) * 0.1f;
    const float atk = static_cast<float>(s.atkMs);
    const float rel = static_cast<float>(s.relMs);
    const bool hasLayer = (s.waveId1 != nullptr && std::strlen(s.waveId1) > 0);

    attachD70Partial(engine, 0, s.waveId0, hasLayer ? 0.84f : 0.92f, s.filterMode,
        static_cast<float>(s.cutoffHz), reso, fe, atk, rel,
        s.coarse0, 0.0f, static_cast<float>(s.pan0) * 0.01f, s.altStart0, static_cast<float>(s.loopTune0));

    if (hasLayer)
    {
        attachD70Partial(engine, 1, s.waveId1, 0.68f, s.filterMode,
            std::max(1200.0f, static_cast<float>(s.cutoffHz) * 0.88f), reso * 0.75f, fe * 0.8f,
            atk + 6.0f, rel + 40.0f, s.coarse1, static_cast<float>(s.fine1),
            static_cast<float>(s.pan1) * 0.01f, 0u, 0.0f);
    }

    engine.setDrumMode(false);
}

} // namespace abd::rompler
