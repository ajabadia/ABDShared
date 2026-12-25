// ClapPluginInstanceTests.cpp — Tier-1 CLAP wrapper verification (sub-block splitting,
// non-destructive modulation, contract text formatting, lock-free SysEx, zero-alloc RT).

#include "PluginWrapper/ClapPluginInstance.h"
#include "PluginWrapper/PluginEngineBase.h"
#include "Tier1StateAndComplianceTests.inc"

#include <array>
#include <atomic>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <new>
#include <vector>

static std::atomic<long long> gAllocCount { 0 };
static std::atomic<bool> gTrackAllocs { false };

void* operator new(std::size_t size)
{
    if (gTrackAllocs.load(std::memory_order_relaxed))
        gAllocCount.fetch_add(1, std::memory_order_relaxed);
    if (void* p = std::malloc(size != 0 ? size : 1))
        return p;
    throw std::bad_alloc();
}
void operator delete(void* ptr) noexcept { std::free(ptr); }
void operator delete(void* ptr, std::size_t) noexcept { std::free(ptr); }

namespace
{
const char* kWaveChoices[] = { "Saw", "Square", "Triangle" };

class MockTier1Engine final : public abd::plugin::PluginEngineBase
{
public:
    MockTier1Engine()
    {
        descs_[0] = { 10u, "cutoff", "Cutoff", "VCF", 20.0f, 20000.0f, 1000.0f,
                      abd::plugin::kParamAutomatable | abd::plugin::kParamModulatable, "Hz", nullptr, 0u };
        descs_[1] = { 20u, "attack", "Attack", "ENV", 1.0f, 5000.0f, 250.0f,
                      abd::plugin::kParamAutomatable, "ms", nullptr, 0u };
        descs_[2] = { 30u, "wave", "Wave", "OSC", 0.0f, 2.0f, 0.0f,
                      abd::plugin::kParamAutomatable | abd::plugin::kParamStepped, "enum", kWaveChoices, 3u };
        descs_[3] = { 40u, "bypass", "Bypass", "SYS", 0.0f, 1.0f, 0.0f,
                      abd::plugin::kParamAutomatable | abd::plugin::kParamBoolean, "", nullptr, 0u };
    }

    void prepare(double, int) noexcept override {}
    void reset() noexcept override { gate_ = false; }
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "mock_tier1"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "MockTier1"; }
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return 1; }
    [[nodiscard]] const char* getFactoryPresetName(int) const noexcept override { return "Init"; }
    [[nodiscard]] int getFactoryPresetCategory(int) const noexcept override { return 0; }
    bool loadFactoryPreset(int) noexcept override { return true; }
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return "Init"; }
    void noteOn(int, float, float) noexcept override { gate_ = true; }
    void noteOff(int) noexcept override { gate_ = false; }
    void allNotesOff() noexcept override { gate_ = false; }
    void handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept override
    {
        if (data && size > 0 && size <= sysexBuf_.size())
        {
            std::memcpy(sysexBuf_.data(), data, size);
            lastSysexSize_ = size;
            ++sysexCount_;
        }
    }
    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override
    {
        if (!gate_) return false;
        const float amp = values_[0] * 0.0001f;
        for (int i = 0; i < numSamples; ++i) { outL[i] = amp; outR[i] = amp; }
        return true;
    }
    [[nodiscard]] std::size_t getParamCount() const noexcept override { return descs_.size(); }
    [[nodiscard]] const abd::plugin::ParamDescriptor* getParamDescriptors() const noexcept override { return descs_.data(); }
    [[nodiscard]] float getParamByIndex(std::uint32_t i) const noexcept override { return i < values_.size() ? values_[i] : 0.0f; }
    void setParamByIndex(std::uint32_t i, float v) noexcept override { if (i < values_.size()) values_[i] = v; }

    std::size_t lastSysexSize_ { 0 };
    int sysexCount_ { 0 };
    std::array<std::uint8_t, 512> sysexBuf_ {};

private:
    std::array<abd::plugin::ParamDescriptor, 4> descs_ {};
    std::array<float, 4> values_ { 1000.0f, 250.0f, 0.0f, 0.0f };
    bool gate_ { false };
};

const abd::plugin::PluginDescriptor kTestDesc {
    "com.abdsynths.test", "MockTier1", "ABD Synths", "https://abdsynths.com", "1.0.0", "Test", 'TEST', 800, 600, true, true, 0
};

int gPassed = 0, gFailed = 0;
void check(bool ok, const char* msg)
{
    if (ok) ++gPassed;
    else { ++gFailed; std::printf("  [FAIL] %s\n", msg); }
}

struct EventList
{
    std::vector<const clap_event_header_t*> events;
    clap_input_events_t api {
        this,
        [](const clap_input_events_t* l) -> uint32_t { return static_cast<uint32_t>(static_cast<const EventList*>(l->ctx)->events.size()); },
        [](const clap_input_events_t* l, uint32_t i) -> const clap_event_header_t* { return static_cast<const EventList*>(l->ctx)->events[i]; }
    };
};
} // namespace

namespace abd::plugin
{
const PluginDescriptor& getPluginDescriptor() { return kTestDesc; }
std::unique_ptr<IPluginEngine> createPluginEngine() { return std::make_unique<MockTier1Engine>(); }
std::span<const EmbeddedResource> getEmbeddedWebResources() { return {}; }
} // namespace abd::plugin

int main()
{
    auto enginePtr = std::make_unique<MockTier1Engine>();
    auto* rawEngine = enginePtr.get();
    abd::plugin::ClapPluginInstance inst(nullptr, kTestDesc, std::move(enginePtr), {});
    const clap_plugin_t* plug = inst.clapPlugin();
    check(plug->init(plug), "init()");
    check(plug->activate(plug, 48000.0, 16, 512), "activate()");
    check(plug->start_processing(plug), "start_processing()");

    const auto* paramsExt = static_cast<const clap_plugin_params_t*>(plug->get_extension(plug, CLAP_EXT_PARAMS));
    check(paramsExt != nullptr, "CLAP_EXT_PARAMS present");

    // 1. Contract formatting & parsing
    char buf[64] {};
    check(paramsExt->value_to_text(plug, 10u, 1500.0, buf, sizeof(buf)) && std::strcmp(buf, "1.50 kHz") == 0, "1500 Hz -> 1.50 kHz");
    check(paramsExt->value_to_text(plug, 20u, 250.0, buf, sizeof(buf)) && std::strcmp(buf, "250.0 ms") == 0, "250 ms -> 250.0 ms");
    check(paramsExt->value_to_text(plug, 30u, 1.0, buf, sizeof(buf)) && std::strcmp(buf, "Square") == 0, "choice 1 -> Square");
    check(paramsExt->value_to_text(plug, 40u, 1.0, buf, sizeof(buf)) && std::strcmp(buf, "On") == 0, "bool 1 -> On");
    double parsed = 0.0;
    check(paramsExt->text_to_value(plug, 10u, "2.5 kHz", &parsed) && std::abs(parsed - 2500.0) < 0.01, "parse 2.5 kHz");
    check(paramsExt->text_to_value(plug, 30u, "triangle", &parsed) && std::abs(parsed - 2.0) < 0.01, "parse triangle");

    clap_param_info_t pinfo {};
    check(paramsExt->get_info(plug, 0u, &pinfo) && (pinfo.flags & CLAP_PARAM_IS_MODULATABLE) != 0u, "cutoff is CLAP_PARAM_IS_MODULATABLE");

    // 2. Sample-accurate sub-block splitting (NoteOn @ 128, NoteOff @ 192 in 256 frames)
    std::array<float, 256> outL {}, outR {};
    float* outs[2] { outL.data(), outR.data() };
    clap_audio_buffer_t audioOut { outs, nullptr, 2u, 0u, 0u };

    clap_event_note_t evOn {};
    evOn.header = { sizeof(evOn), 128u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_NOTE_ON, 0u };
    evOn.note_id = 1; evOn.port_index = 0; evOn.channel = 0; evOn.key = 60; evOn.velocity = 0.8;
    clap_event_note_t evOff = evOn;
    evOff.header.time = 192u;
    evOff.header.type = CLAP_EVENT_NOTE_OFF;

    EventList inList;
    inList.events = { &evOn.header, &evOff.header };
    clap_output_events_t outEvents { nullptr, [](const clap_output_events_t*, const clap_event_header_t*) -> bool { return true; } };
    clap_process_t proc {};
    proc.frames_count = 256u;
    proc.audio_outputs = &audioOut;
    proc.audio_outputs_count = 1u;
    proc.in_events = &inList.api;
    proc.out_events = &outEvents;

    check(plug->process(plug, &proc) == CLAP_PROCESS_CONTINUE, "sub-block process returns CONTINUE");
    bool zeroBefore128 = true, nonZero128to191 = true, zeroAfter192 = true;
    for (int i = 0; i < 128; ++i) if (outL[i] != 0.0f) zeroBefore128 = false;
    for (int i = 128; i < 192; ++i) if (std::abs(outL[i] - 0.1f) > 1e-5f) nonZero128to191 = false;
    for (int i = 192; i < 256; ++i) if (outL[i] != 0.0f) zeroAfter192 = false;
    check(zeroBefore128 && nonZero128to191 && zeroAfter192, "sample-accurate NoteOn@128 & NoteOff@192");

    // 3. Non-destructive CLAP_EVENT_PARAM_MOD + zero-alloc RT + Lock-free SysEx
    clap_event_param_mod_t evMod {};
    evMod.header = { sizeof(evMod), 0u, CLAP_CORE_EVENT_SPACE_ID, CLAP_EVENT_PARAM_MOD, 0u };
    evMod.param_id = 10u; evMod.amount = 500.0;
    evOn.header.time = 0u;
    inList.events = { &evMod.header, &evOn.header };

    std::array<std::uint8_t, 256> syx {};
    syx[0] = 0xF0; syx[1] = 0x41; syx[255] = 0xF7;
    inst.enqueueRawMidi(syx.data(), syx.size());
    check(rawEngine->sysexCount_ == 0, "large SysEx queued lock-free (not called on GUI thread)");

    gAllocCount.store(0, std::memory_order_relaxed);
    gTrackAllocs.store(true, std::memory_order_release);
    plug->process(plug, &proc);
    gTrackAllocs.store(false, std::memory_order_release);

    check(gAllocCount.load(std::memory_order_relaxed) == 0, "0 heap allocations in RT process()");
    check(std::abs(outL[0] - 0.15f) < 1e-5f, "PARAM_MOD +500 changes rendered cutoff to 1500");
    check(rawEngine->sysexCount_ == 1 && rawEngine->lastSysexSize_ == 256u, "large SysEx drained on audio thread");

    double baseReadback = 0.0;
    check(paramsExt->get_value(plug, 10u, &baseReadback) && std::abs(baseReadback - 1000.0) < 0.01, "non-destructive mod preserves base get_value()");

    plug->stop_processing(plug);
    plug->deactivate(plug);
    runTier1StateAndComplianceSuite(check);
    std::printf("ClapPluginInstanceTests: %d passed, %d failed\n", gPassed, gFailed);
    return gFailed == 0 ? 0 : 1;
}
