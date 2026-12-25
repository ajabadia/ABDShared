// Tier1StateAndComplianceTests.inc — State Envelope v2 + ClapComplianceValidator + GoldenAudioRegression tests.

#include "Testing/ClapComplianceValidator.h"
#include "Testing/GoldenAudioRegression.h"

namespace
{
class MockEnvelopeV2Engine final : public abd::plugin::PluginEngineBase
{
public:
    MockEnvelopeV2Engine()
    {
        descs_[0] = { 101u, "cutoff", "Cutoff", "VCF", 20.0f, 20000.0f, 1000.0f,
                      abd::plugin::kParamAutomatable | abd::plugin::kParamModulatable, "Hz", nullptr, 0u };
        descs_[1] = { 102u, "drive", "Drive", "VCF", 0.0f, 1.0f, 0.25f,
                      abd::plugin::kParamAutomatable, "normalized", nullptr, 0u };
    }
    void prepare(double, int) noexcept override {}
    void reset() noexcept override { gate_ = false; phase_ = 0.0f; }
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "mock_v2"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "MockV2"; }
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return 1; }
    [[nodiscard]] const char* getFactoryPresetName(int) const noexcept override { return "Init"; }
    [[nodiscard]] int getFactoryPresetCategory(int) const noexcept override { return 0; }
    bool loadFactoryPreset(int) noexcept override { return true; }
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return "Init"; }
    void noteOn(int, float, float) noexcept override { gate_ = true; }
    void noteOff(int) noexcept override { gate_ = false; }
    void allNotesOff() noexcept override { gate_ = false; }
    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override
    {
        if (!gate_) return false;
        for (int i = 0; i < numSamples; ++i)
        {
            phase_ += 440.0f / 48000.0f;
            if (phase_ >= 1.0f) phase_ -= 1.0f;
            const float s = (phase_ * 2.0f - 1.0f) * 0.2f * (0.3f + 0.7f * values_[1]);
            outL[i] = s; outR[i] = s;
        }
        return true;
    }
    [[nodiscard]] std::size_t getParamCount() const noexcept override { return descs_.size(); }
    [[nodiscard]] const abd::plugin::ParamDescriptor* getParamDescriptors() const noexcept override { return descs_.data(); }
    [[nodiscard]] float getParamByIndex(std::uint32_t i) const noexcept override { return i < values_.size() ? values_[i] : 0.0f; }
    void setParamByIndex(std::uint32_t i, float v) noexcept override { if (i < values_.size()) values_[i] = v; }

    [[nodiscard]] std::int32_t resolveParamAliasIndex(std::string_view key) const noexcept override
    {
        return key == "old_cutoff" ? 0 : -1;
    }
    [[nodiscard]] bool getParamLegacyDefault(std::uint32_t index, float& outVal) const noexcept override
    {
        if (index == 1u) { outVal = 0.5f; return true; }
        return false;
    }

private:
    std::array<abd::plugin::ParamDescriptor, 2> descs_ {};
    std::array<float, 2> values_ { 1000.0f, 0.25f };
    bool gate_ { false };
    float phase_ { 0.0f };
};

const abd::plugin::PluginDescriptor kTier1TestDesc {
    "com.abdsynths.tier1", "MockV2", "ABD Synths", "https://abdsynths.com", "1.0.0", "Tier1", 'TR1T', 800, 600, true, true, 0
};

static void runTier1StateAndComplianceSuite(void (*chk)(bool, const char*))
{
    MockEnvelopeV2Engine eng;
    const std::string v2Json = eng.serializeStateJson();
    chk(v2Json.find("\"schemaVersion\":2") != std::string::npos, "State Envelope v2 emits schemaVersion:2");
    chk(v2Json.find("\"domain\":\"physical\"") != std::string::npos, "State Envelope v2 emits domain:physical");

    // Legacy v1 state using alias "old_cutoff" and omitting "drive" (expects legacyDefault 0.5)
    chk(eng.deserializeStateJson("{\"version\":1,\"params\":{\"old_cutoff\":4320}}"), "Deserializes v1 alias state");
    chk(std::abs(eng.getParamByIndex(0u) - 4320.0f) < 0.01f, "Alias old_cutoff -> cutoff applied");
    chk(std::abs(eng.getParamByIndex(1u) - 0.5f) < 0.01f, "Missing v1 param receives legacyDefault 0.5");

    // Normalized domain auto-scaling -> physical [20..20000]
    chk(eng.deserializeStateJson("{\"schemaVersion\":2,\"domain\":\"normalized\",\"params\":{\"cutoff\":0.5}}"), "Deserializes normalized domain");
    chk(std::abs(eng.getParamByIndex(0u) - 10010.0f) < 1.0f, "Normalized 0.5 scales to physical midpoint 10010 Hz");

    // Strictness-10 CLAP validation + Golden Audio Regression
    auto engClap = std::make_unique<MockEnvelopeV2Engine>();
    abd::plugin::ClapPluginInstance clapInst(nullptr, kTier1TestDesc, std::move(engClap), {});
    const auto rep = abd::testing::runStrictness10ClapValidation(clapInst.clapPlugin(), 48000.0);
    chk(rep.failed == 0 && rep.passed >= 10 && rep.rtAllocs == 0u, "ClapComplianceValidator strictness-10 passes with 0 allocs");

    MockEnvelopeV2Engine goldenA, goldenB;
    const auto mA = abd::testing::renderStandardGoldenPhrase(goldenA, 48000.0, 64);
    const std::string gJson = abd::testing::serializeGoldenMetricsJson("mock_v2", mA);
    abd::testing::GoldenAudioMetrics parsed {};
    chk(abd::testing::parseGoldenMetricsJson(gJson, parsed), "Golden metrics JSON round-trip parses");
    const auto mB = abd::testing::renderStandardGoldenPhrase(goldenB, 48000.0, 64);
    std::string reason;
    chk(abd::testing::verifyGoldenMetrics(mB, parsed, {}, reason), "Golden audio matches baseline within tolerance");
}
} // namespace
