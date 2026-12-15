#include "MikroViusDistCorr.h"
#include "MikroViusFxInternal.h"
#include "MikroViusTuning.h"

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
    fx_->phaser.reset();
    fx_->space.delay.prepare(sampleRate_);
    fx_->space.reverb.prepare(sampleRate_);
    fx_->vocoder.prepare(sampleRate_);
    fx_->vocoder.setBandCount(32);
    fx_->vocoder.setUseInternalModulator(true);
    fx_->vocoder.setAttackRelease(0.008f, 0.06f);
    fx_->eqHigh.prepare(sampleRate_);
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
    fx_->chorusLpZ.fill(0.0f);
    fx_->phaser.reset();
    fx_->space.delay.reset();
    fx_->space.reverb.reset();
    fx_->vocoder.reset();
    fx_->eqHigh.reset();
    fx_->eqLowShelf[0].reset();
    fx_->eqLowShelf[1].reset();
    for (auto& ch : fx_->eqMidZ) ch.fill(0.0f);
    for (auto& ch : fx_->boostZ) ch.fill(0.0f);
    fx_->space.delayModPhase = 0.0f;
    fx_->space.shimBufL.fill(0.0f);
    fx_->space.shimWrite = 0;
    fx_->space.shimPhaseA = 0.0f;
    fx_->space.shimLfoPhase = 0.0f;
    fx_->space.shimFbLp = 0.0f;
    fx_->space.shimFbHp = 0.0f;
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
    // Tipo 5 (clipper fijo): la referencia empuja mas la entrada a baja intensidad.
    const float distIn5 = (distType == 5)
        ? 1.0f + 0.85f * std::max(0.0f, 1.0f - distInt * (1.0f / 0.504f)) : 1.0f;
    // Nivel de salida por tipo, medido a intensidad 64 contra Osirus/Ostirus:
    // las curvas de DspVirusSaturation suben entre 2 y 7 dB de mas sin esto.
    static constexpr float kDistTrim[15] = { 1.0f, 0.785f, 0.410f, 1.27f, 0.370f, 0.430f,
                                             0.180f, 1.650f, 1.0f, 1.0f, 0.015f, 0.015f, 0.550f, 0.500f, 0.520f };
    // Correccion por intensidad: tabla e interpolacion en MikroViusDistCorr.h.
    const float corrDb = detail::distCorrectionDb(distType, distInt);
    const float distTrim = kDistTrim[std::clamp(distType, 0, 14)] * abd::dsp::exp2(corrDb * 0.1660964f);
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
        calcPeakingEq(fs, boostHz, 0.7f, boostInt * 9.0f, boostB0, boostB1, boostB2, boostA1, boostA2);
    }

    const bool chorusOn = (b[param::kChorusMix] > 0);
    // Tope del seco + wet del chorus. 0.45 y no 0.9: el delay, el reverb y el
    // phaser que van despues suman otro poco y con 0.9 varios presets recortaban.
    // Medido: con 0.45 ningun preset con chorus recorta por culpa del chorus.
    constexpr float kChorusHeadroom = 0.45f;
    const float chFb = MikroViusParamMapper::toChorusFeedbackCoeff(b[param::kChorusFeedback]);
    const float chMixNorm = static_cast<float>(b[param::kChorusMix]) / 127.0f;
    const float chDry = abd::dsp::cos(chMixNorm * (0.25f * kFxTwoPi));
    const float chExtra = std::pow(10.0f, 0.05f *
        tuning::chorusExtraDb(b[param::kChorusFeedback], b[param::kChorusDelay],
                              b[param::kChorusDepth]));
    const float chWet = abd::dsp::sin(chMixNorm * (0.25f * kFxTwoPi)) *
                        tuning::kChorusWetGain0 * chExtra;
    const float chLpHz = tuning::chorusLpCutHz(b[param::kChorusFeedback]);
    if (chorusOn)
    {
        const float chHz = tables.lookup(TableId::ChorusHz, static_cast<float>(b[param::kChorusRate]));
        const float depth = static_cast<float>(b[param::kChorusDepth]) / 127.0f;
        const float delay = static_cast<float>(b[param::kChorusDelay]) / 127.0f;
        fx_->chorus.setSpeedNorm(std::clamp((chHz - 0.1f) / 9.9f, 0.0f, 1.0f));
        fx_->chorus.setWidthLNorm(0.22f + depth * 0.78f);
        fx_->chorus.setWidthRNorm(0.22f + depth * 0.78f);
        fx_->chorus.setDelayLNorm(0.10f + delay * 0.25f);
        fx_->chorus.setDelayRNorm(0.18f + delay * 0.38f);
        fx_->chorus.setPhaseNorm(1.0f);
        fx_->chorus.setWaveNorm(static_cast<float>(b[param::kChorusShape]) / 127.0f);
        fx_->chorus.setSpreadNorm(0.0f);
        fx_->chorus.setFeedback(chFb);
        // La realimentacion del byte 109 va DENTRO del bucle del retardo: el wet
        // sube donde el retardo resuena y casi nada donde esta modulado y es
        // largo. Con una ganancia fija el preset caliente recortaba en el tanh.
    }

    const auto spaceParams = detail::prepareDelayOrReverb(fx_->space, patch, bpm, tables);

    const bool vocoderOn = (b[param::kVocoderMode] > 0);
    if (vocoderOn)
        fx_->vocoder.setFormantShiftNorm(static_cast<float>(b[param::kCutoff2]) / 127.0f);

    // Bajos: misma ley que medios y agudos (centro 63.5, rango +-12 dB). Antes
    // tenia su propia curva (+-14 dB, centro 64, potencia 1.15) y esa asimetria
    // hacia que el byte 0 y el 127 no fueran iguales en valor absoluto.
    const float eqLowDb = MikroViusParamMapper::toEqGainDb(b[param::kEqLowGain], 16.0f);
    const bool eqLowOn = (std::fabs(eqLowDb) > 0.2f);
    float lowA = 1.0f, lowGainLin = 1.0f;
    if (eqLowOn)
    {
        const float lowHz = MikroViusParamMapper::toEqShelfFreqHz(b[param::kEqLowFreq], 40.0f, 500.0f);
        lowGainLin = abd::dsp::exp2(eqLowDb * 0.1660964f); // 10^(dB/20)
        lowA = 1.0f - abd::dsp::exp2(-8.6858896f * ((lowGainLin < 1.0f) ? lowHz / lowGainLin : lowHz) / fs);
    }

    const float eqMidDb = MikroViusParamMapper::toEqGainDb(b[param::kEqMidGain], 16.0f);
    const bool eqMidOn = (std::fabs(eqMidDb) > 0.2f);
    float midB0 = 1.0f, midB1 = 0.0f, midB2 = 0.0f, midA1 = 0.0f, midA2 = 0.0f;
    if (eqMidOn)
    {
        const float midHz = 40.0f * abd::dsp::exp2((static_cast<float>(b[param::kEqMidFreq]) / 127.0f) * 8.8f);
        const float midQ = 0.35f + (static_cast<float>(b[param::kEqMidQ]) / 127.0f) * 1.35f;
        calcPeakingEq(fs, midHz, midQ, eqMidDb, midB0, midB1, midB2, midA1, midA2);
    }

    const float eqHighDb = MikroViusParamMapper::toEqGainDb(b[param::kEqHighGain], 16.0f);
    const bool eqHighOn = (std::fabs(eqHighDb) > 0.2f);
    if (eqHighOn)
    {
        fx_->eqHigh.setFrequencyHz(MikroViusParamMapper::toEqShelfFreqHz(b[param::kEqHighFreq], 800.0f, 16500.0f));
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
                    const float dl = abd::dsp::DspVirusSaturation::processModeSample(chL[i] * distIn5, mode, distDrive, fx_->masterDistState, false);
                    const float dr = abd::dsp::DspVirusSaturation::processModeSample(chR[i] * distIn5, mode, distDrive, fx_->masterDistState, true);
                    chL[i] = chL[i] * (1.0f - distWet) + dl * distWet * distTrim;
                    chR[i] = chR[i] * (1.0f - distWet) + dr * distWet * distTrim;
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
            // El byte 109 solo cambia el bucle del chorus (chFb); el polo del
            // wet inclina los agudos como Osirus a partir del byte 112.
            const float chLpA = 1.0f - std::exp(-kFxTwoPi * chLpHz / fs);
            float& lpL = fx_->chorusLpZ[0];
            float& lpR = fx_->chorusLpZ[1];
            float dryPk = 0.0f, wetPk = 0.0f;
            for (int i = 0; i < n; ++i)
            {
                const std::size_t k = static_cast<std::size_t>(i);
                lpL += chLpA * (wetL[k] - lpL);
                lpR += chLpA * (wetR[k] - lpR);
                wetL[k] = lpL;
                wetR[k] = lpR;
                dryPk = std::max(dryPk, std::max(std::fabs(chL[i] * chDry), std::fabs(chR[i] * chDry)));
                wetPk = std::max(wetPk, std::max(std::fabs(lpL), std::fabs(lpR)));
            }
            // El extra del byte 109 llega a +27.5 dB. El seco no se toca: el wet solo
            // usa el hueco que deja el seco hasta kChorusHeadroom. Un preset caliente
            // (seco ya alto) recibe poco wet; uno flojo (Da Funk) lo recibe entero.
            // Se baja el bloque entero del wet y no muestra a muestra: limitar la
            // muestra metia una onda cuadrada y recortaba mas que antes.
            const float room = std::max(0.0f, kChorusHeadroom - dryPk);
            const float wetG = (wetPk > 1e-9f) ? std::min(chWet, room / wetPk) : chWet;
            for (int i = 0; i < n; ++i)
            {
                const std::size_t k = static_cast<std::size_t>(i);
                chL[i] = chL[i] * chDry + wetL[k] * wetG;
                chR[i] = chR[i] * chDry - wetR[k] * wetG;
            }
        }

        detail::processDelayOrReverbShimmer(fx_->space, chL, chR, n, invFs, spaceParams);
        detail::processVirusPhaser(fx_->phaser, chL, chR, n, b, fs, invFs, tables);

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
            if (eqLowOn)
            {
                chL[i] = fx_->eqLowShelf[0].process(chL[i], lowA, lowGainLin);
                chR[i] = fx_->eqLowShelf[1].process(chR[i], lowA, lowGainLin);
            }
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
