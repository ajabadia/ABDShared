#pragma once

#include "AutoUpdaterConfig.h"
#include <atomic>
#include <chrono>
#include <condition_variable>
#include <filesystem>
#include <functional>
#include <memory>
#include <mutex>
#include <string>
#include <thread>

namespace ABDShared
{

class AutoUpdater final
{
public:
    struct UpdateInfo
    {
        std::string version;
        std::string releaseNotes;
        std::string downloadUrl;
        std::string fileName;
        std::string sha256;
        std::string releaseDate;
        bool isPrerelease = false;

        /// true si la consulta no llego a completarse (red, timeout o JSON roto).
        /// Un chequeo fallido NO es "al dia": el consumidor debe mirar esto
        /// antes que isUpdateAvailable, que en ese caso vale false.
        bool checkFailed = false;
        std::string errorMessage;
    };

    explicit AutoUpdater(const AutoUpdaterConfig& config);
    ~AutoUpdater();

    AutoUpdater(const AutoUpdater&)            = delete;
    AutoUpdater& operator=(const AutoUpdater&) = delete;
    AutoUpdater(AutoUpdater&&)                 = delete;
    AutoUpdater& operator=(AutoUpdater&&)      = delete;

    void checkForUpdates(bool silent = false);
    void setCheckInterval(int hours);
    void setEnabled(bool enabled);
    [[nodiscard]] bool isEnabled() const noexcept { return enabled.load(std::memory_order_acquire); }
    [[nodiscard]] const std::string& getCurrentVersion() const noexcept { return config.currentVersion; }
    [[nodiscard]] UpdateInfo getLastUpdateInfo() const;
    [[nodiscard]] bool isUpdateAvailable() const noexcept { return updateAvailable.load(std::memory_order_acquire); }
    [[nodiscard]] std::string getStatusJson() const;

    [[nodiscard]] static std::string toJson(const UpdateInfo& info,
                                            const std::string& currentVersion,
                                            bool updateAvailable,
                                            bool isManualCheck);
    static bool openUrlInBrowser(const std::string& url);

    using UpdateCallback = std::function<void(const UpdateInfo&, bool isManualCheck)>;
    void setUpdateCallback(UpdateCallback callback);

private:
    void workerLoop();
    void performCheck(bool isManualCheck);
    bool fetchLatestRelease(UpdateInfo& outInfo, std::string& errorMessage);
    void dispatchNotification(const UpdateInfo& info, bool isManualCheck);
    void notifyUpdateAvailable(const UpdateInfo& info, bool isManualCheck);
    void log(const std::string& message);
    [[nodiscard]] std::filesystem::path getStateFile() const;
    void saveLastCheckTime(std::chrono::system_clock::time_point timestamp);
    void loadLastCheckTime();

    AutoUpdaterConfig config;
    mutable std::mutex stateMutex;
    std::condition_variable wakeCv;
    UpdateCallback updateCallback;
    UpdateInfo lastUpdateInfo;
    int checkIntervalHours    = 24;
    bool checkRequested       = false;
    bool manualCheckRequested = false;
    bool stopRequested        = false;
    std::atomic<bool> updateAvailable { false };
    std::atomic<bool> enabled { true };
    std::chrono::system_clock::time_point lastCheckTime {};
    std::shared_ptr<std::atomic<bool>> alive = std::make_shared<std::atomic<bool>>(true);
    std::thread workerThread;
};

} // namespace ABDShared
