#pragma once

#include "PluginBridgeJson.h"
#include "SynthCore/MiniJsonParser.h"

#include <algorithm>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <sstream>
#include <string>
#include <string_view>

namespace abd::plugin::detail
{

inline std::string getEnvStr(const char* name)
{
#if defined(_WIN32)
    char* buf = nullptr;
    size_t len = 0;
    if (_dupenv_s(&buf, &len, name) != 0 || buf == nullptr) return {};
    std::string out(buf);
    std::free(buf);
    return out;
#else
    const char* v = std::getenv(name);
    return v ? std::string(v) : std::string{};
#endif
}

inline abd::synth::json::JsonValue parseJson(std::string_view src)
{
    abd::synth::json::JsonValue out;
    if (src.empty()) return out;
    abd::synth::json::Parser p(src);
    p.parse(out);
    return out;
}

inline std::string toForwardSlashes(const std::filesystem::path& p)
{
    auto s = p.generic_u8string();
    return std::string(reinterpret_cast<const char*>(s.data()), s.size());
}

inline std::filesystem::path fromUtf8(std::string_view utf8)
{
    return std::filesystem::path(std::u8string(reinterpret_cast<const char8_t*>(utf8.data()), utf8.size()));
}

inline std::string base64Encode(std::string_view in)
{
    static constexpr char kTbl[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    std::string out;
    out.reserve(((in.size() + 2) / 3) * 4);
    unsigned val = 0;
    int valb = -6;
    for (unsigned char c : in)
    {
        val = (val << 8) + c;
        valb += 8;
        while (valb >= 0) { out.push_back(kTbl[(val >> valb) & 0x3F]); valb -= 6; }
    }
    if (valb > -6) out.push_back(kTbl[((val << 8) >> (valb + 8)) & 0x3F]);
    while (out.size() % 4) out.push_back('=');
    return out;
}

inline std::string base64Decode(std::string_view in)
{
    int T[256];
    std::fill(std::begin(T), std::end(T), -1);
    static constexpr char kTbl[] = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    for (int i = 0; i < 64; ++i) T[static_cast<unsigned char>(kTbl[i])] = i;
    std::string out;
    out.reserve((in.size() * 3) / 4);
    unsigned val = 0;
    int valb = -8;
    for (unsigned char c : in)
    {
        if (T[c] == -1) continue;
        val = (val << 6) + static_cast<unsigned>(T[c]);
        valb += 6;
        if (valb >= 0) { out.push_back(static_cast<char>((val >> valb) & 0xFF)); valb -= 8; }
    }
    return out;
}

inline std::string readFileBytes(const std::filesystem::path& p, bool& ok)
{
    std::ifstream ifs(p, std::ios::binary);
    if (!ifs) { ok = false; return {}; }
    std::ostringstream ss;
    ss << ifs.rdbuf();
    ok = true;
    return ss.str();
}

inline std::string jsonError(std::string_view msg)
{
    return std::string("{\"ok\":false,\"error\":\"") + jsonEscape(msg) + "\"}";
}

inline bool isWithinRoot(const std::filesystem::path& canonRoot, const std::filesystem::path& canonCandidate)
{
    const auto rel = canonCandidate.lexically_relative(canonRoot);
    if (rel.empty()) return true;
    return *rel.begin() != ".." && !rel.is_absolute();
}

} // namespace abd::plugin::detail
