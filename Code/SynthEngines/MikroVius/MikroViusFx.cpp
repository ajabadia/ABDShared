#include "MikroViusFxInternal.h"

#include <algorithm>
#include <cmath>
#include <cstring>

namespace abd::mikrovius
{

namespace
{

inline void calcPeakingEq(float fs, float freq, float q, float gainDb,
                          float& b0, float& b1, float& b2, float& a1, float& a2) noexcept
{
    const float A = abd::dsp::exp2(gainDb * 0.083048202f); // 10^(gainDb/40)
    const float w0 = kFxTwoPi * std::clamp(freq, 30.0f, abd::dsp::kNyquistMargin * fs) / fs;
    const float cosW = abd::dsp::cos(w0);
    const float alpha = abd::dsp::sin(w0) / (2.0f * std::max(0.2f, q));
    const float invA0 = 1.0f / (1.0f + alpha / A);
    b0 = (1.0f + alpha * A) * invA0;
    b1 = (-2.0f * cosW) * invA0;
    b2 = (1.0f - alpha * A) * invA0;
    a1 = (-2.0f * cosW) * invA0;
    a2 = (1.0f - alpha / A) * invA0;
}

inline float stepBiquad(std::array<float, 2>& z, float x, float b0, float b1, float b2, float a1, float a2) noexcept
{
    const float y = b0 * x + z[0];
    z[0] = b1 * x - a1 * y + z[1];
    z[1] = b2 * x - a2 * y;
    return y;
}

} // namespace

MikroViusFx::MikroViusFx() noexcept = default;
MikroViusFx::~MikroViusFx() noexcept = default;
MikroViusFx::MikroViusFx(MikroViusFx&&) noexcept = default;
MikroViusFx& MikroViusFx::operator=(MikroViusFx&&) noexcept = default;

void MikroViusFx::prepare(double sampleRate) noexcept
{
    sampleRate_ = (sampleRate > 8000.0) ? sampleRate : 44100.0;
    if (!fx_)
        fx_ = std::make_unique<FxBundle>();

    fx_->dist.prepare(sampleRate_);
    fx_->chorus.prepare(sampleRate_);
    fx_->phaser.prepare(sampleRate_);
    fx_->space.delay.prepare(sampleRate_);
    fx_->space.reverb.prepare(sampleRate_);
    fx_->vocoder.prepare(sampleRate_);
    fx_->vocoder.setBandCount(32);
    fx_->vocoder.setUseInternalModulator(true);
    fx_->vocoder.setAttackRelease(0.008f, 0.06f);
    fx_->eqLow.prepare(sampleRate_);
    fx_->eqHigh.prepare(sampleRate_);
    fx_->eqLow.setMode(abd::dsp::ShelfMode::Low);
    fx_->eqHigh.setMode(abd::dsp::ShelfMode::High);
    reset();
}

void MikroViusFx::reset() noexcept
{
    silent_ = true;
    silentBlocks_ = 0;
    if (!fx_) return;

    fx_->dist.reset();
    fx_->masterDistState.reset();
    fx_->chorus.reset();
    fx_->phaser.reset();
    fx_->space.delay.reset();
    fx_->space.reverb.reset();
    fx_->vocoder.reset();
    fx_->eqLow.reset();
    fx_->eqHigh.reset();
    for (auto& ch : fx_->eqMidZ) ch.fill(0.0f);
    for (auto& ch : fx_->boostZ) ch.fill(0.0f);
    fx_->space.delayModPhase = 0.0f;
    fx_->space.shimBufL.fill(0.0f);
    fx_->space.shimWrite = 0;
    fx_->space.shimPhaseA = 0.0f;
    fx_->space.shimLfoPhase = 0.0f;
}

void MikroViusFx::processBlock(float* l, float* r, int numSamples,
                               const MikroViusPatch& patch, double bpm,
                               const MikroViusSharedTables& tables) noexcept
{
    if (l == nullptr || r == nullptr || numSamples <= 0 || !fx_)
        return;

    float inPeak = 0.0f;
    for (int i = 0; i < numSamples; ++i)
        inPeak = std::max(inPeak, std::max(std::fabs(l[i]), std::fabs(r[i])));

    if (inPeak > 1e-6f) { silent_ = false; silentBlocks_ = 0; }
    else if (silent_) return;

    const auto& b = patch.bytes;
    const float fs = static_cast<float>(sampleRate_);
    const float invFs = 1.0f / fs;

    const int distType = b[param::kDistType];
    const float distInt = static_cast<float>(b[param::kDistIntensity]) / 127.0f;
    const bool distOn = (distType >= 1 && distInt > 0.0f);
    const float distWet = std::min(1.0f, 0.25f + distInt * 0.75f);
    const float distDrive = 1.0f + distInt * 4.0f;
    if (distOn && distType >= 12)
    {
        fx_->dist.setDriveNorm(distInt); fx_->dist.setToneNorm(0.60f);
        fx_->dist.setMixNorm(distWet); fx_->dist.setLevelNorm(0.5f); fx_->dist.setStereoNorm(0.5f);
    }

    const float boostInt = static_cast<float>(b[param::kAnalogBoostInt]) / 127.0f;
    const bool boostOn = (boostInt > 0.005f);
    float boostB0 = 1.0f, boostB1 = 0.0f, boostB2 = 0.0f, boostA1 = 0.0f, boostA2 = 0.0f;
    if (boostOn)
    {
        const float boostHz = 40.0f * abd::dsp::exp2((static_cast<float>(b[param::kAnalogBoostTune]) / 127.0f) * 2.8f);
        calcPeakingEq(fs, boostHz, 1.6f, boostInt * 12.0f, boostB0, boostB1, boostB2, boostA1, boostA2);
    }

    const bool chorusOn = (b[param::kChorusMix] > 0);
    const float chMix = static_cast<float>(b[param::kChorusMix]) / 127.0f * 0.65f;
    if (chorusOn)
    {
        const float depth = static_cast<float>(b[param::kChorusDepth]) / 127.0f;
        const float delay = static_cast<float>(b[param::kChorusDelay]) / 127.0f;
        fx_->chorus.setSpeedNorm(static_cast<float>(b[param::kChorusRate]) / 127.0f);
        fx_->chorus.setWidthLNorm(depth); fx_->chorus.setWidthRNorm(depth);
        fx_->chorus.setDelayLNorm(delay); fx_->chorus.setDelayRNorm(delay);
        fx_->chorus.setPhaseNorm(0.5f);
        fx_->chorus.setWaveNorm(static_cast<float>(b[param::kChorusShape]) / 127.0f);
        fx_->chorus.setSpreadNorm(static_cast<float>(b[param::kChorusFeedback]) / 127.0f);
    }

    const auto spaceParams = detail::prepareDelayOrReverb(fx_->space, patch, bpm, tables);

    const bool phaserOn = (b[param::kPhaserMix] > 0);
    const float phMix = static_cast<float>(b[param::kPhaserMix]) / 127.0f * 0.6f;
    if (phaserOn)
    {
        fx_->phaser.setRateNorm(static_cast<float>(b[param::kPhaserRate]) / 127.0f);
        fx_->phaser.setDepthNorm(static_cast<float>(b[param::kPhaserDepth]) / 127.0f);
        fx_->phaser.setFeedbackNorm(static_cast<float>(b[param::kPhaserFeedback]) / 127.0f);
        fx_->phaser.setBaseFreqNorm(static_cast<float>(b[param::kPhaserFreq]) / 127.0f);
        fx_->phaser.setStageCount(6);
        fx_->phaser.setWaveSymmetry(0.5f);
        fx_->phaser.setStereoPhaseNorm(static_cast<float>(b[param::kPhaserSpread]) / 127.0f);
    }

    const bool vocoderOn = (b[param::kVocoderMode] > 0);
    if (vocoderOn)
        fx_->vocoder.setFormantShiftNorm(static_cast<float>(b[param::kCutoff2]) / 127.0f);

    const float eqLowDb = MikroViusParamMapper::toEqGainDb(b[param::kEqLowGain]);
    const bool eqLowOn = (std::fabs(eqLowDb) > 0.2f);
    if (eqLowOn)
    {
        fx_->eqLow.setFrequencyHz(MikroViusParamMapper::toEqShelfFreqHz(b[param::kEqLowFreq], 40.0f, 500.0f));
        fx_->eqLow.setGainDB(eqLowDb);
    }

    const float eqMidDb = MikroViusParamMapper::toEqGainDb(b[param::kEqMidGain]);
    const bool eqMidOn = (std::fabs(eqMidDb) > 0.2f);
    float midB0 = 1.0f, midB1 = 0.0f, midB2 = 0.0f, midA1 = 0.0f, midA2 = 0.0f;
    if (eqMidOn)
    {
        const float midHz = 120.0f * abd::dsp::exp2((static_cast<float>(b[param::kEqMidFreq]) / 127.0f) * 6.0f);
        const float midQ = 0.5f + (static_cast<float>(b[param::kEqMidQ]) / 127.0f) * 3.5f;
        calcPeakingEq(fs, midHz, midQ, eqMidDb, midB0, midB1, midB2, midA1, midA2);
    }

    const float eqHighDb = MikroViusParamMapper::toEqGainDb(b[param::kEqHighGain]);
    const bool eqHighOn = (std::fabs(eqHighDb) > 0.2f);
    if (eqHighOn)
    {
        fx_->eqHigh.setFrequencyHz(MikroViusParamMapper::toEqShelfFreqHz(b[param::kEqHighFreq], 1500.0f, 14000.0f));
        fx_->eqHigh.setGainDB(eqHighDb);
    }

    auto& inL = fx_->space.inL;
    auto& inR = fx_->space.inR;
    auto& wetL = fx_->space.wetL;
    auto& wetR = fx_->space.wetR;

    float outPeak = 0.0f;
    int offset = 0;
    while (offset < numSamples)
    {
        const int n = std::min(kFxScratchFrames, numSamples - offset);
        float* chL = l + offset;
        float* chR = r + offset;

        if (distOn)
        {
            if (distType <= 11)
            {
                const auto mode = static_cast<abd::dsp::DspVirusSaturation::Mode>(distType);
                for (int i = 0; i < n; ++i)
                {
                    const float dl = abd::dsp::DspVirusSaturation::processModeSample(chL[i], mode, distDrive, fx_->masterDistState, false);
                    const float dr = abd::dsp::DspVirusSaturation::processModeSample(chR[i], mode, distDrive, fx_->masterDistState, true);
                    chL[i] = chL[i] * (1.0f - distWet) + dl * distWet;
                    chR[i] = chR[i] * (1.0f - distWet) + dr * distWet;
                }
            }
            else
            {
                std::memcpy(inL.data(), chL, static_cast<std::size_t>(n) * sizeof(float));
                std::memcpy(inR.data(), chR, static_cast<std::size_t>(n) * sizeof(float));
                fx_->dist.process(inL.data(), inR.data(), chL, chR, n);
            }
        }

        if (boostOn)
        {
            for (int i = 0; i < n; ++i)
            {
                chL[i] = stepBiquad(fx_->boostZ[0], chL[i], boostB0, boostB1, boostB2, boostA1, boostA2);
                chR[i] = stepBiquad(fx_->boostZ[1], chR[i], boostB0, boostB1, boostB2, boostA1, boostA2);
            }
        }

        if (chorusOn)
        {
            fx_->chorus.process(chL, chR, wetL.data(), wetR.data(), n);
            const float dryGain = 1.0f - 0.35f * chMix;
            for (int i = 0; i < n; ++i)
            {
                chL[i] = chL[i] * dryGain + wetL[static_cast<std::size_t>(i)] * chMix;
                chR[i] = chR[i] * dryGain + wetR[static_cast<std::size_t>(i)] * chMix;
            }
        }

        detail::processDelayOrReverbShimmer(fx_->space, chL, chR, n, invFs, spaceParams);

        if (phaserOn)
        {
            fx_->phaser.process(chL, chR, wetL.data(), wetR.data(), n);
            const float dryGain = 1.0f - phMix * 0.5f;
            for (int i = 0; i < n; ++i)
            {
                chL[i] = chL[i] * dryGain + wetL[static_cast<std::size_t>(i)] * phMix;
                chR[i] = chR[i] * dryGain + wetR[static_cast<std::size_t>(i)] * phMix;
            }
        }

        if (vocoderOn)
        {
            fx_->vocoder.process(chL, chR, nullptr, nullptr, wetL.data(), wetR.data(), n);
            for (int i = 0; i < n; ++i)
            {
                chL[i] = chL[i] * 0.15f + wetL[static_cast<std::size_t>(i)] * 0.85f;
                chR[i] = chR[i] * 0.15f + wetR[static_cast<std::size_t>(i)] * 0.85f;
            }
        }

        for (int i = 0; i < n; ++i)
        {
            if (eqLowOn) fx_->eqLow.processFrame(chL[i], chR[i]);
            if (eqMidOn)
            {
                chL[i] = stepBiquad(fx_->eqMidZ[0], chL[i], midB0, midB1, midB2, midA1, midA2);
                chR[i] = stepBiquad(fx_->eqMidZ[1], chR[i], midB0, midB1, midB2, midA1, midA2);
            }
            if (eqHighOn) fx_->eqHigh.processFrame(chL[i], chR[i]);

            chL[i] = abd::dsp::tanh(chL[i]);
            chR[i] = abd::dsp::tanh(chR[i]);
            outPeak = std::max(outPeak, std::max(std::fabs(chL[i]), std::fabs(chR[i])));
        }

        offset += n;
    }

    if (outPeak < 1e-5f) { if (++silentBlocks_ >= 32) silent_ = true; }
    else silentBlocks_ = 0;
}

} // namespace abd::mikrovius
