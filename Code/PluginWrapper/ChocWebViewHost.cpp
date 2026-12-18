#include "ChocWebViewHost.h"
#include "BanksWorkspaceService.h"
#include "BridgeEmitScript.h"
#include "PluginBridgeJson.h"
#include "StandaloneAudioMidiBridge.h"

#include <choc/gui/choc_WebView.h>
#include <choc/text/choc_JSON.h>

#include <algorithm>
#include <cctype>
#include <unordered_map>

#if defined(_WIN32)
    #ifndef WIN32_LEAN_AND_MEAN
        #define WIN32_LEAN_AND_MEAN
    #endif
    #include <windows.h>
#elif defined(__APPLE__)
    // Handled via Objective-C++ helper if needed or NSView API
#endif

namespace abd::plugin
{

namespace
{

std::string normalizeResourcePath(std::string_view rawPath)
{
    std::string path(rawPath);
    if (const auto qPos = path.find('?'); qPos != std::string::npos)
        path.resize(qPos);
    if (const auto hPos = path.find('#'); hPos != std::string::npos)
        path.resize(hPos);
    if (path.empty() || path == "/")
        return "/index.html";
    if (path.front() != '/')
        path.insert(path.begin(), '/');
    return path;
}

constexpr const char* kBridgeInitScript = R"JS(
(() => {
  if (window.__ABD_BRIDGE__) return;

  const listeners = new Map();

  function dispatch(eventName, payload) {
    const set = listeners.get(eventName);
    if (!set) return;
    for (const fn of set) {
      try { fn(payload); } catch (e) { console.error('[ABD_BRIDGE] listener error:', eventName, e); }
    }
  }

  window.__ABD_BRIDGE_DISPATCH__ = dispatch;

  // The host (ChocWebViewHost::emitParamChanged / emitStateRestored / emitEvent)
  // calls these entry points to push an event into the page. The payload shape
  // lives here, so a test can call the same code the host calls.
  window.__ABD_BRIDGE_HOST__ = {
    paramChanged: (key, value) => dispatch('onParamChanged', { key: String(key), value: Number(value) }),
    stateRestored: (state) => dispatch('onStateRestored', state),
    event: (name, payload) => dispatch(String(name), payload),
  };

  window.__ABD_BRIDGE__ = {
    isNative: true,
    isStandalone: () => window.__abdIsStandalone?.(),
    getAudioMidiDevices: async () => JSON.parse(await window.__abdGetAudioMidiDevices?.() ?? '{}'),
    setAudioMidiSettings: async (s) => JSON.parse(await window.__abdSetAudioMidiSettings?.(typeof s === 'string' ? s : JSON.stringify(s ?? {})) ?? '{}'),
    openAudioMidiSettings: async () => {
      if (!(await window.__abdIsStandalone?.())) return;
      if (!document.getElementById('abd-am-css')) {
        const link = document.createElement('link');
        link.id = 'abd-am-css';
        link.rel = 'stylesheet';
        link.href = '/_abd/audio-midi-settings.css';
        document.head.appendChild(link);
      }
      const mod = await import('/_abd/AudioMidiSettingsModal.js');
      if (!window.__abdAmModal) window.__abdAmModal = mod.createAudioMidiSettingsModal(window.__ABD_BRIDGE__);
      window.__abdAmModal.show();
    },
    setParameter: (key, value) => window.__abdSetParameter?.(String(key), Number(value)),
    beginGesture: (key) => window.__abdBeginGesture?.(String(key)),
    endGesture: (key) => window.__abdEndGesture?.(String(key)),
    pianoNoteOn: (note, vel) => window.__abdNoteOn?.(Number(note), Number(vel ?? 1.0)),
    pianoNoteOff: (note) => window.__abdNoteOff?.(Number(note)),
    // Engine calls. The WebUI client reaches the engine through these two: without
    // them a patch load (setStateJson) and a state read (getStateJson) were lost.
    call: async (method, args) => {
      if (!method || typeof window.__abdCallEngine !== 'function') return null;
      const raw = await window.__abdCallEngine(String(method), JSON.stringify(args ?? {}));
      if (typeof raw !== 'string' || raw.length === 0) return null;
      try {
        const parsed = JSON.parse(raw);
        return parsed && typeof parsed === 'object' && 'result' in parsed ? parsed.result : parsed;
      } catch { return raw; }
    },
    post: (msg) => {
      if (!msg || typeof msg.type !== 'string') return;
      const t = msg.type;
      if (t === 'PARAM_SET') { window.__abdSetParameter?.(String(msg.key ?? msg.index), Number(msg.value)); return; }
      if (t === 'PARAM_GESTURE_BEGIN') { window.__abdBeginGesture?.(String(msg.key ?? msg.index)); return; }
      if (t === 'PARAM_GESTURE_END') { window.__abdEndGesture?.(String(msg.key ?? msg.index)); return; }
      if (t === 'NOTE_ON') { window.__abdNoteOn?.(Number(msg.note), Number(msg.velocity ?? 1)); return; }
      if (t === 'NOTE_OFF') { window.__abdNoteOff?.(Number(msg.note)); return; }
      // Everything else is an engine method with the same name (setStateJson,
      // loadFactoryPreset, allNotesOff...).
      void window.__ABD_BRIDGE__.call(t, msg);
    },
    panic: () => window.__abdPanic?.(),
    getSynthState: () => window.__abdGetState?.(),
    setSynthState: (json) => window.__abdSetState?.(typeof json === 'string' ? json : JSON.stringify(json)),
    callEngine: (method, args) => window.__abdCallEngine?.(String(method), typeof args === 'string' ? args : JSON.stringify(args ?? {})),
    banksFs: async (method, args) => JSON.parse(await window.__abdBanksFs?.(String(method), typeof args === 'string' ? args : JSON.stringify(args ?? {})) ?? '{}'),
    getTelemetry: () => window.__abdGetTelemetry?.(),
    log: (msg) => window.__abdLog?.(String(msg)),
    on: (eventName, fn) => {
      if (!listeners.has(eventName)) listeners.set(eventName, new Set());
      listeners.get(eventName).add(fn);
      return () => listeners.get(eventName)?.delete(fn);
    }
  };

  window.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && e.key === ',') {
      e.preventDefault();
      window.__ABD_BRIDGE__.openAudioMidiSettings?.();
    }
  });

  window.addEventListener('DOMContentLoaded', async () => {
    try {
      if (!(await window.__abdIsStandalone?.())) return;

      const syncWindowTheme = () => {
        try {
          const parseRgb = (el) => {
            if (!el) return null;
            const bg = getComputedStyle(el).backgroundColor;
            const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
            if (!m || (m[4] !== undefined && parseFloat(m[4]) < 0.1)) return null;
            return [Number(m[1]), Number(m[2]), Number(m[3])];
          };
          const probe = document.querySelector('.nav-menu-bar, .synth-navbar, .top-bar, header, .app-shell, .studio-shell');
          const rgb = parseRgb(probe) || parseRgb(document.body) || parseRgb(document.documentElement);
          const docTheme = document.documentElement?.getAttribute('data-theme') || document.body?.getAttribute('data-theme');
          if (rgb) {
            const lum = (0.299 * rgb[0] + 0.587 * rgb[1] + 0.114 * rgb[2]) / 255;
            const rgbInt = (rgb[0] << 16) | (rgb[1] << 8) | rgb[2];
            window.__abdSetWindowTheme?.(docTheme === 'light' ? false : (docTheme === 'dark' ? true : lum < 0.52), rgbInt);
          } else if (docTheme === 'light') {
            window.__abdSetWindowTheme?.(false, 0xE8ECF1);
          } else if (docTheme === 'dark') {
            window.__abdSetWindowTheme?.(true, 0x14161C);
          }
        } catch {}
      };
      syncWindowTheme();
      setTimeout(syncWindowTheme, 180);
      if (typeof MutationObserver !== 'undefined') {
        const obs = new MutationObserver(() => syncWindowTheme());
        if (document.documentElement) obs.observe(document.documentElement, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
        if (document.body) obs.observe(document.body, { attributes: true, attributeFilter: ['class', 'data-theme', 'style'] });
      }

      if (document.getElementById('abd-standalone-am-btn') || document.querySelector('[data-el="audio-midi-btn"]')) return;
      const nav = document.querySelector('.nav-menu-bar, .synth-navbar, .top-bar');
      const btn = document.createElement('button');
      btn.id = 'abd-standalone-am-btn';
      btn.type = 'button';
      btn.title = 'Audio & MIDI Settings (Ctrl+,)';
      btn.textContent = 'Audio / MIDI';
      btn.addEventListener('click', () => window.__ABD_BRIDGE__.openAudioMidiSettings?.());
      if (nav) {
        btn.style.cssText = 'margin-left:auto;padding:2px 9px;font-size:11px;font-weight:600;border-radius:4px;border:1px solid rgba(255,255,255,0.2);background:rgba(255,255,255,0.08);color:inherit;cursor:pointer;line-height:1.4;';
        nav.appendChild(btn);
      } else {
        btn.style.cssText = 'position:fixed;right:10px;top:8px;z-index:9998;padding:3px 9px;font-size:11px;font-weight:600;border-radius:5px;border:1px solid rgba(255,255,255,0.22);background:rgba(20,22,28,0.86);color:#e8eaef;cursor:pointer;backdrop-filter:blur(6px);';
        document.body?.appendChild(btn);
      }
    } catch {}
  });

  // Compatibility shim for legacy WebUIs expecting window.__JUCE__.backend
  if (!window.__JUCE__) {
    const juceListeners = new Map();
    const emitJuce = (ev, data) => {
      const set = juceListeners.get(ev);
      if (!set) return;
      for (const fn of Array.from(set)) {
        try { fn(data); } catch (e) { console.error('[ABD_BRIDGE] legacy listener error:', ev, e); }
      }
    };
    const emitNamedEvents = (payload) => {
      if (!payload || typeof payload !== 'object') return;
      if (Array.isArray(payload.__abdEvents)) {
        for (const item of payload.__abdEvents) {
          if (item && item.event) emitJuce(item.event, item.data);
        }
      }
    };
    window.__ABD_BRIDGE__.on('onParamChanged', (d) => {
      emitJuce('onParamChanged', d);
      emitJuce('onParameterChanged', { id: d.key, value: d.value });
    });
    window.__ABD_BRIDGE__.on('onStateRestored', (d) => emitJuce('onStateRestored', d));
    window.__ABD_BRIDGE__.on('onTelemetry', (d) => {
      emitJuce('onTelemetry', d);
      emitNamedEvents(d);
      if (d && d.protocol !== undefined) emitJuce('bdmcs48-state', d);
      if (d && (d.action !== undefined || d.type !== undefined)) emitJuce('event', d);
      if (d && Array.isArray(d.events)) { for (const item of d.events) emitJuce('event', item); }
    });

    window.__JUCE__ = {
      initialisationData: {},
      backend: {
        addEventListener: (ev, fn) => {
          if (typeof fn !== 'function') return null;
          if (!juceListeners.has(ev)) juceListeners.set(ev, new Set());
          juceListeners.get(ev).add(fn);
          return [ev, fn];
        },
        removeEventListener: (tokenOrEv, maybeFn) => {
          if (typeof tokenOrEv === 'function') {
            try { tokenOrEv(); } catch {}
            return;
          }
          if (Array.isArray(tokenOrEv) && tokenOrEv.length >= 2) {
            juceListeners.get(tokenOrEv[0])?.delete(tokenOrEv[1]);
            return;
          }
          if (typeof tokenOrEv === 'string' && typeof maybeFn === 'function') {
            juceListeners.get(tokenOrEv)?.delete(maybeFn);
          }
        },
        emitEvent: async (ev, payload) => {
          if (ev === 'setParameterValue' && payload) {
            await window.__ABD_BRIDGE__.setParameter(payload.id, payload.value);
            return;
          }
          if (ev === 'sendMidiMessage' && Array.isArray(payload) && payload.length >= 2) {
            const st = payload[0] & 0xF0;
            if (st === 0x90 && (payload[2] ?? 0) > 0) await window.__ABD_BRIDGE__.pianoNoteOn(payload[1], payload[2] / 127.0);
            else if (st === 0x80 || (st === 0x90 && (payload[2] ?? 0) === 0)) await window.__ABD_BRIDGE__.pianoNoteOff(payload[1]);
            else await window.__ABD_BRIDGE__.callEngine('sendMidiMessage', payload);
            return;
          }
          if (ev !== '__juce__invoke') {
            const raw = await window.__ABD_BRIDGE__.callEngine(ev, payload ?? {});
            if (typeof raw === 'string' && raw.length > 2) {
              try {
                const parsed = JSON.parse(raw);
                emitNamedEvents(parsed);
                if (parsed && (parsed.action !== undefined || parsed.type !== undefined)) emitJuce('event', parsed);
                else if (parsed && Array.isArray(parsed.events)) {
                  for (const item of parsed.events) emitJuce('event', item);
                }
              } catch {}
            }
            return;
          }
          if (!payload) return;
          const { name, params = [], resultId } = payload;
          let result = undefined;
          try {
            if (name === 'setParameter') result = await window.__ABD_BRIDGE__.setParameter(params[0], params[1]);
            else if (name === 'beginGesture') result = await window.__ABD_BRIDGE__.beginGesture(params[0]);
            else if (name === 'endGesture') result = await window.__ABD_BRIDGE__.endGesture(params[0]);
            else if (name === 'pianoNoteOn' || name === 'noteOn') {
              const rawVel = Number(params[1] ?? 0.8);
              const vel = rawVel > 1.0 ? Math.min(1.0, rawVel / 127.0) : rawVel;
              result = await window.__ABD_BRIDGE__.pianoNoteOn(params[0], vel);
            }
            else if (name === 'pianoNoteOff' || name === 'noteOff') result = await window.__ABD_BRIDGE__.pianoNoteOff(params[0]);
            else if (name === 'panic') result = await window.__ABD_BRIDGE__.panic();
            else if (name === 'getSynthState') result = JSON.parse(await window.__ABD_BRIDGE__.getSynthState());
            else if (name === 'logFromJS') result = await window.__ABD_BRIDGE__.log(params[0]);
            else {
              const raw = await window.__ABD_BRIDGE__.callEngine(name, params);
              const parsed = JSON.parse(raw);
              emitNamedEvents(parsed);
              result = (parsed && typeof parsed === 'object' && ('result' in parsed)) ? parsed.result : parsed;
            }
          } catch (err) {
            console.error('[ABD_BRIDGE] invoke error:', name, err);
          }
          emitJuce('__juce__complete', { promiseId: resultId, result });
        }
      }
    };
  }
})();
)JS";

} // namespace

struct ChocWebViewHost::Impl
{
    std::unordered_map<std::string, const EmbeddedResource*> resourceMap;
    std::unordered_map<std::string, const EmbeddedResource*> basenameMap;
    WebViewBridgeCallbacks callbacks;
    BanksWorkspaceService workspaceService;
    std::unique_ptr<choc::ui::WebView> webView;
    bool pageReady { false };

#if defined(_WIN32)
    HWND parentHwnd { nullptr };
    HWND timerHwnd { nullptr };
    static constexpr UINT_PTR kTimerId = 0xABD1;

    static LRESULT CALLBACK TimerWndProc(HWND hwnd, UINT msg, WPARAM wParam, LPARAM lParam)
    {
        if (msg == WM_TIMER && wParam == kTimerId)
        {
            auto* self = reinterpret_cast<Impl*>(GetWindowLongPtrW(hwnd, GWLP_USERDATA));
            if (self && self->callbacks.onTimerTick)
                self->callbacks.onTimerTick();
            return 0;
        }
        return DefWindowProcW(hwnd, msg, wParam, lParam);
    }

    void startTimer()
    {
        if (timerHwnd != nullptr)
            return;

        static ATOM clsAtom = 0;
        if (clsAtom == 0)
        {
            WNDCLASSEXW wc {};
            wc.cbSize        = sizeof(wc);
            wc.lpfnWndProc   = TimerWndProc;
            wc.hInstance     = GetModuleHandleW(nullptr);
            wc.lpszClassName = L"ABDPluginWrapperTimerWnd";
            clsAtom = RegisterClassExW(&wc);
        }

        timerHwnd = CreateWindowExW(0, L"ABDPluginWrapperTimerWnd", L"", 0,
                                    0, 0, 0, 0, HWND_MESSAGE, nullptr,
                                    GetModuleHandleW(nullptr), nullptr);
        if (timerHwnd != nullptr)
        {
            SetWindowLongPtrW(timerHwnd, GWLP_USERDATA, reinterpret_cast<LONG_PTR>(this));
            SetTimer(timerHwnd, kTimerId, 16, nullptr); // ~60 Hz
        }
    }

    void stopTimer()
    {
        if (timerHwnd != nullptr)
        {
            KillTimer(timerHwnd, kTimerId);
            DestroyWindow(timerHwnd);
            timerHwnd = nullptr;
        }
    }
#endif

    void setupBindings(choc::ui::WebView& view)
    {
        view.addInitScript(kBridgeInitScript);

        view.bind("__abdIsStandalone", [](const choc::value::ValueView&) -> choc::value::Value
        {
            return choc::value::createBool(getStandaloneAudioMidiHooks().isStandalone);
        });

        view.bind("__abdGetAudioMidiDevices", [](const choc::value::ValueView&) -> choc::value::Value
        {
            const auto& hooks = getStandaloneAudioMidiHooks();
            if (hooks.isStandalone && hooks.getAudioMidiStateJson)
                return choc::value::createString(hooks.getAudioMidiStateJson());
            return choc::value::createString("{\"isStandalone\":false}");
        });

        view.bind("__abdSetAudioMidiSettings", [](const choc::value::ValueView& args) -> choc::value::Value
        {
            const auto& hooks = getStandaloneAudioMidiHooks();
            if (hooks.isStandalone && hooks.applyAudioMidiSettingsJson && args.isArray() && args.size() >= 1)
                return choc::value::createString(hooks.applyAudioMidiSettingsJson(args[0].getWithDefault<std::string>("{}")));
            return choc::value::createString("{\"ok\":false}");
        });

        view.bind("__abdSetWindowTheme", [](const choc::value::ValueView& args) -> choc::value::Value
        {
            const auto& hooks = getStandaloneAudioMidiHooks();
            if (hooks.isStandalone && hooks.setWindowTheme && args.isArray() && args.size() >= 2)
            {
                const bool isDark = args[0].getWithDefault<bool>(true);
                const auto rgb = static_cast<std::uint32_t>(args[1].getWithDefault<int64_t>(0x14161C));
                hooks.setWindowTheme(isDark, rgb);
            }
            return {};
        });

        view.bind("__abdSetParameter", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 2 && callbacks.setParameter)
            {
                const auto key = args[0].getWithDefault<std::string>("");
                const auto val = static_cast<float>(args[1].getWithDefault<double>(0.0));
                callbacks.setParameter(key, val);
            }
            return {};
        });

        view.bind("__abdBeginGesture", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1 && callbacks.beginGesture)
                callbacks.beginGesture(args[0].getWithDefault<std::string>(""));
            return {};
        });

        view.bind("__abdEndGesture", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1 && callbacks.endGesture)
                callbacks.endGesture(args[0].getWithDefault<std::string>(""));
            return {};
        });

        view.bind("__abdNoteOn", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1 && callbacks.noteOn)
            {
                const int note  = args[0].getWithDefault<int>(60);
                const float vel = args.size() >= 2 ? static_cast<float>(args[1].getWithDefault<double>(1.0)) : 1.0f;
                callbacks.noteOn(note, vel);
            }
            return {};
        });

        view.bind("__abdNoteOff", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1 && callbacks.noteOff)
                callbacks.noteOff(args[0].getWithDefault<int>(60));
            return {};
        });

        view.bind("__abdPanic", [this](const choc::value::ValueView&) -> choc::value::Value
        {
            if (callbacks.panic)
                callbacks.panic();
            return {};
        });

        view.bind("__abdGetState", [this](const choc::value::ValueView&) -> choc::value::Value
        {
            if (callbacks.getStateJson)
                return choc::value::createString(callbacks.getStateJson());
            return choc::value::createString("{}");
        });

        view.bind("__abdSetState", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1 && callbacks.setStateJson)
            {
                const auto json = args[0].getWithDefault<std::string>("{}");
                return choc::value::createBool(callbacks.setStateJson(json));
            }
            return choc::value::createBool(false);
        });

        view.bind("__abdCallEngine", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1)
            {
                const auto method   = args[0].getWithDefault<std::string>("");
                const auto argsJson = args.size() >= 2 ? args[1].getWithDefault<std::string>("{}") : std::string("{}");
                if (method.rfind("banksFs.", 0) == 0)
                    return choc::value::createString(workspaceService.handleRpc(method, argsJson));
                if (callbacks.customCall)
                    return choc::value::createString(callbacks.customCall(method, argsJson));
            }
            return choc::value::createString("{}");
        });

        view.bind("__abdBanksFs", [this](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1)
            {
                const auto method   = args[0].getWithDefault<std::string>("");
                const auto argsJson = args.size() >= 2 ? args[1].getWithDefault<std::string>("{}") : std::string("{}");
                return choc::value::createString(workspaceService.handleRpc(method, argsJson));
            }
            return choc::value::createString("{\"ok\":false,\"error\":\"Missing method\"}");
        });

        view.bind("__abdGetTelemetry", [this](const choc::value::ValueView&) -> choc::value::Value
        {
            if (callbacks.getTelemetryJson)
                return choc::value::createString(callbacks.getTelemetryJson());
            return choc::value::createString("{}");
        });

        view.bind("__abdLog", [](const choc::value::ValueView& args) -> choc::value::Value
        {
            if (args.isArray() && args.size() >= 1)
            {
                const auto msg = args[0].getWithDefault<std::string>("");
#if defined(_WIN32)
                OutputDebugStringA(("[ABD_UI] " + msg + "\n").c_str());
#else
                (void) msg;
#endif
            }
            return {};
        });
    }
};

ChocWebViewHost::ChocWebViewHost(std::span<const EmbeddedResource> resources,
                                 WebViewBridgeCallbacks callbacks,
                                 bool enableDebug)
    : impl_(std::make_unique<Impl>())
{
    impl_->callbacks = std::move(callbacks);
    for (const auto& res : resources)
    {
        if (res.path != nullptr)
        {
            const auto norm = normalizeResourcePath(res.path);
            impl_->resourceMap.emplace(norm, &res);
            if (const auto slash = norm.rfind('/'); slash != std::string::npos)
                impl_->basenameMap.emplace(norm.substr(slash + 1), &res);
        }
    }

    choc::ui::WebView::Options opts;
    opts.enableDebugMode = enableDebug;
    opts.enableDebugInspector = enableDebug;
    opts.transparentBackground = false;
    opts.customSchemeURI = "https://abd.local";

    opts.fetchResource = [this](const std::string& rawPath) -> std::optional<choc::ui::WebView::Options::Resource>
    {
        const auto norm = normalizeResourcePath(rawPath);
        auto it = impl_->resourceMap.find(norm);
        if (it == impl_->resourceMap.end())
        {
            if (const auto slash = norm.rfind('/'); slash != std::string::npos)
                it = impl_->basenameMap.find(norm.substr(slash + 1));
            if (it == impl_->basenameMap.end())
                return std::nullopt;
        }

        const auto* res = it->second;
        choc::ui::WebView::Options::Resource out;
        out.mimeType = res->mimeType ? res->mimeType : "application/octet-stream";
        if (res->data != nullptr && res->size > 0)
            out.data.assign(res->data, res->data + res->size);
        return out;
    };

    opts.webviewIsReady = [this](choc::ui::WebView& view)
    {
        impl_->setupBindings(view);
        impl_->pageReady = true;
        view.navigate("https://abd.local/");
    };

    impl_->webView = std::make_unique<choc::ui::WebView>(opts);
    if (impl_->webView && impl_->webView->loadedOK())
    {
#if defined(_WIN32)
        impl_->startTimer();
#endif
    }
}

ChocWebViewHost::~ChocWebViewHost()
{
#if defined(_WIN32)
    if (impl_)
        impl_->stopTimer();
#endif
    detachFromParent();
}

bool ChocWebViewHost::isLoaded() const noexcept
{
    return impl_ && impl_->webView && impl_->webView->loadedOK();
}

void* ChocWebViewHost::getNativeViewHandle() const noexcept
{
    if (!impl_ || !impl_->webView)
        return nullptr;
    return impl_->webView->getViewHandle();
}

bool ChocWebViewHost::attachToParent(void* nativeParentHandle)
{
    if (!impl_ || !impl_->webView || nativeParentHandle == nullptr)
        return false;

#if defined(_WIN32)
    HWND child  = static_cast<HWND>(impl_->webView->getViewHandle());
    HWND parent = static_cast<HWND>(nativeParentHandle);
    if (child == nullptr || parent == nullptr)
        return false;

    impl_->parentHwnd = parent;
    LONG_PTR style = GetWindowLongPtrW(child, GWL_STYLE);
    style &= ~WS_POPUP;
    style |= WS_CHILD | WS_VISIBLE;
    SetWindowLongPtrW(child, GWL_STYLE, style);
    SetParent(child, parent);

    RECT rc {};
    GetClientRect(parent, &rc);
    SetWindowPos(child, nullptr, 0, 0, rc.right - rc.left, rc.bottom - rc.top,
                 SWP_NOZORDER | SWP_NOACTIVATE | SWP_SHOWWINDOW);
    return true;
#else
    (void) nativeParentHandle;
    return false;
#endif
}

void ChocWebViewHost::detachFromParent()
{
#if defined(_WIN32)
    if (impl_ && impl_->webView && impl_->parentHwnd != nullptr)
    {
        HWND child = static_cast<HWND>(impl_->webView->getViewHandle());
        if (child != nullptr)
            SetParent(child, nullptr);
        impl_->parentHwnd = nullptr;
    }
#endif
}

void ChocWebViewHost::setSize(std::uint32_t width, std::uint32_t height)
{
#if defined(_WIN32)
    if (impl_ && impl_->webView)
    {
        HWND child = static_cast<HWND>(impl_->webView->getViewHandle());
        if (child != nullptr)
            SetWindowPos(child, nullptr, 0, 0, static_cast<int>(width), static_cast<int>(height),
                         SWP_NOZORDER | SWP_NOACTIVATE);
    }
#else
    (void) width;
    (void) height;
#endif
}

void ChocWebViewHost::setVisible(bool visible)
{
#if defined(_WIN32)
    if (impl_ && impl_->webView)
    {
        HWND child = static_cast<HWND>(impl_->webView->getViewHandle());
        if (child != nullptr)
            ShowWindow(child, visible ? SW_SHOW : SW_HIDE);
    }
#else
    (void) visible;
#endif
}

void ChocWebViewHost::emitParamChanged(std::string_view key, float value)
{
    if (!impl_ || !impl_->webView || !impl_->pageReady)
        return;
    const std::string js = bridgeEmitParamChangedJs(key, value);
    impl_->webView->evaluateJavascript(js);
}

void ChocWebViewHost::emitStateRestored(std::string_view stateJson)
{
    if (!impl_ || !impl_->webView || !impl_->pageReady)
        return;
    const std::string js = bridgeEmitStateRestoredJs(stateJson);
    impl_->webView->evaluateJavascript(js);
}

void ChocWebViewHost::emitEvent(std::string_view eventName, std::string_view jsonPayload)
{
    if (!impl_ || !impl_->webView || !impl_->pageReady)
        return;
    const std::string js = bridgeEmitEventJs(eventName, jsonPayload);
    impl_->webView->evaluateJavascript(js);
}

} // namespace abd::plugin
