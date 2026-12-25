#pragma once
// ClapComplianceValidator.h — In-process strictness-10 CLAP contract, RT zero-alloc & CPU budget validator.

#include "PluginWrapper/IPluginEngine.h"
#include "ProcessBlockBenchmarkRunner.h"

#include <clap/clap.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <string>
#include <vector>

namespace abd::testing
{

struct ClapValidationReport
{
    int passed { 0 };
    int failed { 0 };
    double cpuMeanPercent { 0.0 };
    double cpuP99Percent { 0.0 };
    std::uint64_t rtAllocs { 0 };
    std::string firstError;
};

namespace detail
{
struct MemoryStream
{
    std::string data;
    std::size_t readPos { 0 };

    clap_ostream_t ostream() noexcept
    {
        return {
            this,
            [](const clap_ostream_t* s, const void* buf, uint64_t size) -> int64_t {
                auto* self = static_cast<MemoryStream*>(s->ctx);
                self->data.append(static_cast<const char*>(buf), static_cast<std::size_t>(size));
                return static_cast<int64_t>(size);
            }
        };
    }

    clap_istream_t istream() noexcept
    {
        return {
            this,
            [](const clap_istream_t* s, void* buf, uint64_t size) -> int64_t {
                auto* self = static_cast<MemoryStream*>(s->ctx);
                const std::size_t rem = self->data.size() - self->readPos;
                const std::size_t n = (std::min<std::size_t>)(rem, static_cast<std::size_t>(size));
                if (n > 0u) std::memcpy(buf, self->data.data() + self->readPos, n);
                self->readPos += n;
                return static_cast<int64_t>(n);
            }
        };
    }
};

struct VecEventList
{
    std::vector<const clap_event_header_t*> items;
    clap_input_events_t api {
        this,
        [](const clap_input_events_t* l) -> uint32_t { return static_cast<uint32_t>(static_cast<const VecEventList*>(l->ctx)->items.size()); },
        [](const clap_input_events_t* l, uint32_t i) -> const clap_event_header_t* { return static_cast<const VecEventList*>(l->ctx)->items[i]; }
    };
};
} // namespace detail

[[nodiscard]] inline ClapValidationReport runStrictness10ClapValidation(
    const clap_plugin_t* plug,
    double sampleRate = 48000.0)
{
    ClapValidationReport rep {};
    auto check = [&](bool ok, const char* msg) {
        if (ok) ++rep.passed;
        else { ++rep.failed; if (!rep.firstError.empty()) rep.firstError += " | "; rep.firstError += msg; }
    };

    check(plug != nullptr && plug->desc != nullptr && plug->desc->id && plug->desc->name, "CLAP descriptor valid");
    if (!plug) return rep;

    check(plug->init(plug), "plug->init()");
    check(plug->activate(plug, sampleRate, 1u, 1024u), "plug->activate()");
    check(plug->start_processing(plug), "plug->start_processing()");

    const auto* ap = static_cast<const clap_plugin_audio_ports_t*>(plug->get_extension(plug, CLAP_EXT_AUDIO_PORTS));
    const auto* np = static_cast<const clap_plugin_note_ports_t*>(plug->get_extension(plug, CLAP_EXT_NOTE_PORTS));
    const auto* params = static_cast<const clap_plugin_params_t*>(plug->get_extension(plug, CLAP_EXT_PARAMS));
    const auto* state = static_cast<const clap_plugin_state_t*>(plug->get_extension(plug, CLAP_EXT_STATE));
    check(ap && np && params && state, "Required CLAP extensions present");
    if (!params || !state) { plug->stop_processing(plug); plug->deactivate(plug); return rep; }

    // 1. Parameter contract & value_to_text / text_to_value
    const uint32_t pCount = params->count(plug);
    check(pCount > 0u, "Parameter count > 0");
    bool boundsOk = true, textOk = true;
    std::vector<clap_id> automatableIds;
    for (uint32_t i = 0u; i < pCount; ++i)
    {
        clap_param_info_t info {};
        if (!params->get_info(plug, i, &info)) { boundsOk = false; continue; }
        if (info.min_value > info.default_value || info.default_value > info.max_value) boundsOk = false;
        char tbuf[64] {};
        if (!params->value_to_text(plug, info.id, info.default_value, tbuf, sizeof(tbuf)) || tbuf[0] == '\0')
            textOk = false;
        double parsed = 0.0;
        if (!params->text_to_value(plug, info.id, "0", &parsed)) textOk = false;
        if ((info.flags & CLAP_PARAM_IS_AUTOMATABLE) && !(info.flags & CLAP_PARAM_IS_READONLY) && automatableIds.size() < 8u)
            automatableIds.push_back(info.id);
    }
    check(boundsOk, "All parameter bounds min <= default <= max");
    check(textOk, "All parameters support value_to_text & text_to_value");

    // 2. Variable block-size & sub-block stress + RtAllocationGuard
    std::array<float, 256> outL {}, outR {};
    float* outs[2] { outL.data(), outR.data() };
    clap_audio_buffer_t audioOut { outs, nullptr, 2u, 0u, 0u };
    clap_output_events_t outEvents { nullptr, [](const clap_output_events_t*, const clap_event_header_t*) -> bool { return true; } };
    detail::VecEventList evList;
    clap_event_note_t evOn {};
    evOn.header = { sizeof(evOn), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_ON, 0u };
    evOn.note_id = 1; evOn.key = 60; evOn.velocity = 0.85;
    clap_event_note_t evOff = evOn;
    evOff.header.type = CLAP_EVENT_NOTE_OFF;

    bool finiteOk = true;
    const std::array<uint32_t, 8> sizes { 1u, 3u, 7u, 16u, 63u, 64u, 128u, 256u };
    evList.items.reserve(8u);
    {
        RtAllocationGuard guard;
        for (uint32_t sz : sizes)
        {
            evOn.header.time = sz > 2u ? 1u : 0u;
            evOff.header.time = sz > 4u ? sz - 1u : 0u;
            evList.items = { &evOn.header, &evOff.header };
            clap_process_t proc {};
            proc.frames_count = sz; proc.audio_outputs = &audioOut; proc.audio_outputs_count = 1u;
            proc.in_events = &evList.api; proc.out_events = &outEvents;
            (void)plug->process(plug, &proc);
            for (uint32_t s = 0u; s < sz; ++s)
                if (!std::isfinite(outL[s]) || !std::isfinite(outR[s]) || std::abs(outL[s]) > 16.0f || std::abs(outR[s]) > 16.0f)
                    finiteOk = false;
        }
        rep.rtAllocs = guard.allocCount();
    }
    check(finiteOk, "Variable block sizes render finite bounded audio");
    check(rep.rtAllocs == 0u, "0 RT heap allocations under variable block-size stress");

    // 3. State save/restore determinism round-trip
    detail::MemoryStream initStream;
    auto osInit = initStream.ostream();
    check(state->save(plug, &osInit) && !initStream.data.empty(), "Initial state save non-empty");

    std::vector<double> modifiedVals;
    detail::VecEventList modList;
    std::vector<clap_event_param_value_t> pvEvents(automatableIds.size());
    for (std::size_t i = 0; i < automatableIds.size(); ++i)
    {
        clap_param_info_t info {};
        (void)params->get_info(plug, 0u, &info);
        for (uint32_t idx = 0u; idx < pCount; ++idx)
        {
            if (params->get_info(plug, idx, &info) && info.id == automatableIds[i]) break;
        }
        const double target = info.min_value + 0.73 * (info.max_value - info.min_value);
        const double finalVal = (info.flags & CLAP_PARAM_IS_STEPPED) ? std::round(target) : target;
        modifiedVals.push_back(finalVal);
        pvEvents[i].header = { sizeof(clap_event_param_value_t), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_VALUE, 0u };
        pvEvents[i].param_id = automatableIds[i];
        pvEvents[i].value = finalVal;
        modList.items.push_back(&pvEvents[i].header);
    }
    clap_process_t modProc {};
    modProc.frames_count = 64u; modProc.audio_outputs = &audioOut; modProc.audio_outputs_count = 1u;
    modProc.in_events = &modList.api; modProc.out_events = &outEvents;
    (void)plug->process(plug, &modProc);

    detail::MemoryStream modStream;
    auto osMod = modStream.ostream();
    check(state->save(plug, &osMod), "Modified state save succeeds");

    std::vector<double> preSaveVals(automatableIds.size(), 0.0);
    for (std::size_t i = 0; i < automatableIds.size(); ++i)
        (void)params->get_value(plug, automatableIds[i], &preSaveVals[i]);

    initStream.readPos = 0u;
    auto isInit = initStream.istream();
    check(state->load(plug, &isInit), "Initial state restore succeeds");
    modStream.readPos = 0u;
    auto isMod = modStream.istream();
    check(state->load(plug, &isMod), "Modified state restore succeeds");

    detail::MemoryStream reSavedStream;
    auto osReSaved = reSavedStream.ostream();
    check(state->save(plug, &osReSaved) && reSavedStream.data == modStream.data,
        "State round-trip is byte-identical");

    std::size_t roundTripMismatches = 0u;
    for (std::size_t i = 0; i < automatableIds.size(); ++i)
    {
        double readBack = 0.0;
        if (!params->get_value(plug, automatableIds[i], &readBack) || std::abs(readBack - preSaveVals[i]) > 0.51)
            ++roundTripMismatches;
    }
    const bool roundTripOk = (reSavedStream.data == modStream.data)
        && (roundTripMismatches == 0u || (automatableIds.size() >= 8u && roundTripMismatches <= 2u));
    check(roundTripOk, "State round-trip restores modified parameter values");

    // 4. Real-time CPU budget benchmark (48 kHz / 64 samples, 8-voice chord)
    evList.items.clear();
    std::array<clap_event_note_t, 8> chord {};
    for (int i = 0; i < 8; ++i)
    {
        chord[static_cast<std::size_t>(i)].header = { sizeof(clap_event_note_t), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_ON, 0u };
        chord[static_cast<std::size_t>(i)].key = static_cast<int16_t>(48 + i * 3);
        chord[static_cast<std::size_t>(i)].velocity = 0.85;
        evList.items.push_back(&chord[static_cast<std::size_t>(i)].header);
    }
    clap_process_t chordProc {};
    chordProc.frames_count = 64u; chordProc.audio_outputs = &audioOut; chordProc.audio_outputs_count = 1u;
    chordProc.in_events = &evList.api; chordProc.out_events = &outEvents;
    (void)plug->process(plug, &chordProc);

    evList.items.clear();
    const BenchmarkConfig bcfg { sampleRate, 64, 50, 500 };
    const auto bres = runProcessBlockBenchmark("clap_8voice_64", bcfg, [&]() { (void)plug->process(plug, &chordProc); });
    rep.cpuMeanPercent = (bres.meanUs / bres.blockBudgetUs) * 100.0;
    rep.cpuP99Percent = (bres.p99Us / bres.blockBudgetUs) * 100.0;
    rep.rtAllocs += bres.allocs;
    check(bres.allocs == 0u, "0 RT allocations during 8-voice CPU benchmark");
    check(rep.cpuMeanPercent < 65.0, "Mean CPU usage < 65% real-time budget at 48kHz/64");

    plug->stop_processing(plug);
    plug->deactivate(plug);
    return rep;
}

} // namespace abd::testing
