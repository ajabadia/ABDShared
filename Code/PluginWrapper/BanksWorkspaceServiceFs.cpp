#include "BanksWorkspaceService.h"
#include "BanksWorkspaceCodec.h"

#include <algorithm>
#include <chrono>
#include <string>
#include <vector>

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
bool moveFileAtomic(const fs::path& src, const fs::path& dst, bool overwrite)
{
    std::error_code ec;
    if (!overwrite && fs::exists(dst, ec)) return false;
#if defined(_WIN32)
    const DWORD flags = MOVEFILE_WRITE_THROUGH | (overwrite ? MOVEFILE_REPLACE_EXISTING : 0);
    return MoveFileExW(src.c_str(), dst.c_str(), flags) != 0;
#else
    (void) overwrite;
    fs::rename(src, dst, ec);
    return !ec;
#endif
}
} // namespace

std::string BanksWorkspaceService::listTreeJson(std::string_view argsJson) const
{
    const auto rootOpt = resolveSafePath("");
    if (!rootOpt) return jsonError("Invalid banksRootDir");
    const auto& canonRoot = *rootOpt;
    const auto args = parseJson(argsJson);
    const bool includePending = args.getBool("includePending", false);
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
        const auto firstSeg = rel.begin() != rel.end() ? toForwardSlashes(*rel.begin()) : std::string {};
        if (firstSeg == "_meta" || (!includePending && firstSeg == "_pending"))
        {
            if (it->is_directory()) it.disable_recursion_pending();
            continue;
        }
        if (!it->is_regular_file()) continue;
        const auto fname = toForwardSlashes(rel.filename());
        if (fname == "library.json" || fname.ends_with(".webp") || fname.ends_with(".meta.json") || fname.find(".tmp") != std::string::npos) continue;
        if (!scopes.empty())
        {
            const bool inScope = firstSeg == "_inbox"
                || (includePending && firstSeg == "_pending")
                || std::find(scopes.begin(), scopes.end(), firstSeg) != scopes.end();
            if (!inScope) continue;
        }
        const auto sz = it->file_size(ec);
        const auto mtimeMs = std::chrono::duration_cast<std::chrono::milliseconds>(it->last_write_time(ec).time_since_epoch()).count();
        const bool hasLib = fs::exists(it->path().parent_path() / "library.json", ec);
        const bool hasSide = fs::exists(fromUtf8(toForwardSlashes(it->path()) + ".meta.json"), ec);
        if (!first) out.push_back(',');
        first = false;
        out += "{\"relPath\":\"" + jsonEscape(relStr) + "\",\"name\":\"" + jsonEscape(fname)
            + "\",\"ext\":\"" + jsonEscape(toForwardSlashes(rel.extension()))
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
    std::error_code ec;
    if (!fs::is_regular_file(*fromOpt, ec)) return jsonError("Source not found");
    const bool overwrite = args.getBool("overwrite", false);
    if (fs::exists(*toOpt, ec) && !overwrite) return jsonError("Destination exists");
    if (toOpt->has_parent_path()) fs::create_directories(toOpt->parent_path(), ec);
    if (ec) return jsonError("Move failed");
    if (!moveFileAtomic(*fromOpt, *toOpt, overwrite)) return jsonError("Move failed");
    for (const char* suffix : { ".meta.json", ".webp" })
    {
        const auto sideFrom = fromUtf8(toForwardSlashes(*fromOpt) + suffix);
        const auto sideTo = fromUtf8(toForwardSlashes(*toOpt) + suffix);
        if (fs::is_regular_file(sideFrom, ec)) (void)moveFileAtomic(sideFrom, sideTo, true);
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

} // namespace abd::plugin
