#pragma once

#include <cstddef>
#include <filesystem>
#include <string>
#include <string_view>
#include <vector>

namespace abd::plugin
{

/**
 * @brief Descriptor for a factory bank seed (embedded in memory and/or sidecar on disk).
 *
 * When both embeddedData and a sidecar file exist for the same filename, memory takes
 * precedence (see WORKSPACE_DISK_FIRST_STANDARD.md).
 */
struct FactoryBankSeed
{
    std::string filename;
    const unsigned char* embeddedData = nullptr;
    std::size_t embeddedSize = 0;
    std::vector<std::filesystem::path> extraSearchDirs;
};

struct WorkspaceBootstrapResult
{
    bool configured = false;
    std::filesystem::path workspaceRoot;
    std::filesystem::path factoryDir;
    std::filesystem::path userDir;
    std::vector<std::filesystem::path> availableFactoryBanks;
    std::vector<std::string> seededFromMemory;
    std::vector<std::string> seededFromSidecar;
    std::vector<std::string> missingSeeds;
};

/// Returns the directory containing the running executable or plugin DLL/bundle.
[[nodiscard]] std::filesystem::path getCurrentModuleDirectory();

/// Returns true only when ABDSYNTHS_BANKS_DIR or suite_config.json defines an existing directory.
[[nodiscard]] bool isSuiteWorkspaceConfigured();

/// Ensures the standard Disk-First workspace folders exist for `modelFolder` and seeds missing factory banks.
[[nodiscard]] WorkspaceBootstrapResult ensureModelWorkspace(
    std::string_view modelFolder,
    const std::vector<FactoryBankSeed>& seeds);

/// Resolves the path of a specific factory bank inside the configured workspace (empty if missing).
[[nodiscard]] std::filesystem::path findFactoryBankInWorkspace(
    std::string_view modelFolder,
    std::string_view filename);

} // namespace abd::plugin
