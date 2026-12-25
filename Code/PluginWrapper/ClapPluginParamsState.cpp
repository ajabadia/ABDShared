#include "ClapPluginInstance.h"
#include "ParamTextCodec.h"

#include <cstdio>
#include <cstring>

namespace abd::plugin
{
namespace
{
ClapPluginInstance* fromPlugin(const clap_plugin_t* p) noexcept
{
    return p ? static_cast<ClapPluginInstance*>(p->plugin_data) : nullptr;
}

uint32_t toClapParamFlags(std::uint32_t f) noexcept
{
    uint32_t out = 0;
    if (f & kParamAutomatable) out |= CLAP_PARAM_IS_AUTOMATABLE;
    if (f & kParamStepped)     out |= CLAP_PARAM_IS_STEPPED;
    if (f & kParamBoolean)     out |= CLAP_PARAM_IS_STEPPED;
    if (f & kParamHidden)      out |= CLAP_PARAM_IS_HIDDEN;
    if (f & kParamReadOnly)    out |= CLAP_PARAM_IS_READONLY;
    if ((f & kParamModulatable) != 0u || ((f & kParamAutomatable) != 0u && (f & (kParamBoolean | kParamReadOnly)) == 0u))
        out |= CLAP_PARAM_IS_MODULATABLE;
    return out;
}
} // namespace

void ClapPluginInstance::flushGuiToAudioOnMainThread()
{
    if (!isActive_.load(std::memory_order_acquire))
        drainGuiToAudioQueue(nullptr);
}

void ClapPluginInstance::flushAudioToGuiQueue()
{
    if (!guiHost_) return;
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

void ClapPluginInstance::syncParamCacheFromEngine()
{
    if (!engine_) return;
    for (std::size_t i = 0; i < paramCount_; ++i)
        audioParamCache_[i] = engine_->getParamByIndex(static_cast<std::uint32_t>(i));
}

void ClapPluginInstance::onMainThread() noexcept { flushAudioToGuiQueue(); }

const clap_plugin_params_t ClapPluginInstance::kParamsExt = {
    [](const clap_plugin_t* p) -> uint32_t {
        return static_cast<uint32_t>(fromPlugin(p)->paramCount_);
    },
    [](const clap_plugin_t* p, uint32_t paramIndex, clap_param_info_t* info) -> bool {
        auto* self = fromPlugin(p);
        if (!info || paramIndex >= self->paramCount_) return false;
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
    [](const clap_plugin_t* p, clap_id paramId, double* outValue) -> bool {
        auto* self = fromPlugin(p);
        if (!outValue) return false;
        const auto idx = self->findParamIndexById(paramId);
        if (idx < 0) return false;
        const auto uIdx = static_cast<std::uint32_t>(idx);
        const float val = self->isActive_.load(std::memory_order_acquire)
            ? self->audioParamCache_[uIdx]
            : self->engine_->getParamByIndex(uIdx);
        *outValue = static_cast<double>(val);
        return true;
    },
    [](const clap_plugin_t* p, clap_id paramId, double value, char* outBuf, uint32_t size) -> bool {
        auto* self = fromPlugin(p);
        const auto idx = self->findParamIndexById(paramId);
        if (idx < 0 || !outBuf || size == 0) return false;
        const auto uIdx = static_cast<std::uint32_t>(idx);
        if (self->engine_ && self->engine_->formatParamValue(uIdx, value, outBuf, size)) return true;
        return formatDescriptorValue(self->paramDescs_[uIdx], value, outBuf, size);
    },
    [](const clap_plugin_t* p, clap_id paramId, const char* text, double* outValue) -> bool {
        auto* self = fromPlugin(p);
        if (!text || !outValue) return false;
        const auto idx = self->findParamIndexById(paramId);
        if (idx < 0) return false;
        const auto uIdx = static_cast<std::uint32_t>(idx);
        if (self->engine_ && self->engine_->parseParamText(uIdx, text, *outValue)) return true;
        return parseDescriptorText(self->paramDescs_[uIdx], text, *outValue);
    },
    [](const clap_plugin_t* p, const clap_input_events_t* in, const clap_output_events_t* out) {
        auto* self = fromPlugin(p);
        self->drainGuiToAudioQueue(out);
        self->drainGuiSysexQueue();
        if (in && in->size && in->get)
        {
            const uint32_t n = in->size(in);
            for (uint32_t i = 0; i < n; ++i)
                self->handleClapEvent(in->get(in, i));
        }
    }
};

const clap_plugin_state_t ClapPluginInstance::kStateExt = {
    [](const clap_plugin_t* p, const clap_ostream_t* stream) -> bool {
        auto* self = fromPlugin(p);
        if (!stream || !stream->write || !self->engine_) return false;
        const std::string json = self->engine_->serializeStateJson();
        std::size_t written = 0;
        while (written < json.size())
        {
            const int64_t n = stream->write(stream, json.data() + written, json.size() - written);
            if (n <= 0) return false;
            written += static_cast<std::size_t>(n);
        }
        return true;
    },
    [](const clap_plugin_t* p, const clap_istream_t* stream) -> bool {
        auto* self = fromPlugin(p);
        if (!stream || !stream->read || !self->engine_) return false;
        std::string json;
        char buf[4096];
        for (;;)
        {
            const int64_t n = stream->read(stream, buf, sizeof(buf));
            if (n < 0) return false;
            if (n == 0) break;
            json.append(buf, static_cast<std::size_t>(n));
        }
        const bool ok = self->engine_->deserializeStateJson(json);
        if (ok)
        {
            self->syncParamCacheFromEngine();
            if (self->guiHost_) self->guiHost_->emitStateRestored(json);
        }
        return ok;
    }
};

} // namespace abd::plugin
