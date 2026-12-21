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

// Ganancia del seco con el reverb o el delay: 1.0 hasta el nodo del 96 y desde
// ahi 1 - t, o sea seco nulo en el 127. La curva sale medida en las dos
// referencias, que la llevan igual en las dos etapas (ver kFxDryZeroByte).
inline float fxDryGain(std::uint8_t sendByte) noexcept
{
    const float knee = tuning::kFxSendNodes[3];
    const float t = (static_cast<float>(sendByte) - knee) /
                    (tuning::kFxDryZeroByte - knee);
    return (t > 0.0f) ? std::max(0.0f, 1.0f - t) : 1.0f;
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
    // Reverb y delay comparten la ley de Send (medida en MikroViusTuning.h): las
    // dos referencias llegan al tope en el byte 96. El nivel de cada uno se ajusta
    // aparte, con su ganancia wet.
    sp.send = sp.reverbOn ? tuning::fxSendGain(sendByte) : 0.0f;
    sp.delaySend = sp.delayOn ? tuning::fxSendGain(sendByte) : 0.0f;
    // El Send baja el seco con reverb y con delay, con una sola curva que acaba
    // en silencio en el 127 (ver kFxDryZeroByte).
    sp.dryGain = (sp.reverbOn || sp.delayOn) ? fxDryGain(sendByte) : 1.0f;
    // Los tres modos de reverb comparten la ley del modo 2: medido con el wet
    // aislado, en Osirus el modo 3 suena exactamente al nivel del modo 2 y el 4
    // esta 4.3 dB por debajo, tambien con el mismo byte de Decay. El modo 4 anade
    // su factor fijo.
    {
        const float over = static_cast<float>(b[param::kDelayRateOrDecay]) - tuning::kMode2WetKneeByte;
        sp.wetScale = tuning::kMode2WetTrim *
                      ((over > 0.0f)
                           ? std::pow(10.0f, tuning::kMode2WetDbPerByte * over / 20.0f)
                           : 1.0f);
        if (fxMode == 4)
        {
            // Modo 4: pendiente propia con el Decay, a medias entre las dos
            // referencias (ver kMode4WetDecayDb).
            const float decByte = static_cast<float>(b[param::kDelayRateOrDecay]);
            const float trimDb = tuning::kMode4WetDecayDb +
                tuning::kMode4WetDecayDbPerByte * (decByte - tuning::kMode4WetDecayRefByte);
            sp.wetScale *= tuning::kMode4Wet * std::pow(10.0f, trimDb / 20.0f);
        }
    }

    if (sp.delayOn)
    {
        sp.baseDelayNorm = MikroViusParamMapper::toDelayTimeNorm(b[param::kDelayTime], b[param::kDelayClock], bpm);
        sp.delayModDepth = (static_cast<float>(b[param::kDelayDepth]) / 127.0f) * 0.035f;
        sp.delayModHz = tables.lookup(TableId::ChorusHz, static_cast<float>(b[param::kDelayRateOrDecay]));
        fx.delay.setTimeNorm(sp.baseDelayNorm);
        if (fxMode == 1)
        {
            const std::uint8_t shape = b[param::kDelayShape];
            fx.delay.setMode(MikroViusParamMapper::toDelayMode(shape));
            fx.delay.setFactorLNorm(shape == 1 ? 0.375f : 0.5f);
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
        // Las referencias recortan el byte 117 a la ultima sala (117 = 5 suena
        // como la sala 3); con la mascara & 3 caia en la sala 1 y no coincidia.
        const int room = std::clamp(static_cast<int>(b[param::kDelayDepth]), 0, 3);
        fx.reverb.setSizeNorm(tuning::kRoomSizes[room]);
        fx.reverb.setDecayNorm(static_cast<float>(b[param::kDelayRateOrDecay]) / 127.0f);
        // Damping: el minimo cae en el byte de fabrica (64) y la forma depende
        // del Decay y del lazo; con el lazo apagado no anade perdida (ver
        // dampingMixNorm y dampingExtraT60Sec en MikroViusTuning.h). El peso del
        // amortiguado lo pone kDampMixTop en el bucle.
        const int dampingLoopByte = (fxMode >= 3) ? b[param::kDelayFeedback] : 0;
        fx.reverb.setDampingNorm(tuning::dampingMixNorm(b[param::kDelayColor], b[param::kDelayRateOrDecay], dampingLoopByte));
        fx.reverb.setDampingExtraT60(tuning::dampingExtraT60Sec(b[param::kDelayColor], b[param::kDelayRateOrDecay], dampingLoopByte, room));
        fx.reverb.setMixNorm(1.0f);
        // Lazo de Rev+Fb1 (modo 3) y Rev+Fb2 (modo 4): el byte 115 manda sobre la
        // cola. Por debajo del umbral del 96 la ganancia vale 1 y no cambia nada;
        // por encima gana y la sostiene hasta los ~95 s del 127, como las dos
        // referencias. Con el byte 115 en 0 no hay lazo, igual que en la
        // referencia. El modo 3 y el 4 la llevan igual: la diferencia entre ellos
        // es cuando suena la primera cola, no cuanto dura.
        const float fbByte = static_cast<float>(b[param::kDelayFeedback]);
        float loopNorm = 0.0f;
        if (fxMode >= 3)
            loopNorm = fbByte / 127.0f;
        fx.reverb.setLoopNorm(loopNorm, room);
        // Con el lazo casi cerrado la red acumula energia y el wet sube. Las
        // referencias no lo hacen, asi que se recorta con la tabla del tramo alto
        // (ver kReverbLoopWetBytes).
        if (fxMode >= 3 && fbByte >= tuning::kReverbLoopNodeByte)
        {
            // El modo 4 tiene su propia tabla (ver kReverbLoopWetMode4Dbs).
            const float trim = (fxMode == 4) ? tuning::reverbLoopWetDbMode4(fbByte)
                                             : tuning::reverbLoopWetDb(fbByte);
            if (trim != 0.0f)
                sp.wetScale *= std::pow(10.0f, trim / 20.0f);
        }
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
            fx.inL[static_cast<std::size_t>(i)] = chL[i] * sp.delaySend;
            fx.inR[static_cast<std::size_t>(i)] = chR[i] * sp.delaySend;
        }
        fx.delay.process(fx.inL.data(), fx.inR.data(), fx.wetL.data(), fx.wetR.data(), n);
        const float dryGain = sp.dryGain;
        for (int i = 0; i < n; ++i)
        {
            chL[i] = chL[i] * dryGain + fx.wetL[static_cast<std::size_t>(i)] * tuning::kDelayWetGain;
            chR[i] = chR[i] * dryGain + fx.wetR[static_cast<std::size_t>(i)] * tuning::kDelayWetGain;
        }
    }
    else if (sp.reverbOn)
    {
        // Paso bajo del lazo de shimmer (~3.5 kHz): quita el brillo que realimenta
        // el grano y deja el lazo estable.
        const float shimFbA = 1.0f - std::exp(-kFxTwoPi * 3500.0f * invFs);
        // Banda del lazo (150 Hz a 3.5 kHz): fuera de ella el lazo no gana.
        const float shimFbHpA = 1.0f - std::exp(-kFxTwoPi * 150.0f * invFs);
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
                // El lazo shimmer -> reverb -> shimmer puede pasar de 1 con
                // HyperSaw y shimmer 77 y el render peta. Se filtra y se acota:
                // el tanh limita la energia que vuelve y, con pendiente 0.6 en
                // la zona pequena (1.2 * 0.5), el lazo se contrae siempre en
                // vez de quedarse oscilando bajo para siempre.
                fx.shimFbLp += shimFbA * (shimFeed - fx.shimFbLp);
                fx.shimFbLp += shimFbA * (shimFeed - fx.shimFbLp);
                fx.shimFbHp += shimFbHpA * (fx.shimFbLp - fx.shimFbHp);
                shimFeed = std::tanh((fx.shimFbLp - fx.shimFbHp) * 1.2f) * 0.5f;
                if (!std::isfinite(shimFeed)) { shimFeed = 0.0f; fx.shimFbLp = 0.0f; fx.shimFbHp = 0.0f; }
                if (!std::isfinite(shimFeed)) { shimFeed = 0.0f; fx.shimFbLp = 0.0f; }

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
        const float dryGain = sp.dryGain;
        for (int i = 0; i < n; ++i)
        {
            const float wL = fx.wetL[static_cast<std::size_t>(i)];
            const float wR = fx.wetR[static_cast<std::size_t>(i)];
            if (sp.shimOn)
            {
                fx.shimBufL[fx.shimWrite & kShimMask] = 0.5f * (wL + wR);
                ++fx.shimWrite;
            }
            chL[i] = chL[i] * dryGain + wL * wetGain;
            chR[i] = chR[i] * dryGain + wR * wetGain;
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
        const float sweepCh = fq + 1.0f + (ch ? 0.8f : 0.0f) + dp * (1.0f / 128.0f) * sweepSpan * std::fabs(1.0f - 2.0f * ph);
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
