#include "BanksWorkspaceService.h"
#include "BanksWorkspaceCodec.h"
#include "BanksWorkspaceSeeder.h"

#include <system_error>

#if defined(_WIN32)
    #ifndef WIN32_LEAN_AND_MEAN
        #define WIN32_LEAN_AND_MEAN
    #endif
    #include <windows.h>
    #include <shobjidl.h>
#endif

namespace abd::plugin
{
namespace fs = std::filesystem;
using namespace detail;

fs::path BanksWorkspaceService::getSuiteConfigPath()
{
    fs::path base;
#if defined(_WIN32)
    if (const auto appData = getEnvPath("APPDATA"); !appData.empty()) base = appData;
#elif defined(__APPLE__)
    if (const auto home = getEnvPath("HOME"); !home.empty()) base = home / "Library" / "Application Support";
#else
    if (const auto xdg = getEnvPath("XDG_CONFIG_HOME"); !xdg.empty()) base = xdg;
    else if (const auto home = getEnvPath("HOME"); !home.empty()) base = home / ".config";
#endif
    if (base.empty()) base = fs::current_path();
    return base / "ABDSynths" / "suite_config.json";
}

fs::path BanksWorkspaceService::getDefaultBanksRootDir()
{
    fs::path home;
#if defined(_WIN32)
    if (const auto up = getEnvPath("USERPROFILE"); !up.empty()) home = up;
#else
    if (const auto h = getEnvPath("HOME"); !h.empty()) home = h;
#endif
    if (home.empty()) home = fs::current_path();
    return home / "Documents" / "ABDSynths" / "Banks";
}

fs::path BanksWorkspaceService::getBanksRootDir() const
{
    if (const auto envPath = getEnvPath("ABDSYNTHS_BANKS_DIR"); !envPath.empty())
        return envPath;

    bool ok = false;
    const auto cfgRaw = readFileBytes(getSuiteConfigPath(), ok);
    if (ok && !cfgRaw.empty())
    {
        const auto dir = parseJson(cfgRaw).getString("banksRootDir");
        if (!dir.empty()) return fromUtf8(dir);
    }
    return getDefaultBanksRootDir();
}

bool BanksWorkspaceService::setBanksRootDir(const fs::path& newRoot)
{
    if (newRoot.empty()) return false;
    std::error_code ec;
    fs::create_directories(newRoot, ec);
    if (ec || !fs::is_directory(newRoot, ec)) return false;
    const auto cfgPath = getSuiteConfigPath();
    bool ok = false;
    const auto existing = readFileBytes(cfgPath, ok);
    const auto rootObj = (ok && !existing.empty()) ? parseJson(existing) : abd::synth::json::JsonValue{};
    const auto rootStr = toForwardSlashes(fs::weakly_canonical(newRoot, ec));
    const bool autoScan = rootObj.isObject() ? rootObj.getBool("autoScanOnOpen", true) : true;
    const bool preserve = rootObj.isObject() ? rootObj.getBool("preserveOriginalOnClassify", false) : false;

    std::string out = "{\n  \"schemaVersion\": 1,\n  \"banksRootDir\": \"" + jsonEscape(rootStr) + "\",\n"
        + "  \"autoScanOnOpen\": " + (autoScan ? "true" : "false") + ",\n"
        + "  \"preserveOriginalOnClassify\": " + (preserve ? "true" : "false") + "\n}\n";
    return writeBytesAtomic(cfgPath, out);
}

std::optional<fs::path> BanksWorkspaceService::resolveSafePath(std::string_view relPath) const
{
    if (relPath.find('\0') != std::string_view::npos) return std::nullopt;
    const auto rel = fromUtf8(relPath);
    if (rel.is_absolute()) return std::nullopt;
    for (const auto& part : rel)
        if (part == "..") return std::nullopt;

    std::error_code ec;
    const auto root = getBanksRootDir();
    fs::create_directories(root, ec);
    if (ec) return std::nullopt;
    const auto canonRoot = fs::weakly_canonical(root, ec);
    if (ec) return std::nullopt;
    const auto candidate = fs::weakly_canonical(canonRoot / rel, ec);
    if (ec || !isWithinRoot(canonRoot, candidate)) return std::nullopt;
    return candidate;
}

bool BanksWorkspaceService::writeBytesAtomic(const fs::path& target, std::string_view bytes)
{
    std::error_code ec;
    if (target.has_parent_path()) fs::create_directories(target.parent_path(), ec);
    if (ec) return false;
    const auto tmpPath = makeUniqueTempPath(target);
    {
        std::ofstream ofs(tmpPath, std::ios::binary | std::ios::trunc);
        if (!ofs) return false;
        ofs.write(bytes.data(), static_cast<std::streamsize>(bytes.size()));
        ofs.flush();
        if (!ofs.good()) { ofs.close(); fs::remove(tmpPath, ec); return false; }
    }
#if defined(_WIN32)
    if (MoveFileExW(tmpPath.c_str(), target.c_str(), MOVEFILE_REPLACE_EXISTING | MOVEFILE_WRITE_THROUGH) != 0)
        return true;
    fs::remove(tmpPath, ec);
    return false;
#else
    fs::rename(tmpPath, target, ec);
    if (ec) { fs::remove(tmpPath, ec); return false; }
    return true;
#endif
}

bool BanksWorkspaceService::isWorkspaceConfigured() const
{
    return isSuiteWorkspaceConfigured();
}

std::string BanksWorkspaceService::getConfigJson() const
{
    std::error_code ec;
    const bool configured = isWorkspaceConfigured();
    const auto root = configured ? getBanksRootDir() : fs::path{};
    const auto def = getDefaultBanksRootDir();
    const bool exists = configured && fs::exists(root, ec);
    return "{\"banksRootDir\":\"" + jsonEscape(toForwardSlashes(root))
        + "\",\"defaultDir\":\"" + jsonEscape(toForwardSlashes(def))
        + "\",\"configured\":" + (configured ? "true" : "false")
        + ",\"exists\":" + (exists ? "true" : "false") + "}";
}

std::string BanksWorkspaceService::pickBanksRootDirJson()
{
#if defined(_WIN32)
    std::string picked;
    const HRESULT hrInit = CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED | COINIT_DISABLE_OLE1DDE);
    IFileOpenDialog* dlg = nullptr;
    if (SUCCEEDED(CoCreateInstance(CLSID_FileOpenDialog, nullptr, CLSCTX_ALL, IID_PPV_ARGS(&dlg))) && dlg)
    {
        DWORD opts = 0;
        dlg->GetOptions(&opts);
        dlg->SetOptions(opts | FOS_PICKFOLDERS | FOS_PATHMUSTEXIST);
        if (SUCCEEDED(dlg->Show(nullptr)))
        {
            IShellItem* item = nullptr;
            if (SUCCEEDED(dlg->GetResult(&item)) && item)
            {
                PWSTR pathW = nullptr;
                if (SUCCEEDED(item->GetDisplayName(SIGDN_FILESYSPATH, &pathW)) && pathW)
                {
                    const auto u8 = fs::path(pathW).generic_u8string();
                    picked.assign(reinterpret_cast<const char*>(u8.data()), u8.size());
                    CoTaskMemFree(pathW);
                }
                item->Release();
            }
        }
        dlg->Release();
    }
    if (SUCCEEDED(hrInit)) CoUninitialize();
    if (!picked.empty()) setBanksRootDir(fromUtf8(picked));
#endif
    return getConfigJson();
}

std::string BanksWorkspaceService::handleRpc(std::string_view method, std::string_view argsJson)
{
    if (method == "banksFs.getConfig") return getConfigJson();
    if (method == "banksFs.pickBanksRootDir") return pickBanksRootDirJson();
    if (method == "banksFs.listTree") return listTreeJson(argsJson);
    if (method == "banksFs.readFile") return readFileJson(argsJson);
    if (method == "banksFs.writeFileAtomic") return writeFileAtomicJson(argsJson);
    if (method == "banksFs.moveItem") return moveItemJson(argsJson);
    if (method == "banksFs.deleteItem") return deleteItemJson(argsJson);
    return jsonError("Unknown banksFs method");
}

} // namespace abd::plugin
