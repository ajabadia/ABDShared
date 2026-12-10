/**
 * @file LibreMidiHardwareBackend.h
 * @brief 100% JUCE-free MidiHardwareBackend implementation over libremidi.
 */

#pragma once

#include "MidiHardwareBackend.h"

#include <libremidi/libremidi.hpp>

#include <algorithm>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

namespace abd::hwid
{

class LibreMidiHardwareBackend final : public MidiHardwareBackend
{
public:
    LibreMidiHardwareBackend()
    {
        refreshPorts();
    }

    ~LibreMidiHardwareBackend() override
    {
        stopListening();
    }

    std::string getOutputPortName() const override
    {
        std::lock_guard<std::mutex> lock(mutex);
        return currentOutName;
    }

    void sendBytes(const std::vector<uint8_t>& bytes) override
    {
        if (bytes.empty()) return;
        std::lock_guard<std::mutex> lock(mutex);
        if (!midiOut || !midiOut->is_port_open()) return;
        midiOut->send_message(bytes.data(), bytes.size());
    }

    void setReceiveCallback(std::function<void(const std::vector<uint8_t>&)> cb) override
    {
        std::lock_guard<std::mutex> lock(mutex);
        receiveCb = std::move(cb);
    }

    void startListening() override
    {
        std::lock_guard<std::mutex> lock(mutex);
        if (inPorts.empty()) return;

        const std::size_t idx = (selectedInIndex < inPorts.size()) ? selectedInIndex : 0;
        libremidi::input_configuration cfg;
        cfg.ignore_sysex = false;
        cfg.on_message = [this](const libremidi::message& msg)
        {
            std::function<void(const std::vector<uint8_t>&)> cb;
            {
                std::lock_guard<std::mutex> lk(mutex);
                cb = receiveCb;
            }
            if (cb)
            {
                std::vector<uint8_t> bytes(msg.bytes.begin(), msg.bytes.end());
                cb(bytes);
            }
        };
        midiIn = std::make_unique<libremidi::midi_in>(std::move(cfg));
        midiIn->open_port(inPorts[idx]);
    }

    void stopListening() override
    {
        std::lock_guard<std::mutex> lock(mutex);
        midiIn.reset();
    }

    void refreshPorts() override
    {
        std::lock_guard<std::mutex> lock(mutex);
        libremidi::observer obs;
        inPorts = obs.get_input_ports();
        outPorts = obs.get_output_ports();

        if (!outPorts.empty())
        {
            const std::size_t idx = (selectedOutIndex < outPorts.size()) ? selectedOutIndex : 0;
            midiOut = std::make_unique<libremidi::midi_out>();
            midiOut->open_port(outPorts[idx]);
            currentOutName = outPorts[idx].display_name;
        }
        else
        {
            midiOut.reset();
            currentOutName.clear();
        }
    }

    bool selectPortsByName(const std::string& inName, const std::string& outName)
    {
        stopListening();
        {
            std::lock_guard<std::mutex> lock(mutex);
            libremidi::observer obs;
            inPorts = obs.get_input_ports();
            outPorts = obs.get_output_ports();

            auto findIdx = [](const auto& ports, const std::string& target) -> std::size_t
            {
                if (target.empty()) return 0;
                for (std::size_t i = 0; i < ports.size(); ++i)
                {
                    if (ports[i].display_name.find(target) != std::string::npos)
                        return i;
                }
                return 0;
            };

            selectedInIndex = findIdx(inPorts, inName);
            selectedOutIndex = findIdx(outPorts, outName);

            if (!outPorts.empty())
            {
                midiOut = std::make_unique<libremidi::midi_out>();
                midiOut->open_port(outPorts[selectedOutIndex]);
                currentOutName = outPorts[selectedOutIndex].display_name;
            }
        }
        startListening();
        return !currentOutName.empty();
    }

private:
    mutable std::mutex mutex;
    std::vector<libremidi::input_port> inPorts;
    std::vector<libremidi::output_port> outPorts;
    std::size_t selectedInIndex { 0 };
    std::size_t selectedOutIndex { 0 };
    std::string currentOutName;
    std::unique_ptr<libremidi::midi_in> midiIn;
    std::unique_ptr<libremidi::midi_out> midiOut;
    std::function<void(const std::vector<uint8_t>&)> receiveCb;
};

} // namespace abd::hwid
