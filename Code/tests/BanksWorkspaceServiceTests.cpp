#include "PluginWrapper/BanksWorkspaceService.h"

#include <cassert>
#include <cstdlib>
#include <filesystem>
#include <iostream>
#include <string>

namespace fs = std::filesystem;

namespace
{
void setEnvVar(const char* name, const char* value)
{
#if defined(_WIN32)
    _putenv_s(name, value);
#else
    setenv(name, value, 1);
#endif
}
} // namespace

int main()
{
    const auto tempRoot = fs::temp_directory_path() / "abd_banks_workspace_test";
    std::error_code ec;
    fs::remove_all(tempRoot, ec);
    fs::create_directories(tempRoot, ec);

    const auto rootStr = tempRoot.generic_string();
    setEnvVar("ABDSYNTHS_BANKS_DIR", rootStr.c_str());

    abd::plugin::BanksWorkspaceService svc;

    // 1. Path traversal rejection
    assert(!svc.resolveSafePath("../outside.txt").has_value());
    assert(!svc.resolveSafePath("a/../../outside.txt").has_value());
#if defined(_WIN32)
    assert(!svc.resolveSafePath("C:/Windows/win.ini").has_value());
#else
    assert(!svc.resolveSafePath("/etc/passwd").has_value());
#endif
    assert(svc.resolveSafePath("roland-juno60/user/test.abdbank").has_value());

    // 2. Atomic write + subdirectory creation
    const std::string writeRes = svc.writeFileAtomicJson(
        R"({"relPath":"roland-juno60/user/juno_bank.json","content":"{\"ok\":true}","encoding":"utf8"})");
    assert(writeRes.find("\"ok\":true") != std::string::npos);
    assert(fs::exists(tempRoot / "roland-juno60" / "user" / "juno_bank.json"));
    assert(!fs::exists(tempRoot / "roland-juno60" / "user" / "juno_bank.json.tmp"));

    // 3. Read back
    const std::string readRes = svc.readFileJson(
        R"({"relPath":"roland-juno60/user/juno_bank.json","encoding":"utf8"})");
    assert(readRes.find("\"ok\":true") != std::string::npos);
    assert(readRes.find("ok") != std::string::npos);

    // 4. List tree with scope
    const std::string listRes = svc.listTreeJson(R"({"scopeModels":["roland-juno60"]})");
    assert(listRes.find("roland-juno60/user/juno_bank.json") != std::string::npos);

    // 5. Move item + sidecar
    const std::string sideWrite = svc.writeFileAtomicJson(
        R"({"relPath":"roland-juno60/user/juno_bank.json.meta.json","content":"{\"tags\":[\"pads\"]}","encoding":"utf8"})");
    assert(sideWrite.find("\"ok\":true") != std::string::npos);

    const std::string moveRes = svc.moveItemJson(
        R"({"fromRelPath":"roland-juno60/user/juno_bank.json","toRelPath":"roland-juno60/commercial/pack/juno_bank.json"})");
    assert(moveRes.find("\"ok\":true") != std::string::npos);
    assert(fs::exists(tempRoot / "roland-juno60" / "commercial" / "pack" / "juno_bank.json"));
    assert(fs::exists(tempRoot / "roland-juno60" / "commercial" / "pack" / "juno_bank.json.meta.json"));
    assert(!fs::exists(tempRoot / "roland-juno60" / "user" / "juno_bank.json"));

    // 6. Delete item
    const std::string delRes = svc.deleteItemJson(
        R"({"relPath":"roland-juno60/commercial/pack/juno_bank.json"})");
    assert(delRes.find("\"ok\":true") != std::string::npos);
    assert(!fs::exists(tempRoot / "roland-juno60" / "commercial" / "pack" / "juno_bank.json"));

    fs::remove_all(tempRoot, ec);
    std::cout << "BanksWorkspaceServiceTests PASSED\n";
    return 0;
}
