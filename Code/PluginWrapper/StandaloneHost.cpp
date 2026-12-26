#include "IPluginEngine.h"
#include "SpscQueue.h"
#include "StandaloneAudioMidiBridge.h"

#include <SynthCore/MiniJsonParser.h>

#include <clap/clap.h>
#include <choc/gui/choc_MessageLoop.h>
#include <choc/gui/choc_WebView.h>
#include <choc/gui/choc_DesktopWindow.h>

#define MINIAUDIO_IMPLEMENTATION
#include <miniaudio.h>

#include <libremidi/libremidi.hpp>

#include <algorithm>
#include <array>
#include <atomic>
#include <cstdlib>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <memory>
#include <mutex>
#include <string>
#include <vector>

#if defined(_WIN32)
    #ifndef WIN32_LEAN_AND_MEAN
        #define WIN32_LEAN_AND_MEAN
    #endif
    #include <windows.h>
#endif

extern "C" {
extern const clap_plugin_entry_t clap_entry;
}

namespace
{

struct StandaloneMidiPacket
{
    std::uint8_t data[3] {};
    std::uint8_t size { 0 };
};

std::string jsonEscape(std::string_view s)
{
    std::string out;
    out.reserve(s.size() + 4);
    for (char c : s)
    {
        if (c == '"' || c == '\\') out.push_back('\\');
        out.push_back(c);
    }
    return out;
}

std::filesystem::path getSettingsPath(const char* pluginId)
{
    std::filesystem::path base;
#if defined(_WIN32)
    if (const char* appData = std::getenv("APPDATA"))
        base = appData;
#else
    if (const char* home = std::getenv("HOME"))
        base = std::filesystem::path(home) / ".config";
#endif
    if (base.empty())
        base = std::filesystem::current_path();

    std::string safeId(pluginId ? pluginId : "abdsynth");
    for (char& c : safeId)
        if (c == '/' || c == '\\' || c == ':' || c == ' ') c = '_';

    return base / "ABDSynths" / (safeId + "_standalone.json");
}

struct StandaloneState
{
    const clap_plugin_t* clap { nullptr };
    const clap_plugin_gui_t* gui { nullptr };
    clap_host_t host {};

    ma_context maContext {};
    bool contextInited { false };
    ma_device audioDevice {};
    bool audioStarted { false };
    std::mutex audioMutex;

    int selectedAudioDevice { -1 }; // -1 = system default
    std::uint32_t sampleRate { 44100 };
    std::uint32_t bufferSize { 512 };
    std::vector<std::string> enabledMidiInputs; // empty = all

    std::vector<float> outL;
    std::vector<float> outR;
    abd::plugin::SpscQueue<StandaloneMidiPacket, 512> midiQueue;
    std::vector<std::unique_ptr<libremidi::midi_in>> midiInputs;
    std::filesystem::path settingsFile;
};

#if defined(_WIN32)
void applyWin32TitleBarTheme(HWND hwnd, bool isDark, std::uint32_t rgb);
void applyWin32WindowIcon(HWND hwnd) noexcept
{
    if (hwnd == nullptr) return;
    struct FindCtx { HICON bigIcon { nullptr }; HICON smallIcon { nullptr }; } ctx {};
    EnumResourceNamesW(GetModuleHandleW(nullptr), RT_GROUP_ICON,
        [](HMODULE hMod, LPCWSTR, LPWSTR lpName, LONG_PTR lParam) -> BOOL {
            auto* c = reinterpret_cast<FindCtx*>(lParam);
            c->bigIcon = static_cast<HICON>(LoadImageW(hMod, lpName, IMAGE_ICON,
                GetSystemMetrics(SM_CXICON), GetSystemMetrics(SM_CYICON), LR_DEFAULTCOLOR | LR_SHARED));
            c->smallIcon = static_cast<HICON>(LoadImageW(hMod, lpName, IMAGE_ICON,
                GetSystemMetrics(SM_CXSMICON), GetSystemMetrics(SM_CYSMICON), LR_DEFAULTCOLOR | LR_SHARED));
            return FALSE;
        },
        reinterpret_cast<LONG_PTR>(&ctx));
    if (ctx.bigIcon != nullptr)
        SendMessageW(hwnd, WM_SETICON, ICON_BIG, reinterpret_cast<LPARAM>(ctx.bigIcon));
    if (ctx.smallIcon != nullptr)
        SendMessageW(hwnd, WM_SETICON, ICON_SMALL, reinterpret_cast<LPARAM>(ctx.smallIcon));
}
#endif

void audioDataCallback(ma_device* pDevice, void* pOutput, const void* /*pInput*/, ma_uint32 frameCount)
{
    auto* st = static_cast<StandaloneState*>(pDevice->pUserData);
    auto* interleaved = static_cast<float*>(pOutput);
    if (!st || !st->clap || !interleaved || frameCount == 0)
        return;

    if (st->outL.size() < frameCount)
    {
        st->outL.resize(frameCount, 0.0f);
        st->outR.resize(frameCount, 0.0f);
    }

    std::vector<clap_event_midi_t> midiEvents;
    StandaloneMidiPacket pkt;
    while (st->midiQueue.pop(pkt))
    {
        clap_event_midi_t ev {};
        ev.header.size = sizeof(ev);
        ev.header.time = 0;
        ev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
        ev.header.type = CLAP_EVENT_MIDI;
        ev.port_index = 0;
        std::memcpy(ev.data, pkt.data, std::min<std::size_t>(pkt.size, 3));
        midiEvents.push_back(ev);
    }

    clap_input_events_t inEvents {};
    inEvents.ctx = &midiEvents;
    inEvents.size = [](const clap_input_events_t* list) -> uint32_t {
        return static_cast<uint32_t>(static_cast<const std::vector<clap_event_midi_t>*>(list->ctx)->size());
    };
    inEvents.get = [](const clap_input_events_t* list, uint32_t idx) -> const clap_event_header_t* {
        return &(*static_cast<const std::vector<clap_event_midi_t>*>(list->ctx))[idx].header;
    };

    clap_output_events_t outEvents {};
    outEvents.ctx = nullptr;
    outEvents.try_push = [](const clap_output_events_t*, const clap_event_header_t*) -> bool { return true; };

    float* channels[2] = { st->outL.data(), st->outR.data() };
    clap_audio_buffer_t outBuf {};
    outBuf.data32 = channels;
    outBuf.channel_count = 2;

    clap_process_t proc {};
    proc.frames_count = frameCount;
    proc.audio_outputs = &outBuf;
    proc.audio_outputs_count = 1;
    proc.in_events = &inEvents;
    proc.out_events = &outEvents;

    st->clap->process(st->clap, &proc);

    for (ma_uint32 i = 0; i < frameCount; ++i)
    {
        interleaved[i * 2 + 0] = st->outL[i];
        interleaved[i * 2 + 1] = st->outR[i];
    }
}

void setupMidiInputs(StandaloneState& st)
{
    st.midiInputs.clear();
    try
    {
        libremidi::observer obs;
        const auto ports = obs.get_input_ports();
        for (const auto& port : ports)
        {
            if (!st.enabledMidiInputs.empty())
            {
                const bool wanted = std::find(st.enabledMidiInputs.begin(),
                                              st.enabledMidiInputs.end(),
                                              port.display_name) != st.enabledMidiInputs.end();
                if (!wanted)
                    continue;
            }
            auto midiIn = std::make_unique<libremidi::midi_in>(
                libremidi::input_configuration {
                    .on_message = [&st](const libremidi::message& msg)
                    {
                        if (msg.bytes.empty())
                            return;
                        if (msg.bytes.size() <= 3)
                        {
                            StandaloneMidiPacket pkt;
                            pkt.size = static_cast<std::uint8_t>(msg.bytes.size());
                            std::memcpy(pkt.data, msg.bytes.data(), pkt.size);
                            st.midiQueue.push(pkt);
                        }
                    },
                    .ignore_sysex = false,
                    .ignore_timing = true,
                    .ignore_sensing = true
                });
            if (midiIn->open_port(port) == stdx::error {})
                st.midiInputs.push_back(std::move(midiIn));
        }
    }
    catch (...)
    {
        // Keep audio running even if no MIDI hardware is attached
    }
}

bool startAudioDevice(StandaloneState& st)
{
    std::lock_guard<std::mutex> lock(st.audioMutex);
    if (st.audioStarted)
    {
        ma_device_uninit(&st.audioDevice);
        st.audioStarted = false;
    }

    st.clap->stop_processing(st.clap);
    st.clap->deactivate(st.clap);

    const std::uint32_t maxFrames = std::max<std::uint32_t>(st.bufferSize, 4096u);
    st.outL.assign(maxFrames, 0.0f);
    st.outR.assign(maxFrames, 0.0f);
    st.clap->activate(st.clap, static_cast<double>(st.sampleRate), 1, maxFrames);
    st.clap->start_processing(st.clap);

    ma_device_config devConfig = ma_device_config_init(ma_device_type_playback);
    devConfig.playback.format = ma_format_f32;
    devConfig.playback.channels = 2;
    devConfig.sampleRate = st.sampleRate;
    devConfig.periodSizeInFrames = st.bufferSize;
    devConfig.dataCallback = audioDataCallback;
    devConfig.pUserData = &st;

    ma_device_info* playbackInfos = nullptr;
    ma_uint32 playbackCount = 0;
    if (st.contextInited && st.selectedAudioDevice >= 0 &&
        ma_context_get_devices(&st.maContext, &playbackInfos, &playbackCount, nullptr, nullptr) == MA_SUCCESS)
    {
        if (static_cast<ma_uint32>(st.selectedAudioDevice) < playbackCount)
            devConfig.playback.pDeviceID = &playbackInfos[st.selectedAudioDevice].id;
    }

    ma_context* ctxPtr = st.contextInited ? &st.maContext : nullptr;
    if (ma_device_init(ctxPtr, &devConfig, &st.audioDevice) == MA_SUCCESS)
    {
        if (ma_device_start(&st.audioDevice) == MA_SUCCESS)
        {
            st.audioStarted = true;
            return true;
        }
        ma_device_uninit(&st.audioDevice);
    }
    return false;
}

void saveSettings(const StandaloneState& st)
{
    std::error_code ec;
    std::filesystem::create_directories(st.settingsFile.parent_path(), ec);
    std::ofstream f(st.settingsFile, std::ios::trunc);
    if (!f)
        return;

    f << "{\n"
      << "  \"audioDeviceIndex\": " << st.selectedAudioDevice << ",\n"
      << "  \"sampleRate\": " << st.sampleRate << ",\n"
      << "  \"bufferSize\": " << st.bufferSize << ",\n"
      << "  \"enabledMidiInputs\": [";
    for (std::size_t i = 0; i < st.enabledMidiInputs.size(); ++i)
    {
        if (i > 0) f << ", ";
        f << "\"" << jsonEscape(st.enabledMidiInputs[i]) << "\"";
    }
    f << "]\n}\n";
}

void loadSettings(StandaloneState& st)
{
    std::ifstream f(st.settingsFile);
    if (!f)
        return;
    std::string content((std::istreambuf_iterator<char>(f)), std::istreambuf_iterator<char>());
    abd::synth::json::JsonValue root;
    if (!abd::synth::json::parseJson(content, root) || !root.isObject())
        return;

    if (const auto* v = root.find("audioDeviceIndex"); v && v->isNumber())
        st.selectedAudioDevice = static_cast<int>(v->numVal);
    if (const auto* v = root.find("sampleRate"); v && v->isNumber() && v->numVal >= 8000.0)
        st.sampleRate = static_cast<std::uint32_t>(v->numVal);
    if (const auto* v = root.find("bufferSize"); v && v->isNumber() && v->numVal >= 32.0)
        st.bufferSize = static_cast<std::uint32_t>(v->numVal);
    if (const auto* arr = root.find("enabledMidiInputs"); arr && arr->type == abd::synth::json::JsonValue::Type::Array)
    {
        st.enabledMidiInputs.clear();
        for (const auto& item : arr->arrVal)
            if (item.type == abd::synth::json::JsonValue::Type::String)
                st.enabledMidiInputs.push_back(item.strVal);
    }
}

std::string buildAudioMidiStateJson(StandaloneState& st)
{
    std::string out = "{\"isStandalone\":true";
    out += ",\"currentAudioDevice\":" + std::to_string(st.selectedAudioDevice);
    out += ",\"currentSampleRate\":" + std::to_string(st.sampleRate);
    out += ",\"currentBufferSize\":" + std::to_string(st.bufferSize);
    out += ",\"sampleRates\":[44100,48000,88200,96000]";
    out += ",\"bufferSizes\":[64,128,256,512,1024]";

    out += ",\"audioDevices\":[";
    ma_device_info* playbackInfos = nullptr;
    ma_uint32 playbackCount = 0;
    if (st.contextInited &&
        ma_context_get_devices(&st.maContext, &playbackInfos, &playbackCount, nullptr, nullptr) == MA_SUCCESS)
    {
        for (ma_uint32 i = 0; i < playbackCount; ++i)
        {
            if (i > 0) out += ',';
            out += "{\"index\":" + std::to_string(i)
                 + ",\"name\":\"" + jsonEscape(playbackInfos[i].name) + "\""
                 + ",\"isDefault\":" + (playbackInfos[i].isDefault ? "true" : "false") + "}";
        }
    }
    out += "]";

    out += ",\"midiInputPorts\":[";
    try
    {
        libremidi::observer obs;
        const auto ports = obs.get_input_ports();
        for (std::size_t i = 0; i < ports.size(); ++i)
        {
            if (i > 0) out += ',';
            out += "{\"index\":" + std::to_string(i)
                 + ",\"name\":\"" + jsonEscape(ports[i].display_name) + "\"}";
        }
    }
    catch (...) {}
    out += "]";

    out += ",\"enabledMidiInputs\":[";
    for (std::size_t i = 0; i < st.enabledMidiInputs.size(); ++i)
    {
        if (i > 0) out += ',';
        out += "\"" + jsonEscape(st.enabledMidiInputs[i]) + "\"";
    }
    out += "]}";
    return out;
}

int runStandalone()
{
#if defined(_WIN32)
    // WebView2 requires STA on the UI thread; initialize it BEFORE miniaudio (which defaults to MTA).
    CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED);
#endif
    choc::ui::setWindowsDPIAwareness();
    choc::messageloop::initialise();

    clap_entry.init("");
    const auto* factory = static_cast<const clap_plugin_factory_t*>(clap_entry.get_factory(CLAP_PLUGIN_FACTORY_ID));
    if (!factory || factory->get_plugin_count(factory) == 0)
        return 1;

    const auto* clapDesc = factory->get_plugin_descriptor(factory, 0);
    const auto& desc = abd::plugin::getPluginDescriptor();

    StandaloneState st;
    st.settingsFile = getSettingsPath(desc.id);
    loadSettings(st);

    if (ma_context_init(nullptr, 0, nullptr, &st.maContext) == MA_SUCCESS)
        st.contextInited = true;

    st.host.clap_version = CLAP_VERSION;
    st.host.host_data = &st;
    st.host.name = desc.name;
    st.host.vendor = desc.vendor;
    st.host.url = desc.url;
    st.host.version = desc.version;
    st.host.get_extension = [](const clap_host_t*, const char*) -> const void* { return nullptr; };
    st.host.request_restart = [](const clap_host_t*) {};
    st.host.request_process = [](const clap_host_t*) {};
    st.host.request_callback = [](const clap_host_t*) {};

    st.clap = factory->create_plugin(factory, &st.host, clapDesc->id);
    if (!st.clap || !st.clap->init(st.clap))
        return 1;

    startAudioDevice(st);
    setupMidiInputs(st);

    auto& hooks = abd::plugin::getStandaloneAudioMidiHooks();
    hooks.isStandalone = true;
    hooks.getAudioMidiStateJson = [&st]() { return buildAudioMidiStateJson(st); };
    hooks.applyAudioMidiSettingsJson = [&st](std::string_view jsonText) -> std::string {
        abd::synth::json::JsonValue root;
        if (!abd::synth::json::parseJson(jsonText, root) || !root.isObject())
            return "{\"ok\":false}";
        if (const auto* v = root.find("audioDeviceIndex"); v && v->isNumber())
            st.selectedAudioDevice = static_cast<int>(v->numVal);
        if (const auto* v = root.find("sampleRate"); v && v->isNumber() && v->numVal >= 8000.0)
            st.sampleRate = static_cast<std::uint32_t>(v->numVal);
        if (const auto* v = root.find("bufferSize"); v && v->isNumber() && v->numVal >= 32.0)
            st.bufferSize = static_cast<std::uint32_t>(v->numVal);
        if (const auto* arr = root.find("enabledMidiInputs"); arr && arr->type == abd::synth::json::JsonValue::Type::Array)
        {
            st.enabledMidiInputs.clear();
            for (const auto& item : arr->arrVal)
                if (item.type == abd::synth::json::JsonValue::Type::String)
                    st.enabledMidiInputs.push_back(item.strVal);
        }
        const bool ok = startAudioDevice(st);
        setupMidiInputs(st);
        saveSettings(st);
        return ok ? "{\"ok\":true}" : "{\"ok\":false}";
    };

    choc::ui::DesktopWindow window({ 100, 100, static_cast<int>(desc.defaultWidth), static_cast<int>(desc.defaultHeight) });
    window.setWindowTitle(std::string(desc.name) + " — Standalone");
    window.centreWithSize(static_cast<int>(desc.defaultWidth), static_cast<int>(desc.defaultHeight));
    window.setResizable(desc.resizable);
    window.windowClosed = []() { choc::messageloop::stop(); };

#if defined(_WIN32)
    HWND mainHwnd = static_cast<HWND>(window.getWindowHandle());
    applyWin32WindowIcon(mainHwnd);
    applyWin32TitleBarTheme(mainHwnd, true, 0x14161Cu);
    abd::plugin::getStandaloneAudioMidiHooks().setWindowTheme = [mainHwnd](bool isDark, std::uint32_t rgb)
    {
        applyWin32TitleBarTheme(mainHwnd, isDark, rgb);
    };
#endif

    st.gui = static_cast<const clap_plugin_gui_t*>(st.clap->get_extension(st.clap, CLAP_EXT_GUI));
    if (st.gui)
    {
#if defined(_WIN32)
        const char* api = CLAP_WINDOW_API_WIN32;
#elif defined(__APPLE__)
        const char* api = CLAP_WINDOW_API_COCOA;
#else
        const char* api = CLAP_WINDOW_API_X11;
#endif
        if (st.gui->create(st.clap, api, false))
        {
            clap_window_t win {};
            win.api = api;
#if defined(_WIN32)
            win.win32 = window.getWindowHandle();
#elif defined(__APPLE__)
            win.cocoa = window.getWindowHandle();
#else
            win.x11 = reinterpret_cast<unsigned long>(window.getWindowHandle());
#endif
            st.gui->set_parent(st.clap, &win);
            st.gui->show(st.clap);

            window.windowResized = [&]() {
#if defined(_WIN32)
                RECT rc {};
                if (GetClientRect(mainHwnd, &rc))
                {
                    const int w = rc.right - rc.left;
                    const int h = rc.bottom - rc.top;
                    if (w > 0 && h > 0)
                        st.gui->set_size(st.clap, static_cast<uint32_t>(w), static_cast<uint32_t>(h));
                    return;
                }
#endif
                const auto b = window.getBounds();
                if (b.width > 0 && b.height > 0)
                    st.gui->set_size(st.clap, static_cast<uint32_t>(b.width), static_cast<uint32_t>(b.height));
            };
        }
    }

    window.setVisible(true);
    window.toFront();
    choc::messageloop::run();

    if (st.gui)
    {
        st.gui->hide(st.clap);
        st.gui->destroy(st.clap);
    }
    st.midiInputs.clear();
    if (st.audioStarted)
        ma_device_uninit(&st.audioDevice);
    if (st.contextInited)
        ma_context_uninit(&st.maContext);

    st.clap->stop_processing(st.clap);
    st.clap->deactivate(st.clap);
    st.clap->destroy(st.clap);
    clap_entry.deinit();

    return 0;
}

#if defined(_WIN32)
void applyWin32TitleBarTheme(HWND hwnd, bool isDark, std::uint32_t rgb)
{
    if (!hwnd) return;
    static const auto dwmSetAttr = []() {
        using Fn = HRESULT (WINAPI*)(HWND, DWORD, LPCVOID, DWORD);
        if (HMODULE mod = LoadLibraryW(L"dwmapi.dll"))
            return reinterpret_cast<Fn>(GetProcAddress(mod, "DwmSetWindowAttribute"));
        return static_cast<Fn>(nullptr);
    }();
    if (!dwmSetAttr) return;

    const BOOL darkMode = isDark ? TRUE : FALSE;
    dwmSetAttr(hwnd, 20 /*DWMWA_USE_IMMERSIVE_DARK_MODE*/, &darkMode, sizeof(darkMode));

    if (rgb <= 0xFFFFFFu)
    {
        const std::uint32_t r = (rgb >> 16) & 0xFFu;
        const std::uint32_t g = (rgb >> 8) & 0xFFu;
        const std::uint32_t b = rgb & 0xFFu;
        const COLORREF colorRef = static_cast<COLORREF>((b << 16) | (g << 8) | r);
        dwmSetAttr(hwnd, 35 /*DWMWA_CAPTION_COLOR*/, &colorRef, sizeof(colorRef));
    }
}
#endif

} // namespace

#if defined(_WIN32)
int WINAPI WinMain(HINSTANCE, HINSTANCE, LPSTR, int)
{
    return runStandalone();
}
#endif

int main(int, char**)
{
    return runStandalone();
}
