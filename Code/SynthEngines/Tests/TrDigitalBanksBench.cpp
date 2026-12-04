/**
 * ABDShared — Code/SynthEngines/Tests/TrDigitalBanksBench.cpp
 * Benchmark de arranque y memoria del banco PCM de TrDigital.
 * Crea 64 motores completos (constructor + prepare) y reporta tiempo y memoria
 * privada del proceso antes/despues, para comparar el coste por instancia.
 * No es un test: no se registra con add_test.
 */

#include "TrDigitalSoundEngine.h"

#include <chrono>
#include <cstdio>
#include <cstddef>
#include <memory>
#include <vector>

#ifdef _WIN32
#include <windows.h>
#include <psapi.h>
#pragma comment(lib, "psapi.lib")
#elif defined(__linux__)
#include <fstream>
#endif

namespace
{
std::size_t privateBytes() noexcept
{
#ifdef _WIN32
    PROCESS_MEMORY_COUNTERS_EX counters {};
    if (GetProcessMemoryInfo(GetCurrentProcess(),
            reinterpret_cast<PROCESS_MEMORY_COUNTERS*>(&counters), sizeof(counters)))
        return static_cast<std::size_t>(counters.PrivateUsage);
#elif defined(__linux__)
    std::ifstream statm("/proc/self/statm");
    long totalPages = 0;
    long residentPages = 0;
    if (statm >> totalPages >> residentPages)
        return static_cast<std::size_t>(residentPages) * 4096u;
#else
    (void)0;
#endif
    return 0;
}

int run(int instances, double sampleRate, int blockSize)
{
    using Clock = std::chrono::steady_clock;
    std::vector<std::unique_ptr<abd::engines::TrDigitalSoundEngine>> engines;
    engines.reserve(static_cast<std::size_t>(instances));

    const std::size_t before = privateBytes();
    const auto t0 = Clock::now();
    for (int i = 0; i < instances; ++i)
    {
        auto engine = std::make_unique<abd::engines::TrDigitalSoundEngine>();
        engine->prepare(sampleRate, blockSize);
        engines.push_back(std::move(engine));
    }
    const auto t1 = Clock::now();
    const std::size_t after = privateBytes();

    const double ms = std::chrono::duration<double, std::milli>(t1 - t0).count();
    const long long deltaBytes = static_cast<long long>(after) - static_cast<long long>(before);
    const double perInstanceKiB = instances > 0
        ? static_cast<double>(deltaBytes) / 1024.0 / static_cast<double>(instances) : 0.0;

    std::printf("instances=%d sampleRate=%.0f blockSize=%d engine_bytes=%zu "
                "startup_ms=%.2f per_instance_ms=%.3f "
                "private_delta_mib=%.2f per_instance_kib=%.1f\n",
                instances, sampleRate, blockSize, sizeof(abd::engines::TrDigitalSoundEngine),
                ms, ms / static_cast<double>(instances),
                static_cast<double>(deltaBytes) / (1024.0 * 1024.0), perInstanceKiB);

    // Mantiene vivas las instancias hasta medir: el compilador no puede recortarlas.
    volatile int live = 0;
    for (const auto& engine : engines) live += engine->getFactoryPresetCount();
    return live > 0 ? 0 : 1;
}
} // namespace

int main()
{
    // Calentamiento: inicializa el runtime y el primer banco antes de medir.
    (void)run(1, 48000.0, 256);
    const int rc441 = run(64, 44100.0, 256);
    const int rc48 = run(64, 48000.0, 256);
    const int rc96 = run(64, 96000.0, 256);
    return rc441 | rc48 | rc96;
}
