#pragma once

#include <filesystem>
#include <span>
#include <string>
#include <string_view>
#include <system_error>

namespace abd::testing
{

struct Vst3BundleCheckResult
{
    bool ok { false };
    bool rootExists { false };
    bool binaryFound { false };
    bool moduleInfoPresent { false };
    std::string detail;
};

/**
 * @brief Resolves the root *.vst3 directory given either the bundle directory or an
 *        inner native binary path (Contents/x86_64-win/Synth.vst3 or Contents/MacOS/Synth).
 */
[[nodiscard]] inline std::filesystem::path findVst3BundleRoot(const std::filesystem::path& path)
{
    std::error_code ec;
    std::filesystem::path cur = path;
    while (!cur.empty())
    {
        if (cur.extension() == ".vst3" && std::filesystem::is_directory(cur, ec))
            return cur;
        const auto parent = cur.parent_path();
        if (parent == cur)
            break;
        cur = parent;
    }
    return path;
}

/**
 * @brief Verifies on-disk integrity of a compiled VST3 bundle (directory layout + binary + moduleinfo.json).
 */
[[nodiscard]] inline Vst3BundleCheckResult checkVst3BundleStructure(const std::filesystem::path& bundleOrBinaryPath)
{
    Vst3BundleCheckResult res {};
    std::error_code ec;
    const auto root = findVst3BundleRoot(bundleOrBinaryPath);
    if (!std::filesystem::exists(root, ec) || !std::filesystem::is_directory(root, ec))
    {
        res.detail = "VST3 bundle directory missing: " + root.string();
        return res;
    }
    res.rootExists = true;

    const auto contents = root / "Contents";
    const auto moduleInfo = contents / "Resources" / "moduleinfo.json";
    res.moduleInfoPresent = std::filesystem::is_regular_file(moduleInfo, ec);

    const char* archDirs[] = { "x86_64-win", "MacOS", "x86_64-linux", "aarch64-linux" };
    for (const char* arch : archDirs)
    {
        const auto dir = contents / arch;
        if (!std::filesystem::is_directory(dir, ec))
            continue;
        for (const auto& entry : std::filesystem::directory_iterator(dir, ec))
        {
            if (entry.is_regular_file(ec))
            {
                res.binaryFound = true;
                break;
            }
        }
        if (res.binaryFound)
            break;
    }

    if (!res.binaryFound)
    {
        res.detail = "No native binary found under " + contents.string();
        return res;
    }

    res.ok = true;
    res.detail = res.moduleInfoPresent ? "ok (with moduleinfo.json)" : "ok (no moduleinfo.json)";
    return res;
}

/**
 * @brief Returns the first parameter ID present in `expected` that is missing from `actual`
 *        (empty string_view when all expected IDs are accounted for).
 */
[[nodiscard]] inline std::string_view describeFirstMissingParamId(
    std::span<const std::string_view> expected,
    std::span<const std::string_view> actual) noexcept
{
    for (const auto expId : expected)
    {
        bool found = false;
        for (const auto actId : actual)
        {
            if (actId == expId)
            {
                found = true;
                break;
            }
        }
        if (!found)
            return expId;
    }
    return {};
}

} // namespace abd::testing
