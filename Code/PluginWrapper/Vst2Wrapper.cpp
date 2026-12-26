#include "IPluginEngine.h"

#include <clap/clap.h>

// VST 2.4 SDK headers (aeffect.h uses __cdecl under __GNUC__)
#if !defined(_WIN32) && !defined(__cdecl)
#define __cdecl
#endif
#include <pluginterfaces/vst2.x/aeffectx.h>

#include <algorithm>
#include <array>
#include <cstdio>
#include <cstring>
#include <string>
#include <vector>

extern "C" {
extern const clap_plugin_entry_t clap_entry;
}

namespace
{

struct Vst2HostBridge
{
    AEffect effect {};
    audioMasterCallback master { nullptr };
    const clap_plugin_t* clap { nullptr };
    const clap_plugin_params_t* params { nullptr };
    const clap_plugin_state_t* state { nullptr };
    const clap_plugin_gui_t* gui { nullptr };
    clap_host_t clapHost {};

    double sampleRate { 44100.0 };
    VstInt32 blockSize { 512 };
    bool active { false };
    bool guiCreated { false };

    ERect editRect { 0, 0, 800, 1280 };
    std::vector<clap_param_info_t> paramInfos;
    std::vector<std::uint8_t> chunkBuffer;

    struct PendingMidi
    {
        bool isSysex { false };
        std::uint8_t bytes[3] {};
        std::vector<std::uint8_t> sysex;
        VstInt32 deltaFrames { 0 };
    };
    std::vector<PendingMidi> pendingMidi;
};

Vst2HostBridge* getBridge(AEffect* e) noexcept
{
    return e ? static_cast<Vst2HostBridge*>(e->object) : nullptr;
}

void VSTCALLBACK vst2SetParameter(AEffect* e, VstInt32 index, float value01)
{
    auto* b = getBridge(e);
    if (!b || !b->params || index < 0 || static_cast<std::size_t>(index) >= b->paramInfos.size())
        return;

    const auto& info = b->paramInfos[static_cast<std::size_t>(index)];
    const double plain = info.min_value + static_cast<double>(value01) * (info.max_value - info.min_value);

    clap_event_param_value_t ev {};
    ev.header.size = sizeof(ev);
    ev.header.time = 0;
    ev.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
    ev.header.type = CLAP_EVENT_PARAM_VALUE;
    ev.param_id = info.id;
    ev.value = plain;

    clap_input_events_t in {};
    in.ctx = &ev;
    in.size = [](const clap_input_events_t*) -> uint32_t { return 1; };
    in.get = [](const clap_input_events_t* list, uint32_t) -> const clap_event_header_t* {
        return static_cast<const clap_event_header_t*>(list->ctx);
    };

    clap_output_events_t out {};
    out.ctx = nullptr;
    out.try_push = [](const clap_output_events_t*, const clap_event_header_t*) -> bool { return true; };

    b->params->flush(b->clap, &in, &out);
}

float VSTCALLBACK vst2GetParameter(AEffect* e, VstInt32 index)
{
    auto* b = getBridge(e);
    if (!b || !b->params || index < 0 || static_cast<std::size_t>(index) >= b->paramInfos.size())
        return 0.0f;

    const auto& info = b->paramInfos[static_cast<std::size_t>(index)];
    double plain = info.default_value;
    if (b->params->get_value(b->clap, info.id, &plain))
    {
        const double span = info.max_value - info.min_value;
        if (span > 0.0)
            return static_cast<float>(std::clamp((plain - info.min_value) / span, 0.0, 1.0));
    }
    return 0.0f;
}

void VSTCALLBACK vst2ProcessReplacing(AEffect* e, float** /*inputs*/, float** outputs, VstInt32 sampleFrames)
{
    auto* b = getBridge(e);
    if (!b || !b->clap || !outputs || sampleFrames <= 0)
        return;

    if (!b->active)
    {
        b->clap->activate(b->clap, b->sampleRate, 1, static_cast<uint32_t>(sampleFrames));
        b->clap->start_processing(b->clap);
        b->active = true;
    }

    // Build CLAP event list from pending VST2 MIDI events
    struct EventCtx
    {
        std::vector<clap_event_midi_t> midi;
        std::vector<clap_event_midi_sysex_t> sysex;
        std::vector<const clap_event_header_t*> ptrs;
    } evCtx;

    evCtx.midi.reserve(b->pendingMidi.size());
    evCtx.ptrs.reserve(b->pendingMidi.size());

    for (const auto& pm : b->pendingMidi)
    {
        if (!pm.isSysex)
        {
            clap_event_midi_t m {};
            m.header.size = sizeof(m);
            m.header.time = static_cast<uint32_t>(std::max<VstInt32>(0, pm.deltaFrames));
            m.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
            m.header.type = CLAP_EVENT_MIDI;
            m.port_index = 0;
            std::memcpy(m.data, pm.bytes, 3);
            evCtx.midi.push_back(m);
        }
        else if (!pm.sysex.empty())
        {
            clap_event_midi_sysex_t sx {};
            sx.header.size = sizeof(sx);
            sx.header.time = static_cast<uint32_t>(std::max<VstInt32>(0, pm.deltaFrames));
            sx.header.space_id = CLAP_CORE_EVENT_SPACE_ID;
            sx.header.type = CLAP_EVENT_MIDI_SYSEX;
            sx.port_index = 0;
            sx.buffer = pm.sysex.data();
            sx.size = static_cast<uint32_t>(pm.sysex.size());
            evCtx.sysex.push_back(sx);
        }
    }
    for (const auto& m : evCtx.midi)  evCtx.ptrs.push_back(&m.header);
    for (const auto& s : evCtx.sysex) evCtx.ptrs.push_back(&s.header);

    clap_input_events_t inEvents {};
    inEvents.ctx = &evCtx;
    inEvents.size = [](const clap_input_events_t* list) -> uint32_t {
        return static_cast<uint32_t>(static_cast<const EventCtx*>(list->ctx)->ptrs.size());
    };
    inEvents.get = [](const clap_input_events_t* list, uint32_t idx) -> const clap_event_header_t* {
        return static_cast<const EventCtx*>(list->ctx)->ptrs[idx];
    };

    clap_output_events_t outEvents {};
    outEvents.ctx = b;
    outEvents.try_push = [](const clap_output_events_t*, const clap_event_header_t*) -> bool { return true; };

    clap_audio_buffer_t outBuf {};
    outBuf.data32 = outputs;
    outBuf.channel_count = 2;

    clap_event_transport_t transport {};
    if (b->master)
    {
        if (auto* ti = reinterpret_cast<VstTimeInfo*>(b->master(&b->effect, audioMasterGetTime, 0, kVstTempoValid, nullptr, 0.0f)))
        {
            if (ti->flags & kVstTempoValid)
            {
                transport.flags |= CLAP_TRANSPORT_HAS_TEMPO;
                transport.tempo = ti->tempo;
            }
        }
    }

    clap_process_t proc {};
    proc.frames_count = static_cast<uint32_t>(sampleFrames);
    proc.audio_outputs = &outBuf;
    proc.audio_outputs_count = 1;
    proc.in_events = &inEvents;
    proc.out_events = &outEvents;
    proc.transport = &transport;

    b->clap->process(b->clap, &proc);
    b->pendingMidi.clear();
}

VstIntPtr VSTCALLBACK vst2Dispatcher(AEffect* e, VstInt32 opcode, VstInt32 index, VstIntPtr value, void* ptr, float opt)
{
    auto* b = getBridge(e);
    if (!b)
        return 0;

    const auto& desc = abd::plugin::getPluginDescriptor();

    switch (opcode)
    {
        case effOpen:
            return 0;

        case effClose:
            if (b->guiCreated && b->gui)
            {
                b->gui->destroy(b->clap);
                b->guiCreated = false;
            }
            if (b->active && b->clap)
            {
                b->clap->stop_processing(b->clap);
                b->clap->deactivate(b->clap);
                b->active = false;
            }
            if (b->clap)
                b->clap->destroy(b->clap);
            delete b;
            return 0;

        case effSetSampleRate:
            b->sampleRate = static_cast<double>(opt);
            return 0;

        case effSetBlockSize:
            b->blockSize = static_cast<VstInt32>(value);
            return 0;

        case effMainsChanged:
            if (value == 0 && b->active && b->clap)
            {
                b->clap->stop_processing(b->clap);
                b->clap->deactivate(b->clap);
                b->active = false;
            }
            return 0;

        case effProcessEvents:
        {
            const auto* evs = static_cast<const VstEvents*>(ptr);
            if (evs)
            {
                for (VstInt32 i = 0; i < evs->numEvents; ++i)
                {
                    const auto* ev = evs->events[i];
                    if (!ev) continue;
                    if (ev->type == kVstMidiType)
                    {
                        const auto* me = reinterpret_cast<const VstMidiEvent*>(ev);
                        Vst2HostBridge::PendingMidi pm;
                        pm.isSysex = false;
                        pm.deltaFrames = me->deltaFrames;
                        std::memcpy(pm.bytes, me->midiData, 3);
                        b->pendingMidi.push_back(std::move(pm));
                    }
                    else if (ev->type == kVstSysExType)
                    {
                        const auto* sx = reinterpret_cast<const VstMidiSysexEvent*>(ev);
                        if (sx->sysexDump && sx->dumpBytes > 0)
                        {
                            Vst2HostBridge::PendingMidi pm;
                            pm.isSysex = true;
                            pm.deltaFrames = sx->deltaFrames;
                            pm.sysex.assign(reinterpret_cast<const std::uint8_t*>(sx->sysexDump),
                                            reinterpret_cast<const std::uint8_t*>(sx->sysexDump) + sx->dumpBytes);
                            b->pendingMidi.push_back(std::move(pm));
                        }
                    }
                }
            }
            return 1;
        }

        case effGetParamName:
            if (ptr && index >= 0 && static_cast<std::size_t>(index) < b->paramInfos.size())
                std::snprintf(static_cast<char*>(ptr), kVstMaxParamStrLen, "%s", b->paramInfos[static_cast<std::size_t>(index)].name);
            return 0;

        case effGetParamDisplay:
            if (ptr && b->params && index >= 0 && static_cast<std::size_t>(index) < b->paramInfos.size())
            {
                const auto id = b->paramInfos[static_cast<std::size_t>(index)].id;
                double val = 0.0;
                if (b->params->get_value(b->clap, id, &val))
                    b->params->value_to_text(b->clap, id, val, static_cast<char*>(ptr), kVstMaxParamStrLen);
            }
            return 0;

        case effGetEffectName:
        case effGetProductString:
            if (ptr) std::snprintf(static_cast<char*>(ptr), kVstMaxEffectNameLen, "%s", desc.name);
            return 1;

        case effGetVendorString:
            if (ptr) std::snprintf(static_cast<char*>(ptr), kVstMaxVendorStrLen, "%s", desc.vendor);
            return 1;

        case effGetVendorVersion:
            return 1000;

        case effCanDo:
            if (ptr)
            {
                const char* s = static_cast<const char*>(ptr);
                if (std::strcmp(s, "receiveVstEvents") == 0 ||
                    std::strcmp(s, "receiveVstMidiEvent") == 0 ||
                    std::strcmp(s, "receiveVstTimeInfo") == 0)
                    return 1;
            }
            return 0;

        case effGetChunk:
            if (ptr && b->state)
            {
                b->chunkBuffer.clear();
                clap_ostream_t os {};
                os.ctx = &b->chunkBuffer;
                os.write = [](const clap_ostream_t* s, const void* buf, uint64_t size) -> int64_t {
                    auto* vec = static_cast<std::vector<std::uint8_t>*>(s->ctx);
                    const auto* bytes = static_cast<const std::uint8_t*>(buf);
                    vec->insert(vec->end(), bytes, bytes + size);
                    return static_cast<int64_t>(size);
                };
                if (b->state->save(b->clap, &os))
                {
                    *static_cast<void**>(ptr) = b->chunkBuffer.data();
                    return static_cast<VstIntPtr>(b->chunkBuffer.size());
                }
            }
            return 0;

        case effSetChunk:
            if (ptr && value > 0 && b->state)
            {
                struct ReadCtx { const std::uint8_t* data; std::size_t size; std::size_t pos; } rctx {
                    static_cast<const std::uint8_t*>(ptr), static_cast<std::size_t>(value), 0
                };
                clap_istream_t is {};
                is.ctx = &rctx;
                is.read = [](const clap_istream_t* s, void* buf, uint64_t size) -> int64_t {
                    auto* c = static_cast<ReadCtx*>(s->ctx);
                    const std::size_t avail = c->size - c->pos;
                    const std::size_t toRead = std::min<std::size_t>(avail, static_cast<std::size_t>(size));
                    if (toRead > 0)
                    {
                        std::memcpy(buf, c->data + c->pos, toRead);
                        c->pos += toRead;
                    }
                    return static_cast<int64_t>(toRead);
                };
                return b->state->load(b->clap, &is) ? 1 : 0;
            }
            return 0;

        case effEditGetRect:
            if (ptr && b->gui)
            {
                uint32_t w = desc.defaultWidth;
                uint32_t h = desc.defaultHeight;
                if (b->guiCreated)
                    b->gui->get_size(b->clap, &w, &h);
                b->editRect.top = 0;
                b->editRect.left = 0;
                b->editRect.bottom = static_cast<VstInt16>(h);
                b->editRect.right = static_cast<VstInt16>(w);
                *static_cast<ERect**>(ptr) = &b->editRect;
                return 1;
            }
            return 0;

        case effEditOpen:
            if (ptr && b->gui)
            {
#if defined(_WIN32)
                const char* api = CLAP_WINDOW_API_WIN32;
#elif defined(__APPLE__)
                const char* api = CLAP_WINDOW_API_COCOA;
#else
                const char* api = CLAP_WINDOW_API_X11;
#endif
                if (!b->guiCreated)
                    b->guiCreated = b->gui->create(b->clap, api, false);
                if (b->guiCreated)
                {
                    clap_window_t win {};
                    win.api = api;
#if defined(_WIN32)
                    win.win32 = ptr;
#elif defined(__APPLE__)
                    win.cocoa = ptr;
#else
                    win.x11 = reinterpret_cast<unsigned long>(ptr);
#endif
                    b->gui->set_parent(b->clap, &win);
                    b->gui->show(b->clap);
                    return 1;
                }
            }
            return 0;

        case effEditClose:
            if (b->guiCreated && b->gui)
            {
                b->gui->hide(b->clap);
                b->gui->destroy(b->clap);
                b->guiCreated = false;
            }
            return 0;

        default:
            break;
    }

    return 0;
}

} // namespace

#if defined(_WIN32)
    #define ABD_VST2_EXPORT __declspec(dllexport)
#else
    #define ABD_VST2_EXPORT __attribute__((visibility("default")))
#endif

extern "C"
{

ABD_VST2_EXPORT AEffect* VSTPluginMain(audioMasterCallback audioMaster)
{
    if (audioMaster && !audioMaster(nullptr, audioMasterVersion, 0, 0, nullptr, 0))
        return nullptr;

    clap_entry.init("");
    const auto* factory = static_cast<const clap_plugin_factory_t*>(clap_entry.get_factory(CLAP_PLUGIN_FACTORY_ID));
    if (!factory || factory->get_plugin_count(factory) == 0)
        return nullptr;

    const auto* clapDesc = factory->get_plugin_descriptor(factory, 0);
    auto* b = new Vst2HostBridge();
    b->master = audioMaster;

    b->clapHost.clap_version = CLAP_VERSION;
    b->clapHost.host_data = b;
    b->clapHost.name = "ABD VST2 Wrapper";
    b->clapHost.vendor = "ABD Synths";
    b->clapHost.url = "https://abdsynths.com";
    b->clapHost.version = "1.0.0";
    b->clapHost.get_extension = [](const clap_host_t*, const char*) -> const void* { return nullptr; };
    b->clapHost.request_restart = [](const clap_host_t*) {};
    b->clapHost.request_process = [](const clap_host_t*) {};
    b->clapHost.request_callback = [](const clap_host_t*) {};

    b->clap = factory->create_plugin(factory, &b->clapHost, clapDesc->id);
    if (!b->clap || !b->clap->init(b->clap))
    {
        delete b;
        return nullptr;
    }

    b->params = static_cast<const clap_plugin_params_t*>(b->clap->get_extension(b->clap, CLAP_EXT_PARAMS));
    b->state  = static_cast<const clap_plugin_state_t*>(b->clap->get_extension(b->clap, CLAP_EXT_STATE));
    b->gui    = static_cast<const clap_plugin_gui_t*>(b->clap->get_extension(b->clap, CLAP_EXT_GUI));

    if (b->params)
    {
        const uint32_t count = b->params->count(b->clap);
        b->paramInfos.resize(count);
        for (uint32_t i = 0; i < count; ++i)
            b->params->get_info(b->clap, i, &b->paramInfos[i]);
    }

    const auto& desc = abd::plugin::getPluginDescriptor();

    std::memset(&b->effect, 0, sizeof(b->effect));
    b->effect.magic = kEffectMagic;
    b->effect.dispatcher = vst2Dispatcher;
    b->effect.setParameter = vst2SetParameter;
    b->effect.getParameter = vst2GetParameter;
    b->effect.processReplacing = vst2ProcessReplacing;
    b->effect.numPrograms = 1;
    b->effect.numParams = static_cast<VstInt32>(b->paramInfos.size());
    b->effect.numInputs = 0;
    b->effect.numOutputs = 2;
    b->effect.flags = effFlagsHasEditor | effFlagsCanReplacing | effFlagsProgramChunks;
    if (desc.isSynth)
        b->effect.flags |= effFlagsIsSynth;
    b->effect.uniqueID = static_cast<VstInt32>(desc.vst2UniqueId);
    b->effect.version = 1000;
    b->effect.object = b;

    return &b->effect;
}

} // extern "C"
