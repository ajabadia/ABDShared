#pragma once

#include "ChocWebViewHost.h"
#include "IPluginEngine.h"
#include "SpscQueue.h"

#include <clap/clap.h>
#include <clap/ext/latency.h>
#include <clap/ext/tail.h>

#include <array>
#include <atomic>
#include <cstdint>
#include <memory>
#include <span>
#include <string>
#include <string_view>
#include <unordered_map>
#include <vector>

namespace abd::plugin
{

/**
 * @brief Agnostic CLAP plugin wrapper hosting an injected IPluginEngine + CHOC WebView.
 */
class ClapPluginInstance
{
public:
    ClapPluginInstance(const clap_host_t* host,
                       const PluginDescriptor& desc,
                       std::unique_ptr<IPluginEngine> engine,
                       std::span<const EmbeddedResource> webResources);
    ~ClapPluginInstance();

    ClapPluginInstance(const ClapPluginInstance&) = delete;
    ClapPluginInstance& operator=(const ClapPluginInstance&) = delete;

    [[nodiscard]] const clap_plugin_t* clapPlugin() noexcept { return &plugin_; }
    [[nodiscard]] IPluginEngine& engine() noexcept { return *engine_; }
    [[nodiscard]] const PluginDescriptor& descriptor() const noexcept { return desc_; }

    // Direct helpers for Standalone / VST2 wrappers sharing the CLAP instance
    void flushGuiToAudioOnMainThread();
    void enqueueRawMidi(const std::uint8_t* data, std::size_t size) noexcept;

private:
    struct GuiToAudioEvent
    {
        enum class Type : std::uint8_t
        {
            ParamValue,
            GestureBegin,
            GestureEnd,
            NoteOn,
            NoteOff,
            Panic,
            RawMidi
        };

        Type type { Type::ParamValue };
        std::uint32_t index { 0 };
        float value { 0.0f };
        int note { 0 };
        std::uint8_t midiBytes[16] {};
        std::uint8_t midiSize { 0 };
    };

    struct SysexPacket
    {
        std::array<std::uint8_t, 1024> bytes {};
        std::uint16_t size { 0 };
    };

    struct AudioToGuiEvent
    {
        std::uint32_t index { 0 };
        float value { 0.0f };
        // Set by a controller message (CC, channel pressure, pitch bend) so the
        // page can learn it. midiLen == 0 means a parameter change.
        std::uint8_t midi[3] {};
        std::uint8_t midiLen { 0 };
    };

    // CLAP lifecycle
    bool init() noexcept;
    void destroy() noexcept;
    bool activate(double sampleRate, std::uint32_t minFrames, std::uint32_t maxFrames) noexcept;
    void deactivate() noexcept;
    bool startProcessing() noexcept;
    void stopProcessing() noexcept;
    void reset() noexcept;
    clap_process_status process(const clap_process_t* process) noexcept;
    const void* getExtension(const char* id) noexcept;
    void onMainThread() noexcept;

    // Event processing (audio thread)
    void handleClapEvent(const clap_event_header_t* hdr) noexcept;
    void drainGuiToAudioQueue(const clap_output_events_t* outEvents) noexcept;
    void drainGuiSysexQueue() noexcept;
    void flushAudioToGuiQueue();
    void syncParamCacheFromEngine();

    // Lookup helpers
    [[nodiscard]] std::int32_t findParamIndexById(clap_id id) const noexcept;
    [[nodiscard]] std::int32_t findParamIndexByKey(std::string_view key) const noexcept;

    const clap_host_t* host_ { nullptr };
    const clap_host_params_t* hostParams_ { nullptr };
    const PluginDescriptor& desc_;
    std::unique_ptr<IPluginEngine> engine_;
    std::span<const EmbeddedResource> webResources_;

    clap_plugin_t plugin_ {};
    clap_plugin_descriptor_t clapDesc_ {};
    const char* features_[4] { nullptr, nullptr, nullptr, nullptr };

    std::size_t paramCount_ { 0 };
    const ParamDescriptor* paramDescs_ { nullptr };
    std::unordered_map<clap_id, std::uint32_t> idToIndex_;
    std::unordered_map<std::string_view, std::uint32_t> keyToIndex_;
    std::vector<float> audioParamCache_;
    std::vector<float> audioParamMod_;

    std::vector<float> scratchL_;
    std::vector<float> scratchR_;
    std::atomic<bool> isActive_ { false };
    std::atomic<bool> isProcessing_ { false };
    std::atomic<bool> guiVisible_ { false };
    std::uint32_t telemetryTickDiv_ { 0 };
    std::string lastTelemetryJson_;

    SpscQueue<GuiToAudioEvent, 1024> guiToAudio_;
    SpscQueue<SysexPacket, 16> guiSysexQueue_;
    SpscQueue<AudioToGuiEvent, 1024> audioToGui_;

    std::unique_ptr<ChocWebViewHost> guiHost_;
    std::uint32_t guiWidth_ { 1280 };
    std::uint32_t guiHeight_ { 800 };

    // Static CLAP extension tables
    static const clap_plugin_audio_ports_t kAudioPortsExt;
    static const clap_plugin_note_ports_t kNotePortsExt;
    static const clap_plugin_params_t kParamsExt;
    static const clap_plugin_state_t kStateExt;
    static const clap_plugin_gui_t kGuiExt;
    static const clap_plugin_latency_t kLatencyExt;
    static const clap_plugin_tail_t kTailExt;
};

} // namespace abd::plugin
