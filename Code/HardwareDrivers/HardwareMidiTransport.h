#pragma once

#include <chrono>
#include <condition_variable>
#include <cstdint>
#include <deque>
#include <functional>
#include <mutex>
#include <span>
#include <string>
#include <utility>
#include <vector>

namespace abd::hw
{

/**
 * @brief Outcome of a host hardware MIDI transport operation.
 */
struct TransportOutcome
{
    bool ok { false };
    std::string detail;
};

struct MidiPortInfo
{
    std::string id;
    std::string name;
};

struct MidiPortList
{
    std::vector<MidiPortInfo> inputs;
    std::vector<MidiPortInfo> outputs;
};

/**
 * @brief JUCE-free C++20 bidirectional hardware MIDI/SysEx transport.
 *
 * Bridges WebUI hardware sync requests (listPorts, selectPorts, send, listen)
 * with any host MIDI backend (JUCE AudioDeviceManager, libremidi, or test mocks)
 * and provides a CV-backed waitForSysEx() queue for synchronous firmware/dump tooling.
 */
class HardwareMidiTransport
{
public:
    using SendFunction = std::function<TransportOutcome(std::span<const std::uint8_t>)>;
    using ListenFunction = std::function<TransportOutcome()>;
    using PortListFunction = std::function<MidiPortList()>;
    using ReceiveSink = std::function<void(std::span<const std::uint8_t>)>;

    void bind(SendFunction send, ListenFunction listen, ReceiveSink sink)
    {
        sendFunction_ = std::move(send);
        listenFunction_ = std::move(listen);
        receiveSink_ = std::move(sink);
        listening_ = false;
        lastDetail_.clear();
        flushSysExQueue();
    }

    void unbind()
    {
        listening_ = false;
        sendFunction_ = {};
        listenFunction_ = {};
        portListFunction_ = {};
        receiveSink_ = {};
        lastDetail_.clear();
        flushSysExQueue();
    }

    void setPortListFunction(PortListFunction fn)
    {
        portListFunction_ = std::move(fn);
    }

    [[nodiscard]] MidiPortList listPorts() const
    {
        if (portListFunction_)
            return portListFunction_();
        return {};
    }

    void selectPorts(std::string outputId, std::string inputId)
    {
        selectedOutputId_ = std::move(outputId);
        selectedInputId_ = std::move(inputId);
        listening_ = false;
        lastDetail_.clear();
        flushSysExQueue();
    }

    [[nodiscard]] const std::string& getSelectedOutputId() const noexcept { return selectedOutputId_; }
    [[nodiscard]] const std::string& getSelectedInputId() const noexcept { return selectedInputId_; }
    [[nodiscard]] bool hasSelectedOutput() const noexcept { return !selectedOutputId_.empty(); }
    [[nodiscard]] bool hasSelectedInput() const noexcept { return !selectedInputId_.empty(); }

    void markInputUnavailable(std::string reason)
    {
        listening_ = false;
        lastDetail_ = std::move(reason);
    }

    [[nodiscard]] bool isBound() const noexcept { return static_cast<bool>(sendFunction_); }
    [[nodiscard]] bool isListening() const noexcept { return listening_; }
    [[nodiscard]] const std::string& getLastDetail() const noexcept { return lastDetail_; }

    bool send(std::span<const std::uint8_t> message)
    {
        if (message.empty())
            return fail("Empty MIDI message");
        if (!sendFunction_)
            return fail("No MIDI output device available for the hardware transfer");

        const auto outcome = sendFunction_(message);
        lastDetail_ = outcome.detail;
        return outcome.ok;
    }

    bool listen()
    {
        if (!listenFunction_)
            return fail("No MIDI input device available for the hardware transfer");

        const auto outcome = listenFunction_();
        listening_ = outcome.ok;
        lastDetail_ = outcome.detail;
        return outcome.ok;
    }

    void deliverIncoming(std::span<const std::uint8_t> message)
    {
        if (!listening_ || message.empty() || !receiveSink_)
            return;
        receiveSink_(message);
    }

    void flushSysExQueue()
    {
        std::lock_guard<std::mutex> lock(sysexMutex_);
        sysexQueue_.clear();
    }

    void deliverIncomingSysEx(std::span<const std::uint8_t> payloadWithoutF0F7)
    {
        std::vector<std::uint8_t> full;
        full.reserve(payloadWithoutF0F7.size() + 2u);
        full.push_back(0xF0u);
        full.insert(full.end(), payloadWithoutF0F7.begin(), payloadWithoutF0F7.end());
        full.push_back(0xF7u);

        {
            std::lock_guard<std::mutex> lock(sysexMutex_);
            if (sysexQueue_.size() < 64u)
                sysexQueue_.push_back(std::move(full));
        }
        sysexCv_.notify_one();
    }

    bool waitForSysEx(std::vector<std::uint8_t>& outSysEx, int timeoutMs)
    {
        const int clampedTimeout = timeoutMs > 0 ? timeoutMs : 0;
        std::unique_lock<std::mutex> lock(sysexMutex_);
        if (!sysexCv_.wait_for(
                lock,
                std::chrono::milliseconds(clampedTimeout),
                [this]() { return !sysexQueue_.empty(); }))
        {
            return false;
        }

        outSysEx = std::move(sysexQueue_.front());
        sysexQueue_.pop_front();
        return true;
    }

private:
    bool fail(std::string reason)
    {
        lastDetail_ = std::move(reason);
        return false;
    }

    SendFunction sendFunction_;
    ListenFunction listenFunction_;
    PortListFunction portListFunction_;
    ReceiveSink receiveSink_;
    bool listening_ { false };
    std::string lastDetail_;
    std::string selectedOutputId_;
    std::string selectedInputId_;

    std::mutex sysexMutex_;
    std::condition_variable sysexCv_;
    std::deque<std::vector<std::uint8_t>> sysexQueue_;
};

} // namespace abd::hw
