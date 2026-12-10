#include "MikroViusPatch.h"
#include "BankManager/PresetMigration.h"

#include <algorithm>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::mikrovius
{

namespace
{

constexpr std::uint32_t kCurrentPatchSchemaVersion = 2u;

bool parseSchemaVersion(std::string_view jsonText, std::uint32_t& outVersion) noexcept
{
    const auto pos = jsonText.find("\"schemaVersion\"");
    if (pos == std::string_view::npos)
    {
        outVersion = 1u; // Legacy v1 payloads omitted schemaVersion
        return true;
    }
    const auto colon = jsonText.find(':', pos + 15);
    if (colon == std::string_view::npos)
        return false;
    std::size_t p = colon + 1;
    while (p < jsonText.size() && (jsonText[p] == ' ' || jsonText[p] == '\t' || jsonText[p] == '"'))
        ++p;
    if (p >= jsonText.size() || jsonText[p] < '0' || jsonText[p] > '9')
        return false;
    std::uint32_t v = 0;
    while (p < jsonText.size() && jsonText[p] >= '0' && jsonText[p] <= '9')
    {
        v = v * 10u + static_cast<std::uint32_t>(jsonText[p] - '0');
        ++p;
    }
    if (v < 1u || v > kCurrentPatchSchemaVersion)
        return false;
    outVersion = v;
    return true;
}

bool parseIntArray(std::string_view jsonText, std::string_view field, std::uint8_t* dst, int maxCount) noexcept
{
    const auto pos = jsonText.find(field);
    if (pos == std::string_view::npos) return false;
    const auto open = jsonText.find('[', pos);
    const auto close = jsonText.find(']', open == std::string_view::npos ? pos : open);
    if (open == std::string_view::npos || close == std::string_view::npos || close <= open)
        return false;
    int idx = 0;
    std::size_t p = open + 1;
    while (p < close && idx < maxCount)
    {
        while (p < close && (jsonText[p] == ' ' || jsonText[p] == ',' || jsonText[p] == '\t' || jsonText[p] == '\n' || jsonText[p] == '\r'))
            ++p;
        if (p >= close) break;
        int val = 0;
        bool anyDigit = false;
        while (p < close && jsonText[p] >= '0' && jsonText[p] <= '9')
        {
            anyDigit = true;
            val = val * 10 + (jsonText[p] - '0');
            ++p;
        }
        if (!anyDigit) return false;
        dst[idx++] = static_cast<std::uint8_t>(std::clamp(val, 0, 127));
    }
    return idx == maxCount;
}

int hexNibble(char c) noexcept
{
    if (c >= '0' && c <= '9') return c - '0';
    if (c >= 'a' && c <= 'f') return 10 + (c - 'a');
    if (c >= 'A' && c <= 'F') return 10 + (c - 'A');
    return -1;
}

bool parseHexBytes(std::string_view jsonText, std::string_view field, std::uint8_t* dst, int expectedBytes) noexcept
{
    const auto pos = jsonText.find(field);
    if (pos == std::string_view::npos) return false;
    const auto colon = jsonText.find(':', pos + field.size());
    if (colon == std::string_view::npos) return false;
    const auto q1 = jsonText.find('"', colon);
    if (q1 == std::string_view::npos) return false;
    const auto q2 = jsonText.find('"', q1 + 1);
    if (q2 == std::string_view::npos || q2 <= q1 + 1) return false;
    const auto hex = jsonText.substr(q1 + 1, q2 - q1 - 1);
    if (static_cast<int>(hex.size()) < expectedBytes * 2) return false;
    for (int i = 0; i < expectedBytes; ++i)
    {
        const int hi = hexNibble(hex[static_cast<std::size_t>(i * 2)]);
        const int lo = hexNibble(hex[static_cast<std::size_t>(i * 2 + 1)]);
        if (hi < 0 || lo < 0) return false;
        dst[i] = static_cast<std::uint8_t>(((hi << 4) | lo) & 0x7Fu);
    }
    return true;
}

void appendJsonEscaped(std::string& out, std::string_view text)
{
    for (char c : text)
    {
        if (c == '"' || c == '\\') out.push_back('\\');
        out.push_back(c);
    }
}

} // namespace

std::string serializePatchJson(const MikroViusPatch& patch)
{
    static constexpr char kHex[] = "0123456789ABCDEF";
    std::string out;
    out.reserve(1600);
    out += "{\"schemaVersion\":2,\"typeId\":\"mikrovius_synth\",\"presetName\":\"";
    const auto name = patch.getName();
    appendJsonEscaped(out, name);
    out += "\",\"name\":\"";
    appendJsonEscaped(out, name);
    out += "\",\"virusSyxHex\":\"";
    for (int i = 0; i < kPatchSize; ++i)
    {
        const std::uint8_t byte = patch.bytes[static_cast<std::size_t>(i)];
        out.push_back(kHex[(byte >> 4) & 0x0Fu]);
        out.push_back(kHex[byte & 0x0Fu]);
    }
    out += "\",\"bytes\":[";
    for (int i = 0; i < kPatchSize; ++i)
    {
        if (i > 0) out.push_back(',');
        out += std::to_string(static_cast<int>(patch.bytes[static_cast<std::size_t>(i)]));
    }
    out += "],\"shim\":[";
    for (int i = 0; i < kShimmerSize; ++i)
    {
        if (i > 0) out.push_back(',');
        out += std::to_string(static_cast<int>(patch.shim[static_cast<std::size_t>(i)]));
    }
    out += "]}";
    return out;
}

bool deserializePatchJson(std::string_view jsonText, MikroViusPatch& outPatch)
{
    std::uint32_t schemaVersion = 1u;
    if (!parseSchemaVersion(jsonText, schemaVersion))
        return false;

    MikroViusPatch parsed = makeInitPatch();
    const bool gotBytes = parseHexBytes(jsonText, "\"virusSyxHex\"", parsed.bytes.data(), kPatchSize)
                       || parseIntArray(jsonText, "\"bytes\"", parsed.bytes.data(), kPatchSize);
    if (!gotBytes)
        return false;
    (void)parseIntArray(jsonText, "\"shim\"", parsed.shim.data(), kShimmerSize);

    auto namePos = jsonText.find("\"presetName\"");
    std::size_t nameKeyLen = 12;
    if (namePos == std::string_view::npos) { namePos = jsonText.find("\"name\""); nameKeyLen = 6; }
    if (namePos != std::string_view::npos)
    {
        const auto colon = jsonText.find(':', namePos + nameKeyLen);
        const auto q1 = (colon != std::string_view::npos) ? jsonText.find('"', colon) : std::string_view::npos;
        if (q1 != std::string_view::npos)
        {
            std::string decodedName;
            for (std::size_t i = q1 + 1; i < jsonText.size(); ++i)
            {
                if (jsonText[i] == '\\' && i + 1 < jsonText.size()) { decodedName.push_back(jsonText[++i]); continue; }
                if (jsonText[i] == '"') break;
                decodedName.push_back(jsonText[i]);
            }
            if (!decodedName.empty())
                parsed.setName(decodedName);
        }
    }

    abd::bank::PresetMigrationPipeline<MikroViusPatch> pipeline;
    pipeline.addStep(1u, 2u, [](MikroViusPatch& p, std::string&) {
        for (auto& b : p.bytes) b &= 0x7Fu;
        for (auto& s : p.shim) s &= 0x7Fu;
        p.setName(p.getName());
        return true;
    });
    const auto res = pipeline.migrate(parsed, schemaVersion, kCurrentPatchSchemaVersion);
    if (!res.ok)
        return false;

    outPatch = parsed;
    return true;
}

} // namespace abd::mikrovius
