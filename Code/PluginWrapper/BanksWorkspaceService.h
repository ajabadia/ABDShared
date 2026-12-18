#pragma once

#include <filesystem>
#include <optional>
#include <string>
#include <string_view>

namespace abd::plugin
{

/**
 * @brief Shared filesystem & suite configuration service for <BanksRoot>.
 *
 * Resolves suite_config.json (%APPDATA%/ABDSynths/suite_config.json on Windows),
 * enforces strict canonical path-traversal checks, and performs atomic writes.
 * Pure C++20, zero JUCE dependencies.
 */
class BanksWorkspaceService
{
public:
    BanksWorkspaceService() = default;

    [[nodiscard]] static std::filesystem::path getSuiteConfigPath();
    [[nodiscard]] static std::filesystem::path getDefaultBanksRootDir();

    [[nodiscard]] std::filesystem::path getBanksRootDir() const;
    [[nodiscard]] bool isWorkspaceConfigured() const;
    bool setBanksRootDir(const std::filesystem::path& newRoot);

    [[nodiscard]] std::optional<std::filesystem::path> resolveSafePath(std::string_view relPath) const;

    [[nodiscard]] std::string getConfigJson() const;
    [[nodiscard]] std::string listTreeJson(std::string_view argsJson) const;
    [[nodiscard]] std::string readFileJson(std::string_view argsJson) const;
    [[nodiscard]] std::string writeFileAtomicJson(std::string_view argsJson) const;
    [[nodiscard]] std::string moveItemJson(std::string_view argsJson) const;
    [[nodiscard]] std::string deleteItemJson(std::string_view argsJson) const;

    /// Dispatches any `banksFs.*` RPC method and returns JSON response.
    [[nodiscard]] std::string handleRpc(std::string_view method, std::string_view argsJson);

    /// Opens a native folder picker; updates suite_config.json if user confirms.
    [[nodiscard]] std::string pickBanksRootDirJson();

    [[nodiscard]] static bool writeBytesAtomic(const std::filesystem::path& target, std::string_view bytes);
};

} // namespace abd::plugin
