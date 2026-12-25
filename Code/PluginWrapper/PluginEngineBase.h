#pragma once

#include "IPluginEngine.h"
#include "ParamTextCodec.h"
#include "PluginBridgeJson.h"
#include "SpscQueue.h"
#include "SynthCore/EngineTypes.h"

#include <algorithm>
#include <cstddef>
#include <cstdint>
#include <cstring>
#include <span>
#include <string>
#include <string_view>

namespace abd::plugin
{

/**
 * @brief Reusable base class for concrete IPluginEngine adapters.
 *
 * Eliminates duplicated ISoundEngine stubs, key lookup, JSON state
 * serialization/deserialization, and RT-safe SPSC MIDI staging across synths.
 */
class PluginEngineBase : public IPluginEngine
{
public:
    ~PluginEngineBase() override = default;

    // --- Default ISoundEngine identity / modulation stubs ---
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }

    [[nodiscard]] const abd::engines::EngineControlInputDescriptor* getControlInputDescriptors(
        std::size_t& outCount) const noexcept override
    {
        outCount = 0;
        return nullptr;
    }

    void setControlInputs(const float* /*valuesByDestId*/, std::size_t /*arraySize*/) noexcept override {}
    void clearControlInputs() noexcept override {}
    void setTransportContext(const abd::engines::EngineTransportContext& /*ctx*/) noexcept override {}

    // --- Key-addressed parameter bridge via ParamDescriptor table ---
    bool setParamByKey(std::string_view key, float value) noexcept override
    {
        const std::size_t count = getParamCount();
        const ParamDescriptor* descs = getParamDescriptors();
        if (descs == nullptr)
            return false;
        for (std::size_t i = 0; i < count; ++i)
        {
            if (descs[i].key != nullptr && key == descs[i].key)
            {
                setParamByIndex(static_cast<std::uint32_t>(i), value);
                return true;
            }
        }
        return false;
    }

    [[nodiscard]] bool getParamByKey(std::string_view key, float& outValue) const noexcept override
    {
        const std::size_t count = getParamCount();
        const ParamDescriptor* descs = getParamDescriptors();
        if (descs == nullptr)
            return false;
        for (std::size_t i = 0; i < count; ++i)
        {
            if (descs[i].key != nullptr && key == descs[i].key)
            {
                outValue = getParamByIndex(static_cast<std::uint32_t>(i));
                return true;
            }
        }
        return false;
    }

    // --- Default contract-driven DAW value formatting & text parsing ---
    [[nodiscard]] bool formatParamValue(
        std::uint32_t index, double plainValue, char* outBuf, std::uint32_t outSize) const noexcept override
    {
        const ParamDescriptor* descs = getParamDescriptors();
        if (descs == nullptr || index >= getParamCount()) return false;
        return formatDescriptorValue(descs[index], plainValue, outBuf, outSize);
    }

    [[nodiscard]] bool parseParamText(
        std::uint32_t index, const char* text, double& outPlainValue) const noexcept override
    {
        const ParamDescriptor* descs = getParamDescriptors();
        if (descs == nullptr || index >= getParamCount()) return false;
        return parseDescriptorText(descs[index], text, outPlainValue);
    }

    // --- Default JSON state persistence via PluginBridgeJson ---
    [[nodiscard]] std::string serializeStateJson() const override
    {
        return serializeEngineStateJson(*this);
    }

    bool deserializeStateJson(std::string_view jsonText) override
    {
        return deserializeEngineStateJson(*this, jsonText);
    }

    // --- RT-safe SPSC MIDI staging ---
    void noteOn(int midiNote, float velocity01, float /*accent01*/ = 0.0f) noexcept override
    {
        stagedMidiQueue_.push(abd::synth::MidiEvent::noteOn(
            1, std::clamp(midiNote, 0, 127), std::clamp(velocity01, 0.0f, 1.0f)));
    }

    void noteOff(int midiNote) noexcept override
    {
        stagedMidiQueue_.push(abd::synth::MidiEvent::noteOff(
            1, std::clamp(midiNote, 0, 127), 0.0f));
    }

    void setSustainPedal(bool down) noexcept override
    {
        stagedMidiQueue_.push(abd::synth::MidiEvent::controller(1, 64, down ? 127 : 0));
    }

    void handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept override
    {
        if (data == nullptr || size == 0 || size > 3)
            return;
        abd::synth::MidiEvent ev {};
        std::memcpy(ev.data, data, size);
        ev.size = static_cast<std::uint8_t>(size);
        ev.samplePosition = 0;
        stagedMidiQueue_.push(ev);
    }

protected:
    std::size_t drainStagedMidi(std::span<abd::synth::MidiEvent> out) noexcept
    {
        std::size_t count = 0;
        while (count < out.size() && stagedMidiQueue_.pop(out[count]))
            ++count;
        return count;
    }

    void clearStagedMidi() noexcept
    {
        stagedMidiQueue_.clear();
    }

private:
    SpscQueue<abd::synth::MidiEvent, 256> stagedMidiQueue_;
};

} // namespace abd::plugin
