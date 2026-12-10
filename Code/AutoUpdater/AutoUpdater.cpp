#include "AutoUpdater.h"
#include "AutoUpdaterHttp.h"
#include "AutoUpdaterJson.h"

#include <cstdlib>
#include <fstream>
#include <sstream>

namespace ABDShared
{

namespace
{
[[nodiscard]] std::filesystem::path getAppDataRoot()
{
#if defined(_WIN32)
    char* appData = nullptr;
    std::size_t len = 0;
    if (_dupenv_s(&appData, &len, "APPDATA") == 0 && appData != nullptr)
    {
        std::filesystem::path p(appData);
        std::free(appData);
        return p;
    }
#elif defined(__APPLE__)
    if (const char* home = std::getenv("HOME"))
        return std::filesystem::path(home) / "Library" / "Application Support";
#else
    if (const char* xdg = std::getenv("XDG_CONFIG_HOME"))
        return std::filesystem::path(xdg);
    if (const char* home = std::getenv("HOME"))
        return std::filesystem::path(home) / ".config";
#endif
    return std::filesystem::temp_directory_path();
}
} // namespace

AutoUpdater::AutoUpdater(const AutoUpdaterConfig& cfg)
    : config(cfg),
      checkIntervalHours(cfg.checkIntervalHours > 1 ? cfg.checkIntervalHours : 1)
{
    loadLastCheckTime();

    if (config.checkOnStartup)
    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        checkRequested = true;
    }

    workerThread = std::thread(&AutoUpdater::workerLoop, this);
}

AutoUpdater::~AutoUpdater()
{
    if (alive != nullptr)
        alive->store(false, std::memory_order_release);

    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        stopRequested = true;
    }
    wakeCv.notify_all();

    if (workerThread.joinable())
        workerThread.join();
}

void AutoUpdater::checkForUpdates(bool silent)
{
    if (!enabled.load(std::memory_order_acquire))
    {
        if (!silent)
        {
            UpdateInfo info;
            info.version      = config.currentVersion;
            info.checkFailed  = true;
            info.errorMessage = "Auto-updater is disabled";
            dispatchNotification(info, true);
        }
        return;
    }

    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        checkRequested = true;
        if (!silent)
            manualCheckRequested = true;
    }

    wakeCv.notify_all();
}

void AutoUpdater::setCheckInterval(int hours)
{
    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        checkIntervalHours = hours > 1 ? hours : 1;
    }

    wakeCv.notify_all();
}

void AutoUpdater::setEnabled(bool shouldEnable)
{
    enabled.store(shouldEnable, std::memory_order_release);
    if (shouldEnable && config.checkOnStartup)
        checkForUpdates(true);
}

AutoUpdater::UpdateInfo AutoUpdater::getLastUpdateInfo() const
{
    const std::lock_guard<std::mutex> lock(stateMutex);
    return lastUpdateInfo;
}

std::string AutoUpdater::getStatusJson() const
{
    UpdateInfo info;
    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        info = lastUpdateInfo;
    }
    if (info.version.empty() && !info.checkFailed)
        return "{}";
    return toJson(info, config.currentVersion, updateAvailable.load(std::memory_order_acquire), false);
}

std::string AutoUpdater::toJson(const UpdateInfo& info,
                                const std::string& currentVersion,
                                bool updateAvail,
                                bool isManualCheck)
{
    return detail::formatUpdateInfoJson(info, currentVersion, updateAvail, isManualCheck);
}

bool AutoUpdater::openUrlInBrowser(const std::string& url)
{
    return detail::openUrlPlatform(url);
}

void AutoUpdater::setUpdateCallback(UpdateCallback callback)
{
    const std::lock_guard<std::mutex> lock(stateMutex);
    updateCallback = std::move(callback);
}

void AutoUpdater::workerLoop()
{
    bool firstIteration = true;

    while (true)
    {
        bool shouldCheck = false;
        bool wasManual   = false;

        {
            std::unique_lock<std::mutex> lock(stateMutex);
            if (stopRequested)
                return;

            const auto now = std::chrono::system_clock::now();
            const auto elapsedHours = std::chrono::duration_cast<std::chrono::hours>(now - lastCheckTime).count();
            const bool periodicDue = !firstIteration
                && enabled.load(std::memory_order_acquire)
                && (elapsedHours >= checkIntervalHours);

            if (checkRequested || periodicDue)
            {
                shouldCheck          = true;
                wasManual            = manualCheckRequested;
                checkRequested       = false;
                manualCheckRequested = false;
            }
        }

        firstIteration = false;

        if (shouldCheck)
            performCheck(wasManual);

        std::unique_lock<std::mutex> lock(stateMutex);
        if (stopRequested)
            return;
        if (!checkRequested)
            wakeCv.wait_for(lock, std::chrono::hours(1), [this]() { return stopRequested || checkRequested; });
        if (stopRequested)
            return;
    }
}

void AutoUpdater::performCheck(bool wasManual)
{
    const int maxAttempts = config.fetchAttempts > 1 ? config.fetchAttempts : 1;
    const int retryMs     = config.retryDelayMs > 50 ? config.retryDelayMs : 50;

    UpdateInfo info;
    std::string errorMessage;

    for (int attempt = 1; attempt <= maxAttempts; ++attempt)
    {
        {
            const std::lock_guard<std::mutex> lock(stateMutex);
            if (stopRequested)
                return;
        }

        info = UpdateInfo{};
        if (fetchLatestRelease(info, errorMessage))
        {
            const auto now = std::chrono::system_clock::now();
            {
                const std::lock_guard<std::mutex> lock(stateMutex);
                lastUpdateInfo = info;
                lastCheckTime  = now;
            }
            saveLastCheckTime(now);

            const bool newer = (!info.isPrerelease || config.allowPrerelease)
                && detail::isNewerVersion(info.version, config.currentVersion);
            updateAvailable.store(newer, std::memory_order_release);

            if (newer || wasManual)
                dispatchNotification(info, wasManual);

            return;
        }

        if (attempt < maxAttempts)
        {
            log("[AutoUpdater] Check failed (" + errorMessage + "), retry "
                + std::to_string(attempt) + "/" + std::to_string(maxAttempts));
            std::unique_lock<std::mutex> lock(stateMutex);
            wakeCv.wait_for(lock, std::chrono::milliseconds(retryMs), [this]() { return stopRequested; });
            if (stopRequested)
                return;
        }
    }

    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        if (stopRequested)
            return;
    }

    updateAvailable.store(false, std::memory_order_release);

    // Un chequeo que no se pudo completar NO es "al dia": se notifica el fallo
    // con checkFailed/errorMessage para que la UI pida reintentar.
    info.version      = config.currentVersion;
    info.checkFailed  = true;
    info.errorMessage = errorMessage;

    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        lastUpdateInfo = info;
    }

    if (wasManual)
        dispatchNotification(info, true);
    else
        log("[AutoUpdater] Update check failed: " + errorMessage);
}

bool AutoUpdater::fetchLatestRelease(UpdateInfo& outInfo, std::string& errorMessage)
{
    const std::string targetUrl = !config.manifestUrl.empty()
        ? config.manifestUrl
        : (config.apiUrl + config.repoOwner + "/" + config.repoName + "/releases/latest");
    const int timeoutMs = config.connectionTimeoutMs > 100 ? config.connectionTimeoutMs : 4000;

    const auto http = detail::httpGetUrl(targetUrl, config.userAgent, timeoutMs);
    if (!http.transportOk)
    {
        errorMessage = !http.transportError.empty() ? http.transportError : "Failed to connect to GitHub API";
        log("[AutoUpdater] " + errorMessage);
        return false;
    }

    if (http.statusCode >= 400)
    {
        UpdateInfo errInfo;
        std::string apiError;
        if (!http.body.empty() && !detail::parseReleaseJson(http.body, config, errInfo, apiError) && !apiError.empty())
            errorMessage = "GitHub API HTTP " + std::to_string(http.statusCode) + ": " + apiError;
        else
            errorMessage = "GitHub API HTTP " + std::to_string(http.statusCode);
        log("[AutoUpdater] " + errorMessage);
        return false;
    }

    if (http.body.empty())
    {
        errorMessage = "Empty response from GitHub API";
        log("[AutoUpdater] " + errorMessage);
        return false;
    }

    if (!detail::parseReleaseJson(http.body, config, outInfo, errorMessage))
    {
        log("[AutoUpdater] " + errorMessage);
        return false;
    }

    return true;
}

void AutoUpdater::dispatchNotification(const UpdateInfo& info, bool isManualCheck)
{
    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        if (stopRequested)
            return;
    }

    if (config.dispatchToUi)
    {
        auto aliveFlag = alive;
        config.dispatchToUi([this, aliveFlag, info, isManualCheck]()
        {
            if (!aliveFlag->load(std::memory_order_acquire))
                return;

            notifyUpdateAvailable(info, isManualCheck);
        });
        return;
    }

    notifyUpdateAvailable(info, isManualCheck);
}

void AutoUpdater::notifyUpdateAvailable(const UpdateInfo& info, bool isManualCheck)
{
    UpdateCallback cb;
    {
        const std::lock_guard<std::mutex> lock(stateMutex);
        cb = updateCallback;
    }

    if (cb)
    {
        cb(info, isManualCheck);
    }
    else
    {
        if (info.checkFailed)
            log("[AutoUpdater] Update check failed: " + info.errorMessage);
        else
            log("[AutoUpdater] Update available: " + info.version + " (current: " + config.currentVersion + ")");
    }
}

void AutoUpdater::log(const std::string& message)
{
    if (config.logCallback)
        config.logCallback(message);
}

std::filesystem::path AutoUpdater::getStateFile() const
{
    const std::string folder = !config.appName.empty() ? config.appName : "ABDShared";
    return getAppDataRoot() / folder / "updater_state.json";
}

void AutoUpdater::saveLastCheckTime(std::chrono::system_clock::time_point timestamp)
{
    try
    {
        const auto file = getStateFile();
        std::filesystem::create_directories(file.parent_path());
        const auto secs = std::chrono::duration_cast<std::chrono::seconds>(timestamp.time_since_epoch()).count();
        std::ofstream out(file, std::ios::trunc);
        if (out)
            out << "{\"lastCheckEpoch\":" << secs << "}";
    }
    catch (...)
    {
    }
}

void AutoUpdater::loadLastCheckTime()
{
    try
    {
        const auto file = getStateFile();
        if (!std::filesystem::exists(file))
            return;
        std::ifstream in(file);
        if (!in)
            return;
        std::ostringstream ss;
        ss << in.rdbuf();
        const auto parsed = choc::json::parse(ss.str());
        if (parsed.isObject() && parsed.hasObjectMember("lastCheckEpoch"))
        {
            const auto secs = parsed["lastCheckEpoch"].getWithDefault<int64_t>(0);
            if (secs > 0)
            {
                const std::lock_guard<std::mutex> lock(stateMutex);
                lastCheckTime = std::chrono::system_clock::time_point(std::chrono::seconds(secs));
            }
        }
    }
    catch (...)
    {
    }
}

} // namespace ABDShared
