#pragma once
// StandaloneSynthCommands.h — Trivially-copyable RT command structs and Workspace Seeder helper.

#include <cstdint>
#include <cstdlib>
#include <filesystem>
#include <span>
#include <string>
#include <vector>

#if defined(ABDSHARED_HAS_WORKSPACE_SEEDER) || defined(ABDRD50_HAS_WORKSPACE_SEEDER) || defined(ABDRJV880_HAS_WORKSPACE_SEEDER)
#include "PluginWrapper/BanksWorkspaceSeeder.h"
#endif

namespace abd::plugin
{

struct SynthUiCommand
{
    enum class Type : std::uint8_t
    {
        NoteOn,
        NoteOff,
        AllNotesOff,
        Sustain,
        PitchBend,
        ModWheel,
        Aftertouch,
        ProgramChange
    };
    Type type { Type::AllNotesOff };
    int a { 0 };
    float b { 0.0f };
    float c { 0.0f };
};
static_assert(sizeof(SynthUiCommand) <= 16, "SynthUiCommand should remain compact for SPSC queues");

struct SynthRawMidiChunk
{
    std::uint8_t bytes[64] {};
    std::uint16_t size { 0u };
};

template <typename MountFileFn>
[[nodiscard]] inline bool bootstrapSynthWorkspaceBank(
    const char* modelFolder,
    const char* bankFilename,
    const char* bankId,
    const char* envVarName,
    std::span<const char* const> extraFallbacks,
    MountFileFn&& mountFile)
{
    if (modelFolder && *modelFolder && bankFilename && *bankFilename)
    {
#if defined(ABDSHARED_HAS_WORKSPACE_SEEDER) || defined(ABDRD50_HAS_WORKSPACE_SEEDER) || defined(ABDRJV880_HAS_WORKSPACE_SEEDER)
        std::vector<FactoryBankSeed> seeds;
        FactoryBankSeed romSeed;
        romSeed.filename = bankFilename;
        seeds.push_back(std::move(romSeed));
        const auto boot = ensureModelWorkspace(modelFolder, seeds);
        if (boot.configured)
        {
            const auto p = findFactoryBankInWorkspace(modelFolder, bankFilename);
            if (!p.empty() && mountFile(p.string(), bankId ? bankId : "", false))
            {
                std::error_code ec;
                for (const auto& entry : std::filesystem::directory_iterator(p.parent_path(), ec))
                {
                    if (!entry.is_regular_file()) continue;
                    const auto fname = entry.path().filename().string();
                    if (entry.path().extension() == ".abdbank" && fname != bankFilename)
                        (void)mountFile(entry.path().string(), "", true);
                }
                return true;
            }
        }
#endif
    }
    if (envVarName && *envVarName)
    {
        if (const char* envPath = std::getenv(envVarName))
        {
            if (*envPath && std::filesystem::exists(envPath) && mountFile(std::string(envPath), bankId ? bankId : "", false))
                return true;
        }
    }
    for (const char* p : extraFallbacks)
    {
        if (p && *p && std::filesystem::exists(p) && mountFile(std::string(p), bankId ? bankId : "", false))
            return true;
    }
    return false;
}

} // namespace abd::plugin
