#include "MikroViusFxInternal.h"
#include "MikroViusTuning.h"
#include "DspCore/DspMath.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius::detail
{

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
            tuning::kPhaserBaseHz * abd::dsp::exp2((sweepCh - 64.0f) * (1.0f / tuning::kPhaserExp)) * modeCtr,
            fLim);
        float kb0[kFxMaxStages];
        float kb1[kFxMaxStages];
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
