/**
 * @file ColdStartWatch.h
 * @brief Shared WebView2 cold-start watchdog policy across ABDShared consumers.
 *
 * Prevents blank white editor windows on cold system/disk boots where WebView2
 * stalls before requesting any resource, while avoiding premature cancellation
 * of healthy slower boots (measured up to ~7.1s on loaded disks -> 10s threshold,
 * max 3 retries = 30s ceiling).
 */

#pragma once

#include <algorithm>

namespace abd::webui::coldstart
{

/** Navigation is retried if no resource/ready signal arrives within this window. */
inline constexpr double stallMs = 10000.0;

/** Maximum navigation retries (worst-case startup window: 10s x 3 = 30s). */
inline constexpr int maxRetries = 3;

/**
 * @brief Per-surface watchdog state kept across startup.
 */
struct Watcher
{
    int retries { 0 };
    double lastSignalMs { 0.0 };
};

/**
 * @brief Evaluates whether the caller should retry loading the root WebUI URL.
 *
 * @param watcher   Mutable watcher state for this WebView surface.
 * @param nowMs     Monotonic millisecond clock.
 * @param hasSignal True once at least one resource was served or ready event arrived.
 * @return True when navigation should be retried (updates retries and timestamp atomically).
 */
inline bool shouldRetry(Watcher& watcher, double nowMs, bool hasSignal) noexcept
{
    if (hasSignal)
    {
        watcher.lastSignalMs = nowMs;
        return false;
    }

    if (watcher.retries >= maxRetries)
        return false;

    if (std::max(nowMs, watcher.lastSignalMs) - watcher.lastSignalMs < stallMs)
        return false;

    ++watcher.retries;
    watcher.lastSignalMs = nowMs;
    return true;
}

} // namespace abd::webui::coldstart
