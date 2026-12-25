#pragma once

#include <functional>
#include <string>

namespace ABDShared
{

struct AutoUpdaterConfig
{
    std::string currentVersion;

    std::string repoOwner = "ajabadia";
    std::string repoName;
    std::string apiUrl = "https://api.github.com/repos/";
    /// URL directa de un JSON estatico (manifestUrl). Si no esta vacio,
    /// sustituye a apiUrl + repoOwner + "/" + repoName + "/releases/latest".
    std::string manifestUrl;

    int checkIntervalHours  = 24;
    bool checkOnStartup     = true;
    bool allowPrerelease    = false;
    std::string channel     = "prod"; // "prod" | "beta" | "alpha"

    // Reintento por chequeo en el hilo worker AutoUpdater (1 = sin reintento),
    // sin bloquear el hilo de mensajes.
    int fetchAttempts       = 3;
    int retryDelayMs        = 500;
    int connectionTimeoutMs = 4000;

    std::string appName;
    std::string userAgent;

    struct PlatformAssets
    {
        std::string windows;
        std::string macos;
        std::string linux;
    };

    PlatformAssets assetNames;

    using LogCallback = std::function<void(const std::string&)>;
    LogCallback logCallback;

    /// Despachador opcional al hilo de UI del host.
    /// Si es nulo, las notificaciones se invocan directamente desde el hilo worker.
    using DispatchCallback = std::function<void(std::function<void()>)>;
    DispatchCallback dispatchToUi;
};

} // namespace ABDShared
