#pragma once

#include "PluginBridgeJson.h"

#include <string>
#include <string_view>

namespace abd::plugin
{

// The JS the host runs in the page for each event. The shim exposes the entry
// points (`window.__ABD_BRIDGE_HOST__`), so the page owns the payload shape and
// the host only sends values. A key or a JSON body can hold quotes, backslashes
// and control characters, so every string goes through jsonEscape here.
// Tests/BridgeEmitScriptTest.cpp checks that the result is still valid JS.

[[nodiscard]] inline std::string bridgeEmitParamChangedJs(std::string_view key, float value)
{
    return "window.__ABD_BRIDGE_HOST__?.paramChanged(\""
           + jsonEscape(key) + "\"," + std::to_string(value) + ");";
}

[[nodiscard]] inline std::string bridgeEmitStateRestoredJs(std::string_view stateJson)
{
    return "window.__ABD_BRIDGE_HOST__?.stateRestored(JSON.parse(\""
           + jsonEscape(stateJson) + "\"));";
}

[[nodiscard]] inline std::string bridgeEmitEventJs(std::string_view eventName, std::string_view jsonPayload)
{
    return "window.__ABD_BRIDGE_HOST__?.event(\"" + jsonEscape(eventName)
           + "\",JSON.parse(\"" + jsonEscape(jsonPayload) + "\"));";
}

} // namespace abd::plugin
