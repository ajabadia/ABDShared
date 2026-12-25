#pragma once

#include "DspCore/DspCem3320Vcf.h"
#include "DspCore/LegoConcepts.h"
#include "SynthCore/PolyVoiceAssembler.h"

namespace abd::synth::tests
{

struct RefLegoPatch
{
    float cutoffHz { 1800.0f };
    float resonance { 0.35f };
    float envCutoffOct { 2.0f };
    float lfoRateHz { 5.0f };
    float lfoDepthHz { 12.0f };
};

struct RefLegoVaVoice
{
    OscPolyBlep osc;
    abd::dsp::Cem3320Vcf filter { abd::dsp::Cem3320Profile::pro800() };
    EnvelopeAnalog env;
    LfoAnalog lfo;
    double baseHz { 440.0 };
    float velocity { 1.0f };

    static_assert(abd::dsp::OscillatorNode<OscPolyBlep>);
    static_assert(abd::dsp::SampleFilterNode<abd::dsp::Cem3320Vcf>);
    static_assert(abd::dsp::EnvelopeNode<EnvelopeAnalog>);
    static_assert(abd::dsp::ModulatorNode<LfoAnalog>);

    void prepare(abd::dsp::PhaseReal sr, int maxBlock) noexcept
    {
        abd::dsp::prepareLegoNode(osc, sr, maxBlock);
        abd::dsp::prepareLegoNode(filter, sr, maxBlock);
        abd::dsp::prepareLegoNode(env, sr, maxBlock);
        abd::dsp::prepareLegoNode(lfo, sr, maxBlock);
        osc.setWaveform(OscWaveform::Sawtooth);
        env.setParameters(0.002f, 0.08f, 0.7f, 0.03f);
    }

    void reset() noexcept
    {
        osc.reset();
        filter.reset();
        env.reset();
        lfo.reset();
    }

    void noteOn(int midiNote, float vel01) noexcept
    {
        velocity = vel01;
        baseHz = 440.0 * static_cast<double>(abd::dsp::exp2(static_cast<float>(midiNote - 69) / 12.0f));
        env.trigger();
        lfo.trigger();
    }

    void noteOff() noexcept { env.release(); }
    [[nodiscard]] bool isActive() const noexcept { return env.isActive(); }
    [[nodiscard]] bool isReleasing() const noexcept { return env.isReleasing(); }
    [[nodiscard]] float getEnvelopeLevel() const noexcept { return env.getCurrentLevel(); }

    float renderSample(const RefLegoPatch& patch, float pitchRatio) noexcept
    {
        lfo.setRateHz(patch.lfoRateHz);
        const float mod = lfo.processSample() * patch.lfoDepthHz;
        osc.setFrequency(baseHz * static_cast<double>(pitchRatio) + static_cast<double>(mod));
        const float e = env.processSample();
        const float cut = std::clamp(patch.cutoffHz * abd::dsp::exp2(patch.envCutoffOct * e), 40.0f, 18000.0f);
        return filter.processSample(static_cast<float>(osc.processSample()), cut, patch.resonance) * e * velocity;
    }
};

static_assert(abd::dsp::PolyVoiceBlueprint<RefLegoVaVoice, RefLegoPatch>);

inline void testLegoPolyVoiceAssembler()
{
    PolyVoiceAssembler<RefLegoVaVoice, 8> assembler;
    assembler.prepare(48000.0, 128);
    assembler.reseedDispersion(106u, 5.0f, 0.03f, 0.02f);

    float outL[128] {};
    float outR[128] {};
    RefLegoPatch patch;

    check(!assembler.renderBlock(patch, outL, outR, 128), "Lego assembler starts idle (0% CPU auto-sleep)");

    const long long allocBefore = gTestAllocations;
    assembler.setSustainPedal(true);
    for (int n = 48; n < 60; ++n)
    {
        assembler.noteOn(n, 0.85f);
        check(assembler.renderBlock(patch, outL, outR, 128), "Lego assembler renders active voices");
    }

    float maxAbs = 0.0f;
    bool allFinite = true;
    for (int b = 0; b < 40; ++b)
    {
        assembler.stepThermalDrift();
        assembler.setPitchBendSemitones((b < 20) ? 2.0f : -2.0f);
        (void)assembler.renderBlock(patch, outL, outR, 128);
        for (int i = 0; i < 128; ++i)
        {
            if (!std::isfinite(outL[i]) || !std::isfinite(outR[i])) allFinite = false;
            maxAbs = std::max(maxAbs, std::abs(outL[i]));
        }
    }
    check(allFinite && maxAbs > 0.02f && maxAbs < 8.0f, "Lego assembler produces finite bounded audio across 12-note stealing");

    for (int n = 48; n < 60; ++n) assembler.noteOff(n);
    check(assembler.renderBlock(patch, outL, outR, 128), "Sustain pedal holds latched voices after noteOff");

    assembler.setSustainPedal(false);
    for (int b = 0; b < 80; ++b) (void)assembler.renderBlock(patch, outL, outR, 128);
    check(!assembler.renderBlock(patch, outL, outR, 128), "Lego assembler returns to 0% CPU auto-sleep after release");
    check(gTestAllocations == allocBefore, "Lego assembler performs 0 heap allocations during RT playback");
}

} // namespace abd::synth::tests
