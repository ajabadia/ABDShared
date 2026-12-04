/**
 * ABDShared — Code/SynthEngines/Tests/MinMgIdleBench.cpp
 * Benchmark del coste por bloque en reposo de MinMg (core y motor completo).
 * Medir: bloques en reposo tras soltar la nota, frente a bloques con nota sostenida.
 * No es un test: no se registra con add_test.
 */

#include "MinMgCore.h"
#include "MinMgSoundEngine.h"

#include <chrono>
#include <cstdio>
#include <vector>

namespace
{
constexpr int kBlock = 256;
constexpr int kIdleBlocks = 200000;
constexpr int kActiveBlocks = 20000;

using Clock = std::chrono::steady_clock;

template <typename RenderFn>
double usPerBlock(RenderFn&& render, int blocks, volatile float& sink)
{
    const auto t0 = Clock::now();
    for (int i = 0; i < blocks; ++i) render();
    const auto t1 = Clock::now();
    sink += 1.0f;
    return std::chrono::duration<double, std::micro>(t1 - t0).count() / static_cast<double>(blocks);
}

bool driveToIdle(auto& core, std::vector<float>& l, std::vector<float>& r)
{
    core.noteOn(60, 0.9f, 0.0f);
    for (int i = 0; i < 8; ++i) (void)core.render(l.data(), r.data(), kBlock);
    core.noteOff(60);
    for (int i = 0; i < 4096; ++i)
        if (!core.render(l.data(), r.data(), kBlock)) return true;
    return false;
}

void report(const char* label, double usPerBlockValue)
{
    const double nsPerSample = usPerBlockValue * 1000.0 / static_cast<double>(kBlock);
    std::printf("%s us_per_block=%.4f ns_per_sample=%.3f\n", label, usPerBlockValue, nsPerSample);
}
} // namespace

int main()
{
    std::vector<float> l(kBlock, 0.0f);
    std::vector<float> r(kBlock, 0.0f);
    volatile float sink = 0.0f;

    abd::minmg::MinMgCore core;
    core.prepare(48000.0, kBlock);
    core.setPatch({});
    if (!driveToIdle(core, l, r)) { std::printf("core never reached idle\n"); return 1; }

    report("core_idle", usPerBlock([&] { (void)core.render(l.data(), r.data(), kBlock); }, kIdleBlocks, sink));

    core.noteOn(60, 0.9f, 0.0f);
    for (int i = 0; i < 8; ++i) (void)core.render(l.data(), r.data(), kBlock);
    report("core_active", usPerBlock([&] { (void)core.render(l.data(), r.data(), kBlock); }, kActiveBlocks, sink));

    abd::engines::MinMgSoundEngine engine;
    engine.prepare(48000.0, kBlock);
    engine.noteOn(60, 0.9f, 0.0f);
    for (int i = 0; i < 8; ++i) (void)engine.renderBlock(l.data(), r.data(), kBlock);
    engine.noteOff(60);
    bool idle = false;
    for (int i = 0; i < 4096 && !idle; ++i) idle = !engine.renderBlock(l.data(), r.data(), kBlock);
    if (!idle) { std::printf("engine never reached idle\n"); return 1; }

    report("engine_idle", usPerBlock([&] { (void)engine.renderBlock(l.data(), r.data(), kBlock); }, kIdleBlocks, sink));
    engine.noteOn(60, 0.9f, 0.0f);
    (void)engine.renderBlock(l.data(), r.data(), kBlock);
    report("engine_active", usPerBlock([&] { (void)engine.renderBlock(l.data(), r.data(), kBlock); }, kActiveBlocks, sink));

    std::printf("idle_blocks=%d active_blocks=%d block=%d\n", kIdleBlocks, kActiveBlocks, kBlock);
    return sink > 0.0f ? 0 : 1;
}
