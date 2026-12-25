#pragma once

#include "AutoUpdater.h"
#include <choc/text/choc_JSON.h>
#include <cctype>
#include <cstdlib>
#include <string>
#include <string_view>
#include <vector>

namespace ABDShared::detail
{

[[nodiscard]] inline std::string trimCopy(std::string_view sv)
{
    while (!sv.empty() && std::isspace(static_cast<unsigned char>(sv.front())))
        sv.remove_prefix(1);
    while (!sv.empty() && std::isspace(static_cast<unsigned char>(sv.back())))
        sv.remove_suffix(1);
    return std::string(sv);
}

[[nodiscard]] inline std::string getPlatformKey()
{
#if defined(_WIN32)
    return "windows";
#elif defined(__APPLE__)
    return "macos";
#elif defined(__linux__)
    return "linux";
#else
    return {};
#endif
}

[[nodiscard]] inline std::string getPlatformAssetName(const AutoUpdaterConfig& config)
{
#if defined(_WIN32)
    return config.assetNames.windows;
#elif defined(__APPLE__)
    return config.assetNames.macos;
#elif defined(__linux__)
    return config.assetNames.linux;
#else
    (void) config;
    return {};
#endif
}

[[nodiscard]] inline std::string extractFileNameFromUrl(std::string_view url)
{
    const auto query = url.find('?');
    if (query != std::string_view::npos)
        url = url.substr(0, query);
    const auto slash = url.rfind('/');
    if (slash == std::string_view::npos || slash + 1 >= url.size())
        return {};
    return std::string(url.substr(slash + 1));
}

[[nodiscard]] inline bool isNewerVersion(const std::string& remote, const std::string& local);

[[nodiscard]] inline int channelRank(std::string_view ch) noexcept
{
    if (ch == "alpha") return 2;
    if (ch == "beta") return 1;
    return 0;
}

[[nodiscard]] inline bool parseManifestJson(const choc::value::Value& parsed,
                                            const AutoUpdaterConfig& config,
                                            AutoUpdater::UpdateInfo& outInfo,
                                            std::string& errorMessage)
{
    choc::value::Value selected = parsed;
    if (parsed.hasObjectMember("channels") && parsed["channels"].isObject())
    {
        const auto channelsObj = parsed["channels"];
        const int maxRank = config.allowPrerelease
            ? std::max(1, channelRank(config.channel))
            : channelRank(config.channel);
        const char* order[] = { "prod", "beta", "alpha" };
        std::string bestVer;
        for (int i = 0; i <= maxRank && i < 3; ++i)
        {
            if (!channelsObj.hasObjectMember(order[i])) continue;
            const auto cand = channelsObj[order[i]];
            if (!cand.isObject()) continue;
            const std::string v = trimCopy(cand["version"].getWithDefault<std::string>({}));
            if (v.empty()) continue;
            if (bestVer.empty() || isNewerVersion(v, bestVer))
            {
                bestVer = v;
                selected = cand;
            }
        }
    }

    const std::string version = trimCopy(selected["version"].getWithDefault<std::string>({}));
    if (version.empty())
    {
        errorMessage = "Missing version in manifest JSON";
        return false;
    }

    outInfo.version      = version;
    outInfo.releaseNotes = selected.hasObjectMember("releaseNotes")
        ? selected["releaseNotes"].getWithDefault<std::string>({})
        : (selected.hasObjectMember("body") ? selected["body"].getWithDefault<std::string>({}) : std::string{});
    outInfo.releaseDate  = selected.hasObjectMember("publishedAt")
        ? selected["publishedAt"].getWithDefault<std::string>({})
        : (selected.hasObjectMember("published_at") ? selected["published_at"].getWithDefault<std::string>({}) : std::string{});
    outInfo.isPrerelease = selected.hasObjectMember("prerelease")
        ? selected["prerelease"].getWithDefault<bool>(false)
        : false;

    const std::string platformKey = getPlatformKey();
    if (!platformKey.empty() && selected.hasObjectMember("assets") && selected["assets"].isObject())
    {
        const auto assetsObj = selected["assets"];
        if (assetsObj.hasObjectMember(platformKey))
        {
            const std::string assetUrl = trimCopy(assetsObj[platformKey].getWithDefault<std::string>({}));
            if (!assetUrl.empty())
            {
                outInfo.downloadUrl = assetUrl;
                outInfo.fileName    = extractFileNameFromUrl(assetUrl);
            }
        }
    }

    if (outInfo.downloadUrl.empty() && selected.hasObjectMember("downloadUrl"))
        outInfo.downloadUrl = trimCopy(selected["downloadUrl"].getWithDefault<std::string>({}));
    if (outInfo.downloadUrl.empty() && selected.hasObjectMember("releaseUrl"))
        outInfo.downloadUrl = trimCopy(selected["releaseUrl"].getWithDefault<std::string>({}));
    if (outInfo.downloadUrl.empty() && selected.hasObjectMember("html_url"))
        outInfo.downloadUrl = trimCopy(selected["html_url"].getWithDefault<std::string>({}));

    errorMessage.clear();
    return true;
}

[[nodiscard]] inline bool parseReleaseJson(const std::string& json,
                                           const AutoUpdaterConfig& config,
                                           AutoUpdater::UpdateInfo& outInfo,
                                           std::string& errorMessage)
{
    choc::value::Value parsed;
    try
    {
        parsed = choc::json::parse(json);
    }
    catch (const std::exception& e)
    {
        errorMessage = std::string("JSON parse error: ") + e.what();
        return false;
    }

    if (!parsed.isObject())
    {
        errorMessage = "Invalid release JSON object";
        return false;
    }

    if (parsed.hasObjectMember("version") && !parsed.hasObjectMember("tag_name"))
        return parseManifestJson(parsed, config, outInfo, errorMessage);

    const std::string tagName = parsed.hasObjectMember("tag_name")
        ? trimCopy(parsed["tag_name"].getWithDefault<std::string>({}))
        : std::string{};

    if (tagName.empty())
    {
        const std::string apiMsg = parsed.hasObjectMember("message")
            ? trimCopy(parsed["message"].getWithDefault<std::string>({}))
            : std::string{};
        errorMessage = !apiMsg.empty()
            ? ("GitHub API error: " + apiMsg)
            : "Missing tag_name in release JSON";
        return false;
    }

    outInfo.version      = tagName;
    outInfo.releaseNotes = parsed.hasObjectMember("body")
        ? parsed["body"].getWithDefault<std::string>({})
        : std::string{};
    outInfo.releaseDate  = parsed.hasObjectMember("published_at")
        ? parsed["published_at"].getWithDefault<std::string>({})
        : std::string{};
    outInfo.isPrerelease = parsed.hasObjectMember("prerelease")
        ? parsed["prerelease"].getWithDefault<bool>(false)
        : false;

    if (parsed.hasObjectMember("assets") && parsed["assets"].isArray())
    {
        const auto assetsView = parsed["assets"];
        const std::string targetAsset = getPlatformAssetName(config);
        if (!targetAsset.empty())
        {
            const auto n = assetsView.size();
            for (uint32_t i = 0; i < n; ++i)
            {
                const auto assetObj = assetsView[i];
                if (!assetObj.isObject())
                    continue;
                const std::string name = assetObj.hasObjectMember("name")
                    ? assetObj["name"].getWithDefault<std::string>({})
                    : std::string{};
                if (name == targetAsset)
                {
                    outInfo.downloadUrl = assetObj.hasObjectMember("browser_download_url")
                        ? assetObj["browser_download_url"].getWithDefault<std::string>({})
                        : std::string{};
                    outInfo.fileName = name;
                    break;
                }
            }
        }
    }

    if (outInfo.downloadUrl.empty() && parsed.hasObjectMember("html_url"))
        outInfo.downloadUrl = parsed["html_url"].getWithDefault<std::string>({});

    errorMessage.clear();
    return true;
}

[[nodiscard]] inline bool isNewerVersion(const std::string& remote, const std::string& local)
{
    struct ParsedVersion
    {
        std::vector<int> parts;
        std::string prerelease;
    };

    auto parseVersion = [](const std::string& raw) -> ParsedVersion {
        ParsedVersion p;
        std::string clean = trimCopy(raw);
        if (!clean.empty() && (clean[0] == 'v' || clean[0] == 'V'))
            clean.erase(0, 1);

        const auto dashPos = clean.find('-');
        const std::string core = dashPos != std::string::npos ? clean.substr(0, dashPos) : clean;
        if (dashPos != std::string::npos)
            p.prerelease = trimCopy(clean.substr(dashPos + 1));

        std::size_t start = 0;
        while (start <= core.size())
        {
            const auto dot = core.find('.', start);
            const auto token = dot == std::string::npos
                ? core.substr(start)
                : core.substr(start, dot - start);
            int num = 0;
            if (!token.empty())
                num = std::atoi(token.c_str());
            p.parts.push_back(num);
            if (dot == std::string::npos)
                break;
            start = dot + 1;
        }
        return p;
    };

    const auto r = parseVersion(remote);
    const auto l = parseVersion(local);
    const auto numParts = r.parts.size() > l.parts.size() ? r.parts.size() : l.parts.size();

    for (std::size_t i = 0; i < numParts; ++i)
    {
        const int rv = i < r.parts.size() ? r.parts[i] : 0;
        const int lv = i < l.parts.size() ? l.parts[i] : 0;
        if (rv != lv)
            return rv > lv;
    }
    if (r.prerelease == l.prerelease)
        return false;
    if (r.prerelease.empty())
        return true;
    if (l.prerelease.empty())
        return false;
    return r.prerelease > l.prerelease;
}

[[nodiscard]] inline std::string formatUpdateInfoJson(const AutoUpdater::UpdateInfo& info,
                                                      const std::string& currentVersion,
                                                      bool updateAvailable,
                                                      bool isManualCheck)
{
    auto obj = choc::json::create(
        "currentVersion", currentVersion,
        "latestVersion", !info.version.empty() ? info.version : currentVersion,
        "isUpdateAvailable", updateAvailable,
        "downloadUrl", info.downloadUrl,
        "releaseNotes", info.releaseNotes,
        "isManualCheck", isManualCheck,
        "checkFailed", info.checkFailed,
        "errorMessage", info.errorMessage);
    return choc::json::toString(obj, false);
}

} // namespace ABDShared::detail
