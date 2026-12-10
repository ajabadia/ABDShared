#pragma once

#include <span>
#include <string_view>

namespace abd::webui
{

template <typename Context>
struct BridgeActionEntry
{
    std::string_view action;
    bool (*handler)(Context&, std::string_view payload);
};

/**
 * @brief Uniform table-driven WebView/calibration action dispatcher (replaces long if/else chains).
 */
template <typename Context>
[[nodiscard]] inline bool dispatchBridgeAction(
    std::span<const BridgeActionEntry<Context>> table,
    std::string_view action,
    Context& ctx,
    std::string_view payload = {})
{
    for (const auto& entry : table)
    {
        if (entry.action == action && entry.handler != nullptr)
            return entry.handler(ctx, payload);
    }
    return false;
}

} // namespace abd::webui
