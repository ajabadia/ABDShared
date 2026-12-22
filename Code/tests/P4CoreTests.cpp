#include "BankManager/PresetMigration.h"
#include "DspCore/DspSafety.h"
#include "DspCore/LatencyCompensator.h"
#include "DspCore/MinimalWavCodec.h"
#include "DspEffects/DspVocoder16Band.h"
#include "HardwareDrivers/HardwareMidiTransport.h"
#include "HardwareDrivers/MidiLearnCore.h"
#include "HardwareDrivers/SysExCodec.h"
#include "PluginWrapper/GuiParamWrite.h"
#include "PluginWrapper/ParamGrouping.h"
#include "PluginWrapper/PluginBridgeJson.h"
#include "PluginWrapper/PluginEngineBase.h"
#include "PluginWrapper/SpscQueue.h"
#include "PluginWrapper/WasmStructLayout.h"
#include "SynthCore/CalibrationParam.h"
#include "SynthCore/FlatParamStore.h"
#include "SynthCore/MidiChannelFilter.h"
#include "SynthCore/MidiClockEmitter.h"
#include "SynthCore/MidiModDecimator.h"
#include "SynthCore/NrpnCodec.h"
#include "SynthCore/ParameterRandomizer.h"
#include "SynthCore/PatchController.h"
#include "SynthCore/TuningManager.h"
#include "Testing/ProcessBlockBenchmarkRunner.h"
#include "Testing/RtAllocationGuard.h"
#include "Testing/Vst3DiskContractTest.h"
#include "WebView2Bridge/CalibrationBridgeDispatch.h"
#include "WebView2Bridge/ColdStartWatch.h"

#include <array>
#include <atomic>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <cstdio>
#include <cstdlib>
#include <filesystem>
#include <fstream>
#include <limits>
#include <memory>
#include <span>
#include <string_view>
#include <vector>

ABD_INSTALL_GLOBAL_RT_NEW_HOOKS()

namespace
{

int gFailures = 0;

void check(bool cond, const char* expr, int line)
{
    if (!cond)
    {
        std::fprintf(stderr, "FAIL line %d: %s\n", line, expr);
        ++gFailures;
    }
}

void checkNear(float a, float b, float eps, const char* label, int line)
{
    if (!std::isfinite(a) || std::fabs(a - b) > eps)
    {
        std::fprintf(stderr, "FAIL line %d: %s got=%.6f expected=%.6f\n", line, label, a, b);
        ++gFailures;
    }
}

#define CHECK(expr) check((expr), #expr, __LINE__)
#define CHECK_NEAR(a, b, eps) checkNear((a), (b), (eps), #a, __LINE__)

float testDomainOf(void*, const char* id, float normalized) noexcept
{
    if (id != nullptr && std::string_view(id) == "cutoff")
        return 20.0f + normalized * 19980.0f;
    return normalized;
}

void testFlatParamStore()
{
    std::printf("[Suite 1] FlatParamStore...\n");
    static constexpr std::array<abd::synth::FlatParamSlotMeta, 3> kSlots {{
        { "cutoff", 20.0f, 20000.0f, 1000.0f, false },
        { "mode", 0.0f, 3.0f, 1.0f, true },
        { "inverted_bounds", 10.0f, 5.0f, 99.0f, false }
    }};

    abd::synth::FlatParamStore<32> store(kSlots);
    CHECK(store.size() == 3u);
    CHECK_NEAR(store.getRaw("cutoff"), 1000.0f, 1e-4f);
    CHECK_NEAR(store.getRaw("mode"), 1.0f, 1e-4f);
    CHECK_NEAR(store.getRaw("inverted_bounds"), 10.0f, 1e-4f);
    CHECK_NEAR(store.getRaw("missing", -42.0f), -42.0f, 1e-4f);

    const std::size_t extraSlot = store.registerSlot({ "extra", 0.0f, 10.0f, 4.0f, false });
    CHECK(extraSlot == 3u);
    CHECK(store.resolveSlot("cutoff") == 0u);
    CHECK(store.resolveSlot("unknown") == abd::synth::FlatParamStore<32>::kNoSlot);
    CHECK(store.getAtomicPtr("cutoff") != nullptr);
    CHECK(store.getAtomicPtr("unknown") == nullptr);

    const auto ctx = store.makeReadContext(testDomainOf);
    CHECK_NEAR(ctx.domainOf(ctx.userData, "cutoff", 0.5f), 10010.0f, 1e-2f);

    abd::testing::RtAllocationGuard guard;
    CHECK(store.setRaw("cutoff", 50000.0f));
    CHECK_NEAR(store.getRaw("cutoff"), 20000.0f, 1e-4f);
    CHECK(store.setRaw("mode", 1.7f));
    CHECK_NEAR(store.getRaw("mode"), 2.0f, 1e-4f);
    CHECK(store.setNormalized("cutoff", 0.5f));
    CHECK_NEAR(store.getRaw("cutoff"), 10010.0f, 1e-1f);
    CHECK(store.setNormalized("mode", 0.6f));
    CHECK_NEAR(store.getRaw("mode"), 2.0f, 1e-4f);
    CHECK(store.setRaw("cutoff", std::numeric_limits<float>::quiet_NaN()));
    CHECK_NEAR(store.getRaw("cutoff"), 1000.0f, 1e-4f);
    store.setSlot(1, 9.0f);
    CHECK_NEAR(store.getSlot(1), 3.0f, 1e-4f);
    CHECK(ctx.getInt(ctx.userData, "mode") == 3);
    CHECK(ctx.getBool(ctx.userData, "mode") == true);
    CHECK_NEAR(ctx.getFloat(ctx.userData, "cutoff", 0.0f), 1000.0f, 1e-4f);
    store.resetToDefaults();
    CHECK_NEAR(store.getRaw("cutoff"), 1000.0f, 1e-4f);
    CHECK(!store.setRaw(nullptr, 1.0f));
    CHECK(guard.isZeroAlloc());
}

class MockPluginEngine final : public abd::plugin::PluginEngineBase
{
public:
    static constexpr std::array<abd::plugin::ParamDescriptor, 3> kDescs {{
        { 1u, "cutoff", "Cutoff", "VCF", 20.0f, 20000.0f, 1000.0f, abd::plugin::kParamAutomatable },
        { 2u, "bypass", "Bypass", "Master", 0.0f, 1.0f, 0.0f, abd::plugin::kParamAutomatable | abd::plugin::kParamBoolean },
        { 3u, "waveshape", "Wave", "OSC", 0.0f, 4.0f, 1.0f, abd::plugin::kParamAutomatable | abd::plugin::kParamStepped }
    }};

    MockPluginEngine()
    {
        static constexpr std::array<abd::synth::FlatParamSlotMeta, 3> kMeta {{
            { "cutoff", 20.0f, 20000.0f, 1000.0f, false },
            { "bypass", 0.0f, 1.0f, 0.0f, true },
            { "waveshape", 0.0f, 4.0f, 1.0f, true }
        }};
        store_.init(kMeta);
    }

    void prepare(double, int) noexcept override {}
    void reset() noexcept override { clearStagedMidi(); store_.resetToDefaults(); }
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "mock"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "Mock Engine"; }
    void allNotesOff() noexcept override {}

    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override
    {
        std::array<abd::synth::MidiEvent, 16> midiBatch {};
        lastDrainedMidiCount_ = drainStagedMidi(midiBatch);
        if (outL && outR && numSamples > 0)
        {
            for (int i = 0; i < numSamples; ++i)
            {
                outL[i] = 0.0f;
                outR[i] = 0.0f;
            }
        }
        return lastDrainedMidiCount_ > 0u;
    }

    [[nodiscard]] std::size_t getParamCount() const noexcept override { return kDescs.size(); }
    [[nodiscard]] const abd::plugin::ParamDescriptor* getParamDescriptors() const noexcept override { return kDescs.data(); }
    [[nodiscard]] float getParamByIndex(std::uint32_t index) const noexcept override { return store_.getSlot(index); }
    void setParamByIndex(std::uint32_t index, float plainValue) noexcept override { store_.setSlot(index, plainValue); }

    std::size_t lastDrainedMidiCount() const noexcept { return lastDrainedMidiCount_; }

private:
    abd::synth::FlatParamStore<16> store_;
    std::size_t lastDrainedMidiCount_ { 0 };
};

void testPluginEngineBaseAndJson()
{
    std::printf("[Suite 2] PluginBridgeJson + PluginEngineBase...\n");

    const std::string escaped = abd::plugin::jsonEscape("a\"b\\c\n\r\t\b\f\x01");
    CHECK(escaped == "a\\\"b\\\\c\\n\\r\\t\\b\\f\\u0001");

    abd::plugin::PluginDescriptor pdesc;
    CHECK(pdesc.numInputChannels == 0u);

    MockPluginEngine engine;
    std::size_t ctrlCount = 99u;
    CHECK(engine.getControlInputDescriptors(ctrlCount) == nullptr);
    CHECK(ctrlCount == 0u);
    CHECK(!engine.supportsDrumMode());
    CHECK(engine.getLatencySamples() == 0u);
    CHECK(engine.getTailSamples() == 0u);

    CHECK(engine.setParamByKey("cutoff", 4250.0f));
    CHECK(engine.setParamByKey("bypass", 1.0f));
    CHECK(engine.setParamByKey("waveshape", 3.0f));
    CHECK(!engine.setParamByKey("nonexistent", 1.0f));

    float v = 0.0f;
    CHECK(engine.getParamByKey("cutoff", v) && std::fabs(v - 4250.0f) < 1e-2f);

    const std::string saved = engine.serializeStateJson();
    engine.reset();
    CHECK_NEAR(engine.getParamByIndex(0), 1000.0f, 1e-4f);

    CHECK(engine.deserializeStateJson(saved));
    CHECK_NEAR(engine.getParamByIndex(0), 4250.0f, 1e-1f);
    CHECK_NEAR(engine.getParamByIndex(1), 1.0f, 1e-4f);
    CHECK_NEAR(engine.getParamByIndex(2), 3.0f, 1e-4f);

    CHECK(engine.deserializeStateJson("{\"cutoff\":99999.0,\"bypass\":true,\"waveshape\":2.7,\"unknown\":123}"));
    CHECK_NEAR(engine.getParamByIndex(0), 20000.0f, 1e-4f);
    CHECK_NEAR(engine.getParamByIndex(1), 1.0f, 1e-4f);
    CHECK_NEAR(engine.getParamByIndex(2), 3.0f, 1e-4f);
    CHECK(!engine.deserializeStateJson("{invalid json"));

    std::array<float, 64> outL {};
    std::array<float, 64> outR {};
    const std::uint8_t rawCc[3] { 0xB0u, 74u, 64u };
    abd::testing::RtAllocationGuard guard;
    engine.noteOn(60, 0.8f);
    engine.setSustainPedal(true);
    engine.handleRawMidi(rawCc, 3);
    engine.noteOff(60);
    const bool rendered = engine.renderBlock(outL.data(), outR.data(), 64);
    CHECK(rendered);
    CHECK(engine.lastDrainedMidiCount() == 4u);
    CHECK(guard.isZeroAlloc());
}

void testRtAllocationGuardAndBenchmark()
{
    std::printf("[Suite 3] RtAllocationGuard + ProcessBlockBenchmarkRunner...\n");
    {
        abd::testing::RtAllocationGuard cleanGuard;
        volatile int acc = 0;
        for (int i = 0; i < 64; ++i)
            acc += i;
        (void) acc;
        CHECK(cleanGuard.isZeroAlloc());
    }
    {
        abd::testing::RtAllocationGuard dirtyGuard;
        volatile int* p = new int(42);
        CHECK(*p == 42);
        CHECK(dirtyGuard.allocCount() >= 1u);
        CHECK(dirtyGuard.allocBytes() >= sizeof(int));
        delete p;
    }

    abd::testing::BenchmarkConfig cfg;
    cfg.sampleRate = 48000.0;
    cfg.blockSize = 512;
    cfg.warmupBlocks = 20;
    cfg.measuredBlocks = 100;

    volatile float sink = 0.0f;
    const auto res = abd::testing::runProcessBlockBenchmark("p4_mock_zero_alloc", cfg, [&sink]() {
        float acc = 0.0f;
        for (int i = 1; i <= 128; ++i)
            acc += 1.0f / static_cast<float>(i);
        sink = acc;
    });
    (void) sink;

    abd::testing::printBenchmarkResult(res);
    CHECK(res.allocs == 0u);
    CHECK(res.allocBytes == 0u);
    CHECK(res.p50Us <= res.p95Us);
    CHECK(res.p95Us <= res.p99Us);
    CHECK(res.p99Us <= res.p999Us);
    CHECK(res.p999Us <= res.maxUs);
    CHECK(res.blockBudgetUs > 10000.0);
}

void testRtMidiLearnEngine()
{
    std::printf("[Suite 4] RtMidiLearnEngine (lock-free, 0-alloc RT)...\n");
    abd::hw::RtMidiLearnEngine engine;

    const int protectedCcs[] = { 6, 38, 98, 99, 100, 101, 120, 121, 123 };
    for (int cc : protectedCcs)
    {
        CHECK(abd::hw::RtMidiLearnEngine::isProtectedCC(cc));
        const bool consumed = engine.handleIncomingCCFast(1, cc, 64, [](int, std::string_view, float) {});
        CHECK(!consumed);
    }

    abd::hw::RtMidiMapping m0 {};
    m0.sourceType = abd::hw::MidiLearnSourceType::CC;
    m0.channel = 0;
    m0.number = 74;
    m0.targetIndex = 0;
    abd::hw::RtMidiLearnEngine::copyTargetKey(m0.targetKey, "cutoff");
    m0.minNorm = 0.0f;
    m0.maxNorm = 1.0f;
    m0.invert = false;
    m0.curve = abd::hw::MidiLearnCurveType::Linear;

    abd::hw::RtMidiMapping m1 {};
    m1.sourceType = abd::hw::MidiLearnSourceType::CC;
    m1.channel = 0;
    m1.number = 74;
    m1.targetIndex = 1;
    abd::hw::RtMidiLearnEngine::copyTargetKey(m1.targetKey, "reso");
    m1.minNorm = 0.2f;
    m1.maxNorm = 0.8f;
    m1.invert = true;
    m1.curve = abd::hw::MidiLearnCurveType::Exponential;

    const std::array<abd::hw::RtMidiMapping, 2> initial { m0, m1 };
    const int verBefore = engine.getTableVersion();
    engine.publishMappings(initial);
    CHECK(engine.getTableVersion() > verBefore);
    CHECK(engine.getMappingCount() == 2u);

    {
        abd::testing::RtAllocationGuard guard;
        int hitCount = 0;
        float out0 = -1.0f;
        float out1 = -1.0f;
        std::string_view k0;
        const bool ok = engine.handleIncomingCCFast(1, 74, 127, [&](int idx, std::string_view key, float val) {
            ++hitCount;
            if (idx == 0) { out0 = val; k0 = key; }
            if (idx == 1) { out1 = val; }
        });
        CHECK(ok);
        CHECK(hitCount == 2);
        CHECK_NEAR(out0, 1.0f, 1e-4f);
        CHECK_NEAR(out1, 0.2f, 1e-4f);
        CHECK(k0 == "cutoff");
        CHECK(guard.isZeroAlloc());
    }

    abd::hw::RtMidiActivity act {};
    CHECK(engine.drainLastActivity(act));
    CHECK(act.valid && act.number == 74 && act.rawValue == 127);

    // Replace learn on target 0 (CC 74 -> CC 71), verify 0-alloc RT capture
    (void) engine.drainStateChangedFlag();
    engine.setLearningArmed(true, 0, "cutoff", abd::hw::MidiLearnMode::Replace);
    CHECK(engine.isLearning());
    const int verArmed = engine.getTableVersion();

    {
        abd::testing::RtAllocationGuard guard;
        const bool captured = engine.handleIncomingCCFast(2, 71, 64, [](int, std::string_view, float) {});
        CHECK(captured);
        CHECK(!engine.isLearning());
        CHECK(guard.isZeroAlloc());
    }
    CHECK(engine.getTableVersion() > verArmed);
    CHECK(engine.drainStateChangedFlag());
    CHECK(engine.commitPendingLearn());

    int cc74Targets = 0;
    int cc71Targets = 0;
    CHECK(engine.handleIncomingCCFast(1, 74, 127, [&](int idx, std::string_view, float) {
        CHECK(idx == 1);
        ++cc74Targets;
    }));
    CHECK(engine.handleIncomingCCFast(1, 71, 127, [&](int idx, std::string_view key, float val) {
        CHECK(idx == 0);
        CHECK(key == "cutoff");
        CHECK_NEAR(val, 1.0f, 1e-4f);
        ++cc71Targets;
    }));
    CHECK(cc74Targets == 1);
    CHECK(cc71Targets == 1);

    // Add learn on target 0 (also bind CC 1)
    engine.setLearningArmed(true, 0, "cutoff", abd::hw::MidiLearnMode::Add);
    CHECK(engine.handleIncomingCCFast(1, 1, 0, [](int, std::string_view, float) {}));
    CHECK(engine.commitPendingLearn());
    CHECK(engine.getMappingCount() == 3u);

    int cc1Targets = 0;
    CHECK(engine.handleIncomingCCFast(1, 1, 127, [&](int idx, std::string_view, float) {
        if (idx == 0) ++cc1Targets;
    }));
    CHECK(cc1Targets == 1);
}

void testColdStartWatch()
{
    std::printf("[Suite 5] ColdStartWatch...\n");
    using namespace abd::webui::coldstart;

    Watcher w;
    CHECK(!shouldRetry(w, 0.0, false));
    CHECK(!shouldRetry(w, 9999.0, false));
    CHECK(shouldRetry(w, 10000.0, false));
    CHECK(w.retries == 1);
    CHECK(!shouldRetry(w, 15000.0, false));
    CHECK(shouldRetry(w, 20000.0, false));
    CHECK(w.retries == 2);
    CHECK(shouldRetry(w, 30000.0, false));
    CHECK(w.retries == 3);
    CHECK(!shouldRetry(w, 40000.0, false));
    CHECK(w.retries == 3);

    Watcher wSignaled;
    CHECK(!shouldRetry(wSignaled, 5000.0, true));
    CHECK(!shouldRetry(wSignaled, 12000.0, false));
    CHECK(wSignaled.retries == 0);
}

struct MockWasmLayout
{
    float level;
    int mode;
    double bpm;
};

void testWasmStructLayoutAndBridge();
void testHardwareMidiTransport();

} // namespace

extern "C"
{
void* abd_wasm_create(double sampleRate, int maxBlockSize);
void abd_wasm_destroy(void* handle);
void abd_wasm_reset(void* handle);
int abd_wasm_process(void* handle, float* outL, float* outR, int numSamples);
void abd_wasm_note_on(void* handle, int note, float velocity01);
void abd_wasm_note_off(void* handle, int note);
std::uint32_t abd_wasm_param_count(void* handle);
void abd_wasm_set_param(void* handle, std::uint32_t index, float plainValue);
float abd_wasm_get_param(void* handle, std::uint32_t index);
const char* abd_wasm_get_state_json(void* handle);
int abd_wasm_set_state_json(void* handle, const char* json);
}

namespace abd::plugin
{
std::unique_ptr<IPluginEngine> createPluginEngine()
{
    return std::make_unique<MockPluginEngine>();
}
} // namespace abd::plugin

namespace
{

void testWasmStructLayoutAndBridge()
{
    std::printf("[Suite 6] WasmStructLayout + WasmPluginBridge...\n");
    using abd::plugin::wasm::FieldDescriptor;
    using abd::plugin::wasm::FieldKind;
    using abd::plugin::wasm::computeLayoutFingerprint;

    constexpr std::array<FieldDescriptor, 3> kFieldsA {{
        { offsetof(MockWasmLayout, level), FieldKind::Float32 },
        { offsetof(MockWasmLayout, mode), FieldKind::Int32 },
        { offsetof(MockWasmLayout, bpm), FieldKind::Float64 }
    }};
    constexpr std::array<FieldDescriptor, 3> kFieldsB {{
        { offsetof(MockWasmLayout, level), FieldKind::Float32 },
        { offsetof(MockWasmLayout, mode), FieldKind::Float32 },
        { offsetof(MockWasmLayout, bpm), FieldKind::Float64 }
    }};
    constexpr auto fp1 = computeLayoutFingerprint(kFieldsA, sizeof(MockWasmLayout));
    constexpr auto fp2 = computeLayoutFingerprint(kFieldsA, sizeof(MockWasmLayout));
    constexpr auto fpChangedKind = computeLayoutFingerprint(kFieldsB, sizeof(MockWasmLayout));
    constexpr auto fpChangedSize = computeLayoutFingerprint(kFieldsA, sizeof(MockWasmLayout) + 4u);
    static_assert(fp1 == fp2);
    static_assert(fp1 != fpChangedKind);
    static_assert(fp1 != fpChangedSize);
    CHECK(fp1 != fpChangedKind);

    void* h = abd_wasm_create(48000.0, 64);
    CHECK(h != nullptr);
    CHECK(abd_wasm_param_count(h) == 3u);
    abd_wasm_set_param(h, 0u, 3333.0f);
    CHECK_NEAR(abd_wasm_get_param(h, 0u), 3333.0f, 1e-2f);

    std::string stateCopy = abd_wasm_get_state_json(h);
    abd_wasm_reset(h);
    CHECK_NEAR(abd_wasm_get_param(h, 0u), 1000.0f, 1e-2f);
    CHECK(abd_wasm_set_state_json(h, stateCopy.c_str()) == 1);
    CHECK_NEAR(abd_wasm_get_param(h, 0u), 3333.0f, 1e-1f);

    std::array<float, 32> outL {};
    std::array<float, 32> outR {};
    abd_wasm_note_on(h, 60, 0.9f);
    CHECK(abd_wasm_process(h, outL.data(), outR.data(), 32) == 1);
    abd_wasm_note_off(h, 60);
    abd_wasm_destroy(h);
}

void testHardwareMidiTransport()
{
    std::printf("[Suite 7] HardwareMidiTransport...\n");
    abd::hw::HardwareMidiTransport transport;
    const std::uint8_t msg[4] { 0xF0u, 0x7Eu, 0x7Fu, 0xF7u };
    CHECK(!transport.isBound());
    CHECK(!transport.send(msg));
    CHECK(!transport.getLastDetail().empty());
    CHECK(!transport.listen());

    transport.setPortListFunction([]() {
        abd::hw::MidiPortList list;
        list.inputs.push_back({ "in0", "Virus TI MIDI" });
        list.outputs.push_back({ "out0", "Virus TI MIDI" });
        return list;
    });
    const auto ports = transport.listPorts();
    CHECK(ports.inputs.size() == 1u && ports.outputs.size() == 1u);

    transport.selectPorts("out0", "in0");
    CHECK(transport.hasSelectedOutput() && transport.hasSelectedInput());

    std::vector<std::uint8_t> sentBytes;
    std::vector<std::uint8_t> receivedBytes;
    transport.bind(
        [&sentBytes](std::span<const std::uint8_t> bytes) {
            sentBytes.assign(bytes.begin(), bytes.end());
            return abd::hw::TransportOutcome { true, "out0" };
        },
        []() { return abd::hw::TransportOutcome { true, "in0" }; },
        [&receivedBytes](std::span<const std::uint8_t> bytes) {
            receivedBytes.assign(bytes.begin(), bytes.end());
        });

    CHECK(transport.isBound());
    CHECK(transport.send(msg));
    CHECK(sentBytes.size() == 4u);
    CHECK(transport.listen() && transport.isListening());

    transport.deliverIncoming(msg);
    CHECK(receivedBytes.size() == 4u);

    std::vector<std::uint8_t> sysex;
    CHECK(!transport.waitForSysEx(sysex, 1));

    const std::uint8_t body[3] { 0x41u, 0x10u, 0x42u };
    transport.deliverIncomingSysEx(body);
    CHECK(transport.waitForSysEx(sysex, 100));
    CHECK(sysex.size() == 5u && sysex.front() == 0xF0u && sysex.back() == 0xF7u);

    transport.unbind();
    CHECK(!transport.isBound());
}

void testP417DspAndMidiPrimitives()
{
    std::printf("[Suite 8] P4-17 DspSafety, MIDI Channel/Clock/Decimator, NRPN, Tuning, CalibrationParam...\n");
    using abd::dsp::kNyquistMargin;
    using abd::dsp::validateAudioParam;
    CHECK_NEAR(kNyquistMargin, 0.45f, 1e-5f);
    CHECK_NEAR(validateAudioParam(std::numeric_limits<float>::quiet_NaN(), 0.0f, 1.0f, 0.5f), 0.5f, 1e-4f);
    CHECK_NEAR(validateAudioParam(2.5f, 0.0f, 1.0f, 0.5f), 0.5f, 1e-4f);
    CHECK_NEAR(validateAudioParam(0.75f, 0.0f, 1.0f, 0.5f), 0.75f, 1e-4f);

    CHECK(abd::midi::acceptsChannel(0, 5));
    CHECK(abd::midi::acceptsChannel(3, 0));
    CHECK(abd::midi::acceptsChannel(3, 3));
    CHECK(!abd::midi::acceptsChannel(3, 4));

    abd::synth::MidiClockEmitter clock;
    clock.prepare(48000.0);
    clock.setBpm(120.0); // 48 pulses/sec -> 48000 samples = 48 pulses
    int starts = 0;
    int ticks = 0;
    clock.emitStart([&starts](std::uint8_t status, std::int32_t) {
        if (status == 0xFAu) ++starts;
    });
    clock.processBlock(48000, [&ticks](std::uint8_t status, std::int32_t) {
        if (status == 0xF8u) ++ticks;
    });
    CHECK(starts == 1);
    CHECK(ticks == 48);

    abd::synth::MidiModDecimator decim;
    decim.prepare(48000.0);
    int ccMsgs = 0;
    const auto countCc = [&ccMsgs](std::uint8_t, std::uint8_t, std::uint8_t, std::uint8_t, std::int32_t) {
        ++ccMsgs;
    };
    const int n1 = decim.submitNrpn(0, 0, 1, 0, 10, 0.25f, countCc);
    CHECK(n1 == 3); // CC99 + CC98 + CC6
    decim.advanceBlock(3000);
    const int n2 = decim.submitNrpn(0, 0, 1, 0, 10, 0.75f, countCc);
    CHECK(n2 == 1); // cached address -> only CC6
    CHECK(ccMsgs == 4);

    const auto frames = abd::synth::NrpnDecoder::encode14Bit(2, 0x123u, 0x2A55u);
    abd::synth::NrpnDecoder dec;
    abd::synth::NrpnMessage nrpnOut {};
    bool completed = false;
    for (const auto& f : frames)
        completed = dec.processCc(2, f[1], f[2], nrpnOut);
    CHECK(completed && nrpnOut.channel == 2 && nrpnOut.param == 0x123u && nrpnOut.value14 == 0x2A55u && nrpnOut.hasLsb);

    abd::synth::TuningManager tuning;
    CHECK(!tuning.isActive());
    CHECK_NEAR(tuning.getFrequency(69), 440.0f, 0.05f);
    const std::string_view pythag =
        "! Comment\n"
        "5-note test\n"
        "5\n"
        "!\n"
        "9/8\n"
        "5/4\n"
        "3/2\n"
        "5/3\n"
        "2/1\n";
    CHECK(tuning.parseScl(pythag, 60, 261.625565));
    CHECK(tuning.isActive());
    CHECK_NEAR(tuning.getFrequency(60), 261.625565f, 0.01f);
    CHECK_NEAR(tuning.getFrequency(65), 523.25113f, 0.05f);

    abd::synth::CalibrationParam cal("vcf_trim", -12.0f, 12.0f, 0.0f);
    cal.setNormalized(1.0f);
    CHECK_NEAR(cal.getRaw(), 12.0f, 1e-4f);
    cal.setRaw(99.0f);
    CHECK_NEAR(cal.getRaw(), 12.0f, 1e-4f);
    cal.reset();
    CHECK_NEAR(cal.getNormalized(), 0.5f, 1e-4f);
}

void testP418And19RandomizerPatchControllerAndVst3Contract()
{
    std::printf("[Suite 9] P4-18/19 Randomizer, PatchController, CalibrationBridge, Vst3DiskContract...\n");
    abd::synth::ParameterRandomizer rnd(12345u);
    static constexpr std::array<abd::synth::RandomizableParam, 3> kSpecs {{
        { 0.0f, 10.0f, false, true },
        { 0.0f, 4.0f, true, false },
        { 20.0f, 200.0f, false, false }
    }};
    std::array<float, 3> vals { 7.5f, 1.0f, 100.0f };
    CHECK(rnd.randomize(kSpecs, vals, 0.0f) == 0u);
    CHECK_NEAR(vals[0], 7.5f, 1e-4f);
    CHECK(rnd.randomize(kSpecs, vals, 1.0f) == 2u);
    CHECK_NEAR(vals[0], 7.5f, 1e-4f); // frozen intact
    CHECK_NEAR(vals[1], std::round(vals[1]), 1e-4f);

    abd::synth::PatchController pc;
    abd::synth::PatchSelection sel {};
    CHECK(!pc.consumePendingSelection(sel));
    pc.onBankMsb(4);
    pc.onBankLsb(2);
    pc.onProgramChange(91);
    CHECK(pc.hasPendingSelection());
    CHECK(pc.consumePendingSelection(sel));
    CHECK(sel.bankMsb == 4 && sel.bankLsb == 2 && sel.program == 91);
    CHECK(!pc.hasPendingSelection());

    struct Ctx { int calls { 0 }; std::string_view last; };
    static constexpr std::array<abd::webui::BridgeActionEntry<Ctx>, 2> kTable {{
        { "ping", [](Ctx& c, std::string_view p) { ++c.calls; c.last = p; return true; } },
        { "cal", [](Ctx& c, std::string_view p) { c.calls += 10; c.last = p; return true; } }
    }};
    Ctx ctx;
    CHECK(abd::webui::dispatchBridgeAction<Ctx>(kTable, "cal", ctx, "ok"));
    CHECK(!abd::webui::dispatchBridgeAction<Ctx>(kTable, "missing", ctx, ""));
    CHECK(ctx.calls == 10 && ctx.last == "ok");

    const std::array<std::string_view, 2> expected { "cutoff", "reso" };
    const std::array<std::string_view, 1> actualPartial { "cutoff" };
    CHECK(abd::testing::describeFirstMissingParamId(expected, actualPartial) == "reso");
    CHECK(abd::testing::describeFirstMissingParamId(expected, expected).empty());

    const auto tmpRoot = std::filesystem::temp_directory_path() / "abd_p4_vst3_bundle_test";
    std::error_code ec;
    std::filesystem::remove_all(tmpRoot, ec);
    const auto bundle = tmpRoot / "TestSynth.vst3";
    const auto binFile = bundle / "Contents" / "x86_64-win" / "TestSynth.vst3";
    std::filesystem::create_directories(bundle / "Contents" / "x86_64-win", ec);
    std::filesystem::create_directories(bundle / "Contents" / "Resources", ec);
    {
        std::ofstream(binFile, std::ios::binary) << "MZ";
        std::ofstream(bundle / "Contents" / "Resources" / "moduleinfo.json") << "{}";
    }
    const auto goodCheck = abd::testing::checkVst3BundleStructure(binFile);
    CHECK(goodCheck.ok && goodCheck.rootExists && goodCheck.binaryFound && goodCheck.moduleInfoPresent);
    std::filesystem::remove(binFile, ec);
    const auto badCheck = abd::testing::checkVst3BundleStructure(bundle);
    CHECK(!badCheck.ok);
    std::filesystem::remove_all(tmpRoot, ec);
}

void testP423LatencyWavGroupingSpscMigrationVocoder()
{
    std::printf("[Suite 10] P4-23 LatencyCompensator, MinimalWavCodec, ParamGrouping, SpscQueue, PresetMigration, Vocoder16Band...\n");

    // 1. LatencyCompensator (0-alloc RT check)
    abd::dsp::LatencyCompensator<2, 64> comp;
    comp.prepare(2);
    comp.setDelaySamples(3);
    std::array<float, 6> chL { 1.0f, 2.0f, 3.0f, 4.0f, 0.0f, 0.0f };
    std::array<float, 6> chR { 0.5f, 1.5f, 2.5f, 3.5f, 0.0f, 0.0f };
    float* ptrs[2] { chL.data(), chR.data() };
    {
        abd::testing::RtAllocationGuard guard;
        comp.processBlock(ptrs, 2, 6);
        CHECK(guard.isZeroAlloc());
    }
    CHECK_NEAR(chL[0], 0.0f, 1e-5f);
    CHECK_NEAR(chL[3], 1.0f, 1e-5f);
    CHECK_NEAR(chR[5], 2.5f, 1e-5f);

    // 2. MinimalWavCodec PCM16 & Float32 roundtrip + truncated input rejection
    const std::array<float, 4> pcmSrc { -0.5f, 0.25f, 0.75f, -0.25f };
    const auto wav16 = abd::dsp::encodeWavPcm16(pcmSrc, 2, 48000);
    abd::dsp::WavData decoded16;
    CHECK(abd::dsp::decodeWav(wav16, decoded16));
    CHECK(decoded16.sampleRate == 48000u && decoded16.numChannels == 2u && decoded16.bitsPerSample == 16u);
    CHECK(decoded16.interleaved.size() == 4u);
    CHECK_NEAR(decoded16.interleaved[0], -0.5f, 0.001f);
    CHECK_NEAR(decoded16.interleaved[2], 0.75f, 0.001f);

    const auto wavF32 = abd::dsp::encodeWavFloat32(pcmSrc, 1, 44100);
    abd::dsp::WavData decodedF32;
    CHECK(abd::dsp::decodeWav(wavF32, decodedF32));
    CHECK(decodedF32.bitsPerSample == 32u && decodedF32.interleaved.size() == 4u);
    CHECK_NEAR(decodedF32.interleaved[1], 0.25f, 1e-6f);

    const auto truncated = std::span<const std::uint8_t>(wav16.data(), 20);
    CHECK(!abd::dsp::decodeWav(truncated, decoded16));

    // 3. ParamGroupRegistry
    abd::plugin::ParamGroupRegistry groups;
    CHECK(groups.addGroup({ 1, "Synth", 0 }));
    CHECK(groups.addGroup({ 2, "Filter", 1 }));
    CHECK(groups.assignParam(10, 2));
    CHECK(groups.validate());
    CHECK(groups.groupForParam(10) == 2u);
    CHECK(groups.addGroup({ 99, "BrokenParent", 777 }));
    CHECK(!groups.validate());

    // 4. SpscQueue pending() + dropped() + 0-alloc RT
    abd::plugin::SpscQueue<int, 4> q; // capacity = 3
    CHECK(q.capacity() == 3u && q.pending() == 0u && q.dropped() == 0u);
    {
        abd::testing::RtAllocationGuard guard;
        CHECK(q.push(10));
        CHECK(q.push(20));
        CHECK(q.push(30));
        CHECK(!q.push(40)); // overflow -> dropped = 1
        CHECK(q.pending() == 3u && q.dropped() == 1u);
        int out = 0;
        CHECK(q.pop(out) && out == 10 && q.pending() == 2u);
        q.resetStats();
        CHECK(q.dropped() == 0u);
        CHECK(guard.isZeroAlloc());
    }

    // 5. PresetMigrationPipeline
    struct MockPatch { int cutoff { 100 }; bool v2Flag { false }; int v3Mode { 0 }; };
    abd::bank::PresetMigrationPipeline<MockPatch> pipe;
    CHECK(pipe.addStep(1, 2, [](MockPatch& p, std::string&) { p.v2Flag = true; return true; }));
    CHECK(pipe.addStep(2, 3, [](MockPatch& p, std::string&) { p.v3Mode = 7; return true; }));
    MockPatch patch {};
    const auto migOk = pipe.migrate(patch, 1, 3);
    CHECK(migOk.ok && migOk.finalVersion == 3u && migOk.stepsApplied == 2u);
    CHECK(patch.v2Flag && patch.v3Mode == 7);
    const auto migBad = pipe.migrate(patch, 3, 1);
    CHECK(!migBad.ok);

    // 6. DspVocoder16Band (0-alloc RT check + non-zero modulated output)
    abd::dsp::DspVocoder16Band voc;
    voc.prepare(48000.0);
    voc.setAttackRelease(5.0f, 30.0f);
    voc.setFormantShift(1);
    float accEnergy = 0.0f;
    {
        abd::testing::RtAllocationGuard guard;
        for (int i = 0; i < 256; ++i)
        {
            const float mod = 0.5f * std::sin(2.0f * 3.14159265f * 440.0f * static_cast<float>(i) / 48000.0f);
            const float car = ((i % 32) < 16) ? 0.5f : -0.5f;
            float outL = 0.0f;
            float outR = 0.0f;
            voc.processStereo(mod, mod, car, car, outL, outR);
            accEnergy += std::abs(outL) + std::abs(outR);
        }
        CHECK(guard.isZeroAlloc());
    }
    CHECK(accEnergy > 0.001f);
}

} // namespace

// A WebUI parameter write must reach the engine even when the host never calls
// process(), and it must reach it exactly once while the audio thread renders.
void testGuiParamWriteRouting()
{
    std::printf("[Suite 11] GUI parameter write routing...\n");

    MockPluginEngine engine;
    std::atomic<bool> processing { false };
    std::vector<std::pair<std::uint32_t, float>> queued;
    const auto push = [&queued](std::uint32_t index, float value) { queued.push_back({ index, value }); };
    constexpr std::uint32_t kIndex = 0u;

    // Idle engine: no process() call, so the value must land in the engine now.
    const bool wroteNow = abd::plugin::routeGuiParamWrite(&engine, processing, kIndex, 4250.0f, push);
    CHECK(wroteNow);
    CHECK(queued.empty());
    CHECK_NEAR(engine.getParamByIndex(kIndex), 4250.0f, 1e-4f);

    // Audio thread inside process(): the GUI must not touch the engine.
    processing.store(true, std::memory_order_release);
    engine.setParamByIndex(kIndex, 1000.0f);
    const bool wroteWhileBusy = abd::plugin::routeGuiParamWrite(&engine, processing, kIndex, 8000.0f, push);
    CHECK(!wroteWhileBusy);
    CHECK(queued.size() == 1u);
    CHECK(queued.size() == 1u && queued[0].first == kIndex && std::fabs(queued[0].second - 8000.0f) < 1e-4f);
    CHECK_NEAR(engine.getParamByIndex(kIndex), 1000.0f, 1e-4f);

    // The audio thread applies the queued value once: no duplicate, no loss.
    for (const auto& entry : queued)
        engine.setParamByIndex(entry.first, entry.second);
    CHECK_NEAR(engine.getParamByIndex(kIndex), 8000.0f, 1e-4f);
    CHECK(queued.size() == 1u);

    // No engine: nothing to write and nothing to queue.
    queued.clear();
    CHECK(!abd::plugin::routeGuiParamWrite(nullptr, processing, kIndex, 1.0f, push));
    CHECK(queued.empty());
}

void testSysExCodecZeroAllocSpan()
{
    std::printf("[Suite 12] SysExCodec zero-alloc std::span overloads...\n");

    const std::array<std::uint8_t, 10> raw {{ 0x80, 0x01, 0xFE, 0x7F, 0x00, 0xC3, 0x55, 0xAA, 0x90, 0x1B }};
    std::vector<std::uint8_t> vecCan, vecKorg, vecCanPad;
    CHECK(abd::hw::SysExCodec::pack8to7(raw.data(), raw.size(), vecCan));
    CHECK(abd::hw::SysExCodec::pack8to7Korg(raw.data(), raw.size(), vecKorg));
    CHECK(abd::hw::SysExCodec::pack8to7Padded(raw.data(), raw.size(), vecCanPad));

    std::array<std::uint8_t, abd::hw::SysExCodec::maxPackedSize(10)> packed {};
    std::array<std::uint8_t, 16> unpacked {};
    std::size_t writtenPack = 0;
    std::size_t writtenUnpack = 0;

    {
        abd::testing::RtAllocationGuard guard;

        CHECK(abd::hw::SysExCodec::pack8to7(raw, packed, writtenPack, false));
        CHECK(writtenPack == vecCan.size());
        CHECK(std::equal(vecCan.begin(), vecCan.end(), packed.begin()));
        CHECK(abd::hw::SysExCodec::unpack7to8(std::span<const std::uint8_t>(packed.data(), writtenPack), unpacked, writtenUnpack));
        CHECK(writtenUnpack == raw.size());
        CHECK(std::equal(raw.begin(), raw.end(), unpacked.begin()));

        CHECK(abd::hw::SysExCodec::pack8to7(raw, packed, writtenPack, true));
        CHECK(writtenPack == vecCanPad.size());
        CHECK(std::equal(vecCanPad.begin(), vecCanPad.end(), packed.begin()));

        CHECK(abd::hw::SysExCodec::pack8to7Korg(raw, packed, writtenPack, false));
        CHECK(writtenPack == vecKorg.size());
        CHECK(std::equal(vecKorg.begin(), vecKorg.end(), packed.begin()));
        CHECK(abd::hw::SysExCodec::unpack7to8Korg(std::span<const std::uint8_t>(packed.data(), writtenPack), unpacked, writtenUnpack));
        CHECK(writtenUnpack == raw.size());
        CHECK(std::equal(raw.begin(), raw.end(), unpacked.begin()));

        std::array<std::uint8_t, 3> tooSmall {};
        std::size_t failCount = 99u;
        CHECK(!abd::hw::SysExCodec::pack8to7(raw, tooSmall, failCount));
        CHECK(failCount == 0u);

        CHECK(guard.isZeroAlloc());
    }
}

int main()
{
    testFlatParamStore();
    testPluginEngineBaseAndJson();
    testRtAllocationGuardAndBenchmark();
    testRtMidiLearnEngine();
    testColdStartWatch();
    testWasmStructLayoutAndBridge();
    testHardwareMidiTransport();
    testP417DspAndMidiPrimitives();
    testP418And19RandomizerPatchControllerAndVst3Contract();
    testP423LatencyWavGroupingSpscMigrationVocoder();
    testGuiParamWriteRouting();
    testSysExCodecZeroAllocSpan();

    if (gFailures != 0)
    {
        std::fprintf(stderr, "P4CoreTests FAILED (%d failure(s))\n", gFailures);
        return EXIT_FAILURE;
    }

    std::printf("P4CoreTests PASSED (11 suites, 0 failures)\n");
    return EXIT_SUCCESS;
}
