#pragma once

#include "RtAllocationGuard.h"

#include <algorithm>
#include <chrono>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <numeric>
#include <string>
#include <string_view>
#include <vector>

namespace abd::testing
{

struct BenchmarkConfig
{
    double sampleRate { 48000.0 };
    int blockSize { 512 };
    int warmupBlocks { 200 };
    int measuredBlocks { 3000 };
};

struct BenchmarkResult
{
    std::string name;
    double p50Us { 0.0 };
    double p95Us { 0.0 };
    double p99Us { 0.0 };
    double p999Us { 0.0 };
    double maxUs { 0.0 };
    double meanUs { 0.0 };
    double blockBudgetUs { 0.0 };
    std::uint64_t allocs { 0 };
    std::uint64_t allocBytes { 0 };
    std::uint64_t overruns { 0 };
};

/**
 * @brief Executes warmup + measured blocks while auditing heap allocations and latency percentiles.
 *
 * Pre-allocates the timing buffer before engaging RtAllocationGuard so stats tracking
 * never contaminates the measured audio allocation counts.
 */
template <typename ProcessFn>
BenchmarkResult runProcessBlockBenchmark(std::string_view name, const BenchmarkConfig& cfg, ProcessFn&& fn)
{
    const double sr = cfg.sampleRate > 0.0 ? cfg.sampleRate : 48000.0;
    const int bs = std::max(1, cfg.blockSize);
    const int warmup = std::max(0, cfg.warmupBlocks);
    const int measured = std::max(1, cfg.measuredBlocks);

    BenchmarkResult result;
    result.blockBudgetUs = (static_cast<double>(bs) / sr) * 1.0e6;

    std::vector<double> samplesUs(static_cast<std::size_t>(measured), 0.0);

    for (int i = 0; i < warmup; ++i)
        fn();

    std::uint64_t overrunCount = 0;
    RtAllocationGuard guard;

    for (int i = 0; i < measured; ++i)
    {
        const auto t0 = std::chrono::steady_clock::now();
        fn();
        const auto t1 = std::chrono::steady_clock::now();
        const double us = std::chrono::duration<double, std::micro>(t1 - t0).count();
        samplesUs[static_cast<std::size_t>(i)] = us;
        if (us > result.blockBudgetUs)
            ++overrunCount;
    }

    result.allocs = guard.allocCount();
    result.allocBytes = guard.allocBytes();
    result.overruns = overrunCount;
    result.name.assign(name);

    std::sort(samplesUs.begin(), samplesUs.end());
    const std::size_t n = samplesUs.size();
    const auto percentile = [&samplesUs, n](double q) noexcept -> double
    {
        const std::size_t idx = std::min(n - 1, static_cast<std::size_t>(std::floor(q * static_cast<double>(n - 1))));
        return samplesUs[idx];
    };

    const double sum = std::accumulate(samplesUs.begin(), samplesUs.end(), 0.0);
    result.p50Us = percentile(0.50);
    result.p95Us = percentile(0.95);
    result.p99Us = percentile(0.99);
    result.p999Us = percentile(0.999);
    result.maxUs = samplesUs.back();
    result.meanUs = sum / static_cast<double>(n);
    return result;
}

inline void printBenchmarkResult(const BenchmarkResult& r, std::FILE* out = stdout)
{
    if (out == nullptr)
        return;
    std::fprintf(
        out,
        "RESULT %s p50_us=%.3f p95_us=%.3f p99_us=%.3f p999_us=%.3f max_us=%.3f mean_us=%.3f allocs=%llu allocBytes=%llu overruns=%llu\n",
        r.name.c_str(),
        r.p50Us,
        r.p95Us,
        r.p99Us,
        r.p999Us,
        r.maxUs,
        r.meanUs,
        static_cast<unsigned long long>(r.allocs),
        static_cast<unsigned long long>(r.allocBytes),
        static_cast<unsigned long long>(r.overruns));
}

} // namespace abd::testing
