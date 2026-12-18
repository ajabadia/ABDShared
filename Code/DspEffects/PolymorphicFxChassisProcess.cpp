#include "PolymorphicFxChassis.h"

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstring>
#include <string>

namespace abd::dsp
{

void PolymorphicFxChassis::setSlotAlgorithm(int slotIdx, std::string_view algoId, int fxId, const char* customName) noexcept
{
    if (slotIdx < 0 || slotIdx >= slotCount_) return;
    if (algoId.empty() || algoId == "bypass" || algoId == "none")
    {
        removeSlotEngine(slotIdx);
        return;
    }
    PolymorphicFxEngine type = polymorphicEngineFromAlgoId(algoId, fxId);
    if (type == PolymorphicFxEngine::Bypass && fxId > 0)
        type = normalizePolymorphicEngineType(fxId);
    if (type == PolymorphicFxEngine::Bypass)
        return;
    setSlotEngine(slotIdx, type, customName);
    auto& st = states_[static_cast<std::size_t>(slotIdx)];
    std::snprintf(st.algoId, sizeof(st.algoId), "%.*s", static_cast<int>(algoId.size()), algoId.data());
    st.bypassed = false;
}

void PolymorphicFxChassis::processBlock(float* outL, float* outR, int numSamples, double bpm) noexcept
{
    (void) bpm;
    processStereo(outL, outR, numSamples);
}

void PolymorphicFxChassis::processStereo(float* dryL, float* dryR, int numSamples) noexcept
{
    if (!dryL || !dryR || numSamples <= 0 || !dsp_) return;

    bool anyActive = false;
    for (int i = 0; i < slotCount_; ++i)
        if (isSlotActive(i) && !states_[static_cast<std::size_t>(i)].bypassed) { anyActive = true; break; }
    if (!anyActive) return;

    std::array<float, kMaxChunk> xL {}, xR {}, aL {}, aR {}, sL {}, sR {}, cL {}, cR {}, bL {}, bR {}, tL {}, tR {};
    const auto live = [this](int s) noexcept {
        return s >= 0 && s < slotCount_ && s < 4 && isSlotActive(s) && !states_[static_cast<std::size_t>(s)].bypassed;
    };
    const auto copyBuf = [](float* dL, float* dR, const float* pL, const float* pR, int n) noexcept {
        std::memcpy(dL, pL, sizeof(float) * static_cast<std::size_t>(n));
        std::memcpy(dR, pR, sizeof(float) * static_cast<std::size_t>(n));
    };
    const auto rangeLive = [&live](int first, int last) noexcept {
        for (int s = first; s <= last; ++s) if (live(s)) return true;
        return false;
    };
    const auto runRange = [&](int first, int last, const float* inL, const float* inR, float* oL, float* oR, int n) noexcept {
        copyBuf(oL, oR, inL, inR, n);
        for (int s = first; s <= last; ++s)
            if (live(s)) processSlot(s, oL, oR, oL, oR, n, false);
    };
    // Parallel combine: dry + average of branch wet deltas (live branches only).
    const auto parRanges = [&](const int (*ranges)[2], int count, const float* inL, const float* inR, float* oL, float* oR, int n) noexcept {
        for (int i = 0; i < n; ++i) { tL[static_cast<std::size_t>(i)] = 0.0f; tR[static_cast<std::size_t>(i)] = 0.0f; }
        int liveCount = 0;
        for (int r = 0; r < count; ++r)
        {
            const int f = ranges[r][0], l = ranges[r][1];
            if (!rangeLive(f, l)) continue;
            runRange(f, l, inL, inR, bL.data(), bR.data(), n);
            for (int i = 0; i < n; ++i)
            {
                const auto u = static_cast<std::size_t>(i);
                tL[u] += bL[u] - inL[u];
                tR[u] += bR[u] - inR[u];
            }
            ++liveCount;
        }
        if (liveCount == 0) { copyBuf(oL, oR, inL, inR, n); return; }
        const float inv = 1.0f / static_cast<float>(liveCount);
        for (int i = 0; i < n; ++i)
        {
            const auto u = static_cast<std::size_t>(i);
            oL[u] = inL[u] + tL[u] * inv;
            oR[u] = inR[u] + tR[u] * inv;
        }
    };

    const int topo = static_cast<int>(topology_);
    for (int offset = 0; offset < numSamples; offset += kMaxChunk)
    {
        const int n = std::min(kMaxChunk, numSamples - offset);
        float* dstL = dryL + offset;
        float* dstR = dryR + offset;
        copyBuf(xL.data(), xR.data(), dstL, dstR, n);
        if (topo == 9)
        {
            for (int i = 0; i < n; ++i)
            {
                const auto u = static_cast<std::size_t>(i);
                xL[u] += fbL_[u] * 0.35f;
                xR[u] += fbR_[u] * 0.35f;
            }
        }
        float* rL = aL.data();
        float* rR = aR.data();
        switch (topo)
        {
        case 0: case 9:
            runRange(0, 3, xL.data(), xR.data(), rL, rR, n);
            break;
        case 1: case 8: {
            const int rg[2][2] = { { 0, 0 }, { 1, 1 } };
            parRanges(rg, 2, xL.data(), xR.data(), sL.data(), sR.data(), n);
            runRange(2, 3, sL.data(), sR.data(), rL, rR, n);
            break;
        }
        case 2: case 3: {
            const int rg[4][2] = { { 0, 0 }, { 1, 1 }, { 2, 2 }, { 3, 3 } };
            parRanges(rg, 4, xL.data(), xR.data(), rL, rR, n);
            break;
        }
        case 4: {
            const int rg[2][2] = { { 0, 1 }, { 2, 3 } };
            parRanges(rg, 2, xL.data(), xR.data(), rL, rR, n);
            break;
        }
        case 5: {
            runRange(0, 0, xL.data(), xR.data(), sL.data(), sR.data(), n);
            const int rg[2][2] = { { 1, 1 }, { 2, 2 } };
            parRanges(rg, 2, sL.data(), sR.data(), cL.data(), cR.data(), n);
            runRange(3, 3, cL.data(), cR.data(), rL, rR, n);
            break;
        }
        case 6: {
            const int rg[2][2] = { { 0, 0 }, { 1, 1 } };
            parRanges(rg, 2, xL.data(), xR.data(), sL.data(), sR.data(), n);
            const int rg2[2][2] = { { 2, 2 }, { 3, 3 } };
            parRanges(rg2, 2, sL.data(), sR.data(), rL, rR, n);
            break;
        }
        case 7: {
            const int rg[2][2] = { { 0, 2 }, { 3, 3 } };
            parRanges(rg, 2, xL.data(), xR.data(), rL, rR, n);
            break;
        }
        default: {
            const int rg[2][2] = { { 0, 0 }, { 1, 1 } };
            parRanges(rg, 2, xL.data(), xR.data(), sL.data(), sR.data(), n);
            runRange(2, 3, sL.data(), sR.data(), rL, rR, n);
            break;
        }
        }
        for (int i = 0; i < n; ++i)
        {
            const auto u = static_cast<std::size_t>(i);
            dstL[u] = rL[u];
            dstR[u] = rR[u];
            if (topo == 9) { fbL_[u] = rL[u]; fbR_[u] = rR[u]; }
        }
    }
    if (limiter_.isEnabled())
        limiter_.process(dryL, dryR, numSamples);
}

} // namespace abd::dsp
