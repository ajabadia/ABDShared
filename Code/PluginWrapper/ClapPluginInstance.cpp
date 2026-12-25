#include "ClapPluginInstance.h"

#include <algorithm>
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

uint32_t audioPortsCount(const clap_plugin_t* p, bool isInput) noexcept
{
    if (!isInput) return 1u;
    const auto* self = fromPlugin(p);
    return (self && self->descriptor().numInputChannels > 0u) ? 1u : 0u;
}

bool audioPortsGet(const clap_plugin_t* p, uint32_t index, bool isInput, clap_audio_port_info_t* info) noexcept
{
    if (index != 0 || !info) return false;
    if (isInput)
    {
        const auto* self = fromPlugin(p);
        const std::uint32_t ch = self ? self->descriptor().numInputChannels : 0u;
        if (ch == 0u) return false;
        std::memset(info, 0, sizeof(*info));
        info->id = 0;
        std::snprintf(info->name, sizeof(info->name), "Main In");
        info->flags = CLAP_AUDIO_PORT_IS_MAIN;
        const std::uint32_t clampedCh = (std::min<std::uint32_t>)(ch, 2u);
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

uint32_t notePortsCount(const clap_plugin_t*, bool isInput) noexcept { return isInput ? 1u : 0u; }

bool notePortsGet(const clap_plugin_t*, uint32_t index, bool isInput, clap_note_port_info_t* info) noexcept
{
    if (!isInput || index != 0 || !info) return false;
    std::memset(info, 0, sizeof(*info));
    info->id = 0;
    info->supported_dialects = CLAP_NOTE_DIALECT_CLAP | CLAP_NOTE_DIALECT_MIDI;
    info->preferred_dialect = CLAP_NOTE_DIALECT_MIDI;
    std::snprintf(info->name, sizeof(info->name), "MIDI In");
    return true;
}
} // namespace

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
    plugin_.destroy = [](const clap_plugin_t* p) { delete fromPlugin(p); };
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
        audioParamMod_.resize(paramCount_, 0.0f);
        idToIndex_.reserve(paramCount_);
        keyToIndex_.reserve(paramCount_);

        for (std::size_t i = 0; i < paramCount_; ++i)
        {
            const auto idx = static_cast<std::uint32_t>(i);
            idToIndex_.emplace(paramDescs_[i].id, idx);
            if (paramDescs_[i].key != nullptr) keyToIndex_.emplace(paramDescs_[i].key, idx);
            audioParamCache_[i] = engine_->getParamByIndex(idx);
        }
    }
}

ClapPluginInstance::~ClapPluginInstance()
{
    guiVisible_.store(false, std::memory_order_relaxed);
    guiHost_.reset();
}

bool ClapPluginInstance::init() noexcept
{
    if (host_ && host_->get_extension)
        hostParams_ = static_cast<const clap_host_params_t*>(host_->get_extension(host_, CLAP_EXT_PARAMS));
    return engine_ != nullptr;
}

void ClapPluginInstance::destroy() noexcept {}

bool ClapPluginInstance::activate(double sampleRate, std::uint32_t /*minFrames*/, std::uint32_t maxFrames) noexcept
{
    const std::size_t bufSize = (std::max<std::size_t>)(maxFrames, 64);
    scratchL_.assign(bufSize, 0.0f);
    scratchR_.assign(bufSize, 0.0f);
    std::fill(audioParamMod_.begin(), audioParamMod_.end(), 0.0f);
    if (engine_) engine_->prepare(sampleRate, static_cast<int>(bufSize));
    isActive_.store(true, std::memory_order_release);
    return true;
}

void ClapPluginInstance::deactivate() noexcept { isActive_.store(false, std::memory_order_release); }
bool ClapPluginInstance::startProcessing() noexcept { return true; }
void ClapPluginInstance::stopProcessing() noexcept { if (engine_) engine_->allNotesOff(); }

void ClapPluginInstance::reset() noexcept
{
    std::fill(audioParamMod_.begin(), audioParamMod_.end(), 0.0f);
    if (engine_) engine_->reset();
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

const clap_plugin_audio_ports_t ClapPluginInstance::kAudioPortsExt = { audioPortsCount, audioPortsGet };
const clap_plugin_note_ports_t ClapPluginInstance::kNotePortsExt = { notePortsCount, notePortsGet };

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
    if (!id) return nullptr;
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

namespace
{
uint32_t factoryGetPluginCount(const clap_plugin_factory_t*) { return 1; }

const clap_plugin_descriptor_t* factoryGetPluginDescriptor(const clap_plugin_factory_t*, uint32_t index)
{
    if (index != 0) return nullptr;
    static clap_plugin_descriptor_t sDesc {};
    static const char* sFeatures[4] {};
    const auto& d = abd::plugin::getPluginDescriptor();
    sFeatures[0] = d.isSynth ? CLAP_PLUGIN_FEATURE_INSTRUMENT : CLAP_PLUGIN_FEATURE_AUDIO_EFFECT;
    sFeatures[1] = d.isSynth ? CLAP_PLUGIN_FEATURE_SYNTHESIZER : nullptr;
    sFeatures[2] = CLAP_PLUGIN_FEATURE_STEREO;
    sFeatures[3] = nullptr;

    sDesc.clap_version = CLAP_VERSION;
    sDesc.id = d.id; sDesc.name = d.name; sDesc.vendor = d.vendor;
    sDesc.url = d.url; sDesc.manual_url = d.url; sDesc.support_url = d.url;
    sDesc.version = d.version; sDesc.description = d.description; sDesc.features = sFeatures;
    return &sDesc;
}

const clap_plugin_t* factoryCreatePlugin(const clap_plugin_factory_t*, const clap_host_t* host, const char* pluginId)
{
    const auto& d = abd::plugin::getPluginDescriptor();
    if (!pluginId || std::strcmp(pluginId, d.id) != 0) return nullptr;
    auto engine = abd::plugin::createPluginEngine();
    if (!engine) return nullptr;
    auto* instance = new abd::plugin::ClapPluginInstance(
        host, d, std::move(engine), abd::plugin::getEmbeddedWebResources());
    return instance->clapPlugin();
}

const clap_plugin_factory_t kClapFactory = { factoryGetPluginCount, factoryGetPluginDescriptor, factoryCreatePlugin };
} // namespace

extern "C"
{
CLAP_EXPORT const clap_plugin_entry_t clap_entry = {
    CLAP_VERSION,
    [](const char*) -> bool { return true; },
    []() {},
    [](const char* factoryId) -> const void* {
        if (factoryId && std::strcmp(factoryId, CLAP_PLUGIN_FACTORY_ID) == 0) return &kClapFactory;
        return nullptr;
    }
};
} // extern "C"
