#include "BanksWorkspaceSeeder.h"
#include "BanksWorkspaceCodec.h"
#include "BanksWorkspaceService.h"

#include <system_error>

#if defined(_WIN32)
    #ifndef WIN32_LEAN_AND_MEAN
        #define WIN32_LEAN_AND_MEAN
    #endif
    #include <windows.h>
#endif

namespace abd::plugin
{
namespace fs = std::filesystem;
using namespace detail;

namespace
{

bool copyFileAtomic(const fs::path& src, const fs::path& dst)
{
    std::error_code ec;
    if (dst.has_parent_path()) fs::create_directories(dst.parent_path(), ec);
    if (ec) return false;
    const fs::path tmp = makeUniqueTempPath(dst);
    fs::copy_file(src, tmp, fs::copy_options::overwrite_existing, ec);
    if (ec) { fs::remove(tmp, ec); return false; }
#if defined(_WIN32)
    if (MoveFileExW(tmp.c_str(), dst.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0)
        return true;
    fs::remove(tmp, ec);
    return false;
#else
    fs::rename(tmp, dst, ec);
    if (ec) { fs::remove(tmp, ec); return false; }
    return true;
#endif
}

std::vector<fs::path> buildSidecarCandidates(
    std::string_view modelFolder,
    const FactoryBankSeed& seed)
{
    std::vector<fs::path> out;
    const auto modDir = getCurrentModuleDirectory();
    if (!modDir.empty())
    {
        out.emplace_back(modDir / "FactoryBanks" / modelFolder / seed.filename);
        out.emplace_back(modDir / "FactoryBanks" / seed.filename);
        out.emplace_back(modDir / seed.filename);
    }
#if defined(_WIN32)
    if (const auto progData = getEnvPath("ProgramData"); !progData.empty())
        out.emplace_back(progData / "ABDSynths" / "FactoryBanks" / modelFolder / seed.filename);
#endif
    for (const auto& dir : seed.extraSearchDirs)
    {
        if (!dir.empty()) out.emplace_back(dir / seed.filename);
    }
    return out;
}

} // namespace

fs::path getCurrentModuleDirectory()
{
#if defined(_WIN32)
    HMODULE hm = nullptr;
    if (GetModuleHandleExW(
            GET_MODULE_HANDLE_EX_FLAG_FROM_ADDRESS | GET_MODULE_HANDLE_EX_FLAG_UNCHANGED_REFCOUNT,
            reinterpret_cast<LPCWSTR>(&getCurrentModuleDirectory), &hm) && hm)
    {
        std::wstring buf(MAX_PATH, L'\0');
        for (int attempt = 0; attempt < 5; ++attempt)
        {
            const DWORD len = GetModuleFileNameW(hm, buf.data(), static_cast<DWORD>(buf.size()));
            if (len == 0) break;
            if (len < buf.size())
            {
                buf.resize(len);
                return fs::path(buf).parent_path();
            }
            buf.resize(buf.size() * 2u);
        }
    }
#endif
    std::error_code ec;
    return fs::current_path(ec);
}

bool isSuiteWorkspaceConfigured()
{
    std::error_code ec;
    if (const auto envPath = getEnvPath("ABDSYNTHS_BANKS_DIR"); !envPath.empty())
        return fs::is_directory(envPath, ec);
    bool ok = false;
    const auto cfgRaw = readFileBytes(BanksWorkspaceService::getSuiteConfigPath(), ok);
    if (!ok || cfgRaw.empty()) return false;
    const auto dir = parseJson(cfgRaw).getString("banksRootDir");
    if (dir.empty()) return false;
    const auto p = fromUtf8(dir);
    return !p.empty() && fs::is_directory(p, ec);
}

WorkspaceBootstrapResult ensureModelWorkspace(
    std::string_view modelFolder,
    const std::vector<FactoryBankSeed>& seeds)
{
    WorkspaceBootstrapResult res;
    if (!isSafeSingleSegment(modelFolder) || !isSuiteWorkspaceConfigured()) return res;

    BanksWorkspaceService svc;
    const auto root = svc.getBanksRootDir();
    std::error_code ec;
    if (root.empty() || !fs::is_directory(root, ec)) return res;

    res.workspaceRoot = root;
    res.factoryDir = root / "ABDSynths" / modelFolder / "Banks" / "Factory";
    res.userDir = root / "ABDSynths" / modelFolder / "Banks" / "User";

    auto ensureDir = [&](const fs::path& dir) -> bool
    {
        ec.clear();
        fs::create_directories(dir, ec);
        if (ec) return false;
        ec.clear();
        return fs::is_directory(dir, ec) && !ec;
    };
    if (!ensureDir(root / "_meta") || !ensureDir(root / "_covers") || !ensureDir(root / "_inbox")
        || !ensureDir(root / "_pending") || !ensureDir(res.factoryDir) || !ensureDir(res.userDir))
        return res;
    res.configured = true;

    for (const auto& seed : seeds)
    {
        if (!isSafeSingleSegment(seed.filename)) continue;
        const auto target = res.factoryDir / seed.filename;
        ec.clear();
        if (fs::is_regular_file(target, ec) && fs::file_size(target, ec) > 0)
        {
            res.availableFactoryBanks.push_back(target);
            continue;
        }

        // Priority 1: Embedded seed in memory (wins if both memory and sidecar exist)
        if (seed.embeddedData != nullptr && seed.embeddedSize > 0)
        {
            std::string_view bytes(reinterpret_cast<const char*>(seed.embeddedData), seed.embeddedSize);
            if (BanksWorkspaceService::writeBytesAtomic(target, bytes))
            {
                res.seededFromMemory.push_back(seed.filename);
                res.availableFactoryBanks.push_back(target);
                continue;
            }
        }

        // Priority 2: Sidecar file next to binary / ProgramData / extra search dirs
        bool seeded = false;
        for (const auto& cand : buildSidecarCandidates(modelFolder, seed))
        {
            ec.clear();
            if (!fs::is_regular_file(cand, ec) || fs::file_size(cand, ec) == 0) continue;
            if (copyFileAtomic(cand, target))
            {
                res.seededFromSidecar.push_back(seed.filename);
                res.availableFactoryBanks.push_back(target);
                seeded = true;
                break;
            }
        }
        if (!seeded) res.missingSeeds.push_back(seed.filename);
    }
    return res;
}

fs::path findFactoryBankInWorkspace(std::string_view modelFolder, std::string_view filename)
{
    if (!isSuiteWorkspaceConfigured() || !isSafeSingleSegment(modelFolder) || !isSafeSingleSegment(filename)) return {};
    BanksWorkspaceService svc;
    const auto p = svc.getBanksRootDir() / "ABDSynths" / modelFolder / "Banks" / "Factory" / filename;
    std::error_code ec;
    if (fs::is_regular_file(p, ec) && fs::file_size(p, ec) > 0) return p;
    return {};
}

} // namespace abd::plugin
