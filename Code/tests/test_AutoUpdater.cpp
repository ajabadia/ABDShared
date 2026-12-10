#include "AutoUpdater/AutoUpdater.h"
#include "AutoUpdater/AutoUpdaterJson.h"

#include <atomic>
#include <cassert>
#include <chrono>
#include <condition_variable>
#include <iostream>
#include <mutex>
#include <string>

int main(int argc, char** argv)
{
    using namespace ABDShared;
    using namespace ABDShared::detail;

    // 1. SemVer comparison (including leading 'v' and prerelease tags)
    assert(isNewerVersion("v2.1.0", "2.0.0") == true);
    assert(isNewerVersion("V2.0.1", "v2.0.0") == true);
    assert(isNewerVersion("2.0.0", "2.0.0-beta.1") == true);
    assert(isNewerVersion("2.0.0-beta.1", "2.0.0") == false);
    assert(isNewerVersion("1.9.9", "2.0.0") == false);
    assert(isNewerVersion("v1.0.0", "1.0.0") == false);

    // 2. parseReleaseJson: valid release with platform asset match
    AutoUpdaterConfig cfg;
    cfg.currentVersion     = "1.0.0";
    cfg.repoOwner          = "ajabadia";
    cfg.repoName           = "TestSynth";
    cfg.appName            = "TestSynthUpdaterUnit";
    cfg.checkOnStartup     = false;
    cfg.assetNames.windows = "TestSynth_Win_x64.zip";
    cfg.assetNames.macos   = "TestSynth_macOS.dmg";
    cfg.assetNames.linux   = "TestSynth_Linux.AppImage";

    const std::string releaseJson = R"JSON({
        "tag_name": "v1.2.0",
        "body": "Bug fixes",
        "published_at": "2026-12-09T10:00:00Z",
        "prerelease": false,
        "html_url": "https://github.com/ajabadia/TestSynth/releases/tag/v1.2.0",
        "assets": [
            { "name": "TestSynth_Win_x64.zip", "browser_download_url": "https://example.com/win.zip" },
            { "name": "TestSynth_macOS.dmg", "browser_download_url": "https://example.com/mac.dmg" },
            { "name": "TestSynth_Linux.AppImage", "browser_download_url": "https://example.com/lin.AppImage" }
        ]
    })JSON";

    AutoUpdater::UpdateInfo info;
    std::string err;
    assert(parseReleaseJson(releaseJson, cfg, info, err) == true);
    assert(err.empty());
    assert(info.version == "v1.2.0");
    assert(info.releaseNotes == "Bug fixes");
    assert(!info.downloadUrl.empty());

    // 3. parseReleaseJson: fallback to html_url when no asset matches
    AutoUpdaterConfig cfgNoAsset = cfg;
    cfgNoAsset.assetNames = {};
    AutoUpdater::UpdateInfo infoFallback;
    assert(parseReleaseJson(releaseJson, cfgNoAsset, infoFallback, err) == true);
    assert(infoFallback.downloadUrl == "https://github.com/ajabadia/TestSynth/releases/tag/v1.2.0");

    // 4. parseReleaseJson: GitHub API error JSON & malformed JSON
    AutoUpdater::UpdateInfo errInfo;
    assert(parseReleaseJson(R"({"message":"Not Found"})", cfg, errInfo, err) == false);
    assert(err.find("Not Found") != std::string::npos);
    assert(parseReleaseJson("{broken json", cfg, errInfo, err) == false);
    assert(err.find("JSON parse error") != std::string::npos);

    // 5. AutoUpdater lifecycle + disabled manual check + dispatchToUi + JSON serialization
    std::atomic<bool> dispatched { false };
    std::atomic<bool> callbackCalled { false };
    cfg.dispatchToUi = [&](std::function<void()> fn) {
        dispatched.store(true);
        fn();
    };

    {
        AutoUpdater updater(cfg);
        assert(updater.getCurrentVersion() == "1.0.0");
        assert(updater.getStatusJson() == "{}");

        updater.setUpdateCallback([&](const AutoUpdater::UpdateInfo& cbInfo, bool isManual) {
            assert(isManual == true);
            assert(cbInfo.checkFailed == true);
            assert(cbInfo.errorMessage == "Auto-updater is disabled");
            const std::string json = AutoUpdater::toJson(cbInfo, "1.0.0", false, true);
            const auto parsed = choc::json::parse(json);
            assert(parsed.isObject());
            assert(parsed["checkFailed"].getWithDefault<bool>(false) == true);
            assert(parsed["isUpdateAvailable"].getWithDefault<bool>(true) == false);
            assert(parsed["isManualCheck"].getWithDefault<bool>(false) == true);
            assert(parsed["currentVersion"].getWithDefault<std::string>({}) == "1.0.0");
            assert(parsed["errorMessage"].getWithDefault<std::string>({}) == "Auto-updater is disabled");
            callbackCalled.store(true);
        });

        updater.setEnabled(false);
        updater.checkForUpdates(false);
        assert(dispatched.load() == true);
        assert(callbackCalled.load() == true);
    }

    // 6. parseReleaseJson: centralized manifest schema (platform asset + releaseUrl fallback + prerelease)
    const std::string manifestWithAssets = R"({
        "version": "0.2.0",
        "prerelease": false,
        "publishedAt": "2026-12-09T14:00:00Z",
        "releaseNotes": "Centralized manifest test",
        "releaseUrl": "https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.2.0",
        "assets": {
            "windows": "https://github.com/ajabadia/ABDSynths-releases/releases/download/abdmodular-v0.2.0/ABDModular-0.2.0-win64.zip",
            "macos": "https://github.com/ajabadia/ABDSynths-releases/releases/download/abdmodular-v0.2.0/ABDModular-0.2.0-macos.dmg",
            "linux": "https://github.com/ajabadia/ABDSynths-releases/releases/download/abdmodular-v0.2.0/ABDModular-0.2.0-linux.tar.gz"
        }
    })";
    AutoUpdater::UpdateInfo manInfo;
    assert(parseReleaseJson(manifestWithAssets, cfg, manInfo, err) == true);
    assert(manInfo.version == "0.2.0");
    assert(manInfo.releaseNotes == "Centralized manifest test");
    assert(manInfo.releaseDate == "2026-12-09T14:00:00Z");
    assert(manInfo.isPrerelease == false);
    assert(!manInfo.downloadUrl.empty());
    assert(!manInfo.fileName.empty());

    const std::string manifestFallbackPre = R"({
        "version": "0.3.0-beta.1",
        "prerelease": true,
        "releaseUrl": "https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.3.0-beta.1",
        "assets": { "windows": "", "macos": "", "linux": "" }
    })";
    AutoUpdater::UpdateInfo manFallback;
    assert(parseReleaseJson(manifestFallbackPre, cfg, manFallback, err) == true);
    assert(manFallback.version == "0.3.0-beta.1");
    assert(manFallback.isPrerelease == true);
    assert(manFallback.downloadUrl == "https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.3.0-beta.1");
    assert(manFallback.fileName.empty());

    if (argc >= 4 && std::string(argv[1]) == "--live")
    {
        AutoUpdaterConfig liveCfg;
        liveCfg.currentVersion      = argv[3];
        liveCfg.manifestUrl         = argv[2];
        liveCfg.checkOnStartup      = false;
        liveCfg.appName             = "ABDAXModularTest";
        liveCfg.connectionTimeoutMs = 8000;
        liveCfg.fetchAttempts       = 2;

        std::mutex m;
        std::condition_variable cv;
        bool done = false;
        AutoUpdater::UpdateInfo liveInfo;
        bool liveAvail = false;

        AutoUpdater liveUpdater(liveCfg);
        liveUpdater.setUpdateCallback([&](const AutoUpdater::UpdateInfo& cbInfo, bool) {
            const std::lock_guard<std::mutex> lk(m);
            liveInfo  = cbInfo;
            liveAvail = liveUpdater.isUpdateAvailable();
            done      = true;
            cv.notify_all();
        });
        liveUpdater.checkForUpdates(false);

        std::unique_lock<std::mutex> lk(m);
        const bool ok = cv.wait_for(lk, std::chrono::seconds(15), [&]() { return done; });
        assert(ok == true);
        assert(liveInfo.checkFailed == false);
        assert(liveAvail == true);
        assert(!liveInfo.version.empty());
        assert(!liveInfo.downloadUrl.empty());
        std::cout << "test_AutoUpdater: live manifest OK -> latest=" << liveInfo.version
                  << " url=" << liveInfo.downloadUrl << "\n";
    }

    std::cout << "test_AutoUpdater: all assertions passed\n";
    return 0;
}
