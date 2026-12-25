#pragma once
// StandaloneSynthTelemetry.h — Lock-free RT audio sanitizer, probe mixer, scope ring and fast std::to_chars JSON telemetry.
// Zero JUCE, zero heap allocations on the audio thread.

#include "DiagnosticProbe/DiagnosticSignalProbe.h"
#include "PluginWrapper/PluginBridgeJson.h"

#include <algorithm>
#include <array>
#include <atomic>
#include <charconv>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <string>

namespace abd::plugin
{

template <std::size_t ScopeSize = 128>
class StandaloneSynthTelemetry
{
public:
    static constexpr std::size_t kScopeSize = ScopeSize;

    void reset() noexcept
    {
        for (auto& s : scopeRing_) s.store(0.0f, std::memory_order_relaxed);
        scopeWritePos_.store(0u, std::memory_order_release);
        activeVoices_.store(0, std::memory_order_relaxed);
        peakL_.store(0.0f, std::memory_order_relaxed);
        peakR_.store(0.0f, std::memory_order_relaxed);
    }

    [[nodiscard]] bool processOutputAndCapture(
        float* outL,
        float* outR,
        int numSamples,
        abd::synth::DiagnosticSignalProbe& probe,
        int activeVoices,
        bool engineActive) noexcept
    {
        if (!outL || !outR || numSamples <= 0) return false;
        if (probe.isEnabled())
        {
            for (int i = 0; i < numSamples; ++i)
            {
                const float s = probe.nextSample();
                outL[i] += s;
                outR[i] += s;
            }
        }

        std::uint32_t wp = scopeWritePos_.load(std::memory_order_relaxed);
        float pL = 0.0f;
        float pR = 0.0f;
        for (int i = 0; i < numSamples; ++i)
        {
            float l = (std::isfinite(outL[i]) && std::abs(outL[i]) <= 16.0f) ? outL[i] : 0.0f;
            float r = (std::isfinite(outR[i]) && std::abs(outR[i]) <= 16.0f) ? outR[i] : 0.0f;
            if (std::abs(l) < 1.0e-30f) l = 0.0f;
            if (std::abs(r) < 1.0e-30f) r = 0.0f;
            outL[i] = l;
            outR[i] = r;
            scopeRing_[wp % kScopeSize].store(0.5f * (l + r), std::memory_order_relaxed);
            ++wp;
            pL = std::max(pL, std::abs(l));
            pR = std::max(pR, std::abs(r));
        }

        scopeWritePos_.store(wp, std::memory_order_release);
        activeVoices_.store(activeVoices, std::memory_order_relaxed);
        peakL_.store(pL, std::memory_order_relaxed);
        peakR_.store(pR, std::memory_order_relaxed);
        return engineActive || probe.isEnabled() || pL > 1.0e-6f || pR > 1.0e-6f;
    }

    void clearOnBypass(float* outL, float* outR, int numSamples) noexcept
    {
        if (outL && numSamples > 0)
            std::memset(outL, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        if (outR && outR != outL && numSamples > 0)
            std::memset(outR, 0, static_cast<std::size_t>(numSamples) * sizeof(float));
        peakL_.store(0.0f, std::memory_order_relaxed);
        peakR_.store(0.0f, std::memory_order_relaxed);
        activeVoices_.store(0, std::memory_order_relaxed);
    }

    [[nodiscard]] bool isSilentIdle() const noexcept
    {
        return activeVoices_.load(std::memory_order_relaxed) == 0
            && peakL_.load(std::memory_order_relaxed) <= 1.0e-6f
            && peakR_.load(std::memory_order_relaxed) <= 1.0e-6f;
    }

    [[nodiscard]] std::string buildTelemetryJson(bool bankMounted, std::size_t waveCount, const char* presetName, int presetIndex = -1) const
    {
        std::array<float, kScopeSize> scope {};
        const std::uint32_t wp = scopeWritePos_.load(std::memory_order_acquire);
        for (std::size_t i = 0; i < kScopeSize; ++i)
        {
            const float s = scopeRing_[(wp + i) % kScopeSize].load(std::memory_order_relaxed);
            scope[i] = std::isfinite(s) ? s : 0.0f;
        }
        std::string out;
        out.reserve(1088);
        auto appendFloat = [&](float v) {
            char buf[32];
            const float safe = std::isfinite(v) ? v : 0.0f;
            const auto [ptr, ec] = std::to_chars(buf, buf + sizeof(buf), safe, std::chars_format::general, 5);
            if (ec == std::errc {}) out.append(buf, ptr);
            else out.push_back('0');
        };
        auto appendInt = [&](long long v) {
            char buf[32];
            const auto [ptr, ec] = std::to_chars(buf, buf + sizeof(buf), v);
            if (ec == std::errc {}) out.append(buf, ptr);
            else out.push_back('0');
        };

        out += "{\"peakL\":";
        appendFloat(peakL_.load(std::memory_order_relaxed));
        out += ",\"peakR\":";
        appendFloat(peakR_.load(std::memory_order_relaxed));
        out += ",\"activeVoices\":";
        appendInt(activeVoices_.load(std::memory_order_relaxed));
        if (presetIndex >= 0) { out += ",\"presetIndex\":"; appendInt(presetIndex); }
        out += ",\"bankMounted\":";
        out += (bankMounted ? "true" : "false");
        out += ",\"waveCount\":";
        appendInt(static_cast<long long>(waveCount));
        out += ",\"presetName\":\"";
        out += jsonEscape(presetName ? presetName : "");
        out += "\",\"scope\":[";
        for (std::size_t i = 0; i < kScopeSize; ++i)
        {
            if (i > 0) out.push_back(',');
            appendFloat(scope[i]);
        }
        out += "]}";
        return out;
    }

private:
    std::array<std::atomic<float>, kScopeSize> scopeRing_ {};
    std::atomic<std::uint32_t> scopeWritePos_ { 0u };
    std::atomic<int> activeVoices_ { 0 };
    std::atomic<float> peakL_ { 0.0f };
    std::atomic<float> peakR_ { 0.0f };
};

} // namespace abd::plugin
