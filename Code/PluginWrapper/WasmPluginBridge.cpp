#include "IPluginEngine.h"

#if defined(__EMSCRIPTEN__)
    #include <emscripten.h>
    #define ABD_WASM_EXPORT EMSCRIPTEN_KEEPALIVE
#else
    #define ABD_WASM_EXPORT
#endif

#include <algorithm>
#include <cstdint>
#include <memory>
#include <string>

namespace
{

struct WasmEngineInstance
{
    std::unique_ptr<abd::plugin::IPluginEngine> engine;
    std::string lastStateJson;
    std::string lastTelemetryJson;
};

WasmEngineInstance* asInstance(void* handle) noexcept
{
    return static_cast<WasmEngineInstance*>(handle);
}

} // namespace

extern "C"
{

ABD_WASM_EXPORT void* abd_wasm_create(double sampleRate, int maxBlockSize)
{
    auto engine = abd::plugin::createPluginEngine();
    if (!engine)
        return nullptr;

    const double sr = sampleRate > 0.0 ? sampleRate : 48000.0;
    const int bs = maxBlockSize > 0 ? maxBlockSize : 128;
    engine->prepare(sr, bs);

    auto* inst = new WasmEngineInstance { std::move(engine), {} };
    return inst;
}

ABD_WASM_EXPORT void abd_wasm_destroy(void* handle)
{
    delete asInstance(handle);
}

ABD_WASM_EXPORT void abd_wasm_prepare(void* handle, double sampleRate, int maxBlockSize)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine)
        return;
    const double sr = sampleRate > 0.0 ? sampleRate : 48000.0;
    const int bs = maxBlockSize > 0 ? maxBlockSize : 128;
    inst->engine->prepare(sr, bs);
}

ABD_WASM_EXPORT void abd_wasm_reset(void* handle)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine)
        inst->engine->reset();
}

ABD_WASM_EXPORT int abd_wasm_process(void* handle, float* outL, float* outR, int numSamples)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine || !outL || !outR || numSamples <= 0)
        return 0;
    return inst->engine->renderBlock(outL, outR, numSamples) ? 1 : 0;
}

ABD_WASM_EXPORT void abd_wasm_note_on(void* handle, int note, float velocity01)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine)
        inst->engine->noteOn(note, std::clamp(velocity01, 0.0f, 1.0f));
}

ABD_WASM_EXPORT void abd_wasm_note_off(void* handle, int note)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine)
        inst->engine->noteOff(note);
}

ABD_WASM_EXPORT void abd_wasm_all_notes_off(void* handle)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine)
        inst->engine->allNotesOff();
}

ABD_WASM_EXPORT std::uint32_t abd_wasm_param_count(void* handle)
{
    const auto* inst = static_cast<const WasmEngineInstance*>(handle);
    if (!inst || !inst->engine)
        return 0u;
    return static_cast<std::uint32_t>(inst->engine->getParamCount());
}

ABD_WASM_EXPORT void abd_wasm_set_param(void* handle, std::uint32_t index, float plainValue)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine)
        inst->engine->setParamByIndex(index, plainValue);
}

ABD_WASM_EXPORT int abd_wasm_set_param_by_key(void* handle, const char* key, float plainValue)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine || !key)
        return 0;
    return inst->engine->setParamByKey(key, plainValue) ? 1 : 0;
}

ABD_WASM_EXPORT float abd_wasm_get_param(void* handle, std::uint32_t index)
{
    const auto* inst = static_cast<const WasmEngineInstance*>(handle);
    if (!inst || !inst->engine)
        return 0.0f;
    return inst->engine->getParamByIndex(index);
}

ABD_WASM_EXPORT void abd_wasm_handle_raw_midi(void* handle, const std::uint8_t* data, std::uint32_t size)
{
    auto* inst = asInstance(handle);
    if (inst && inst->engine && data && size > 0u)
        inst->engine->handleRawMidi(data, static_cast<std::size_t>(size));
}

ABD_WASM_EXPORT const char* abd_wasm_get_state_json(void* handle)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine)
        return "{}";
    inst->lastStateJson = inst->engine->serializeStateJson();
    if (inst->lastStateJson.empty())
        inst->lastStateJson = "{}";
    return inst->lastStateJson.c_str();
}

ABD_WASM_EXPORT const char* abd_wasm_get_telemetry_json(void* handle)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine)
        return "{}";
    inst->lastTelemetryJson = inst->engine->getTelemetryJson();
    if (inst->lastTelemetryJson.empty())
        inst->lastTelemetryJson = "{}";
    return inst->lastTelemetryJson.c_str();
}

ABD_WASM_EXPORT int abd_wasm_set_state_json(void* handle, const char* json)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine || !json)
        return 0;
    return inst->engine->deserializeStateJson(json) ? 1 : 0;
}

ABD_WASM_EXPORT int abd_wasm_mount_bank(void* handle, const std::uint8_t* data, std::uint32_t size)
{
    auto* inst = asInstance(handle);
    if (!inst || !inst->engine || !data || size == 0u)
        return 0;
    return inst->engine->mountBankMemory(data, static_cast<std::size_t>(size)) ? 1 : 0;
}

} // extern "C"
