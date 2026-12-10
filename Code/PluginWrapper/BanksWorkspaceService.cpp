#include "BanksWorkspaceService.h"
#include "BanksWorkspaceCodec.h"

#include <chrono>
#include <system_error>
#include <vector>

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
    if (const auto appData = getEnvStr("APPDATA"); !appData.empty()) base = appData;
#elif defined(__APPLE__)
    if (const auto home = getEnvStr("HOME"); !home.empty()) base = fs::path(home) / "Library" / "Application Support";
#else
    if (const auto xdg = getEnvStr("XDG_CONFIG_HOME"); !xdg.empty()) base = xdg;
    else if (const auto home = getEnvStr("HOME"); !home.empty()) base = fs::path(home) / ".config";
#endif
    if (base.empty()) base = fs::current_path();
    return base / "ABDSynths" / "suite_config.json";
}

fs::path BanksWorkspaceService::getDefaultBanksRootDir()
{
    fs::path home;
#if defined(_WIN32)
    if (const auto up = getEnvStr("USERPROFILE"); !up.empty()) home = up;
#else
    if (const auto h = getEnvStr("HOME"); !h.empty()) home = h;
#endif
    if (home.empty()) home = fs::current_path();
    return home / "Documents" / "ABDSynths" / "Banks";
}

fs::path BanksWorkspaceService::getBanksRootDir() const
{
    if (const auto envDir = getEnvStr("ABDSYNTHS_BANKS_DIR"); !envDir.empty())
        return fromUtf8(envDir);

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
    auto tmpPath = target;
    tmpPath += ".tmp";
    {
        std::ofstream ofs(tmpPath, std::ios::binary | std::ios::trunc);
        if (!ofs) return false;
        ofs.write(bytes.data(), static_cast<std::streamsize>(bytes.size()));
        ofs.flush();
        if (!ofs.good()) return false;
    }
    fs::rename(tmpPath, target, ec);
    if (ec)
    {
        fs::remove(target, ec);
        ec.clear();
        fs::rename(tmpPath, target, ec);
    }
    if (ec) { fs::remove(tmpPath, ec); return false; }
    return true;
}

std::string BanksWorkspaceService::getConfigJson() const
{
    std::error_code ec;
    const auto root = getBanksRootDir();
    const auto def = getDefaultBanksRootDir();
    const bool exists = fs::exists(root, ec);
    return "{\"banksRootDir\":\"" + jsonEscape(toForwardSlashes(root))
        + "\",\"defaultDir\":\"" + jsonEscape(toForwardSlashes(def))
        + "\",\"exists\":" + (exists ? "true" : "false") + "}";
}

std::string BanksWorkspaceService::listTreeJson(std::string_view argsJson) const
{
    const auto rootOpt = resolveSafePath("");
    if (!rootOpt) return jsonError("Invalid banksRootDir");
    const auto& canonRoot = *rootOpt;
    const auto args = parseJson(argsJson);
    std::vector<std::string> scopes;
    if (const auto* arr = args.find("scopeModels"); arr && arr->isArray())
        for (const auto& item : arr->arrVal)
            if (item.isString() && !item.strVal.empty()) scopes.push_back(item.strVal);

    std::string out = "{\"ok\":true,\"banksRootDir\":\"" + jsonEscape(toForwardSlashes(canonRoot)) + "\",\"items\":[";
    bool first = true;
    std::error_code ec;
    for (fs::recursive_directory_iterator it(canonRoot, fs::directory_options::skip_permission_denied, ec), end; it != end; it.increment(ec))
    {
        if (ec) break;
        const auto rel = it->path().lexically_relative(canonRoot);
        const auto relStr = toForwardSlashes(rel);
        if (relStr.rfind("_meta", 0) == 0) { if (it->is_directory()) it.disable_recursion_pending(); continue; }
        if (!it->is_regular_file()) continue;
        const auto fname = rel.filename().string();
        if (fname == "library.json" || fname.ends_with(".webp") || fname.ends_with(".meta.json") || fname.ends_with(".tmp")) continue;
        if (!scopes.empty())
        {
            const auto firstSeg = rel.begin() != rel.end() ? rel.begin()->string() : "";
            const bool inScope = firstSeg == "_inbox" || std::find(scopes.begin(), scopes.end(), firstSeg) != scopes.end();
            if (!inScope) continue;
        }
        const auto sz = it->file_size(ec);
        const auto mtimeMs = std::chrono::duration_cast<std::chrono::milliseconds>(it->last_write_time(ec).time_since_epoch()).count();
        const bool hasLib = fs::exists(it->path().parent_path() / "library.json", ec);
        const bool hasSide = fs::exists(fromUtf8(toForwardSlashes(it->path()) + ".meta.json"), ec);
        if (!first) out.push_back(',');
        first = false;
        out += "{\"relPath\":\"" + jsonEscape(relStr) + "\",\"name\":\"" + jsonEscape(fname)
            + "\",\"ext\":\"" + jsonEscape(rel.extension().string())
            + "\",\"sizeBytes\":" + std::to_string(sz) + ",\"mtimeMs\":" + std::to_string(mtimeMs)
            + ",\"hasLibraryMeta\":" + (hasLib ? "true" : "false")
            + ",\"hasSidecarMeta\":" + (hasSide ? "true" : "false") + "}";
    }
    out += "]}";
    return out;
}

std::string BanksWorkspaceService::readFileJson(std::string_view argsJson) const
{
    const auto args = parseJson(argsJson);
    const auto relPath = args.getString("relPath");
    if (relPath.empty()) return jsonError("Missing relPath");
    const auto target = resolveSafePath(relPath);
    if (!target || !fs::is_regular_file(*target)) return jsonError("File not found or outside root");
    bool ok = false;
    const auto bytes = readFileBytes(*target, ok);
    if (!ok) return jsonError("Read failed");
    const auto enc = args.getString("encoding", "base64");
    const auto encoded = (enc == "utf8") ? bytes : base64Encode(bytes);
    return "{\"ok\":true,\"relPath\":\"" + jsonEscape(relPath) + "\",\"encoding\":\"" + jsonEscape(enc)
        + "\",\"content\":\"" + jsonEscape(encoded) + "\"}";
}

std::string BanksWorkspaceService::writeFileAtomicJson(std::string_view argsJson) const
{
    const auto args = parseJson(argsJson);
    const auto relPath = args.getString("relPath");
    if (relPath.empty()) return jsonError("Missing relPath");
    const auto target = resolveSafePath(relPath);
    if (!target) return jsonError("Invalid path");
    const auto enc = args.getString("encoding", "utf8");
    const auto raw = args.getString("content");
    const auto bytes = (enc == "base64") ? base64Decode(raw) : raw;
    if (!writeBytesAtomic(*target, bytes)) return jsonError("Write failed");
    return "{\"ok\":true,\"relPath\":\"" + jsonEscape(relPath) + "\"}";
}

std::string BanksWorkspaceService::moveItemJson(std::string_view argsJson) const
{
    const auto args = parseJson(argsJson);
    const auto fromRel = args.getString("fromRelPath");
    const auto toRel = args.getString("toRelPath");
    const auto fromOpt = resolveSafePath(fromRel);
    const auto toOpt = resolveSafePath(toRel);
    if (!fromOpt || !toOpt || fromRel.empty() || toRel.empty()) return jsonError("Invalid path");
    if (!fs::exists(*fromOpt)) return jsonError("Source not found");
    const bool overwrite = args.getBool("overwrite", false);
    if (fs::exists(*toOpt) && !overwrite) return jsonError("Destination exists");
    std::error_code ec;
    if (toOpt->has_parent_path()) fs::create_directories(toOpt->parent_path(), ec);
    if (overwrite && fs::exists(*toOpt)) fs::remove(*toOpt, ec);
    fs::rename(*fromOpt, *toOpt, ec);
    if (ec) return jsonError("Move failed");
    for (const char* suffix : { ".meta.json", ".webp" })
    {
        const auto sideFrom = fromUtf8(toForwardSlashes(*fromOpt) + suffix);
        const auto sideTo = fromUtf8(toForwardSlashes(*toOpt) + suffix);
        if (fs::exists(sideFrom, ec)) fs::rename(sideFrom, sideTo, ec);
    }
    return "{\"ok\":true,\"fromRelPath\":\"" + jsonEscape(fromRel) + "\",\"toRelPath\":\"" + jsonEscape(toRel) + "\"}";
}

std::string BanksWorkspaceService::deleteItemJson(std::string_view argsJson) const
{
    const auto args = parseJson(argsJson);
    const auto relPath = args.getString("relPath");
    const auto target = resolveSafePath(relPath);
    if (!target || relPath.empty()) return jsonError("Invalid path");
    std::error_code ec;
    if (!fs::remove(*target, ec)) return jsonError("Delete failed");
    for (const char* suffix : { ".meta.json", ".webp" })
        fs::remove(fromUtf8(toForwardSlashes(*target) + suffix), ec);
    return "{\"ok\":true,\"relPath\":\"" + jsonEscape(relPath) + "\"}";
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
