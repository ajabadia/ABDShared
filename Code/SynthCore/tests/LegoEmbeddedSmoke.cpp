#include "DspCore/DspCem3320Vcf.h"
#include "DspCore/LegoConcepts.h"
#include "SynthCore/DualCurveAdsr.h"
#include "SynthCore/OscPolyBlep.h"
#include "SynthCore/PolyVoiceAssembler.h"

#include <cmath>
#include <cstdio>

namespace
{

struct EmbeddedPatch
{
    float cutoffHz { 1400.0f };
    float resonance { 0.3f };
};

struct EmbeddedAdsrNode
{
    abd::synth::DualCurveAdsr adsr;
    float dt { 1.0f / 48000.0f };

    void prepare(abd::dsp::PhaseReal sr, int /*maxBlock*/ = 0) noexcept { dt = 1.0f / static_cast<float>(sr); }
    void reset() noexcept { adsr.reset(); }
    void trigger() noexcept { adsr.gateOn(true); }
    void release() noexcept { adsr.gateOff(); }
    [[nodiscard]] bool isActive() const noexcept { return !adsr.isIdle(); }
    [[nodiscard]] bool isReleasing() const noexcept { return adsr.stage() == abd::synth::DualCurveAdsr::Stage::Release; }
    [[nodiscard]] float getCurrentLevel() const noexcept { return adsr.level(); }
    float processSample() noexcept { return adsr.tick(dt, 0.004f, 0.06f, 0.65f, 0.02f, true); }
};

struct EmbeddedLegoVoice
{
    abd::synth::OscPolyBlep osc;
    abd::dsp::Cem3320Vcf filter { abd::dsp::Cem3320Profile::classic() };
    EmbeddedAdsrNode env;
    double baseHz { 440.0 };
    float vel { 1.0f };

    static_assert(abd::dsp::OscillatorNode<abd::synth::OscPolyBlep>);
    static_assert(abd::dsp::SampleFilterNode<abd::dsp::Cem3320Vcf>);
    static_assert(abd::dsp::EnvelopeNode<EmbeddedAdsrNode>);

    void prepare(abd::dsp::PhaseReal sr, int maxBlock) noexcept
    {
        abd::dsp::prepareLegoNode(osc, sr, maxBlock);
        abd::dsp::prepareLegoNode(filter, sr, maxBlock);
        abd::dsp::prepareLegoNode(env, sr, maxBlock);
    }
    void reset() noexcept { osc.reset(); filter.reset(); env.reset(); }
    void noteOn(int midiNote, float v) noexcept
    {
        vel = v;
        baseHz = 440.0 * static_cast<double>(abd::dsp::exp2(static_cast<float>(midiNote - 69) / 12.0f));
        env.trigger();
    }
    void noteOff() noexcept { env.release(); }
    [[nodiscard]] bool isActive() const noexcept { return env.isActive(); }
    [[nodiscard]] bool isReleasing() const noexcept { return env.isReleasing(); }
    [[nodiscard]] float getEnvelopeLevel() const noexcept { return env.getCurrentLevel(); }

    float renderSample(const EmbeddedPatch& p, float pitchRatio) noexcept
    {
        osc.setFrequency(baseHz * static_cast<double>(pitchRatio));
        const float e = env.processSample();
        return filter.processSample(static_cast<float>(osc.processSample()), p.cutoffHz, p.resonance) * e * vel;
    }
};

static_assert(abd::dsp::PolyVoiceBlueprint<EmbeddedLegoVoice, EmbeddedPatch>);

} // namespace

int main()
{
    abd::synth::PolyVoiceAssembler<EmbeddedLegoVoice, 4> synth;
    synth.prepare(static_cast<abd::dsp::PhaseReal>(48000.0f), 128);
    EmbeddedPatch patch;
    float outL[128] {};
    float outR[128] {};

    if (synth.renderBlock(patch, outL, outR, 128)) return 1;
    synth.noteOn(60, 0.9f);
    synth.noteOn(64, 0.8f);
    float peak = 0.0f;
    for (int b = 0; b < 10; ++b)
    {
        if (!synth.renderBlock(patch, outL, outR, 128)) return 2;
        for (float s : outL)
        {
            if (!std::isfinite(s)) return 3;
            const float a = std::abs(s);
            if (a > peak) peak = a;
        }
    }
    if (peak <= 0.01f) return 4;
    synth.allNotesOff();
    for (int b = 0; b < 50; ++b) synth.renderBlock(patch, outL, outR, 128);
    if (synth.renderBlock(patch, outL, outR, 128)) return 5;
    std::printf("[PASS] LegoEmbeddedSmoke float32/static/no-exceptions/no-rtti peak=%.4f\n", peak);
    return 0;
}
