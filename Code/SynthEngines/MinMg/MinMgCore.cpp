#include "MinMgCore.h"

#include <algorithm>

namespace abd::minmg
{
namespace
{
constexpr float kRootTwo = 1.41421356f;
constexpr abd::synth::OscWaveform waveformFor(int value) noexcept
{
    if (value == 1) return abd::synth::OscWaveform::Triangle;
    if (value == 2) return abd::synth::OscWaveform::Rectangle;
    return abd::synth::OscWaveform::Sawtooth;
}
} // namespace

void MinMgCore::prepare(double sampleRate, int /*maxBlockSize*/) noexcept
{
    sampleRate_ = sampleRate > 1000.0 ? sampleRate : 48000.0;
    for (auto& osc : osc_)
        osc.prepare(sampleRate_);
    filter_.prepare(sampleRate_);
    ampEnv_.setSampleRate(sampleRate_);
    filterEnv_.setSampleRate(sampleRate_);
    glide_.prepare(sampleRate_);

    reset();

    // La puerta en corriente del VCO se calibra una vez, fuera del lazo de audio.
    // Después cada muestra escala esta corriente con exp2; así no se repite la
    // bisección de setFrequency 3 veces por muestra.
    osc_[0].setFrequency(440.0);
    timingAtA4_ = std::max(1.0e-9, osc_[0].getTimingCurrent());
    osc_[0].reset();
    setPatch(params_);
}

void MinMgCore::reset() noexcept
{
    held_.fill(false);
    heldCount_ = 0;
    currentNote_ = -1;
    velocity_ = 0.0f;
    bend_ = 0.0f;
    modWheel_ = 0.0f;
    noiseState_ = 0x1234567u;
    filter_.reset();
    ampEnv_.reset();
    filterEnv_.reset();
    glide_.reset(60.0f);
    for (auto& osc : osc_)
        osc.reset();
}

void MinMgCore::setPatch(const MinMgVoiceParams& patch) noexcept
{
    params_ = patch;
    for (std::size_t i = 0; i < osc_.size(); ++i)
    {
        waveforms_[i] = waveformFor(patch.oscWave[static_cast<int>(i)]);
        (void)osc_[i].setWaveform(waveforms_[i]);
        osc_[i].setPulseWidth(static_cast<double>(std::clamp(patch.pulseWidth, 0.05f, 0.95f)));
        const float semis = patch.oscCoarse[i] + patch.oscFine[i] * 0.01f;
        detuneRatio_[i] = std::exp2(static_cast<double>(semis) / 12.0);
    }
    filter_.setResonance(patch.resonance);
    ampEnv_.setParameters(patch.ampAttack, patch.ampDecay, patch.ampSustain, patch.ampRelease);
    ampEnv_.setCurves(0.0f, 0.0f, 0.0f, 0.0f);
    ampEnv_.setBypassSustain(patch.decayMode);
    filterEnv_.setParameters(patch.filterAttack, patch.filterDecay, patch.filterSustain, patch.filterRelease);
    filterEnv_.setCurves(0.0f, 0.0f, 0.0f, 0.0f);
    filterEnv_.setBypassSustain(patch.decayMode);
    glide_.setGlideTime(patch.glideTime);
}

void MinMgCore::setPerformance(float pitchBendSemitones, float modWheel01) noexcept
{
    bend_ = std::clamp(pitchBendSemitones, -params_.pitchBendRange, params_.pitchBendRange);
    modWheel_ = std::clamp(modWheel01, 0.0f, 1.0f);
}

int MinMgCore::lowestHeldNote() const noexcept
{
    for (int i = 0; i < 128; ++i) if (held_[static_cast<std::size_t>(i)]) return i;
    return -1;
}

float MinMgCore::nextNoise() noexcept
{
    noiseState_ ^= noiseState_ << 13;
    noiseState_ ^= noiseState_ >> 17;
    noiseState_ ^= noiseState_ << 5;
    return static_cast<float>(static_cast<std::int32_t>(noiseState_) >> 8) * (1.0f / 8388608.0f);
}

void MinMgCore::noteOn(int midiNote, float velocity01, float accent01) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const auto idx = static_cast<std::size_t>(note);
    if (!held_[idx])
    {
        held_[idx] = true;
        ++heldCount_;
    }

    // Una voz ya apagada no puede bloquear el disparo. En decayMode (one-shot) o
    // cuando el release termino con la tecla aun pulsada, las dos envolventes estan
    // en kIdle y el early-out de render devuelve silencio indefinidamente; un noteOn
    // repetido sin note-off (step sequencer, retrigger de host) debe volver a sonar.
    const bool sounding = ampEnv_.isActive() || filterEnv_.isActive();

    if (currentNote_ < 0 || !sounding)
    {
        currentNote_ = note;
        velocity_ = std::clamp(velocity01, 0.0f, 1.0f) * (1.0f + std::clamp(accent01, 0.0f, 1.0f) * 0.15f);
        glide_.reset(static_cast<float>(note));
        ampEnv_.trigger();
        filterEnv_.trigger();
    }
    else if (note < currentNote_)
    {
        // Prioridad de nota más baja con single-trigger: cambia el tono, no re-dispara.
        currentNote_ = note;
        glide_.setTargetNote(static_cast<float>(note), params_.glideEnabled);
    }
}

void MinMgCore::noteOff(int midiNote) noexcept
{
    if (midiNote < 0 || midiNote > 127) return;
    const auto idx = static_cast<std::size_t>(midiNote);
    if (!held_[idx]) return;

    held_[idx] = false;
    --heldCount_;
    if (midiNote != currentNote_) return;

    const int next = lowestHeldNote();
    if (next >= 0)
    {
        currentNote_ = next;
        glide_.setTargetNote(static_cast<float>(next), params_.glideEnabled);
    }
    else
    {
        currentNote_ = -1;
        ampEnv_.release();
        filterEnv_.release();
    }
}

void MinMgCore::allNotesOff() noexcept { reset(); }

bool MinMgCore::render(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0) return false;

    // Reposo: con las dos envolventes inactivas el bloque es silencio, asi que no se
    // avanzan VCOs, ladder, glide ni ruido. Es el 0 % CPU real del auto-sleep y se
    // mantiene aunque queden teclas pulsadas: una voz apagada no suena, y noteOn
    // vuelve a dispararla cuando el host reenvia la nota.
    if (!ampEnv_.isActive() && !filterEnv_.isActive())
    {
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
        return false;
    }

    const float note = currentNote_ < 0 ? 60.0f : static_cast<float>(currentNote_);
    const float keyOffset = params_.keyTrack * (note - 60.0f) * 0.025f + modWheel_ * 1.5f;
    const float maxCutoff = static_cast<float>(sampleRate_ * 0.45);

    const float pan = std::clamp(params_.pan, -1.0f, 1.0f);
    const float leftGain = kRootTwo * std::sqrt(0.5f * (1.0f - pan));
    const float rightGain = kRootTwo * std::sqrt(0.5f * (1.0f + pan));
    const float cross = std::clamp(params_.modMix, 0.0f, 1.0f);
    float peak = 0.0f;

    for (int i = 0; i < numSamples; ++i)
    {
        const float cutOffset = params_.envDepth * filterEnv_.nextSample() * 4.0f + keyOffset;
        filter_.setCutoff(std::clamp(params_.cutoffHz * std::exp2(cutOffset), 30.0f, maxCutoff));

        const float pitch = glide_.getNextPitchSemitones();
        const double baseCurrent = timingAtA4_ * std::exp2((static_cast<double>(pitch) - 69.0 + bend_) / 12.0);
        for (std::size_t v = 0; v < osc_.size(); ++v)
            osc_[v].setTimingCurrent(baseCurrent * detuneRatio_[v]);

        const double raw3 = osc_[2].processSample();
        const double osc3 = raw3 * (1.0 - cross) + static_cast<double>(nextNoise()) * params_.noiseLevel * cross;
        const double mixed = osc_[0].processSample() * params_.oscLevel[0]
                             + osc_[1].processSample() * params_.oscLevel[1]
                             + osc3 * params_.oscLevel[2];
        const float filtered = filter_.process(static_cast<float>(mixed * 0.40));
        const float amp = ampEnv_.nextSample() * velocity_ * params_.masterLevel;
        const float sample = filtered * amp;
        const float saturated = std::tanh(sample * 0.70f) * 1.15f;
        outL[i] = saturated * leftGain;
        outR[i] = saturated * rightGain;
        peak = std::max(peak, std::fabs(saturated));
    }

    if (!ampEnv_.isActive() && !filterEnv_.isActive() && peak <= kSilenceThreshold)
    {
        std::fill_n(outL, numSamples, 0.0f);
        std::fill_n(outR, numSamples, 0.0f);
        return false;
    }
    return true;
}

} // namespace abd::minmg
