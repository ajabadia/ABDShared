#include "PolymorphicFxChassis.h"

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstring>
#include <string>
#include <utility>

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
    if (!anyActive)
    {
        // Sin bahias vivas no se recorre el ruteo, pero el limitador se aplica
        // igual que en Multibus si esta activo (passthrough si esta apagado).
        if (limiter_.isEnabled()) limiter_.process(dryL, dryR, numSamples);
        return;
    }

    std::array<float, kMaxChunk> xL {}, xR {}, sL {}, sR {}, cL {}, cR {}, bL {}, bR {}, tL {}, tR {};
    const auto live = [this](int s) noexcept {
        return s >= 0 && s < slotCount_ && isSlotActive(s) && !states_[static_cast<std::size_t>(s)].bypassed;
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
        switch (topo)
        {
        case 0: { // Parallel: 8 ramas independientes sobre la entrada.
            const int rg[8][2] = { { 0, 0 }, { 1, 1 }, { 2, 2 }, { 3, 3 }, { 4, 4 }, { 5, 5 }, { 6, 6 }, { 7, 7 } };
            parRanges(rg, 8, xL.data(), xR.data(), dstL, dstR, n);
            break;
        }
        case 1: { // Cascade: parejas en paralelo encadenadas.
            float* pL = sL.data();
            float* pR = sR.data();
            float* qL = cL.data();
            float* qR = cR.data();
            const int front[2][2] = { { 0, 0 }, { 1, 1 } };
            parRanges(front, 2, xL.data(), xR.data(), pL, pR, n);
            for (int pair = 2; pair < 8; pair += 2)
            {
                const int rg[2][2] = { { pair, pair }, { pair + 1, pair + 1 } };
                parRanges(rg, 2, pL, pR, qL, qR, n);
                std::swap(pL, qL);
                std::swap(pR, qR);
            }
            copyBuf(dstL, dstR, pL, pR, n);
            break;
        }
        case 2: { // Hybrid: primera mitad en paralelo y segunda en serie.
            const int front[4][2] = { { 0, 0 }, { 1, 1 }, { 2, 2 }, { 3, 3 } };
            parRanges(front, 4, xL.data(), xR.data(), sL.data(), sR.data(), n);
            runRange(4, 7, sL.data(), sR.data(), dstL, dstR, n);
            break;
        }
        case 3: // Serial: cadena de las 8 bahias.
        default:
            runRange(0, 7, xL.data(), xR.data(), dstL, dstR, n);
            break;
        case 4: { // ParallelPairs: 4 cadenas de dos bahias en paralelo.
            const int rg[4][2] = { { 0, 1 }, { 2, 3 }, { 4, 5 }, { 6, 7 } };
            parRanges(rg, 4, xL.data(), xR.data(), dstL, dstR, n);
            break;
        }
        }
    }
    if (limiter_.isEnabled())
        limiter_.process(dryL, dryR, numSamples);
}

void PolymorphicFxChassis::processMultiBus(const float* inL, const float* inR,
                                           const float* const sendIn[4],
                                           float* const retL[4], float* const retR[4],
                                           float* outL, float* outR,
                                           const MultiBusParams& p, int numSamples) noexcept
{
    if (!inL || !inR || !outL || !outR || numSamples <= 0 || !dsp_) return;

    std::array<float, kMaxChunk> xL {}, xR {}, aL {}, aR {};
    for (int offset = 0; offset < numSamples; offset += kMaxChunk)
    {
        const int n = std::min(kMaxChunk, numSamples - offset);
        std::memcpy(xL.data(), inL + offset, sizeof(float) * static_cast<std::size_t>(n));
        std::memcpy(xR.data(), inR + offset, sizeof(float) * static_cast<std::size_t>(n));
        for (int i = 0; i < n; ++i)
        {
            const auto u = static_cast<std::size_t>(i);
            outL[offset + i] = p.dry * xL[u];
            outR[offset + i] = p.dry * xR[u];
        }
        for (int b = 0; b < 4; ++b)
        {
            const auto sb = static_cast<std::size_t>(b);
            float* rl = retL ? retL[b] : nullptr;
            float* rr = retR ? retR[b] : nullptr;
            const bool live = isSlotActive(b) && !states_[sb].bypassed;
            if (!live)
            {
                if (rl && rr)
                    for (int i = 0; i < n; ++i) { rl[offset + i] = 0.0f; rr[offset + i] = 0.0f; }
                continue;
            }
            const float* send = sendIn ? sendIn[b] : nullptr;
            const float sendGain = p.send[sb];
            for (int i = 0; i < n; ++i)
            {
                const auto u = static_cast<std::size_t>(i);
                const float v = send ? send[offset + i] * sendGain : 0.0f;
                aL[u] = v;
                aR[u] = v;
            }
            processSlot(b, aL.data(), aR.data(), aL.data(), aR.data(), n, false);
            const float retGain = p.ret[sb];
            for (int i = 0; i < n; ++i)
            {
                const auto u = static_cast<std::size_t>(i);
                const float l = aL[u] * retGain;
                const float r = aR[u] * retGain;
                if (rl && rr) { rl[offset + i] = l; rr[offset + i] = r; }
                outL[offset + i] += l;
                outR[offset + i] += r;
            }
        }
    }
    if (limiter_.isEnabled())
        limiter_.process(outL, outR, numSamples);
}

} // namespace abd::dsp
