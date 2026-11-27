#include "MinMgSoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::engines
{

float MinMgSoundEngine::modOf(ControlInputId id) const noexcept
{
    const auto i = static_cast<std::size_t>(id);
    return (i < kControlSlotCount) ? controlInputs_[i] : 0.0f;
}

void MinMgSoundEngine::syncCoreControls() noexcept
{
    auto p = patch_;
    p.cutoffHz = std::clamp(p.cutoffHz * std::exp2(modOf(ControlInputId::CutoffOffset) * 2.0f), 30.0f, 20000.0f);
    p.resonance = std::clamp(p.resonance + modOf(ControlInputId::ResonanceOffset) * 0.4f, 0.0f, 1.0f);
    p.envDepth = std::clamp(p.envDepth + modOf(ControlInputId::FilterEnvDepthOffset) * 0.6f, 0.0f, 1.0f);
    p.ampDecay = std::clamp(p.ampDecay * std::exp2(modOf(ControlInputId::AmpDecayOffset)), 0.001f, 4.0f);
    p.masterLevel = std::clamp(p.masterLevel * (1.0f + modOf(ControlInputId::VolumeOffset) * 0.8f), 0.0f, 1.5f);
    p.pan = std::clamp(p.pan + modOf(ControlInputId::PanOffset), -1.0f, 1.0f);
    p.glideTime = std::clamp(p.glideTime + modOf(ControlInputId::GlideOffset) * 0.5f, 0.0f, 1.0f);
    p.noiseLevel = std::clamp(p.noiseLevel + modOf(ControlInputId::NoiseOffset) * 0.6f, 0.0f, 1.0f);
    p.pulseWidth = std::clamp(p.pulseWidth + modOf(ControlInputId::PulseWidthOffset) * 0.25f, 0.05f, 0.95f);
    core_.setPatch(p);
}

void MinMgSoundEngine::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    core_.noteOn(midiNote, velocity01, accent01);
}

void MinMgSoundEngine::noteOff(int midiNote) noexcept { core_.noteOff(midiNote); }
void MinMgSoundEngine::allNotesOff() noexcept { core_.allNotesOff(); }

bool MinMgSoundEngine::renderBlock(float* outL, float* outR, int numSamples) noexcept
{
    const float bend = transport_.pitchBendSemitones + transport_.masterTuneSemitones;
    const float wheel = std::clamp(transport_.modWheel01 + modOf(ControlInputId::ModWheelOffset), 0.0f, 1.0f);
    core_.setPerformance(bend, wheel);
    return core_.render(outL, outR, numSamples);
}

} // namespace abd::engines
