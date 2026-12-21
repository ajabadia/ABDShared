#include "Mc303SoundEngine.h"

#include <algorithm>
#include <cstdlib>
#include <string>
#include <vector>

namespace abd::synth::mc303
{

void populateFallbackDrumPads(Mc303PatchState& st, bool is808) noexcept;

bool Mc303SoundEngine::loadBankTonePreset(int index) noexcept
{
    try
    {
        const auto* t = bankIndex_.getTone(index);
        if (!t) return false;
        currentPresetIndex_ = index;
        vaFallbackActive_ = false;
        state_ = Mc303PatchState {};
        state_.drumMode = false;
        state_.tvfCutoffHz = (t->partials[0].cutoffHz > 20.0f) ? t->partials[0].cutoffHz : 14000.0f;
        state_.tvfResonance = std::clamp(t->partials[0].resonance, 0.0f, 0.95f);
        state_.tvfEnvDepth = 0.12f;
        state_.tvaEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, 2.0f, 80.0f, 220.0f, 180.0f, 1.0f, 0.95f, 0.85f, 0.0f);
        state_.tvfEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, 2.0f, 100.0f, 240.0f, 180.0f, 1.0f, 0.85f, 0.70f, 0.0f);
        releaseAllWaveHandles();
        std::uint16_t nextSlot = 0;

        for (std::size_t pIdx = 0; pIdx < 2; ++pIdx)
        {
            auto& dst = state_.partials[pIdx];
            dst.enabled = false;
            dst.splitCount = 0;
            const std::string& wId = t->partialWaveIds[pIdx];
            if (!t->partials[pIdx].enabled || wId.empty())
                continue;

            struct SplitRef { int rootKey; std::string id; };
            std::vector<SplitRef> found;
            const auto nPos = wId.rfind("_n");
            if (wId.rfind("w_w", 0) == 0 && nPos != std::string::npos)
            {
                const std::string prefix = wId.substr(0, nPos + 2);
                const int wc = bankIndex_.getWaveDescriptorCount();
                for (int wi = 0; wi < wc; ++wi)
                {
                    const auto* wd = bankIndex_.getWaveDescriptor(wi);
                    if (wd && wd->id.rfind(prefix, 0) == 0)
                        found.push_back({ wd->rootKey, wd->id });
                }
                std::sort(found.begin(), found.end(), [](const SplitRef& a, const SplitRef& b) { return a.rootKey < b.rootKey; });
            }
            if (found.empty())
            {
                const auto* wd = bankIndex_.findWaveDescriptor(wId);
                found.push_back({ wd ? wd->rootKey : 60, wId });
            }

            const int count = std::min<int>(static_cast<int>(found.size()), kMaxSplits);
            int built = 0;
            for (int s = 0; s < count && nextSlot < melodicHandles_.size(); ++s)
            {
                const auto h = bankIndex_.acquireWaveOnDemand(found[static_cast<std::size_t>(s)].id, wavePool_);
                if (h == abd::rompler::kInvalidWaveHandle) continue;
                const int low = (built == 0) ? 0 : ((found[static_cast<std::size_t>(s - 1)].rootKey + found[static_cast<std::size_t>(s)].rootKey) / 2 + 1);
                const int high = (s == count - 1) ? 127 : ((found[static_cast<std::size_t>(s)].rootKey + found[static_cast<std::size_t>(s + 1)].rootKey) / 2);
                melodicHandles_[nextSlot] = h;
                dst.splits[static_cast<std::size_t>(built)] = {
                    static_cast<std::uint8_t>(std::clamp(low, 0, 127)),
                    static_cast<std::uint8_t>(std::clamp(high, 0, 127)),
                    static_cast<std::uint8_t>(std::clamp(found[static_cast<std::size_t>(s)].rootKey, 0, 127)),
                    nextSlot
                };
                ++nextSlot;
                ++built;
            }
            if (built > 0)
            {
                int displayWaveIdx = 0;
                if (wId.rfind("w_w", 0) == 0 && nPos != std::string::npos && nPos > 3)
                    displayWaveIdx = std::clamp(std::atoi(wId.substr(3, nPos - 3).c_str()), 0, 140);
                dst.enabled = true;
                dst.splitCount = static_cast<std::uint8_t>(built);
                dst.waveIndex = static_cast<std::uint16_t>(displayWaveIdx);
                dst.level = t->partials[pIdx].level > 0.0f ? t->partials[pIdx].level : ((pIdx == 0) ? 0.85f : 0.65f);
                dst.coarseSt = t->partials[pIdx].coarseSemitones;
                dst.fineCents = t->partials[pIdx].fineCents;
                dst.pan = t->partials[pIdx].pan;
            }
        }
        return true;
    }
    catch (...)
    {
        return false;
    }
}

bool Mc303SoundEngine::loadBankDrumKitPreset(int kitIdx, int presetIndex) noexcept
{
    try
    {
        const auto* kit = bankIndex_.getDrumKit(kitIdx);
        if (!kit) return false;
        currentPresetIndex_ = presetIndex;
        vaFallbackActive_ = false;
        state_ = Mc303PatchState {};
        state_.drumMode = true;
        releaseAllWaveHandles();
        populateFallbackDrumPads(state_, false);
        for (int n = 0; n < 128; ++n)
        {
            const auto& slot = kit->slots[static_cast<std::size_t>(n)];
            if (slot.waveId.empty()) continue;
            const auto h = bankIndex_.acquireWaveOnDemand(slot.waveId, wavePool_);
            if (h == abd::rompler::kInvalidWaveHandle) continue;
            drumHandles_[static_cast<std::size_t>(n)] = h;
            auto& pad = state_.drumPads[static_cast<std::size_t>(n)];
            pad.waveIndex = static_cast<std::uint16_t>(n);
            pad.rootKey = static_cast<std::uint8_t>(n);
            pad.level = slot.level;
            pad.pan = slot.pan;
            pad.muteGroup = slot.muteGroup;
            pad.cutoffHz = slot.cutoffHzOverride;
        }
        return true;
    }
    catch (...)
    {
        return false;
    }
}

} // namespace abd::synth::mc303