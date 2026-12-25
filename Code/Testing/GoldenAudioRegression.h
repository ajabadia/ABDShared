#pragma once
// GoldenAudioRegression.h — Deterministic headless musical phrase render + spectral/RMS/envelope verification.

#include "PluginWrapper/IPluginEngine.h"
#include "PluginWrapper/PluginBridgeJson.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstdio>
#include <string>
#include <string_view>
#include <vector>

namespace abd::testing
{

struct GoldenAudioMetrics
{
    double rmsL { 0.0 };
    double rmsR { 0.0 };
    double peakL { 0.0 };
    double peakR { 0.0 };
    double dcL { 0.0 };
    double dcR { 0.0 };
    double lowBandRms { 0.0 };
    double midBandRms { 0.0 };
    double highBandRms { 0.0 };
    double zeroCrossRate { 0.0 };
    std::uint64_t nanInfCount { 0 };
    std::array<float, 32> envelopeBins {};
};

struct GoldenCompareTolerance
{
    double maxRmsDiffDb { 0.35 };
    double maxBandDiffDb { 0.60 };
    double maxDcAbs { 0.02 };
};

[[nodiscard]] inline GoldenAudioMetrics renderStandardGoldenPhrase(
    abd::plugin::IPluginEngine& engine,
    double sampleRate = 48000.0,
    int blockSize = 64)
{
    const int bs = std::max(16, blockSize);
    constexpr int kTotalBlocks = 1125; // ~1.5 s at 48 kHz / 64
    engine.prepare(sampleRate, bs);
    engine.reset();
    (void)engine.loadFactoryPreset(0);

    std::vector<float> outL(static_cast<std::size_t>(bs), 0.0f);
    std::vector<float> outR(static_cast<std::size_t>(bs), 0.0f);
    GoldenAudioMetrics m {};

    const double lpLowCoeff = 1.0 - std::exp(-2.0 * 3.14159265358979323846 * 300.0 / sampleRate);
    const double lpMidCoeff = 1.0 - std::exp(-2.0 * 3.14159265358979323846 * 3000.0 / sampleRate);
    double lpLow = 0.0, lpMid = 0.0;
    double sumL = 0.0, sumR = 0.0, sumSqL = 0.0, sumSqR = 0.0;
    double sumLowSq = 0.0, sumMidSq = 0.0, sumHighSq = 0.0;
    std::uint64_t zcCount = 0;
    float prevL = 0.0f;

    std::array<double, 32> binSq {};
    std::array<std::size_t, 32> binCounts {};
    const std::size_t totalSamples = static_cast<std::size_t>(kTotalBlocks) * static_cast<std::size_t>(bs);
    std::size_t sampleCursor = 0;

    for (int blk = 0; blk < kTotalBlocks; ++blk)
    {
        if (blk == 0)
        {
            engine.noteOn(60, 0.90f);
            engine.noteOn(64, 0.80f);
            engine.noteOn(67, 0.85f);
        }
        else if (blk == 300)
        {
            engine.noteOn(72, 0.95f);
        }
        else if (blk == 650)
        {
            engine.noteOff(60);
            engine.noteOff(64);
            engine.noteOff(67);
            engine.noteOff(72);
        }

        std::fill(outL.begin(), outL.end(), 0.0f);
        std::fill(outR.begin(), outR.end(), 0.0f);
        (void)engine.renderBlock(outL.data(), outR.data(), bs);

        for (int i = 0; i < bs; ++i)
        {
            const float l = outL[static_cast<std::size_t>(i)];
            const float r = outR[static_cast<std::size_t>(i)];
            if (!std::isfinite(l) || !std::isfinite(r)) { ++m.nanInfCount; ++sampleCursor; continue; }

            const double dl = static_cast<double>(l);
            const double dr = static_cast<double>(r);
            sumL += dl; sumR += dr;
            sumSqL += dl * dl; sumSqR += dr * dr;
            m.peakL = (std::max)(m.peakL, std::abs(dl));
            m.peakR = (std::max)(m.peakR, std::abs(dr));
            if ((l >= 0.0f && prevL < 0.0f) || (l < 0.0f && prevL >= 0.0f)) ++zcCount;
            prevL = l;

            const double mono = 0.5 * (dl + dr);
            lpLow += lpLowCoeff * (mono - lpLow);
            lpMid += lpMidCoeff * (mono - lpMid);
            const double low = lpLow;
            const double mid = lpMid - lpLow;
            const double high = mono - lpMid;
            sumLowSq += low * low;
            sumMidSq += mid * mid;
            sumHighSq += high * high;

            const std::size_t bin = std::min<std::size_t>(31u, (sampleCursor * 32u) / totalSamples);
            binSq[bin] += mono * mono;
            ++binCounts[bin];
            ++sampleCursor;
        }
    }

    const double n = static_cast<double>(std::max<std::size_t>(1u, totalSamples));
    m.rmsL = std::sqrt(sumSqL / n);
    m.rmsR = std::sqrt(sumSqR / n);
    m.dcL = sumL / n;
    m.dcR = sumR / n;
    m.lowBandRms = std::sqrt(sumLowSq / n);
    m.midBandRms = std::sqrt(sumMidSq / n);
    m.highBandRms = std::sqrt(sumHighSq / n);
    m.zeroCrossRate = static_cast<double>(zcCount) / n;
    for (std::size_t b = 0; b < 32u; ++b)
    {
        const double cnt = static_cast<double>(std::max<std::size_t>(1u, binCounts[b]));
        m.envelopeBins[b] = static_cast<float>(std::sqrt(binSq[b] / cnt));
    }
    return m;
}

[[nodiscard]] inline std::string serializeGoldenMetricsJson(std::string_view engineId, const GoldenAudioMetrics& m)
{
    char buf[1024];
    std::snprintf(
        buf, sizeof(buf),
        "{\n  \"schemaVersion\": 1,\n  \"engineId\": \"%s\",\n"
        "  \"rmsL\": %.8f,\n  \"rmsR\": %.8f,\n  \"peakL\": %.8f,\n  \"peakR\": %.8f,\n"
        "  \"dcL\": %.8f,\n  \"dcR\": %.8f,\n  \"lowBandRms\": %.8f,\n  \"midBandRms\": %.8f,\n"
        "  \"highBandRms\": %.8f,\n  \"zeroCrossRate\": %.8f,\n  \"nanInfCount\": %llu\n}\n",
        abd::plugin::jsonEscape(engineId).c_str(),
        m.rmsL, m.rmsR, m.peakL, m.peakR, m.dcL, m.dcR,
        m.lowBandRms, m.midBandRms, m.highBandRms, m.zeroCrossRate,
        static_cast<unsigned long long>(m.nanInfCount));
    return std::string(buf);
}

[[nodiscard]] inline bool parseGoldenMetricsJson(std::string_view jsonText, GoldenAudioMetrics& out)
{
    abd::synth::json::JsonValue root;
    if (!abd::synth::json::parseJson(jsonText, root) || !root.isObject()) return false;
    auto readD = [&](const char* k, double& dst) -> bool {
        const auto* v = root.find(k);
        if (!v || !v->isNumber()) return false;
        dst = v->numVal;
        return std::isfinite(dst);
    };
    return readD("rmsL", out.rmsL) && readD("rmsR", out.rmsR)
        && readD("peakL", out.peakL) && readD("peakR", out.peakR)
        && readD("dcL", out.dcL) && readD("dcR", out.dcR)
        && readD("lowBandRms", out.lowBandRms) && readD("midBandRms", out.midBandRms)
        && readD("highBandRms", out.highBandRms) && readD("zeroCrossRate", out.zeroCrossRate);
}

[[nodiscard]] inline bool verifyGoldenMetrics(
    const GoldenAudioMetrics& actual,
    const GoldenAudioMetrics& expected,
    const GoldenCompareTolerance& tol,
    std::string& outFailureReason)
{
    if (actual.nanInfCount > 0u) { outFailureReason = "Non-finite samples detected"; return false; }
    if (actual.rmsL <= 1.0e-5 && actual.rmsR <= 1.0e-5) { outFailureReason = "Golden audio output is silent"; return false; }
    if (std::abs(actual.dcL) > tol.maxDcAbs || std::abs(actual.dcR) > tol.maxDcAbs) { outFailureReason = "Excessive DC offset"; return false; }

    auto diffDb = [](double a, double b) noexcept -> double {
        return std::abs(20.0 * std::log10((a + 1.0e-7) / (b + 1.0e-7)));
    };
    if (diffDb(actual.rmsL, expected.rmsL) > tol.maxRmsDiffDb || diffDb(actual.rmsR, expected.rmsR) > tol.maxRmsDiffDb)
    {
        outFailureReason = "RMS drift exceeds tolerance";
        return false;
    }
    if (diffDb(actual.lowBandRms, expected.lowBandRms) > tol.maxBandDiffDb
        || diffDb(actual.midBandRms, expected.midBandRms) > tol.maxBandDiffDb
        || diffDb(actual.highBandRms, expected.highBandRms) > tol.maxBandDiffDb)
    {
        outFailureReason = "Spectral band RMS drift exceeds tolerance";
        return false;
    }
    return true;
}

} // namespace abd::testing
