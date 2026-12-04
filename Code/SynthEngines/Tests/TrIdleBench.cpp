/**
 * ABDShared — Code/SynthEngines/Tests/TrIdleBench.cpp
 * Benchmark del coste por bloque en reposo de Tr808, Tr909 y TrDigital.
 * Cuatro medidas por motor, a 48 kHz y bloques de 256 muestras:
 *   <motor>_idle        una instancia en reposo: early-out, ningun DSP.
 *   <motor>_active      una instancia con una voz sonando, sostenida por retrigger.
 *   <motor>_mix16_bank  16 instancias, 1 sonando y 15 en reposo (caso de host real);
 *                       la medida es del banco completo, no de una instancia.
 *   <motor>_idle64_bank 64 instancias en reposo: el 0 % CPU de un host cargado,
 *                       medido en vez de extrapolado desde una sola instancia.
 * Reporta ns/muestra y el porcentaje de un nucleo a 48 kHz.
 * No es un test: no se registra con add_test.
 */

#include "Tr808SoundEngine.h"
#include "Tr909SoundEngine.h"
#include "TrDigitalSoundEngine.h"

#include <algorithm>
#include <chrono>
#include <cstdio>
#include <memory>
#include <vector>

namespace
{
constexpr int kBlock = 256;
constexpr double kSampleRate = 48000.0;
constexpr int kRepeats = 3;
constexpr int kWarmupBlocks = 256;
constexpr int kIdleBlocks = 500000;
constexpr int kActiveBlocks = 20000;
constexpr int kMixedEngines = 16;
constexpr int kMixedBlocks = 5000;
constexpr int kIdleBankEngines = 64;  // maxRecommendedInstances de los tres motores
constexpr int kIdleBankBlocks = 8000; // ~15 ms por pasada, como kIdleBlocks
constexpr int kStrikeNote = 36;       // bombo 808/909 y pad 0 de TrDigital

using Clock = std::chrono::steady_clock;

/**
 * Nanosegundos por muestra de una pasada. `render` puede cubrir varias
 * instancias por bloque (banco mixto): entonces el resultado es el coste
 * agregado por muestra de salida, no el de una instancia.
 */
template <typename RenderFn>
double nsPerSample(RenderFn&& render, int blocks)
{
    const auto t0 = Clock::now();
    for (int i = 0; i < blocks; ++i) render();
    const auto t1 = Clock::now();
    return std::chrono::duration<double, std::nano>(t1 - t0).count()
        / (static_cast<double>(blocks) * static_cast<double>(kBlock));
}

/**
 * Mejor de kRepeats pasadas: el minimo descarta picos de planificacion y de
 * frecuencia, que en estas medidas (~10 us por bloque) pesan mucho.
 */
template <typename RenderFn>
double bestNsPerSample(RenderFn&& render, int blocks)
{
    double best = 1.0e9;
    for (int r = 0; r < kRepeats; ++r) best = std::min(best, nsPerSample(render, blocks));
    return best;
}

/** Publica la medida y devuelve ns/muestra. */
double report(const char* label, double value)
{
    std::printf("%-22s ns_per_sample=%8.3f core=%6.3f%%\n",
                label, value, value * kSampleRate * 100.0 / 1.0e9);
    return value;
}

struct EngineCost
{
    const char* name { "" };
    double idleNsPerSample { 0.0 };
    double activeNsPerSample { 0.0 };
    double mixedBankNsPerSample { 0.0 };  // banco de kMixedEngines instancias
    double idle64BankNsPerSample { 0.0 }; // banco de kIdleBankEngines instancias
    bool measured { false };
};

/** Prepara `count` instancias y comprueba que arrancan en reposo. */
template <typename Engine>
bool prepareIdleBank(const char* name, int count, std::vector<std::unique_ptr<Engine>>& bank,
                     std::vector<float>& left, std::vector<float>& right)
{
    bank.clear();
    bank.reserve(static_cast<std::size_t>(count));
    for (int i = 0; i < count; ++i)
    {
        bank.push_back(std::make_unique<Engine>());
        bank.back()->prepare(kSampleRate, kBlock);
        // Si una instancia de reposo declarase audio, la medida seria otra cosa.
        if (bank.back()->renderBlock(left.data(), right.data(), kBlock))
        {
            std::printf("%s: la instancia %d no arranca en reposo\n", name, i);
            return false;
        }
    }
    return true;
}

template <typename Engine>
bool measureEngine(const char* name, EngineCost& cost)
{
    std::vector<float> left(kBlock, 0.0f);
    std::vector<float> right(kBlock, 0.0f);
    char label[48];

    Engine engine;
    engine.prepare(kSampleRate, kBlock);

    // Calentamiento fuera de la medida: primera llamada, decodificacion de
    // bancos PCM y cache. reset() deja el motor en el estado de reposo.
    engine.noteOn(kStrikeNote, 0.9f, 0.0f);
    for (int i = 0; i < kWarmupBlocks; ++i) (void)engine.renderBlock(left.data(), right.data(), kBlock);
    engine.reset();
    if (engine.renderBlock(left.data(), right.data(), kBlock))
    {
        std::printf("%s: no arranca en reposo\n", name);
        return false;
    }

    std::snprintf(label, sizeof(label), "%s_idle", name);
    cost.idleNsPerSample = report(label, bestNsPerSample(
        [&] { (void)engine.renderBlock(left.data(), right.data(), kBlock); }, kIdleBlocks));

    // Voz mantenida por retrigger: el bombo decae, y sin nota nueva la medida
    // caeria al reposo a mitad del bucle.
    engine.noteOn(kStrikeNote, 0.9f, 0.0f);
    if (!engine.renderBlock(left.data(), right.data(), kBlock))
    {
        std::printf("%s: la nota %d no suena\n", name, kStrikeNote);
        return false;
    }
    auto renderActive = [&] {
        if (engine.renderBlock(left.data(), right.data(), kBlock)) return;
        engine.noteOn(kStrikeNote, 0.9f, 0.0f);
        (void)engine.renderBlock(left.data(), right.data(), kBlock);
    };
    std::snprintf(label, sizeof(label), "%s_active", name);
    cost.activeNsPerSample = report(label, bestNsPerSample(renderActive, kActiveBlocks));

    // Caso mixto: 16 instancias preparadas, solo la primera suena; las otras 15
    // pagan el early-out de reposo en cada bloque.
    std::vector<std::unique_ptr<Engine>> bank;
    if (!prepareIdleBank<Engine>(name, kMixedEngines, bank, left, right)) return false;
    Engine& lead = *bank.front();
    lead.noteOn(kStrikeNote, 0.9f, 0.0f);
    auto renderMixed = [&] {
        if (!lead.renderBlock(left.data(), right.data(), kBlock))
        {
            lead.noteOn(kStrikeNote, 0.9f, 0.0f);
            (void)lead.renderBlock(left.data(), right.data(), kBlock);
        }
        for (std::size_t i = 1; i < bank.size(); ++i) (void)bank[i]->renderBlock(left.data(), right.data(), kBlock);
    };
    std::snprintf(label, sizeof(label), "%s_mix16_bank", name);
    cost.mixedBankNsPerSample = report(label, bestNsPerSample(renderMixed, kMixedBlocks));

    // Reposo agregado: 64 instancias cargadas y ninguna tocada. El 0 % CPU del
    // host se mide aqui, no se extrapola desde la instancia unica.
    std::vector<std::unique_ptr<Engine>> idleBank;
    if (!prepareIdleBank<Engine>(name, kIdleBankEngines, idleBank, left, right)) return false;
    auto renderIdleBank = [&] {
        for (auto& instance : idleBank) (void)instance->renderBlock(left.data(), right.data(), kBlock);
    };
    std::snprintf(label, sizeof(label), "%s_idle64_bank", name);
    cost.idle64BankNsPerSample = report(label, bestNsPerSample(renderIdleBank, kIdleBankBlocks));

    cost.name = name;
    cost.measured = true;
    return true;
}

void printSummary(const std::vector<EngineCost>& costs)
{
    std::printf("\n%-16s %14s %14s %18s %18s %13s %14s\n",
                "engine", "idle_ns/s", "active_ns/s", "mix16_bank_ns/s", "idle64_bank_ns/s",
                "idle_core%", "idle64_core%");
    for (const auto& cost : costs)
    {
        if (!cost.measured) continue;
        std::printf("%-16s %14.3f %14.3f %18.3f %18.3f %12.3f%% %13.4f%%\n",
                    cost.name, cost.idleNsPerSample, cost.activeNsPerSample,
                    cost.mixedBankNsPerSample, cost.idle64BankNsPerSample,
                    cost.idleNsPerSample * kSampleRate * 100.0 / 1.0e9,
                    cost.idle64BankNsPerSample * kSampleRate * 100.0 / 1.0e9);
    }
    std::printf("\nblock=%d sampleRate=%.0f repeats=%d idleBlocks=%d activeBlocks=%d mixEngines=%d mixBlocks=%d idle64Engines=%d idle64Blocks=%d\n",
                kBlock, kSampleRate, kRepeats, kIdleBlocks, kActiveBlocks, kMixedEngines, kMixedBlocks,
                kIdleBankEngines, kIdleBankBlocks);
}
} // namespace

int main()
{
    std::vector<EngineCost> costs(3);

    bool ok = measureEngine<abd::engines::Tr808SoundEngine>("tr808", costs[0]);
    ok = measureEngine<abd::engines::Tr909SoundEngine>("tr909", costs[1]) && ok;
    ok = measureEngine<abd::engines::TrDigitalSoundEngine>("trdigital", costs[2]) && ok;

    printSummary(costs);
    return ok ? 0 : 1;
}
