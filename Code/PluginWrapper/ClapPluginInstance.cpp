#include "ClapPluginInstance.h"
#include "GuiParamWrite.h"

#include <algorithm>
#include <cstdio>
#include <cstdlib>
#include <cstring>

namespace abd::plugin
{

namespace
{

ClapPluginInstance* fromPlugin(const clap_plugin_t* p) noexcept
{
    return p ? static_cast<ClapPluginInstance*>(p->plugin_data) : nullptr;
}

// Marks the audio thread as busy for as long as one process() call runs.
struct ProcessingGuard
{
    explicit ProcessingGuard(std::atomic<bool>& flag) noexcept : flag_(flag)
    {
        flag_.store(true, std::memory_order_release);
    }
    ~ProcessingGuard()
    {
        flag_.store(false, std::memory_order_release);
    }
    ProcessingGuard(const ProcessingGuard&) = delete;
    ProcessingGuard& operator=(const ProcessingGuard&) = delete;

private:
    std::atomic<bool>& flag_;
};

uint32_t toClapParamFlags(std::uint32_t f) noexcept
{
    uint32_t out = 0;
    if (f & kParamAutomatable) out |= CLAP_PARAM_IS_AUTOMATABLE;
    if (f & kParamStepped)     out |= CLAP_PARAM_IS_STEPPED;
    if (f & kParamBoolean)     out |= CLAP_PARAM_IS_STEPPED;
    if (f & kParamHidden)      out |= CLAP_PARAM_IS_HIDDEN;
    if (f & kParamReadOnly)    out |= CLAP_PARAM_IS_READONLY;
    return out;
}

// ============================================================================
// CLAP Audio Ports
// ============================================================================
uint32_t audioPortsCount(const clap_plugin_t* p, bool isInput) noexcept
{
    if (!isInput)
        return 1u;
    const auto* self = fromPlugin(p);
    return (self && self->descriptor().numInputChannels > 0u) ? 1u : 0u;
}

bool audioPortsGet(const clap_plugin_t* p, uint32_t index, bool isInput, clap_audio_port_info_t* info) noexcept
{
    if (index != 0 || !info)
        return false;
    if (isInput)
    {
        const auto* self = fromPlugin(p);
        const std::uint32_t ch = self ? self->descriptor().numInputChannels : 0u;
        if (ch == 0u)
            return false;
        std::memset(info, 0, sizeof(*info));
        info->id = 0;
        std::snprintf(info->name, sizeof(info->name), "Main In");
        info->flags = CLAP_AUDIO_PORT_IS_MAIN;
        const std::uint32_t clampedCh = std::min<std::uint32_t>(ch, 2u);
        info->channel_count = clampedCh;
        info->port_type = (clampedCh == 1u) ? CLAP_PORT_MONO : CLAP_PORT_STEREO;
        info->in_place_pair = CLAP_INVALID_ID;
        return true;
    }
    std::memset(info, 0, sizeof(*info));
    info->id = 0;
    std::snprintf(info->name, sizeof(info->name), "Main Out");
    info->flags = CLAP_AUDIO_PORT_IS_MAIN;
    info->channel_count = 2;
    info->port_type = CLAP_PORT_STEREO;
    info->in_place_pair = CLAP_INVALID_ID;
    return true;
}

// ============================================================================
// CLAP Note Ports
// ============================================================================
uint32_t notePortsCount(const clap_plugin_t*, bool isInput) noexcept
{
    return isInput ? 1u : 0u;
}

bool notePortsGet(const clap_plugin_t*, uint32_t index, bool isInput, clap_note_port_info_t* info) noexcept
{
    if (!isInput || index != 0 || !info)
        return false;
    std::memset(info, 0, sizeof(*info));
    info->id = 0;
    info->supported_dialects = CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI;
    info->preferred_dialect = CLAP_NOTE_DIALECT_MIDI;
    std::snprintf(info->name, sizeof(info->name), "MIDI In");
    return true;
}

} // namespace

// ============================================================================
// ClapPluginInstance
// ============================================================================

ClapPluginInstance::ClapPluginInstance(const clap_host_t* host,
                                       const PluginDescriptor& desc,
                                       std::unique_ptr<IPluginEngine> engine,
                                       std::span<const EmbeddedResource> webResources)
    : host_(host),
      desc_(desc),
      engine_(std::move(engine)),
      webResources_(webResources),
      guiWidth_(desc.defaultWidth),
      guiHeight_(desc.defaultHeight)
{
    features_[0] = desc_.isSynth ? CLAP_PLUGIN_FEATURE_INSTRUMENT : CLAP_PLUGIN_FEATURE_AUDIO_EFFECT;
    features_[1] = desc_.isSynth ? CLAP_PLUGIN_FEATURE_SYNTHESIZER : nullptr;
    features_[2] = CLAP_PLUGIN_FEATURE_STEREO;
    features_[3] = nullptr;

    clapDesc_.clap_version = CLAP_VERSION;
    clapDesc_.id = desc_.id;
    clapDesc_.name = desc_.name;
    clapDesc_.vendor = desc_.vendor;
    clapDesc_.url = desc_.url;
    clapDesc_.manual_url = desc_.url;
    clapDesc_.support_url = desc_.url;
    clapDesc_.version = desc_.version;
    clapDesc_.description = desc_.description;
    clapDesc_.features = features_;

    plugin_.desc = &clapDesc_;
    plugin_.plugin_data = this;
    plugin_.init = [](const clap_plugin_t* p) -> bool { return fromPlugin(p)->init(); };
    plugin_.destroy = [](const clap_plugin_t* p) { auto* self = fromPlugin(p); delete self; };
    plugin_.activate = [](const clap_plugin_t* p, double sr, uint32_t minF, uint32_t maxF) -> bool {
        return fromPlugin(p)->activate(sr, minF, maxF);
    };
    plugin_.deactivate = [](const clap_plugin_t* p) { fromPlugin(p)->deactivate(); };
    plugin_.start_processing = [](const clap_plugin_t* p) -> bool { return fromPlugin(p)->startProcessing(); };
    plugin_.stop_processing = [](const clap_plugin_t* p) { fromPlugin(p)->stopProcessing(); };
    plugin_.reset = [](const clap_plugin_t* p) { fromPlugin(p)->reset(); };
    plugin_.process = [](const clap_plugin_t* p, const clap_process_t* proc) -> clap_process_status {
        return fromPlugin(p)->process(proc);
    };
    plugin_.get_extension = [](const clap_plugin_t* p, const char* id) -> const void* {
        return fromPlugin(p)->getExtension(id);
    };
    plugin_.on_main_thread = [](const clap_plugin_t* p) { fromPlugin(p)->onMainThread(); };

    if (engine_)
    {
        paramCount_ = engine_->getParamCount();
        paramDescs_ = engine_->getParamDescriptors();
        audioParamCache_.resize(paramCount_, 0.0f);
        idToIndex_.reserve(paramCount_);
        keyToIndex_.reserve(paramCount_);

        for (std::size_t i = 0; i < paramCount_; ++i)
        {
            const auto idx = static_cast<std::uint32_t>(i);
            idToIndex_.emplace(paramDescs_[i].id, idx);
            if (paramDescs_[i].key != nullptr)
                keyToIndex_.emplace(paramDescs_[i].key, idx);
            audioParamCache_[i] = engine_->getParamByIndex(idx);
        }
    }
}

ClapPluginInstance::~ClapPluginInstance()
{
    guiHost_.reset();
}

bool ClapPluginInstance::init() noexcept
{
    if (host_ && host_->get_extension)
        hostParams_ = static_cast<const clap_host_params_t*>(host_->get_extension(host_, CLAP_EXT_PARAMS));
    return engine_ != nullptr;
}

void ClapPluginInstance::destroy() noexcept
{
    // Managed by plugin_.destroy lambda
}

bool ClapPluginInstance::activate(double sampleRate, std::uint32_t /*minFrames*/, std::uint32_t maxFrames) noexcept
{
    const std::size_t bufSize = std::max<std::size_t>(maxFrames, 64);
    scratchL_.assign(bufSize, 0.0f);
    scratchR_.assign(bufSize, 0.0f);
    if (engine_)
        engine_->prepare(sampleRate, static_cast<int>(bufSize));
    isActive_.store(true, std::memory_order_release);
    return true;
}

void ClapPluginInstance::deactivate() noexcept
{
    isActive_.store(false, std::memory_order_release);
}

bool ClapPluginInstance::startProcessing() noexcept
{
    return true;
}

void ClapPluginInstance::stopProcessing() noexcept
{
    if (engine_)
        engine_->allNotesOff();
}

void ClapPluginInstance::reset() noexcept
{
    if (engine_)
        engine_->reset();
}

std::int32_t ClapPluginInstance::findParamIndexById(clap_id id) const noexcept
{
    const auto it = idToIndex_.find(id);
    return it != idToIndex_.end() ? static_cast<std::int32_t>(it->second) : -1;
}

std::int32_t ClapPluginInstance::findParamIndexByKey(std::string_view key) const noexcept
{
    const auto it = keyToIndex_.find(key);
    return it != keyToIndex_.end() ? static_cast<std::int32_t>(it->second) : -1;
}

void ClapPluginInstance::handleClapEvent(const clap_event_header_t* hdr) noexcept
{
    if (!hdr || !engine_)
        return;

    if (hdr->space_id != CLAP_CORE_EVENT_SPACE_ID)
        return;

    switch (hdr->type)
    {
        case CLAP_EVENT_NOTE_ON:
        {
            const auto* ev = reinterpret_cast<const clap_event_note_t*>(hdr);
            engine_->noteOnChannel(ev->key, static_cast<float>(ev->velocity), static_cast<int>(ev->channel) + 1);
            break;
        }
        case CLAP_EVENT_NOTE_OFF:
        case CLAP_EVENT_NOTE_CHOKE:
        {
            const auto* ev = reinterpret_cast<const clap_event_note_t*>(hdr);
            engine_->noteOff(ev->key);
            break;
        }
        case CLAP_EVENT_PARAM_VALUE:
        {
            const auto* ev = reinterpret_cast<const clap_event_param_value_t*>(hdr);
            const auto idx = findParamIndexById(ev->param_id);
            if (idx >= 0)
            {
                const auto uIdx = static_cast<std::uint32_t>(idx);
                const float val = static_cast<float>(ev->value);
                engine_->setParamByIndex(uIdx, val);
                audioParamCache_[uIdx] = val;
                audioToGui_.push({ uIdx, val });
            }
            break;
        }
        case CLAP_EVENT_MIDI:
        {
            const auto* ev = reinterpret_cast<const clap_event_midi_t*>(hdr);
            const std::uint8_t status = ev->data[0] & 0xF0u;
            if (status == 0x90u && ev->data[2] > 0)
            {
                engine_->noteOnChannel(ev->data[1], static_cast<float>(ev->data[2]) / 127.0f, (ev->data[0] & 0x0Fu) + 1);
            }
            else if (status == 0x80u || (status == 0x90u && ev->data[2] == 0))
            {
                engine_->noteOffChannel(ev->data[1], (ev->data[0] & 0x0Fu) + 1);
            }
            else if (status == 0xB0u && ev->data[1] == 64)
            {
                engine_->setSustainPedal(ev->data[2] >= 64);
            }
            else if (status == 0xB0u && (ev->data[1] == 120 || ev->data[1] == 123))
            {
                engine_->allNotesOff();
            }
            // Controller messages go to the page so MIDI Learn can see them.
            if (status == 0xB0u || status == 0xD0u || status == 0xE0u)
                audioToGui_.push({ 0xFFFFFFFFu, 0.0f, { ev->data[0], ev->data[1], ev->data[2] }, 3 });
            engine_->handleRawMidi(ev->data, 3);
            break;
        }
        case CLAP_EVENT_MIDI_SYSEX:
        {
            const auto* ev = reinterpret_cast<const clap_event_midi_sysex_t*>(hdr);
            if (ev->buffer && ev->size > 0)
                engine_->handleRawMidi(ev->buffer, ev->size);
            break;
        }
        default:
            break;
    }
}

void ClapPluginInstance::drainGuiToAudioQueue(const clap_output_events_t* outEvents) noexcept
{
    GuiToAudioEvent ev;
    while (guiToAudio_.pop(ev))
    {
        switch (ev.type)
        {
            case GuiToAudioEvent::Type::ParamValue:
            {
                if (ev.index < paramCount_ && engine_)
                {
                    engine_->setParamByIndex(ev.index, ev.value);
                    audioParamCache_[ev.index] = ev.value;
                    if (outEvents && outEvents->try_push)
                    {
                        clap_event_param_value_t cev {};
                        cev.header.size = sizeof(cev);
                        cev.header.time = 0;
                        cev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
                        cev.header.type = CLAP_EVENT_PARAM_VALUE;
                        cev.param_id = paramDescs_[ev.index].id;
                        cev.value = static_cast<double>(ev.value);
                        outEvents->try_push(outEvents, &cev.header);
                    }
                }
                break;
            }
            case GuiToAudioEvent::Type::GestureBegin:
            case GuiToAudioEvent::Type::GestureEnd:
            {
                if (ev.index < paramCount_ && outEvents && outEvents->try_push)
                {
                    clap_event_param_gesture_t gev {};
                    gev.header.size = sizeof(gev);
                    gev.header.time = 0;
                    gev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
                    gev.header.type = static_cast<uint16_t>(
                        (ev.type == GuiToAudioEvent::Type::GestureBegin)
                            ? CLAP_EVENT_PARAM_GESTURE_BEGIN
                            : CLAP_EVENT_PARAM_GESTURE_END);
                    gev.param_id = paramDescs_[ev.index].id;
                    outEvents->try_push(outEvents, &gev.header);
                }
                break;
            }
            case GuiToAudioEvent::Type::NoteOn:
                if (engine_) engine_->noteOn(ev.note, ev.value);
                break;
            case GuiToAudioEvent::Type::NoteOff:
                if (engine_) engine_->noteOff(ev.note);
                break;
            case GuiToAudioEvent::Type::Panic:
                if (engine_) engine_->allNotesOff();
                break;
            case GuiToAudioEvent::Type::RawMidi:
                if (engine_ && ev.midiSize > 0)
                    engine_->handleRawMidi(ev.midiBytes, ev.midiSize);
                break;
        }
    }
}

clap_process_status ClapPluginInstance::process(const clap_process_t* proc) noexcept
{
    if (!proc || !engine_)
        return CLAP_PROCESS_ERROR;

    // From here on the audio thread owns the engine: the GUI bridge stops
    // writing parameters directly and hands them to the queue instead.
    const ProcessingGuard processingGuard(isProcessing_);

    // Transport context
    if (proc->transport)
    {
        abd::engines::EngineTransportContext ctx;
        if (proc->transport->flags & CLAP_TRANSPORT_HAS_TEMPO)
            ctx.bpm = proc->transport->tempo;
        engine_->setTransportContext(ctx);
    }

    // Drain GUI events first and forward to host output events
    drainGuiToAudioQueue(proc->out_events);

    // Handle host input events
    if (proc->in_events && proc->in_events->size && proc->in_events->get)
    {
        const uint32_t numEvents = proc->in_events->size(proc->in_events);
        for (uint32_t i = 0; i < numEvents; ++i)
            handleClapEvent(proc->in_events->get(proc->in_events, i));
    }

    const int nFrames = static_cast<int>(proc->frames_count);
    if (nFrames <= 0)
        return CLAP_PROCESS_CONTINUE;

    float* outL = nullptr;
    float* outR = nullptr;
    if (proc->audio_outputs_count > 0 && proc->audio_outputs && proc->audio_outputs[0].data32)
    {
        outL = proc->audio_outputs[0].channel_count >= 1 ? proc->audio_outputs[0].data32[0] : nullptr;
        outR = proc->audio_outputs[0].channel_count >= 2 ? proc->audio_outputs[0].data32[1] : outL;
    }

    if (!outL)
        return CLAP_PROCESS_CONTINUE;

    if (static_cast<std::size_t>(nFrames) > scratchL_.size())
    {
        // Safety fallback if host exceeds maxFrames
        std::fill_n(outL, nFrames, 0.0f);
        if (outR && outR != outL) std::fill_n(outR, nFrames, 0.0f);
        return CLAP_PROCESS_CONTINUE;
    }

    const bool active = engine_->renderBlock(outL, outR, nFrames);
    if (!active)
    {
        std::fill_n(outL, nFrames, 0.0f);
        if (outR && outR != outL) std::fill_n(outR, nFrames, 0.0f);
        return CLAP_PROCESS_SLEEP;
    }

    return CLAP_PROCESS_CONTINUE;
}

void ClapPluginInstance::enqueueRawMidi(const std::uint8_t* data, std::size_t size) noexcept
{
    if (!data || size == 0)
        return;

    if (size <= 16)
    {
        GuiToAudioEvent ev;
        ev.type = GuiToAudioEvent::Type::RawMidi;
        ev.midiSize = static_cast<std::uint8_t>(size);
        std::memcpy(ev.midiBytes, data, size);
        guiToAudio_.push(ev);
    }
    else if (engine_)
    {
        // Large SysEx: forward directly if engine handles it safely
        engine_->handleRawMidi(data, size);
    }
}

void ClapPluginInstance::flushGuiToAudioOnMainThread()
{
    if (!isActive_.load(std::memory_order_acquire))
        drainGuiToAudioQueue(nullptr);
}

void ClapPluginInstance::flushAudioToGuiQueue()
{
    if (!guiHost_)
        return;
    AudioToGuiEvent ev;
    while (audioToGui_.pop(ev))
    {
        if (ev.midiLen > 0)
        {
            const std::string payload = "{\"data\":[" + std::to_string(ev.midi[0]) + "," + std::to_string(ev.midi[1])
                                      + "," + std::to_string(ev.midi[2]) + "]}";
            guiHost_->emitEvent("onMidiIn", payload);
        }
        else if (ev.index < paramCount_ && paramDescs_[ev.index].key != nullptr)
            guiHost_->emitParamChanged(paramDescs_[ev.index].key, ev.value);
    }
}

// A patch load from the GUI thread changes many parameters at once. The host
// keeps its own copy of the values (audioParamCache_), so it must follow, or a
// later automation pass writes the old values back over the loaded patch.
void ClapPluginInstance::syncParamCacheFromEngine()
{
    if (!engine_)
        return;
    // No flush: the host clamps the value to its own range on a flush and sends
    // the clamped value back, which would rewrite an out-of-range patch byte
    // (key_mode 6 -> 4). The cache alone keeps the host copy equal to the engine.
    for (std::size_t i = 0; i < paramCount_; ++i)
        audioParamCache_[i] = engine_->getParamByIndex(static_cast<std::uint32_t>(i));
}

void ClapPluginInstance::onMainThread() noexcept
{
    flushAudioToGuiQueue();
}

// ============================================================================
// CLAP Extension Tables
// ============================================================================

const clap_plugin_audio_ports_t ClapPluginInstance::kAudioPortsExt = {
    audioPortsCount,
    audioPortsGet
};

const clap_plugin_note_ports_t ClapPluginInstance::kNotePortsExt = {
    notePortsCount,
    notePortsGet
};

const clap_plugin_params_t ClapPluginInstance::kParamsExt = {
    // count
    [](const clap_plugin_t* p) -> uint32_t {
        return static_cast<uint32_t>(fromPlugin(p)->paramCount_);
    },
    // get_info
    [](const clap_plugin_t* p, uint32_t paramIndex, clap_param_info_t* info) -> bool {
        auto* self = fromPlugin(p);
        if (!info || paramIndex >= self->paramCount_)
            return false;
        const auto& d = self->paramDescs_[paramIndex];
        std::memset(info, 0, sizeof(*info));
        info->id = d.id;
        info->flags = toClapParamFlags(d.flags);
        info->cookie = nullptr;
        std::snprintf(info->name, sizeof(info->name), "%s", d.name ? d.name : "");
        std::snprintf(info->module, sizeof(info->module), "%s", d.module ? d.module : "");
        info->min_value = static_cast<double>(d.minValue);
        info->max_value = static_cast<double>(d.maxValue);
        info->default_value = static_cast<double>(d.defaultValue);
        return true;
    },
    // get_value
    [](const clap_plugin_t* p, clap_id paramId, double* outValue) -> bool {
        auto* self = fromPlugin(p);
        if (!outValue)
            return false;
        const auto idx = self->findParamIndexById(paramId);
        if (idx < 0)
            return false;
        *outValue = static_cast<double>(self->engine_->getParamByIndex(static_cast<std::uint32_t>(idx)));
        return true;
    },
    // value_to_text
    [](const clap_plugin_t* p, clap_id paramId, double value, char* outBuf, uint32_t size) -> bool {
        auto* self = fromPlugin(p);
        const auto idx = self->findParamIndexById(paramId);
        if (idx < 0 || !outBuf || size == 0)
            return false;
        const auto& d = self->paramDescs_[idx];
        if (d.flags & kParamBoolean)
            std::snprintf(outBuf, size, "%s", value >= 0.5 ? "On" : "Off");
        else if (d.flags & kParamStepped)
            std::snprintf(outBuf, size, "%d", static_cast<int>(value + 0.5));
        else
            std::snprintf(outBuf, size, "%.2f", value);
        return true;
    },
    // text_to_value
    [](const clap_plugin_t* /*p*/, clap_id /*paramId*/, const char* text, double* outValue) -> bool {
        if (!text || !outValue)
            return false;
        char* endPtr = nullptr;
        const double v = std::strtod(text, &endPtr);
        if (endPtr == text)
            return false;
        *outValue = v;
        return true;
    },
    // flush
    [](const clap_plugin_t* p, const clap_input_events_t* in, const clap_output_events_t* out) {
        auto* self = fromPlugin(p);
        self->drainGuiToAudioQueue(out);
        if (in && in->size && in->get)
        {
            const uint32_t n = in->size(in);
            for (uint32_t i = 0; i < n; ++i)
                self->handleClapEvent(in->get(in, i));
        }
    }
};

const clap_plugin_state_t ClapPluginInstance::kStateExt = {
    // save
    [](const clap_plugin_t* p, const clap_ostream_t* stream) -> bool {
        auto* self = fromPlugin(p);
        if (!stream || !stream->write || !self->engine_)
            return false;
        const std::string json = self->engine_->serializeStateJson();
        std::size_t written = 0;
        while (written < json.size())
        {
            const int64_t n = stream->write(stream, json.data() + written, json.size() - written);
            if (n <= 0)
                return false;
            written += static_cast<std::size_t>(n);
        }
        return true;
    },
    // load
    [](const clap_plugin_t* p, const clap_istream_t* stream) -> bool {
        auto* self = fromPlugin(p);
        if (!stream || !stream->read || !self->engine_)
            return false;
        std::string json;
        char buf[4096];
        for (;;)
        {
            const int64_t n = stream->read(stream, buf, sizeof(buf));
            if (n < 0)
                return false;
            if (n == 0)
                break;
            json.append(buf, static_cast<std::size_t>(n));
        }
        const bool ok = self->engine_->deserializeStateJson(json);
        if (ok)
        {
            for (std::size_t i = 0; i < self->paramCount_; ++i)
                self->audioParamCache_[i] = self->engine_->getParamByIndex(static_cast<std::uint32_t>(i));
            if (self->guiHost_)
                self->guiHost_->emitStateRestored(json);
        }
        return ok;
    }
};

const clap_plugin_gui_t ClapPluginInstance::kGuiExt = {
    // is_api_supported
    [](const clap_plugin_t*, const char* api, bool isFloating) -> bool {
        if (isFloating || !api)
            return false;
#if defined(_WIN32)
        return std::strcmp(api, CLAP_WINDOW_API_WIN32) == 0;
#elif defined(__APPLE__)
        return std::strcmp(api, CLAP_WINDOW_API_COCOA) == 0;
#else
        return std::strcmp(api, CLAP_WINDOW_API_X11) == 0;
#endif
    },
    // get_preferred_api
    [](const clap_plugin_t*, const char** api, bool* isFloating) -> bool {
        if (!api || !isFloating)
            return false;
        *isFloating = false;
#if defined(_WIN32)
        *api = CLAP_WINDOW_API_WIN32;
#elif defined(__APPLE__)
        *api = CLAP_WINDOW_API_COCOA;
#else
        *api = CLAP_WINDOW_API_X11;
#endif
        return true;
    },
    // create
    [](const clap_plugin_t* p, const char*, bool isFloating) -> bool {
        if (isFloating)
            return false;
        auto* self = fromPlugin(p);

        WebViewBridgeCallbacks cb;
        cb.setParameter = [self](std::string_view key, float value) {
            const auto idx = self->findParamIndexByKey(key);
            if (idx < 0)
                return;
            const auto uIdx = static_cast<std::uint32_t>(idx);
            self->audioParamCache_[uIdx] = value;
            // ABDEep, ABDMCX0X, ABDModular and the MikroVius DSP keep their
            // parameters in plain members, so a GUI write while the audio thread
            // renders is a data race. The helper writes the engine only when it
            // is idle and queues the value for the audio thread otherwise.
            (void)routeGuiParamWrite(self->engine_.get(), self->isProcessing_, uIdx, value,
                                     [self](std::uint32_t index, float queuedValue) noexcept {
                                         self->guiToAudio_.push({ GuiToAudioEvent::Type::ParamValue,
                                                                  index, queuedValue, 0 });
                                     });
            if (self->hostParams_ && self->hostParams_->request_flush)
                self->hostParams_->request_flush(self->host_);
        };
        cb.beginGesture = [self](std::string_view key) {
            const auto idx = self->findParamIndexByKey(key);
            if (idx >= 0)
            {
                self->guiToAudio_.push({ GuiToAudioEvent::Type::GestureBegin, static_cast<std::uint32_t>(idx), 0.0f, 0 });
                if (self->hostParams_ && self->hostParams_->request_flush)
                    self->hostParams_->request_flush(self->host_);
            }
        };
        cb.endGesture = [self](std::string_view key) {
            const auto idx = self->findParamIndexByKey(key);
            if (idx >= 0)
            {
                self->guiToAudio_.push({ GuiToAudioEvent::Type::GestureEnd, static_cast<std::uint32_t>(idx), 0.0f, 0 });
                if (self->hostParams_ && self->hostParams_->request_flush)
                    self->hostParams_->request_flush(self->host_);
            }
        };
        cb.noteOn = [self](int note, float vel) {
            self->guiToAudio_.push({ GuiToAudioEvent::Type::NoteOn, 0, vel, note });
        };
        cb.noteOff = [self](int note) {
            self->guiToAudio_.push({ GuiToAudioEvent::Type::NoteOff, 0, 0.0f, note });
        };
        cb.panic = [self]() {
            self->guiToAudio_.push({ GuiToAudioEvent::Type::Panic, 0, 0.0f, 0 });
        };
        cb.getStateJson = [self]() -> std::string {
            return self->engine_ ? self->engine_->serializeStateJson() : "{}";
        };
        cb.setStateJson = [self](std::string_view json) -> bool {
            const bool ok = self->engine_ ? self->engine_->deserializeStateJson(json) : false;
            if (ok)
                self->syncParamCacheFromEngine();
            return ok;
        };
        cb.customCall = [self](std::string_view method, std::string_view argsJson) -> std::string {
            if (!self->engine_)
                return "{}";
            const std::string out = self->engine_->handleCustomBridgeCall(method, argsJson);
            // loadFactoryPreset, setStateJson and applyPresetSnapshot land here.
            self->syncParamCacheFromEngine();
            return out;
        };
        cb.getTelemetryJson = [self]() -> std::string {
            return self->engine_ ? self->engine_->getTelemetryJson() : "{}";
        };
        cb.onTimerTick = [self]() {
            self->flushAudioToGuiQueue();
            static int sTickDiv = 0;
            if ((++sTickDiv % 3) == 0 && self->guiHost_ && self->engine_)
            {
                const std::string tel = self->engine_->getTelemetryJson();
                if (!tel.empty() && tel != "{}")
                    self->guiHost_->emitEvent("onTelemetry", tel);
            }
        };

#if defined(NDEBUG)
        constexpr bool kDebug = false;
#else
        constexpr bool kDebug = true;
#endif
        self->guiHost_ = std::make_unique<ChocWebViewHost>(self->webResources_, std::move(cb), kDebug);
        return self->guiHost_->isLoaded();
    },
    // destroy
    [](const clap_plugin_t* p) {
        fromPlugin(p)->guiHost_.reset();
    },
    // set_scale
    [](const clap_plugin_t*, double) -> bool { return true; },
    // get_size
    [](const clap_plugin_t* p, uint32_t* width, uint32_t* height) -> bool {
        auto* self = fromPlugin(p);
        if (width)  *width  = self->guiWidth_;
        if (height) *height = self->guiHeight_;
        return true;
    },
    // can_resize
    [](const clap_plugin_t* p) -> bool {
        return fromPlugin(p)->desc_.resizable;
    },
    // get_resize_hints
    [](const clap_plugin_t*, clap_gui_resize_hints_t* hints) -> bool {
        if (!hints) return false;
        hints->can_resize_horizontally = true;
        hints->can_resize_vertically = true;
        hints->preserve_aspect_ratio = false;
        return true;
    },
    // adjust_size
    [](const clap_plugin_t*, uint32_t*, uint32_t*) -> bool { return true; },
    // set_size
    [](const clap_plugin_t* p, uint32_t width, uint32_t height) -> bool {
        auto* self = fromPlugin(p);
        self->guiWidth_ = width;
        self->guiHeight_ = height;
        if (self->guiHost_)
            self->guiHost_->setSize(width, height);
        return true;
    },
    // set_parent
    [](const clap_plugin_t* p, const clap_window_t* window) -> bool {
        auto* self = fromPlugin(p);
        if (!self->guiHost_ || !window)
            return false;
#if defined(_WIN32)
        return self->guiHost_->attachToParent(window->win32);
#elif defined(__APPLE__)
        return self->guiHost_->attachToParent(window->cocoa);
#else
        return self->guiHost_->attachToParent(reinterpret_cast<void*>(window->x11));
#endif
    },
    // set_transient
    [](const clap_plugin_t*, const clap_window_t*) -> bool { return false; },
    // suggest_title
    [](const clap_plugin_t*, const char*) {},
    // show
    [](const clap_plugin_t* p) -> bool {
        auto* self = fromPlugin(p);
        if (self->guiHost_) self->guiHost_->setVisible(true);
        return true;
    },
    // hide
    [](const clap_plugin_t* p) -> bool {
        auto* self = fromPlugin(p);
        if (self->guiHost_) self->guiHost_->setVisible(false);
        return true;
    }
};

const clap_plugin_latency_t ClapPluginInstance::kLatencyExt = {
    [](const clap_plugin_t* p) -> uint32_t {
        const auto* self = fromPlugin(p);
        return (self && self->engine_) ? self->engine_->getLatencySamples() : 0u;
    }
};

const clap_plugin_tail_t ClapPluginInstance::kTailExt = {
    [](const clap_plugin_t* p) -> uint32_t {
        const auto* self = fromPlugin(p);
        return (self && self->engine_) ? self->engine_->getTailSamples() : 0u;
    }
};

const void* ClapPluginInstance::getExtension(const char* id) noexcept
{
    if (!id)
        return nullptr;
    if (std::strcmp(id, CLAP_EXT_AUDIO_PORTS) == 0) return &kAudioPortsExt;
    if (std::strcmp(id, CLAP_EXT_NOTE_PORTS) == 0)  return &kNotePortsExt;
    if (std::strcmp(id, CLAP_EXT_PARAMS) == 0)      return &kParamsExt;
    if (std::strcmp(id, CLAP_EXT_STATE) == 0)       return &kStateExt;
    if (std::strcmp(id, CLAP_EXT_GUI) == 0)         return &kGuiExt;
    if (std::strcmp(id, CLAP_EXT_LATENCY) == 0)     return &kLatencyExt;
    if (std::strcmp(id, CLAP_EXT_TAIL) == 0)        return &kTailExt;
    return nullptr;
}

} // namespace abd::plugin

// ============================================================================
// CLAP Factory & Entry Point (Shared across CLAP, VST3, AUv2, VST2, Standalone)
// ============================================================================
namespace
{

uint32_t factoryGetPluginCount(const clap_plugin_factory_t*)
{
    return 1;
}

const clap_plugin_descriptor_t* factoryGetPluginDescriptor(const clap_plugin_factory_t*, uint32_t index)
{
    if (index != 0)
        return nullptr;
    static clap_plugin_descriptor_t sDesc {};
    static const char* sFeatures[4] {};
    const auto& d = abd::plugin::getPluginDescriptor();
    sFeatures[0] = d.isSynth ? CLAP_PLUGIN_FEATURE_INSTRUMENT : CLAP_PLUGIN_FEATURE_AUDIO_EFFECT;
    sFeatures[1] = d.isSynth ? CLAP_PLUGIN_FEATURE_SYNTHESIZER : nullptr;
    sFeatures[2] = CLAP_PLUGIN_FEATURE_STEREO;
    sFeatures[3] = nullptr;

    sDesc.clap_version = CLAP_VERSION;
    sDesc.id = d.id;
    sDesc.name = d.name;
    sDesc.vendor = d.vendor;
    sDesc.url = d.url;
    sDesc.manual_url = d.url;
    sDesc.support_url = d.url;
    sDesc.version = d.version;
    sDesc.description = d.description;
    sDesc.features = sFeatures;
    return &sDesc;
}

const clap_plugin_t* factoryCreatePlugin(const clap_plugin_factory_t*, const clap_host_t* host, const char* pluginId)
{
    const auto& d = abd::plugin::getPluginDescriptor();
    if (!pluginId || std::strcmp(pluginId, d.id) != 0)
        return nullptr;

    auto engine = abd::plugin::createPluginEngine();
    if (!engine)
        return nullptr;

    auto* instance = new abd::plugin::ClapPluginInstance(
        host, d, std::move(engine), abd::plugin::getEmbeddedWebResources());
    return instance->clapPlugin();
}

const clap_plugin_factory_t kClapFactory = {
    factoryGetPluginCount,
    factoryGetPluginDescriptor,
    factoryCreatePlugin
};

} // namespace

extern "C"
{

CLAP_EXPORT const clap_plugin_entry_t clap_entry = {
    CLAP_VERSION,
    [](const char*) -> bool { return true; },
    []() {},
    [](const char* factoryId) -> const void* {
        if (factoryId && std::strcmp(factoryId, CLAP_PLUGIN_FACTORY_ID) == 0)
            return &kClapFactory;
        return nullptr;
    }
};

} // extern "C"
