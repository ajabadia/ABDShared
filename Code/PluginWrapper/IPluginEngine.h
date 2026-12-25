#pragma once

#include "SynthEngines/ISoundEngine.h"

#include <cstddef>
#include <cstdint>
#include <memory>
#include <span>
#include <string>
#include <string_view>

namespace abd::plugin
{

/**
 * @brief Bitmask flags for ParamDescriptor.
 */
enum ParamFlags : std::uint32_t
{
    kParamNone        = 0,
    kParamAutomatable = 1u << 0,
    kParamStepped     = 1u << 1,
    kParamBoolean     = 1u << 2,
    kParamHidden      = 1u << 3,
    kParamReadOnly    = 1u << 4,
    kParamModulatable = 1u << 5,
};

/**
 * @brief Single-source-of-truth descriptor for a plugin parameter.
 *
 * Shared across CLAP, VST3, VST2, AUv2, Standalone, and the WebUI bridge.
 */
struct ParamDescriptor
{
    std::uint32_t id { 0 };           ///< Stable CLAP parameter ID (never renumber once shipped)
    const char* key { "" };           ///< Canonical string key (JSON / WebUI / ISoundEngine)
    const char* name { "" };          ///< Human-readable display name
    const char* module { "" };        ///< Group path (e.g. "VCF", "OSC/Osc1")
    float minValue { 0.0f };          ///< Minimum plain value
    float maxValue { 1.0f };          ///< Maximum plain value
    float defaultValue { 0.0f };      ///< Default plain value
    std::uint32_t flags { kParamAutomatable };
    const char* unit { "" };          ///< Optional unit ("Hz", "ms", "dB", "%", "st")
    const char* const* choices { nullptr };
    std::uint16_t choiceCount { 0 };
};

/**
 * @brief Embedded static web asset served in-memory to CHOC WebView.
 */
struct EmbeddedResource
{
    const char* path { "" };          ///< URL path starting with '/' (e.g. "/index.html")
    const std::uint8_t* data { nullptr };
    std::size_t size { 0 };
    const char* mimeType { "application/octet-stream" };
};

/**
 * @brief Agnostic metadata describing a synthesizer plugin.
 */
struct PluginDescriptor
{
    const char* id { "com.abdsynths.synth" };
    const char* name { "ABD Synth" };
    const char* vendor { "ABD Synths" };
    const char* url { "https://abdsynths.com" };
    const char* version { "1.0.0" };
    const char* description { "ABD Synths Instrument" };
    std::uint32_t vst2UniqueId { 'ABDS' };  ///< 4-char FourCC for VST2
    std::uint32_t defaultWidth { 1280 };
    std::uint32_t defaultHeight { 800 };
    bool resizable { true };
    bool isSynth { true };
    std::uint32_t numInputChannels { 0 }; ///< 0 = pure instrument, 1/2 = mono/stereo audio input (FX/vocoder)
};

/**
 * @brief Extension of ISoundEngine for zero-alloc O(1) plugin parameter & WebUI integration.
 *
 * Keeps ISoundEngine intact so any engine can be hosted in both ABDMCX0X and PluginWrapper.
 */
class IPluginEngine : public abd::engines::ISoundEngine
{
public:
    ~IPluginEngine() override = default;

    // Indexed RT-safe parameter access (O(1), zero-alloc on audio thread)
    [[nodiscard]] virtual std::size_t getParamCount() const noexcept = 0;
    [[nodiscard]] virtual const ParamDescriptor* getParamDescriptors() const noexcept = 0;
    [[nodiscard]] virtual float getParamByIndex(std::uint32_t index) const noexcept = 0;
    virtual void setParamByIndex(std::uint32_t index, float plainValue) noexcept = 0;

    // Optional: note with its MIDI channel (1..16), so an instrument can keep
    // per-channel expression (MPE). The default keeps the old behaviour.
    virtual void noteOnChannel(int midiNote, float velocity01, int channel) noexcept { (void)channel; noteOn(midiNote, velocity01); }
    virtual void noteOffChannel(int midiNote, int channel) noexcept { (void)channel; noteOff(midiNote); }

    // Optional raw MIDI / SysEx hook (called on audio thread, RT-safe)
    virtual void handleRawMidi(const std::uint8_t* /*data*/, std::size_t /*size*/) noexcept {}

    // Optional in-memory .abdbank archive mount (used by WASM / standalone hosts)
    virtual bool mountBankMemory(const void* /*data*/, std::size_t /*sizeBytes*/) { return false; }

    // Optional instrument-specific WebUI RPC hook (called on GUI thread)
    // Returns JSON string response.
    virtual std::string handleCustomBridgeCall(std::string_view /*method*/, std::string_view /*argsJson*/)
    {
        return "{}";
    }

    // Optional latency & tail reporting (CLAP_EXT_LATENCY / CLAP_EXT_TAIL)
    [[nodiscard]] virtual std::uint32_t getLatencySamples() const noexcept { return 0; }
    [[nodiscard]] virtual std::uint32_t getTailSamples() const noexcept { return 0; }

    // Optional telemetry / scope hook (called on GUI thread)
    virtual std::string getTelemetryJson() const { return "{}"; }

    // Optional contract-driven DAW value formatting/parsing & native CLAP modulation/MPE
    [[nodiscard]] virtual bool formatParamValue(
        std::uint32_t /*index*/, double /*plainValue*/, char* /*outBuf*/, std::uint32_t /*outSize*/) const noexcept
    {
        return false;
    }

    [[nodiscard]] virtual bool parseParamText(
        std::uint32_t /*index*/, const char* /*text*/, double& /*outPlainValue*/) const noexcept
    {
        return false;
    }

    virtual void setParamModulation(std::uint32_t /*index*/, float /*modAmount*/) noexcept {}

    [[nodiscard]] virtual bool supportsNativeParamModulation() const noexcept { return false; }

    virtual void handleNoteExpression(
        int /*noteId*/, int /*key*/, int /*channel*/, std::uint32_t /*expressionId*/, double /*value*/) noexcept {}

    // Optional State Envelope v2 hooks (schema version, physical domain tag, aliases & legacy defaults)
    [[nodiscard]] virtual std::uint32_t getStateSchemaVersion() const noexcept { return 2u; }
    [[nodiscard]] virtual const char* getStateDomainTag() const noexcept { return "physical"; }
    [[nodiscard]] virtual std::int32_t resolveParamAliasIndex(std::string_view /*legacyKey*/) const noexcept { return -1; }
    [[nodiscard]] virtual bool getParamLegacyDefault(std::uint32_t /*index*/, float& /*outVal*/) const noexcept { return false; }
    virtual void migrateLegacyState(std::uint32_t /*fromVersion*/) noexcept {}
};

/**
 * @brief Registration entry points implemented once per concrete synthesizer.
 */
const PluginDescriptor& getPluginDescriptor();
std::unique_ptr<IPluginEngine> createPluginEngine();
std::span<const EmbeddedResource> getEmbeddedWebResources();

} // namespace abd::plugin
