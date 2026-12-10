#pragma once

#include "AutoUpdater.h"

namespace ABDShared::detail
{

inline juce::String getPlatformAssetName(const AutoUpdaterConfig& config)
{
#if JUCE_WINDOWS
    return config.assetNames.windows;
#elif JUCE_MAC
    return config.assetNames.macos;
#elif JUCE_LINUX
    return config.assetNames.linux;
#else
    juce::ignoreUnused(config);
    return {};
#endif
}

inline bool parseReleaseJson(const juce::String& json,
                             const AutoUpdaterConfig& config,
                             AutoUpdater::UpdateInfo& outInfo,
                             juce::String& errorMessage)
{
    juce::var result;
    const auto parseResult = juce::JSON::parse(json, result);
    if (parseResult.failed())
    {
        errorMessage = "JSON parse error: " + parseResult.getErrorMessage();
        return false;
    }

    auto* obj = result.getDynamicObject();
    if (obj == nullptr)
    {
        errorMessage = "Invalid release JSON object";
        return false;
    }

    const juce::String tagName = obj->getProperty("tag_name").toString().trim();
    if (tagName.isEmpty())
    {
        const juce::String apiMsg = obj->getProperty("message").toString().trim();
        errorMessage = apiMsg.isNotEmpty()
            ? ("GitHub API error: " + apiMsg)
            : "Missing tag_name in release JSON";
        return false;
    }

    outInfo.version      = tagName;
    outInfo.releaseNotes = obj->getProperty("body").toString();
    outInfo.releaseDate  = obj->getProperty("published_at").toString();
    outInfo.isPrerelease = static_cast<bool>(obj->getProperty("prerelease"));

    const auto assets = obj->getProperty("assets");
    if (auto* assetArray = assets.getArray())
    {
        const juce::String targetAsset = getPlatformAssetName(config);
        if (targetAsset.isNotEmpty())
        {
            for (int i = 0; i < assetArray->size(); ++i)
            {
                auto* assetObj = assetArray->getUnchecked(i).getDynamicObject();
                if (assetObj == nullptr)
                    continue;

                const juce::String name = assetObj->getProperty("name").toString();
                if (name == targetAsset)
                {
                    outInfo.downloadUrl = assetObj->getProperty("browser_download_url").toString();
                    outInfo.fileName    = name;
                    break;
                }
            }
        }
    }

    if (outInfo.downloadUrl.isEmpty())
        outInfo.downloadUrl = obj->getProperty("html_url").toString();

    errorMessage.clear();
    return true;
}

inline bool isNewerVersion(const juce::String& remote, const juce::String& local)
{
    struct ParsedVersion
    {
        juce::Array<int> parts;
        juce::String prerelease;
    };

    auto parseVersion = [](const juce::String& raw) -> ParsedVersion {
        ParsedVersion parsed;
        auto clean = raw.trim();
        if (clean.startsWithIgnoreCase("v"))
            clean = clean.substring(1);

        const int dashIdx = clean.indexOfChar('-');
        const auto core = dashIdx >= 0 ? clean.substring(0, dashIdx) : clean;
        if (dashIdx >= 0)
            parsed.prerelease = clean.substring(dashIdx + 1).trim();

        const auto tokens = juce::StringArray::fromTokens(core, ".", "");
        for (const auto& t : tokens)
            parsed.parts.add(t.getIntValue());
        return parsed;
    };

    const auto r       = parseVersion(remote);
    const auto l       = parseVersion(local);
    const int numParts = juce::jmax(r.parts.size(), l.parts.size());

    for (int i = 0; i < numParts; ++i)
    {
        const int rv = i < r.parts.size() ? r.parts[i] : 0;
        const int lv = i < l.parts.size() ? l.parts[i] : 0;
        if (rv != lv)
            return rv > lv;
    }
    return r.prerelease.isEmpty() && l.prerelease.isNotEmpty();
}

} // namespace ABDShared::detail
