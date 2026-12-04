#include "TrDigitalPcmBanks.h"
#include "TrDrumsRomSampleLoader.h"

#include <algorithm>
#include <cmath>
#include <mutex>
#include <utility>
#include <vector>

namespace abd::trdrums
{
namespace
{
/** Frecuencias de muestreo simultaneas que se conservan en cache (44.1/48/96 kHz). */
constexpr std::size_t kMaxCachedSampleRates = 3;

struct SharedBankCache
{
    std::mutex mutex;
    std::vector<std::pair<int, std::shared_ptr<const TrDigitalPcmBanks::PcmTable>>> banks;
};

SharedBankCache& sharedBankCache()
{
    static SharedBankCache cache;
    return cache;
}

std::shared_ptr<const TrDigitalPcmBanks::PcmTable> acquireBank(double sampleRate)
{
    const int key = static_cast<int>(std::lround(sampleRate));
    SharedBankCache& cache = sharedBankCache();
    const std::lock_guard<std::mutex> lock(cache.mutex);
    for (const auto& entry : cache.banks)
        if (entry.first == key) return entry.second;

    auto bank = std::make_shared<TrDigitalPcmBanks::PcmTable>();
    for (int m = 0; m < TrDigitalPcmBanks::kModelCount; ++m)
        for (int p = 0; p < TrDigitalPcmBanks::kPadCount; ++p)
            loadTrDrumsRomSample(m, p, (*bank)[m][p].data(), TrDigitalPcmBanks::kMaxFrames, sampleRate);

    if (cache.banks.size() >= kMaxCachedSampleRates) cache.banks.erase(cache.banks.begin());
    cache.banks.emplace_back(key, bank);
    return bank;
}
} // namespace

void TrDigitalPcmBanks::prepare(double sampleRate) noexcept
{
    const double sr = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    try
    {
        pcm_ = acquireBank(sr);
    }
    catch (...)
    {
        // Sin memoria para el banco: la instancia queda muda (trigger la ignora) en vez de abortar.
    }
    reset();
}

void TrDigitalPcmBanks::reset() noexcept
{
    for (auto& v : voices_) v = {};
}

void TrDigitalPcmBanks::trigger(int model, int pad, float level, float rate, int muteGroup) noexcept
{
    if (!pcm_) return;
    const int m = std::clamp(model, 0, kModelCount - 1);
    const int p = std::clamp(pad, 0, kPadCount - 1);
    if (muteGroup > 0)
    {
        for (auto& v : voices_)
            if (v.active && v.group == muteGroup) v.active = false;
    }
    Voice* slot = &voices_[0];
    for (auto& v : voices_)
    {
        if (!v.active) { slot = &v; break; }
    }
    slot->data = (*pcm_)[m][p].data();
    slot->pos = 0.0f;
    slot->step = std::clamp(rate, 0.25f, 4.0f);
    slot->gain = std::clamp(level, 0.0f, 2.0f);
    slot->group = muteGroup;
    slot->active = true;
}

bool TrDigitalPcmBanks::render(float* out, int numSamples) noexcept
{
    if (out == nullptr || numSamples <= 0) return false;
    std::fill_n(out, numSamples, 0.0f);
    for (auto& v : voices_)
    {
        if (!v.active || v.data == nullptr) continue;
        for (int i = 0; i < numSamples; ++i)
        {
            const auto idx = static_cast<int>(v.pos);
            if (idx >= kMaxFrames - 1) { v.active = false; break; }
            const float frac = v.pos - static_cast<float>(idx);
            out[i] += (v.data[idx] + (v.data[idx + 1] - v.data[idx]) * frac) * v.gain;
            v.pos += v.step;
            v.gain *= 0.9992f;
            if (v.gain <= kSilenceThreshold) { v.active = false; break; }
        }
    }
    bool produced = false;
    for (int i = 0; i < numSamples; ++i)
    {
        out[i] = std::clamp(out[i], -1.0f, 1.0f);
        produced = produced || (std::fabs(out[i]) > kSilenceThreshold);
    }
    return produced;
}

bool TrDigitalPcmBanks::isIdle() const noexcept
{
    for (const auto& v : voices_) if (v.active) return false;
    return true;
}

int TrDigitalPcmBanks::activeVoiceCount() const noexcept
{
    int n = 0;
    for (const auto& v : voices_) if (v.active) ++n;
    return n;
}

const float* TrDigitalPcmBanks::padData(int model, int pad) const noexcept
{
    if (!pcm_) return nullptr;
    return (*pcm_)[std::clamp(model, 0, kModelCount - 1)][std::clamp(pad, 0, kPadCount - 1)].data();
}
} // namespace abd::trdrums
