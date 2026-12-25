/**
 * @file synth_new_templates_adapter.mjs
 * @brief Plantilla C++20 PluginAdapter.cpp (lock-free, HandleCanonicalSynthRpc) para synth:new.
 */

export function renderPluginAdapterCpp(ctx) {
  return `#include "${ctx.className}PluginAdapter.h"
#include "PluginWrapper/PluginBridgeJson.h"
#include "PluginWrapper/StandaloneSynthRpc.h"

#include <algorithm>
#include <cmath>
#include <cstring>
#include <memory>

namespace ${ctx.cppNs}
{
namespace
{
constexpr const char* kPresets[8] = {
    "Init Saw", "Warm Pad", "Bright Lead", "Soft Bass",
    "Pluck Synth", "Hollow Square", "Ambient Wash", "Sub Bass"
};
int findParamIndex(std::string_view key) noexcept
{
    for (std::size_t i = 0; i < ${ctx.regNs}::kParameterCount; ++i)
        if (key == ${ctx.regNs}::kParameters[i].id) return static_cast<int>(i);
    return -1;
}
} // namespace

${ctx.className}PluginEngine::${ctx.className}PluginEngine()
{
    for (std::size_t i = 0; i < kParamCount; ++i)
    {
        const auto& s = ${ctx.regNs}::kParameters[i];
        descriptors_[i] = { s.index, s.id, s.name, s.group, s.minValue, s.maxValue, s.defaultValue, abd::plugin::kParamAutomatable };
        controlSnap_.params[i] = s.defaultValue;
    }
    audioSnap_ = controlSnap_;
    abd::plugin::copyFixedSynthName(currentPresetName_.data(), currentPresetName_.size(), kPresets[0]);
    prepare(48000.0, 512);
}

void ${ctx.className}PluginEngine::prepare(double sr, int) noexcept
{
    std::lock_guard<std::mutex> lk(controlMutex_);
    sampleRate_ = (sr > 1000.0) ? sr : 48000.0;
    audioVoice_.prepare(sampleRate_); probe_.prepare(sampleRate_); telemetry_.reset();
}

void ${ctx.className}PluginEngine::reset() noexcept
{
    std::lock_guard<std::mutex> lk(controlMutex_);
    audioVoice_.reset(); probe_.reset(); telemetry_.reset();
}

const char* ${ctx.className}PluginEngine::getFactoryPresetName(int index) const noexcept
{ return (index >= 0 && index < 8) ? kPresets[index] : "Init Saw"; }

bool ${ctx.className}PluginEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0 || index >= 8) return false;
    std::lock_guard<std::mutex> lk(controlMutex_);
    controlSnap_.presetIndex = index;
    controlSnap_.params[3] = 800.0f + static_cast<float>(index) * 900.0f;
    abd::plugin::copyFixedSynthName(controlSnap_.presetName.data(), controlSnap_.presetName.size(), kPresets[index]);
    currentPresetName_ = controlSnap_.presetName;
    mailbox_.publishFromControl(controlSnap_);
    return true;
}

bool ${ctx.className}PluginEngine::setParamByKey(std::string_view key, float value) noexcept
{
    if (!std::isfinite(value)) return false;
    const int idx = findParamIndex(key);
    if (idx < 0) return false;
    const auto& d = descriptors_[static_cast<std::size_t>(idx)];
    std::lock_guard<std::mutex> lk(controlMutex_);
    controlSnap_.params[static_cast<std::size_t>(idx)] = std::clamp(value, d.minValue, d.maxValue);
    mailbox_.publishFromControl(controlSnap_);
    return true;
}

bool ${ctx.className}PluginEngine::getParamByKey(std::string_view key, float& outValue) const noexcept
{
    const int idx = findParamIndex(key);
    if (idx < 0) return false;
    std::lock_guard<std::mutex> lk(controlMutex_);
    outValue = controlSnap_.params[static_cast<std::size_t>(idx)];
    return true;
}

std::string ${ctx.className}PluginEngine::serializeStateJson() const
{ return abd::plugin::serializeEngineStateJson(*this); }

bool ${ctx.className}PluginEngine::deserializeStateJson(std::string_view jsonText)
{ return abd::plugin::deserializeEngineStateJson(*this, jsonText); }

void ${ctx.className}PluginEngine::setParamByIndex(std::uint32_t i, float v) noexcept
{ if (i < kParamCount) (void)setParamByKey(${ctx.regNs}::kParameters[i].id, v); }

float ${ctx.className}PluginEngine::getParamByIndex(std::uint32_t i) const noexcept
{ float v = 0.0f; return (i < kParamCount && getParamByKey(${ctx.regNs}::kParameters[i].id, v)) ? v : 0.0f; }

void ${ctx.className}PluginEngine::noteOn(int n, float v, float) noexcept
{ (void)uiQueue_.push({ abd::plugin::SynthUiCommand::Type::NoteOn, std::clamp(n, 0, 127), std::clamp(v, 0.0f, 1.0f), 0.0f }); }

void ${ctx.className}PluginEngine::noteOff(int n) noexcept
{ (void)uiQueue_.push({ abd::plugin::SynthUiCommand::Type::NoteOff, std::clamp(n, 0, 127), 0.0f, 0.0f }); }

void ${ctx.className}PluginEngine::allNotesOff() noexcept
{ (void)uiQueue_.push({ abd::plugin::SynthUiCommand::Type::AllNotesOff, 0, 0.0f, 0.0f }); }

void ${ctx.className}PluginEngine::setSustainPedal(bool down) noexcept
{ (void)uiQueue_.push({ abd::plugin::SynthUiCommand::Type::Sustain, down ? 1 : 0, 0.0f, 0.0f }); }

void ${ctx.className}PluginEngine::handleRawMidi(const std::uint8_t* data, std::size_t size) noexcept
{
    if (!data || size == 0u) return;
    abd::plugin::SynthRawMidiChunk c {};
    c.size = static_cast<std::uint16_t>(std::min(size, sizeof(c.bytes)));
    std::memcpy(c.bytes, data, c.size);
    (void)rawMidiQueue_.push(c);
}

bool ${ctx.className}PluginEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    if (!outL || !outR || numSamples <= 0) return false;
    (void)mailbox_.tryConsumeForAudio(audioSnap_);
    abd::plugin::SynthUiCommand cmd {};
    while (uiQueue_.pop(cmd))
    {
        if (cmd.type == abd::plugin::SynthUiCommand::Type::NoteOn) audioVoice_.noteOn(cmd.a, cmd.b);
        else if (cmd.type == abd::plugin::SynthUiCommand::Type::NoteOff) audioVoice_.noteOff(cmd.a);
        else if (cmd.type == abd::plugin::SynthUiCommand::Type::AllNotesOff) audioVoice_.allNotesOff();
    }
    abd::plugin::SynthRawMidiChunk chunk {};
    while (rawMidiQueue_.pop(chunk))
    {
        const std::uint8_t st = chunk.bytes[0] & 0xF0u;
        if (st == 0x90u && chunk.size >= 3u) audioVoice_.noteOn(chunk.bytes[1] & 0x7Fu, (chunk.bytes[2] & 0x7Fu) / 127.0f);
        else if (st == 0x80u && chunk.size >= 2u) audioVoice_.noteOff(chunk.bytes[1] & 0x7Fu);
    }
    const bool active = audioVoice_.render(outL, outR, numSamples, audioSnap_.params);
    return telemetry_.processOutputAndCapture(outL, outR, numSamples, probe_, audioVoice_.activeCount(), active);
}

void ${ctx.className}PluginEngine::processBlockBypassed(float* outL, float* outR, int numSamples) noexcept
{ audioVoice_.allNotesOff(); telemetry_.clearOnBypass(outL, outR ? outR : outL, numSamples); }

std::string ${ctx.className}PluginEngine::getTelemetryJson() const
{ return telemetry_.buildTelemetryJson(true, 0u, getCurrentPresetName()); }

std::string ${ctx.className}PluginEngine::handleCustomBridgeCall(std::string_view method, std::string_view argsJson)
{
    abd::plugin::CanonicalSynthRpcHooks hooks {};
    hooks.isBankMounted = []() { return true; };
    hooks.mountedWaveCount = []() { return 0u; };
    return abd::plugin::handleCanonicalSynthRpc(*this, probe_, hooks, method, argsJson);
}
} // namespace ${ctx.cppNs}

namespace abd::plugin
{
const PluginDescriptor& getPluginDescriptor()
{
    static const PluginDescriptor kDesc {
        "${ctx.bundleId}", "${ctx.title}", "ABD Synths", "https://github.com/ajabadia/${ctx.repoName}",
        "0.1.0", "${ctx.subtitle}", 0x41424453u, 1024, 768, true, true, 0u
    };
    return kDesc;
}
std::unique_ptr<IPluginEngine> createPluginEngine() { return std::make_unique<${ctx.cppNs}::${ctx.className}PluginEngine>(); }
} // namespace abd::plugin
`;
}
