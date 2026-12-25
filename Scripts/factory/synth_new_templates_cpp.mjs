/**
 * @file synth_new_templates_cpp.mjs
 * @brief Plantilla C++20 PluginAdapter.h (0 JUCE, lock-free RT) para abd-tools synth:new.
 */

export function renderPluginAdapterH(ctx) {
  return `#pragma once
#include "DiagnosticProbe/DiagnosticSignalProbe.h"
#include "PluginWrapper/AudioPatchMailbox.h"
#include "PluginWrapper/IPluginEngine.h"
#include "PluginWrapper/PluginEngineBase.h"
#include "PluginWrapper/SpscQueue.h"
#include "PluginWrapper/StandaloneSynthCommands.h"
#include "PluginWrapper/StandaloneSynthTelemetry.h"
#include "../Engine/${ctx.className}VoiceBlueprint.h"
#include "../Generated/ParameterRegistry.gen.h"

#include <array>
#include <atomic>
#include <mutex>
#include <string>
#include <string_view>

namespace ${ctx.cppNs}
{
struct ${ctx.className}Snapshot
{
    std::array<float, 8> params { 0.85f, 0.0f, 0.35f, 2400.0f, 0.25f, 12.0f, 260.0f, 320.0f };
    int presetIndex { 0 };
    std::array<char, 64> presetName {};
};

class ${ctx.className}PluginEngine final : public abd::plugin::PluginEngineBase
{
public:
    static constexpr std::size_t kParamCount = ${ctx.regNs}::kParameterCount;
    ${ctx.className}PluginEngine();
    ~${ctx.className}PluginEngine() override = default;

    void prepare(double sampleRate, int maxBlockSize) noexcept override;
    void reset() noexcept override;
    [[nodiscard]] const char* getEngineTypeId() const noexcept override { return "${ctx.engineTypeId}"; }
    [[nodiscard]] const char* getEngineDisplayName() const noexcept override { return "${ctx.title}"; }
    [[nodiscard]] bool supportsDrumMode() const noexcept override { return false; }
    [[nodiscard]] int getFactoryPresetCount() const noexcept override { return 8; }
    [[nodiscard]] const char* getFactoryPresetName(int index) const noexcept override;
    [[nodiscard]] int getFactoryPresetCategory(int) const noexcept override { return 0; }
    bool loadFactoryPreset(int index) noexcept override;
    [[nodiscard]] const char* getCurrentPresetName() const noexcept override { return currentPresetName_.data(); }

    bool setParamByKey(std::string_view key, float value) noexcept override;
    bool getParamByKey(std::string_view key, float& outValue) const noexcept override;
    [[nodiscard]] std::string serializeStateJson() const override;
    bool deserializeStateJson(std::string_view jsonText) override;

    void noteOn(int midiNote, float velocity01, float = 0.0f) noexcept override;
    void noteOff(int midiNote) noexcept override;
    void allNotesOff() noexcept override;
    void setSustainPedal(bool down) noexcept override;
    bool renderBlock(float* outL, float* outR, int numSamples) noexcept override;
    void processBlockBypassed(float* outL, float* outR, int numSamples) noexcept;
    [[nodiscard]] std::size_t getParamCount() const noexcept override { return kParamCount; }
    [[nodiscard]] const abd::plugin::ParamDescriptor* getParamDescriptors() const noexcept override { return descriptors_.data(); }
    void setParamByIndex(std::uint32_t i, float plainValue) noexcept override;
    [[nodiscard]] float getParamByIndex(std::uint32_t i) const noexcept override;
    void handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept override;
    [[nodiscard]] std::uint32_t getTailSamples() const noexcept override { return static_cast<std::uint32_t>(sampleRate_ * 0.5); }
    [[nodiscard]] std::string getTelemetryJson() const override;
    std::string handleCustomBridgeCall(std::string_view method, std::string_view argsJson) override;

private:
    mutable std::mutex controlMutex_;
    ${ctx.className}Snapshot controlSnap_ {};
    std::array<char, 64> currentPresetName_ {};
    abd::plugin::AudioPatchMailbox<${ctx.className}Snapshot> mailbox_ {};
    abd::plugin::SpscQueue<abd::plugin::SynthUiCommand, 256> uiQueue_ {};
    abd::plugin::SpscQueue<abd::plugin::SynthRawMidiChunk, 32> rawMidiQueue_ {};
    ${ctx.className}VoiceBlueprint audioVoice_ {};
    ${ctx.className}Snapshot audioSnap_ {};
    abd::synth::DiagnosticSignalProbe probe_ {};
    abd::plugin::StandaloneSynthTelemetry<128> telemetry_ {};
    std::array<abd::plugin::ParamDescriptor, kParamCount> descriptors_ {};
    double sampleRate_ { 48000.0 };
};
} // namespace ${ctx.cppNs}
`;
}
