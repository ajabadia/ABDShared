#pragma once

#include "IPluginEngine.h"

#include <cstdint>
#include <functional>
#include <memory>
#include <span>
#include <string>
#include <string_view>

namespace choc::ui
{
class WebView;
}

namespace abd::plugin
{

/**
 * @brief Callbacks connecting ChocWebViewHost to the plugin host/processor.
 */
struct WebViewBridgeCallbacks
{
    std::function<void(std::string_view key, float value)> setParameter;
    std::function<void(std::string_view key)> beginGesture;
    std::function<void(std::string_view key)> endGesture;
    std::function<void(int note, float velocity01)> noteOn;
    std::function<void(int note)> noteOff;
    std::function<void()> panic;
    std::function<std::string()> getStateJson;
    std::function<bool(std::string_view json)> setStateJson;
    std::function<std::string(std::string_view method, std::string_view argsJson)> customCall;
    std::function<std::string()> getTelemetryJson;
    std::function<void()> onTimerTick;
};

/**
 * @brief Platform-agnostic CHOC WebView host with in-memory resource serving
 *        and unified `window.__ABD_BRIDGE__` JS <-> C++ messaging.
 */
class ChocWebViewHost
{
public:
    ChocWebViewHost(std::span<const EmbeddedResource> resources,
                    WebViewBridgeCallbacks callbacks,
                    bool enableDebug = false);
    ~ChocWebViewHost();

    ChocWebViewHost(const ChocWebViewHost&) = delete;
    ChocWebViewHost& operator=(const ChocWebViewHost&) = delete;

    [[nodiscard]] bool isLoaded() const noexcept;
    [[nodiscard]] void* getNativeViewHandle() const noexcept;

    bool attachToParent(void* nativeParentHandle);
    void detachFromParent();
    void setSize(std::uint32_t width, std::uint32_t height);
    void setVisible(bool visible);

    /// Push a parameter change to the WebUI (GUI thread only).
    void emitParamChanged(std::string_view key, float value);

    /// Push a full state restore event to the WebUI (GUI thread only).
    void emitStateRestored(std::string_view stateJson);

    /// Push an arbitrary named event with JSON payload to the WebUI (GUI thread only).
    void emitEvent(std::string_view eventName, std::string_view jsonPayload);

private:
    struct Impl;
    std::unique_ptr<Impl> impl_;
};

} // namespace abd::plugin
