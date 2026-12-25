// SynthTier1GateMain.cpp — Shared executable driver for CLAP strictness-10 + RT zero-alloc + CPU + Golden Audio.

#include "PluginWrapper/ClapPluginInstance.h"
#include "Testing/ClapComplianceValidator.h"
#include "Testing/GoldenAudioRegression.h"

#include <cstdio>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>

ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()

int main(int argc, char* argv[])
{
    bool writeGolden = false;
    std::string goldenPath;
    for (int i = 1; i < argc; ++i)
    {
        if (std::strcmp(argv[i], "--write-golden") == 0 && i + 1 < argc)
        {
            writeGolden = true;
            goldenPath = argv[++i];
        }
        else if (std::strcmp(argv[i], "--golden") == 0 && i + 1 < argc)
        {
            goldenPath = argv[++i];
        }
    }

    const auto& desc = abd::plugin::getPluginDescriptor();
    auto engineForClap = abd::plugin::createPluginEngine();
    if (!engineForClap)
    {
        std::printf("[FAIL] createPluginEngine() returned null\n");
        return 1;
    }

    abd::plugin::ClapPluginInstance inst(nullptr, desc, std::move(engineForClap), {});
    const auto clapRep = abd::testing::runStrictness10ClapValidation(inst.clapPlugin(), 48000.0);
    std::printf("[%s] CLAP Strictness-10: %d passed, %d failed | cpuMean=%.2f%% cpuP99=%.2f%% rtAllocs=%llu\n",
        desc.name, clapRep.passed, clapRep.failed, clapRep.cpuMeanPercent, clapRep.cpuP99Percent,
        static_cast<unsigned long long>(clapRep.rtAllocs));
    if (clapRep.failed > 0)
    {
        std::printf("  [FAIL] %s\n", clapRep.firstError.c_str());
        return 1;
    }

    auto goldenEngine = abd::plugin::createPluginEngine();
    (void)goldenEngine->handleCustomBridgeCall("bootstrapWorkspace", "{}");
    const auto metrics = abd::testing::renderStandardGoldenPhrase(*goldenEngine, 48000.0, 64);
    const std::string jsonOut = abd::testing::serializeGoldenMetricsJson(goldenEngine->getEngineTypeId(), metrics);

    if (writeGolden && !goldenPath.empty())
    {
        std::error_code ec;
        const auto parent = std::filesystem::path(goldenPath).parent_path();
        if (!parent.empty()) std::filesystem::create_directories(parent, ec);
        std::ofstream ofs(goldenPath, std::ios::binary | std::ios::trunc);
        if (!ofs)
        {
            std::printf("[FAIL] Cannot write golden baseline: %s\n", goldenPath.c_str());
            return 1;
        }
        ofs << jsonOut;
        std::printf("[%s] Golden audio baseline written to %s (rmsL=%.6f, rmsR=%.6f)\n",
            desc.name, goldenPath.c_str(), metrics.rmsL, metrics.rmsR);
        return 0;
    }

    if (!goldenPath.empty())
    {
        std::ifstream ifs(goldenPath, std::ios::binary);
        if (!ifs)
        {
            std::printf("[FAIL] Missing golden baseline: %s\n", goldenPath.c_str());
            return 1;
        }
        std::ostringstream ss;
        ss << ifs.rdbuf();
        abd::testing::GoldenAudioMetrics expected {};
        if (!abd::testing::parseGoldenMetricsJson(ss.str(), expected))
        {
            std::printf("[FAIL] Malformed golden baseline: %s\n", goldenPath.c_str());
            return 1;
        }
        std::string reason;
        if (!abd::testing::verifyGoldenMetrics(metrics, expected, {}, reason))
        {
            std::printf("[FAIL] Golden audio regression: %s (rmsL=%.6f vs %.6f)\n",
                reason.c_str(), metrics.rmsL, expected.rmsL);
            return 1;
        }
        std::printf("[%s] Golden audio verified (rmsL=%.6f, low=%.6f, mid=%.6f, high=%.6f)\n",
            desc.name, metrics.rmsL, metrics.lowBandRms, metrics.midBandRms, metrics.highBandRms);
    }

    return 0;
}
