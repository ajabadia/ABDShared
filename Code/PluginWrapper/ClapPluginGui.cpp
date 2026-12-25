#include "ClapPluginInstance.h"
#include "GuiParamWrite.h"

#include <cstring>

namespace abd::plugin
{
namespace
{
ClapPluginInstance* fromPlugin(const clap_plugin_t* p) noexcept
{
    return p ? static_cast<ClapPluginInstance*>(p->plugin_data) : nullptr;
}
} // namespace

const clap_plugin_gui_t ClapPluginInstance::kGuiExt = {
    [](const clap_plugin_t*, const char* api, bool isFloating) -> bool {
        if (isFloating || !api) return false;
#if defined(_WIN32)
        return std::strcmp(api, CLAP_WINDOW_API_WIN32) == 0;
#elif defined(__APPLE__)
        return std::strcmp(api, CLAP_WINDOW_API_COCOA) == 0;
#else
        return std::strcmp(api, CLAP_WINDOW_API_X11) == 0;
#endif
    },
    [](const clap_plugin_t*, const char** api, bool* isFloating) -> bool {
        if (!api || !isFloating) return false;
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
    [](const clap_plugin_t* p, const char*, bool isFloating) -> bool {
        if (isFloating) return false;
        auto* self = fromPlugin(p);

        WebViewBridgeCallbacks cb;
        cb.setParameter = [self](std::string_view key, float value) {
            const auto idx = self->findParamIndexByKey(key);
            if (idx < 0) return;
            const auto uIdx = static_cast<std::uint32_t>(idx);
            self->audioParamCache_[uIdx] = value;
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
            if (ok) self->syncParamCacheFromEngine();
            return ok;
        };
        cb.customCall = [self](std::string_view method, std::string_view argsJson) -> std::string {
            if (!self->engine_) return "{}";
            const std::string out = self->engine_->handleCustomBridgeCall(method, argsJson);
            self->syncParamCacheFromEngine();
            return out;
        };
        cb.getTelemetryJson = [self]() -> std::string {
            return self->engine_ ? self->engine_->getTelemetryJson() : "{}";
        };
        cb.onTimerTick = [self]() {
            self->flushAudioToGuiQueue();
            if (!self->guiVisible_.load(std::memory_order_relaxed) || !self->guiHost_ || !self->engine_)
                return;
            const std::uint32_t tick = ++self->telemetryTickDiv_;
            if ((tick % 3u) != 0u) return;
            const std::string tel = self->engine_->getTelemetryJson();
            if (tel.empty() || tel == "{}") return;
            if (tel == self->lastTelemetryJson_ && (tick % 15u) != 0u) return;
            self->lastTelemetryJson_ = tel;
            self->guiHost_->emitEvent("onTelemetry", tel);
        };

#if defined(NDEBUG)
        constexpr bool kDebug = false;
#else
        constexpr bool kDebug = true;
#endif
        self->telemetryTickDiv_ = 0u;
        self->lastTelemetryJson_.clear();
        self->guiVisible_.store(true, std::memory_order_relaxed);
        self->guiHost_ = std::make_unique<ChocWebViewHost>(self->webResources_, std::move(cb), kDebug);
        return self->guiHost_->isLoaded();
    },
    [](const clap_plugin_t* p) {
        auto* self = fromPlugin(p);
        self->guiVisible_.store(false, std::memory_order_relaxed);
        self->guiHost_.reset();
    },
    [](const clap_plugin_t*, double) -> bool { return true; },
    [](const clap_plugin_t* p, uint32_t* width, uint32_t* height) -> bool {
        auto* self = fromPlugin(p);
        if (width)  *width  = self->guiWidth_;
        if (height) *height = self->guiHeight_;
        return true;
    },
    [](const clap_plugin_t* p) -> bool { return fromPlugin(p)->desc_.resizable; },
    [](const clap_plugin_t*, clap_gui_resize_hints_t* hints) -> bool {
        if (!hints) return false;
        hints->can_resize_horizontally = true;
        hints->can_resize_vertically = true;
        hints->preserve_aspect_ratio = false;
        return true;
    },
    [](const clap_plugin_t*, uint32_t*, uint32_t*) -> bool { return true; },
    [](const clap_plugin_t* p, uint32_t width, uint32_t height) -> bool {
        auto* self = fromPlugin(p);
        self->guiWidth_ = width;
        self->guiHeight_ = height;
        if (self->guiHost_) self->guiHost_->setSize(width, height);
        return true;
    },
    [](const clap_plugin_t* p, const clap_window_t* window) -> bool {
        auto* self = fromPlugin(p);
        if (!self->guiHost_ || !window) return false;
#if defined(_WIN32)
        return self->guiHost_->attachToParent(window->win32);
#elif defined(__APPLE__)
        return self->guiHost_->attachToParent(window->cocoa);
#else
        return self->guiHost_->attachToParent(reinterpret_cast<void*>(window->x11));
#endif
    },
    [](const clap_plugin_t*, const clap_window_t*) -> bool { return false; },
    [](const clap_plugin_t*, const char*) {},
    [](const clap_plugin_t* p) -> bool {
        auto* self = fromPlugin(p);
        self->guiVisible_.store(true, std::memory_order_relaxed);
        if (self->guiHost_) self->guiHost_->setVisible(true);
        return true;
    },
    [](const clap_plugin_t* p) -> bool {
        auto* self = fromPlugin(p);
        self->guiVisible_.store(false, std::memory_order_relaxed);
        if (self->guiHost_) self->guiHost_->setVisible(false);
        return true;
    }
};

} // namespace abd::plugin
