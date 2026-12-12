#include "MikroViusFxInternal.h"

#include "MikroViusTuning.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

namespace
{

inline float readFracRing(const std::array<float, kShimSize>& buf, std::uint32_t writePos, float delaySamples) noexcept
{
    const float d = std::max(1.0f, delaySamples);
    const std::uint32_t dInt = static_cast<std::uint32_t>(d);
    const float frac = d - static_cast<float>(dInt);
    const std::uint32_t i0 = (writePos - dInt) & kShimMask;
    const std::uint32_t i1 = (i0 - 1u) & kShimMask;
    return buf[i0] + frac * (buf[i1] - buf[i0]);
}

// Ley de Send medida en Osirus/Ostirus para Delay y Reverb (nodos 0/32/64/96/127): plana 96..127.
inline float fxSendGain(std::uint8_t sendByte) noexcept
{
    static constexpr float kNodes[5] = { 0.0f, 32.0f, 64.0f, 96.0f, 127.0f };
    static constexpr float kVals[5]  = { 0.0f, 0.145f, 0.415f, 1.0f, 1.0f };
    const float x = static_cast<float>(sendByte);
    for (int i = 0; i < 4; ++i)
    {
        if (x <= kNodes[i + 1])
            return kVals[i] + (kVals[i + 1] - kVals[i]) * ((x - kNodes[i]) / (kNodes[i + 1] - kNodes[i]));
    }
    return 1.0f;
}

} // namespace

SpaceParams prepareDelayOrReverb(
    FxSpaceBundle& fx, const MikroViusPatch& patch,
    double bpm, const MikroViusSharedTables& tables) noexcept
{
    const auto& b = patch.bytes;
    SpaceParams sp {};
    const int fxMode = b[param::kDelayReverbMode];
    const std::uint8_t sendByte = b[param::kDelayReverbSend];
    // Virus C: 0=Off, 1=Classic Delay, 2..4=Reverb/Rev+Fb1/Rev+Fb2, 5..26=Pattern/PingPong Delays.
    sp.reverbOn = (fxMode >= 2 && fxMode <= 4 && sendByte > 0);
    sp.delayOn = ((fxMode == 1 || fxMode >= 5) && sendByte > 0);
    sp.send = (sp.reverbOn || sp.delayOn) ? fxSendGain(sendByte) : 0.0f;
    sp.wetScale = (fxMode == 4) ? tuning::kMode4Wet : 1.0f;

    if (sp.delayOn)
    {
        sp.baseDelayNorm = MikroViusParamMapper::toDelayTimeNorm(b[param::kDelayTime], b[param::kDelayClock], bpm);
        sp.delayModDepth = (static_cast<float>(b[param::kDelayDepth]) / 127.0f) * 0.035f;
        sp.delayModHz = tables.lookup(TableId::ChorusHz, static_cast<float>(b[param::kDelayRateOrDecay]));
        fx.delay.setTimeNorm(sp.baseDelayNorm);
        if (fxMode == 1)
        {
            fx.delay.setMode(MikroViusParamMapper::toDelayMode(b[param::kDelayShape]));
            fx.delay.setFactorLNorm(0.5f);
            fx.delay.setFactorRNorm(0.5f);
        }
        else
        {
            fx.delay.setMode((fxMode & 1) ? abd::dsp::DspStereoDelay::kPingPong
                                          : abd::dsp::DspStereoDelay::kCross);
            const int pat = (fxMode - 5) % 3;
            fx.delay.setFactorLNorm(pat == 2 ? 0.375f : 0.5f);
            fx.delay.setFactorRNorm(pat == 1 ? 0.25f : (pat == 2 ? 0.5f : 0.375f));
        }
        fx.delay.setOffsetNorm(0.5f);
        const float fb = std::clamp(static_cast<float>(b[param::kDelayFeedback]) / 127.0f * 0.92f, 0.0f, 0.92f);
        fx.delay.setFeedbackLNorm(fb);
        fx.delay.setFeedbackRNorm(fb);
        fx.delay.setHiCutNorm(static_cast<float>(b[param::kDelayColor]) / 127.0f);
        fx.delay.setLoCutNorm(0.05f);
    }
    if (sp.reverbOn)
    {
        const int room = b[param::kDelayDepth] & 3;
        fx.reverb.setSizeNorm(tuning::kRoomSizes[room]);
        fx.reverb.setDecayNorm(static_cast<float>(b[param::kDelayRateOrDecay]) / 127.0f);
        // Damping con la forma de Ostirus: el minimo cae en el byte de fabrica
        // (64) y el amortiguado sube hacia los dos extremos, mas por la derecha.
        // Asi la cola mas larga esta en medio del mando y la mas corta en el 127.
        const float colour = static_cast<float>(b[param::kDelayColor]);
        const float peak = static_cast<float>(tuning::kDampingPeakByte);
        float dampNorm = 0.0f;
        if (colour >= peak)
        {
            // Lado alto cubico: Ostirus sigue con la cola larga en el 96 (4.37 s)
            // y solo la acorta del todo en el 127. Con u*u el 96 ya perdia 0.4 s.
            const float u = (colour - peak) / (127.0f - peak);
            dampNorm = tuning::kDampingHigh * u * u * u;
        }
        else
        {
            const float u = (peak - colour) / peak;
            dampNorm = tuning::kDampingLow * u * u;
        }
        fx.reverb.setDampingNorm(dampNorm);
        fx.reverb.setMixNorm(1.0f);
    }

    sp.shimAmt = static_cast<float>(patch.shim[shimmer::kAmount]) / 127.0f;
    sp.shimLayers = (patch.shim[shimmer::kLayers] >= 1) ? 0.55f : 0.35f;
    sp.shimOn = sp.reverbOn && (sp.shimAmt > 0.01f);
    sp.shimModDepth = (static_cast<float>(patch.shim[shimmer::kModulation]) / 127.0f) * 0.02f;
    return sp;
}

void processDelayOrReverbShimmer(
    FxSpaceBundle& fx, float* chL, float* chR, int n,
    float invFs, const SpaceParams& sp) noexcept
{
    if (sp.delayOn)
    {
        if (sp.delayModDepth > 0.0f)
        {
            fx.delayModPhase += sp.delayModHz * (static_cast<float>(n) * invFs);
            if (fx.delayModPhase >= 1.0f)
                fx.delayModPhase -= std::floor(fx.delayModPhase);
            const float modTime = std::clamp(
                sp.baseDelayNorm + sp.delayModDepth * abd::dsp::sin(kFxTwoPi * fx.delayModPhase), 0.0f, 1.0f);
            fx.delay.setTimeNorm(modTime);
        }
        for (int i = 0; i < n; ++i)
        {
            fx.inL[static_cast<std::size_t>(i)] = chL[i] * sp.send;
            fx.inR[static_cast<std::size_t>(i)] = chR[i] * sp.send;
        }
        fx.delay.process(fx.inL.data(), fx.inR.data(), fx.wetL.data(), fx.wetR.data(), n);
        for (int i = 0; i < n; ++i)
        {
            chL[i] += fx.wetL[static_cast<std::size_t>(i)] * tuning::kDelayWetGain;
            chR[i] += fx.wetR[static_cast<std::size_t>(i)] * tuning::kDelayWetGain;
        }
    }
    else if (sp.reverbOn)
    {
        for (int i = 0; i < n; ++i)
        {
            float shimFeed = 0.0f;
            if (sp.shimOn)
            {
                constexpr float kGrainSamples = 1400.0f;
                const float pA = fx.shimPhaseA;
                const float pB = (pA >= 0.5f) ? (pA - 0.5f) : (pA + 0.5f);
                const float winA = 1.0f - std::fabs(2.0f * pA - 1.0f);
                const float winB = 1.0f - std::fabs(2.0f * pB - 1.0f);
                const float rdA = readFracRing(fx.shimBufL, fx.shimWrite, 32.0f + (1.0f - pA) * kGrainSamples);
                const float rdB = readFracRing(fx.shimBufL, fx.shimWrite, 32.0f + (1.0f - pB) * kGrainSamples);
                shimFeed = (rdA * winA + rdB * winB) * sp.shimAmt * sp.shimLayers;

                fx.shimPhaseA += (1.0f / kGrainSamples) * (1.0f + sp.shimModDepth * abd::dsp::sin(kFxTwoPi * fx.shimLfoPhase));
                if (fx.shimPhaseA >= 1.0f)
                    fx.shimPhaseA -= 1.0f;
            }
            fx.shimLfoPhase += 0.45f * invFs;
            if (fx.shimLfoPhase >= 1.0f)
                fx.shimLfoPhase -= 1.0f;

            // sp.send aplicado una sola vez en la entrada; la salida usa kReverbWetGain.
            fx.inL[static_cast<std::size_t>(i)] = chL[i] * sp.send + shimFeed;
            fx.inR[static_cast<std::size_t>(i)] = chR[i] * sp.send + shimFeed;
        }

        fx.reverb.process(fx.inL.data(), fx.inR.data(), fx.wetL.data(), fx.wetR.data(), n);
        const float wetGain = tuning::kReverbWetGain * sp.wetScale;
        for (int i = 0; i < n; ++i)
        {
            const float wL = fx.wetL[static_cast<std::size_t>(i)];
            const float wR = fx.wetR[static_cast<std::size_t>(i)];
            if (sp.shimOn)
            {
                fx.shimBufL[fx.shimWrite & kShimMask] = 0.5f * (wL + wR);
                ++fx.shimWrite;
            }
            chL[i] += wL * wetGain;
            chR[i] += wR * wetGain;
        }
    }
}

void processVirusPhaser(
    VirusPhaserState& st, float* chL, float* chR, int n,
    const std::array<std::uint8_t, kPatchSize>& b, float fs, float invFs,
    const MikroViusSharedTables& tables) noexcept
{
    if (b[param::kPhaserMix] == 0 || n <= 0)
        return;

    const int stages = std::clamp(static_cast<int>(b[param::kPhaserMode]), 0, kPhaserMaxModeIndex) + 1;
    const float mixByte = static_cast<float>(b[param::kPhaserMix]);
    float dry = 1.0f, wet = 0.0f;
    if (mixByte <= 64.0f)
    {
        const float t = mixByte / 64.0f;
        dry = 1.0f - 0.302f * t;
        wet = 0.698f * t;
    }
    else
    {
        const float t = (127.0f - mixByte) / 63.0f;
        wet = 1.0f - 0.302f * t;
        dry = 0.698f * t;
    }

    static constexpr float kLog2Q[5] = { 1.5510f, 0.4651f, -0.2863f, -0.9714f, -1.8009f };
    const float sx = static_cast<float>(b[param::kPhaserSpread]) * (1.0f / 32.0f);
    const int sj = (sx >= 3.0f) ? 3 : static_cast<int>(sx);
    const float sfr = std::min(sx - static_cast<float>(sj), 31.0f / 32.0f) * (sj == 3 ? (32.0f / 31.0f) : 1.0f);
    const float q = std::max(0.15f, abd::dsp::exp2(kLog2Q[sj] + sfr * (kLog2Q[sj + 1] - kLog2Q[sj])));

    const float hz = tables.lookup(TableId::ChorusHz, static_cast<float>(b[param::kPhaserRate]));
    st.lfoPhase += hz * (static_cast<float>(n) * invFs);
    if (st.lfoPhase >= 1.0f)
        st.lfoPhase -= std::floor(st.lfoPhase);

    const float fq = static_cast<float>(b[param::kPhaserFreq]);
    const float dp = static_cast<float>(b[param::kPhaserDepth]);
    // El recorrido de profundidad no puede caer a cero con Freq al maximo: sin
    // el, el desfase de LFO entre canales no mueve nada y el phaser queda mono.
    const float sweepSpan = std::max(127.3f - fq, 8.0f);
    const float fb = 0.94f * (static_cast<float>(b[param::kPhaserFeedback]) - 64.0f) / 64.0f;

    float* chans[2] = { chL, chR };
    for (int ch = 0; ch < 2; ++ch)
    {
        float ph = st.lfoPhase + (ch ? tuning::kPhaserPhaseOffset : 0.0f);
        ph -= std::floor(ph);
        const float sweepCh = fq + 1.0f + dp * (1.0f / 128.0f) * sweepSpan * std::fabs(1.0f - 2.0f * ph);
        const float fLim = tuning::kPhaserCeil * fs * 0.5f;
        const float modeCtr = tuning::kPhaserCenterFactor[std::clamp(
            static_cast<int>(b[param::kPhaserMode]), 0, kPhaserMaxModeIndex)];
        const float f = std::min(
            tuning::kPhaserBaseHz * abd::dsp::exp2((sweepCh - 64.0f) * (1.0f / tuning::kPhaserExp)) *
                modeCtr,
            fLim);
        // Cada etapa lleva su propia frecuencia: la calcula phaserStageFreqHz
        // (MikroViusFxInternal.h), que tiene la formula y su prueba. La etapa
        // central cae en f y entre dos consecutivas hay 2^(1/N), o sea 1/N de
        // octava, sin mover el centro del barrido.
        float kb0[kFxMaxStages];
        float kb1[kFxMaxStages];
        // stages ya esta limitado por el clamp de modos y kFxMaxStages sale de el.
        const int ns = stages;
        for (int k = 0; k < ns; ++k)
        {
            const float fk = std::min(phaserStageFreqHz(f, k, ns), fLim);
            const float wk = kFxTwoPi * fk * invFs;
            const float al = abd::dsp::sin(wk) / (2.0f * q);
            const float ia = 1.0f / (1.0f + al);
            kb0[k] = (1.0f - al) * ia;
            kb1[k] = -2.0f * abd::dsp::cos(wk) * ia;
        }

        float* buf = chans[ch];
        float* z = st.apZ[static_cast<std::size_t>(ch)].data();
        float fbv = st.fbState[static_cast<std::size_t>(ch)];
        for (int i = 0; i < n; ++i)
        {
            float y = buf[i] + fb * fbv;
            for (int k = 0; k < ns; ++k)
            {
                const int zi = k * 2;
                const float out = kb0[k] * y + z[zi];
                z[zi] = kb1[k] * y - kb1[k] * out + z[zi + 1];
                z[zi + 1] = y - kb0[k] * out;
                y = out;
            }
            fbv = y;
            buf[i] = dry * buf[i] + wet * y;
        }
        st.fbState[static_cast<std::size_t>(ch)] = fbv;
    }
}

} // namespace abd::mikrovius::detail
