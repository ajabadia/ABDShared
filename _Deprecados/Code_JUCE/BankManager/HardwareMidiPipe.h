#pragma once

#if !defined(ABD_NO_JUCE) && __has_include(<juce_core/juce_core.h>)
    #include <juce_core/juce_core.h>
    #define ABD_BM_HAS_JUCE 1
#else
    #define ABD_BM_HAS_JUCE 0
#endif

#include <cstdint>
#include <functional>
#include <string>
#include <vector>

namespace ABD::BankManager
{

/**
 * Transport-agnostic MIDI byte pipe for the WebUI bridge.
 *
 * The WebUI builds complete SysEx messages from the model contracts and sends
 * them through the WebView adapter as `hardware.send`; incoming bytes from the
 * hardware are forwarded to the WebUI as `hardware.receive` events. This class
 * knows nothing about MIDI devices — the host (plugin/editor) injects a
 * transport via setSendFunction().
 */
class HardwareMidiPipe
{
public:
#if ABD_BM_HAS_JUCE
    using ByteBuffer = juce::MemoryBlock;
    using ErrorString = juce::String;
#else
    using ByteBuffer = std::vector<std::uint8_t>;
    using ErrorString = std::string;
#endif

    /** Sends a complete message (typically one or more SysEx) to the hardware. */
    using SendFunction = std::function<bool(const ByteBuffer& message)>;
    /** Receives a complete message (typically one SysEx) from the hardware. */
    using ReceiveCallback = std::function<void(const ByteBuffer& message)>;

    void setSendFunction(SendFunction fn) { sendFunction = std::move(fn); }
    void setReceiveCallback(ReceiveCallback cb) { receiveCallback = std::move(cb); }

    /** Outgoing: WebUI -> hardware. Returns false (and reports an error) when no transport is available. */
    bool sendToHardware(const ByteBuffer& message)
    {
        if (!sendFunction)
        {
            lastError = "No MIDI transport available";
            return false;
        }
        if (isEmpty(message))
        {
            lastError = "Empty MIDI message";
            return false;
        }
        if (!sendFunction(message))
        {
            lastError = "MIDI transport failed to send";
            return false;
        }
        lastError = {};
        return true;
    }

    /** Incoming: hardware -> WebUI. No-op when the WebUI is not listening. */
    void receiveFromHardware(const ByteBuffer& message)
    {
        if (isEmpty(message) || receiveCallback == nullptr)
            return;
        receiveCallback(message);
    }

    const ErrorString& getLastError() const noexcept { return lastError; }

private:
    static bool isEmpty(const ByteBuffer& buf) noexcept
    {
#if ABD_BM_HAS_JUCE
        return buf.isEmpty();
#else
        return buf.empty();
#endif
    }

    SendFunction sendFunction;
    ReceiveCallback receiveCallback;
    ErrorString lastError;
};

} // namespace ABD::BankManager
