#pragma once

#include <concepts>
#include <type_traits>

namespace abd::dsp
{

#if defined(ABD_EMBEDDED_FLOAT32)
using PhaseReal = float;
#else
using PhaseReal = double;
#endif

namespace detail
{
template <typename T>
concept HasPrepareWithBlock = requires(T& node, PhaseReal sr, int maxBlock) {
    node.prepare(sr, maxBlock);
};

template <typename T>
concept HasPrepareSampleRate = requires(T& node, PhaseReal sr) {
    node.prepare(sr);
};

template <typename T>
concept HasSetSampleRate = requires(T& node, PhaseReal sr) {
    node.setSampleRate(sr);
};
} // namespace detail

template <typename T>
concept DspLifecycleNode = requires(T& node) {
    node.reset();
} && (detail::HasPrepareWithBlock<T> || detail::HasPrepareSampleRate<T> || detail::HasSetSampleRate<T>);

template <typename T>
constexpr void prepareLegoNode(T& node, PhaseReal sampleRate, int maxBlockSize = 256) noexcept
{
    if constexpr (detail::HasPrepareWithBlock<T>)
        node.prepare(sampleRate, maxBlockSize);
    else if constexpr (detail::HasPrepareSampleRate<T>)
        node.prepare(sampleRate);
    else if constexpr (detail::HasSetSampleRate<T>)
        node.setSampleRate(sampleRate);
}

template <typename T>
concept OscillatorNode = DspLifecycleNode<T> && requires(T& osc, PhaseReal hz) {
    osc.setFrequency(hz);
    { osc.processSample() } -> std::convertible_to<float>;
};

template <typename T>
concept SampleFilterNode = DspLifecycleNode<T> && (
    requires(T& flt, float in, float cutoffHz, float res01) {
        { flt.processSample(in, cutoffHz, res01) } -> std::convertible_to<float>;
    } ||
    requires(T& flt, float in, float cutoffHz) {
        flt.setCutoffHz(cutoffHz);
        { flt.processSample(in) } -> std::convertible_to<float>;
    }
);

template <typename T>
concept BlockProcessorNode = DspLifecycleNode<T> && requires(T& proc, float* outL, float* outR, int numSamples) {
    proc.processBlock(outL, outR, numSamples);
};

template <typename T>
concept EnvelopeNode = DspLifecycleNode<T> && requires(T& env, const T& cenv) {
    env.trigger();
    env.release();
    { cenv.isActive() } -> std::convertible_to<bool>;
    { cenv.getCurrentLevel() } -> std::convertible_to<float>;
    { env.processSample() } -> std::convertible_to<float>;
};

template <typename T>
concept ModulatorNode = DspLifecycleNode<T> && requires(T& mod) {
    mod.trigger();
    { mod.processSample() } -> std::convertible_to<float>;
};

template <typename V, typename PatchT>
concept PolyVoiceBlueprint = requires(V& voice, const V& cvoice, const PatchT& patch,
                                      PhaseReal sr, int maxBlock, int midiNote,
                                      float vel01, float pitchRatio) {
    voice.prepare(sr, maxBlock);
    voice.reset();
    voice.noteOn(midiNote, vel01);
    voice.noteOff();
    { cvoice.isActive() } -> std::convertible_to<bool>;
    { cvoice.isReleasing() } -> std::convertible_to<bool>;
    { cvoice.getEnvelopeLevel() } -> std::convertible_to<float>;
    { voice.renderSample(patch, pitchRatio) } -> std::convertible_to<float>;
};

} // namespace abd::dsp
