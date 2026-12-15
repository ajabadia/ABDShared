#include "MikroViusTables.h"

#include <algorithm>
#include <cmath>

namespace abd::mikrovius
{

namespace
{

struct Point { float x; float y; };

float interpPoints(const Point* pts, int n, float x, bool logY) noexcept
{
    if (x <= pts[0].x) return pts[0].y;
    if (x >= pts[n - 1].x) return pts[n - 1].y;
    int i = 1;
    while (i < n - 1 && x > pts[i].x) ++i;
    const float denom = pts[i].x - pts[i - 1].x;
    const float f = (denom > 1e-9f) ? (x - pts[i - 1].x) / denom : 0.0f;
    if (logY && pts[i - 1].y > 0.0f && pts[i].y > 0.0f)
    {
        const float l0 = abd::dsp::log2(pts[i - 1].y);
        const float l1 = abd::dsp::log2(pts[i].y);
        return abd::dsp::exp2(l0 + f * (l1 - l0));
    }
    return pts[i - 1].y + f * (pts[i].y - pts[i - 1].y);
}

template <int N>
float interpPoints(const Point (&pts)[N], float x, bool logY) noexcept
{
    return interpPoints(pts, N, x, logY);
}

constexpr float kLfoRateHz[128] = {
    0.00357971f, 0.00718137f, 0.010783f, 0.0152577f, 0.0206492f, 0.0260407f, 0.0314539f, 0.0359287f,
    0.0404252f, 0.0440268f, 0.0485234f, 0.0521031f, 0.0565997f, 0.0610962f, 0.0655927f, 0.0709842f,
    0.0763757f, 0.0817671f, 0.0871587f, 0.0943618f, 0.101543f, 0.108725f, 0.116823f, 0.126711f,
    0.136599f, 0.146487f, 0.15727f, 0.169842f, 0.182415f, 0.195905f, 0.207582f, 0.220177f,
    0.231855f, 0.244428f, 0.258812f, 0.274091f, 0.28937f, 0.304651f, 0.32351f, 0.341495f,
    0.360355f, 0.380131f, 0.402614f, 0.425074f, 0.448428f, 0.470911f, 0.494267f, 0.51673f,
    0.540105f, 0.566167f, 0.593124f, 0.620083f, 0.647935f, 0.679384f, 0.711757f, 0.744106f,
    0.777348f, 0.816f, 0.854639f, 0.893282f, 0.93461f, 0.980443f, 1.02629f, 1.07212f,
    1.12243f, 1.17726f, 1.23207f, 1.286f, 1.34801f, 1.41361f, 1.47832f, 1.54304f,
    1.61942f, 1.69666f, 1.77399f, 1.85399f, 1.94565f, 2.03726f, 2.12891f, 2.22694f,
    2.33567f, 2.44526f, 2.55408f, 2.67541f, 2.80484f, 2.93519f, 3.06453f, 3.21387f,
    3.36851f, 3.52323f, 3.67779f, 3.90048f, 4.12451f, 4.34954f, 4.58299f, 4.86034f,
    5.13619f, 5.41214f, 5.71309f, 6.05306f, 6.39359f, 6.73334f, 7.12064f, 7.53934f,
    7.9582f, 8.37697f, 8.87393f, 9.38889f, 9.9048f, 10.4288f, 11.5665f, 12.7033f,
    13.8401f, 15.0821f, 16.6898f, 18.2986f, 19.9061f, 21.8006f, 24.0745f, 26.3493f,
    28.6235f, 34.3956f, 42.1603f, 49.9251f, 57.6896f, 72.0113f, 87.5397f, 91.553f
};

constexpr Point kSlopeDn[] = { {0, 2000}, {8, 169.9f}, {16, 46.4f}, {24, 19.23f}, {32, 8.8f}, {40, 4.06f}, {48, 1.66f}, {56, 0.51f} };
constexpr Point kSlopeUp[] = { {72, 0.0314f}, {80, 0.0948f}, {88, 0.2324f}, {96, 0.5051f}, {104, 1.109f}, {112, 2.664f}, {120, 40}, {127, 100} };
constexpr Point kAtkT90[] = {
    {0, 0.f}, {8, 0.45f}, {16, 0.85f}, {32, 5.0f}, {40, 9.8f}, {48, 19.6f}, {56, 39.3f}, {64, 78.6f},
    {72, 157}, {80, 314}, {88, 629}, {96, 1258}, {104, 2515}, {112, 3200}, {120, 11000}, {127, 14000}
};
constexpr Point kT60[] = {
    {0, 0.00884f}, {8, 0.037f}, {16, 0.150f}, {24, 0.301f}, {32, 0.524f}, {40, 0.795f},
    {48, 1.20f}, {56, 1.70f}, {64, 2.41f}, {72, 3.41f}, {80, 4.82f}, {88, 6.82f}, {96, 9.64f}, {104, 14.58f},
    {112, 22.08f}, {114, 25.4f}, {116, 29.4f}, {118, 33.7f}, {120, 38.9f}, {122, 44.5f}, {124, 51.3f},
    {126, 58.6f}, {127, 63.0f}
};
constexpr Point kSusDb[] = {
    {8, -29.7f}, {16, -23.4f}, {24, -19.6f}, {32, -16.9f}, {40, -14.6f}, {48, -12.4f},
    {56, -10.9f}, {64, -9.6f}, {72, -8.3f}, {80, -7.1f}, {88, -5.9f}, {96, -4.7f},
    {104, -3.5f}, {112, -2.3f}, {120, -1.1f}, {127, 0.f}
};
constexpr Point kChorusHz[] = {
    {0, 0.00213f}, {8, 0.01965f}, {16, 0.03711f}, {24, 0.06636f}, {32, 0.11263f}, {40, 0.17506f},
    {48, 0.26237f}, {56, 0.37762f}, {64, 0.54526f}, {72, 0.78668f}, {80, 1.1346f}, {88, 1.6362f},
    {96, 2.4945f}, {104, 3.8653f}, {112, 6.7226f}, {120, 13.904f}, {124, 28.029f}, {127, 50.052f}
};
constexpr Point kLfoCents[] = {
    {0, 0}, {4, 4.8f}, {8, 9.5f}, {12, 20.6f}, {16, 31.4f}, {20, 56}, {24, 81}, {28, 141},
    {32, 200}, {40, 400}, {48, 800}, {56, 1600}, {64, 3200}
};
constexpr Point kL3Cents[] = { {0, 0}, {32, 8}, {64, 50}, {96, 200}, {127, 800} };
constexpr Point kFadeD[] = { {0, 0}, {64, 0.f}, {96, 0.3f}, {127, 2.0f} };
constexpr Point kFadeR[] = { {0, 0}, {32, 0.1f}, {64, 0.5f}, {96, 1.3f}, {127, 75.f} };
constexpr Point kPortaTau[] = {
    {0, 0}, {10, 0}, {12, 0.0025f}, {16, 0.0070f}, {24, 0.0125f}, {32, 0.0278f}, {48, 0.0420f},
    {64, 0.0658f}, {80, 0.0957f}, {90, 0.1362f}, {100, 0.2095f}, {110, 0.3210f}, {120, 0.4760f}, {127, 0.6660f}
};
// Detune de unison por voz, en cents. El byte 0 NO llega a cero en las
// referencias: con dos voces separan 2.4 cents en Osirus (medido) y 5.5 en
// Ostirus. El reparto es +-det (ver MikroViusVoiceRenderSetup), asi que 1.2 cents
// por voz dan los 2.4 entre las dos voces de Osirus y el stack bate a detune 0
// como la referencia. Con 0 las dos voces salian identicas y N=2 medía lo mismo
// que N=1. Solo cambia el punto del byte 0; los demas son los medidos.
constexpr Point kUniDet[] = {
    {0, 1.2f}, {16, 0.2f}, {24, 0.98f}, {32, 1.4f}, {40, 2.36f}, {48, 3.16f}, {56, 3.95f},
    {64, 4.77f}, {72, 5.55f}, {80, 6.33f}, {88, 8.34f}, {96, 10.31f}, {104, 13.1f}, {112, 15.87f},
    {120, 20.63f}, {127, 24.7f}
};
constexpr Point kDet2[] = { {0, 0.07f}, {16, 1.03f}, {32, 3.97f}, {48, 7.89f}, {64, 11.80f}, {80, 15.71f}, {96, 25.39f}, {112, 38.91f}, {127, 60.37f} };
constexpr Point kDet3[] = { {0, 0.494f}, {8, 1.006f}, {16, 1.481f}, {32, 4.442f}, {48, 8.355f}, {64, 12.297f}, {80, 16.268f}, {96, 25.796f}, {112, 38.971f}, {127, 60.312f} };
constexpr Point kFenvG[] = {
    {0, 0}, {8, 4.3f}, {16, 7.8f}, {24, 12.2f}, {32, 16.0f}, {40, 24.2f}, {48, 31.6f},
    {56, 39.7f}, {64, 47.6f}, {72, 57.7f}, {80, 67.3f}, {88, 77.3f}, {96, 87.6f},
    {104, 98.2f}, {112, 107.8f}, {120, 118}, {127, 126.8f}
};
constexpr Point kShapeA[] = { {0, 0}, {4, 0.027771f}, {8, 0.0573f}, {16, 0.125f}, {24, 0.204f}, {32, 0.301f}, {40, 0.419f}, {48, 0.568f}, {56, 0.759f}, {64, 1.f} };
constexpr Point kShapeB[] = { {64, 1.f}, {72, 0.81f}, {80, 0.65f}, {88, 0.51f}, {96, 0.39f}, {104, 0.27f}, {112, 0.17f}, {120, 0.076285f}, {124, 0.032048f}, {127, 0.f} };
constexpr Point kShapeRms[] = { {0, -20.4f}, {16, -21.7f}, {32, -23.1f}, {48, -24.6f}, {64, -25.7f}, {80, -25.3f}, {96, -24.8f}, {112, -24.1f}, {127, -23.4f} };
constexpr Point kResoQ[] = { {0, 0.703f}, {16, 0.904f}, {32, 1.573f}, {48, 2.84f}, {64, 5.071f}, {80, 9.08f}, {96, 16.08f}, {104, 27.7f}, {108, 43.3f}, {112, 101.f}, {116, 119.f}, {120, 145.f}, {124, 182.f}, {127, 233.f} };
constexpr Point kResoPb[] = { {0, 0.f}, {16, -1.2f}, {32, -1.1f}, {48, -2.5f}, {64, -4.1f}, {80, -5.7f}, {96, -7.8f}, {104, -8.5f}, {112, -9.2f}, {127, -11.8f} };
constexpr Point kOscVolDb[] = { {16, -16.9f}, {32, -9.5f}, {48, -4.7f}, {64, 0.f} };
constexpr Point kVelAmp[] = { {0, -96}, {1, -95.7f}, {8, -36.0f}, {16, -29.0f}, {24, -24.5f}, {32, -21.3f}, {48, -15.5f}, {64, -12.2f}, {80, -9.2f}, {96, -6.1f}, {112, -3.0f}, {127, 0} };
constexpr Point kPanLfo[] = { {0, 0}, {8, 2}, {16, 4}, {32, 16}, {48, 32}, {63, 64}, {64, 64} };
constexpr Point kFmI[] = { {0, 0}, {16, 0.5f}, {32, 1.05f}, {64, 2.5f}, {96, 4.0f}, {127, 5.5f} };
constexpr Point kCutoffHz[] = {
    {0, 24.75f}, {8, 38.57f}, {16, 59.64f}, {24, 92.16f}, {32, 142.2f}, {40, 219.25f},
    {48, 337.35f}, {56, 518.02f}, {64, 793.71f}, {72, 1230.41f}, {80, 1905.07f}, {88, 2953.07f},
    {96, 4545.97f}, {104, 6998.23f}, {112, 10739.95f}, {120, 16409.36f}, {124, 20262.f}, {127, 21807.f}
};

float atkNode(int v) noexcept
{
    return (v <= 24)
        ? 128.0f * abd::dsp::exp2(static_cast<float>(v - 24) * 0.25f)
        : 128.0f * abd::dsp::exp2(static_cast<float>(v - 24) * 0.125f);
}

} // namespace

const MikroViusSharedTables& MikroViusSharedTables::instance() noexcept
{
    static const MikroViusSharedTables kInstance;
    return kInstance;
}

MikroViusSharedTables::MikroViusSharedTables() noexcept
{
    constexpr float kLfoTb = 1.0f / 1.0293f;
    for (int v = 0; v < 128; ++v)
    {
        const float x = static_cast<float>(v);
        if (v == 0)
        {
            tables[static_cast<int>(TableId::Attack)][v] = 0.0f;
        }
        else if (v <= 120)
        {
            const int k = v / 4;
            const float l0 = atkNode(4 * k);
            const float l1 = atkNode(4 * k + 4);
            const float f = (x - 4.0f * static_cast<float>(k)) * 0.25f;
            tables[static_cast<int>(TableId::Attack)][v] =
                1.0f / (1.0f / l0 + f * (1.0f / l1 - 1.0f / l0)) * (1.0f / 46875.0f);
        }
        else
        {
            tables[static_cast<int>(TableId::Attack)][v] = interpPoints(kAtkT90, x, true) * (0.001f / 0.9f);
        }
        // Con nota larga el ataque queda largo en el ultimo tramo del mando.
        // Recorte medido contra Osirus/Ostirus: 1.4% en 80, 3.8% en 96, 5.4% en 127.
        if (v >= 72)
        {
            static constexpr float kCx[4] = { 72.0f, 80.0f, 96.0f, 127.0f };
            static constexpr float kCv[4] = { 0.0f, 0.014f, 0.038f, 0.054f };
            float c = kCv[3];
            for (int i = 0; i < 3; ++i)
                if (x <= kCx[i + 1])
                {
                    c = kCv[i] + (kCv[i + 1] - kCv[i]) * (x - kCx[i]) / (kCx[i + 1] - kCx[i]);
                    break;
                }
            tables[static_cast<int>(TableId::Attack)][v] *= 1.0f - c;
        }

        tables[static_cast<int>(TableId::T60)][v] = interpPoints(kT60, x, true);
        tables[static_cast<int>(TableId::Sustain)][v] =
            (v == 0) ? 0.0f : (v < 8) ? dbToLin(-29.7f) * x / 8.0f : dbToLin(interpPoints(kSusDb, x, false));

        tables[static_cast<int>(TableId::Slope)][v] = (v < 64)
            ? ((v >= 56) ? -0.51f * (64.0f - x) / 8.0f : -interpPoints(kSlopeDn, x, true))
            : ((v <= 72) ? 0.0314f * (x - 64.0f) / 8.0f : interpPoints(kSlopeUp, x, true));

        tables[static_cast<int>(TableId::LfoHz)][v] = kLfoRateHz[v] * (v < 127 ? kLfoTb : 1.0f);
        tables[static_cast<int>(TableId::ChorusHz)][v] = interpPoints(kChorusHz, x, true);
        tables[static_cast<int>(TableId::LfoCents)][v] = interpPoints(kLfoCents, x, x > 32.0f);
        tables[static_cast<int>(TableId::L3Cents)][v] = interpPoints(kL3Cents, x, x > 32.0f);
        tables[static_cast<int>(TableId::FadeDelay)][v] = interpPoints(kFadeD, x, false);
        tables[static_cast<int>(TableId::FadeRamp)][v] = interpPoints(kFadeR, x, x > 32.0f);
        tables[static_cast<int>(TableId::PortaTau)][v] = interpPoints(kPortaTau, x, x > 16.0f);
        tables[static_cast<int>(TableId::UniDetune)][v] = interpPoints(kUniDet, x, false);
        tables[static_cast<int>(TableId::Detune2)][v] = interpPoints(kDet2, x, false);
        tables[static_cast<int>(TableId::Detune3)][v] = interpPoints(kDet3, x, false);
        tables[static_cast<int>(TableId::FenvGain)][v] = interpPoints(kFenvG, x, false);

        const float a = interpPoints(kShapeA, x, false);
        const float b = interpPoints(kShapeB, x, false);
        const float c = (1.0f - b) / std::max(1e-6f, 1.0f + b);
        tables[static_cast<int>(TableId::ShapeA)][v] = a;
        tables[static_cast<int>(TableId::ShapeC)][v] = (v <= 64) ? 0.0f : c;
        // Normalize by the true RMS of the morph waveform so the kShapeRms loudness law
        // holds over the whole Shape range (sine -> saw -> pulse).
        float acc = 0.0f;
        for (int s = 0; s < 128; ++s)
        {
            const float p = (static_cast<float>(s) + 0.5f) * (1.0f / 128.0f);
            const float sawP = 2.0f * p - 1.0f;
            float y = 0.0f;
            if (v <= 64)
            {
                y = (1.0f - a) * abd::dsp::sin(6.283185307179586f * p) + a * sawP;
            }
            else
            {
                const float p2 = (p >= 0.5f) ? (p - 0.5f) : (p + 0.5f);
                y = (sawP - c * (2.0f * p2 - 1.0f)) * 0.55f;
            }
            acc += y * y;
        }
        const float morphRms = std::sqrt(std::max(acc * (1.0f / 128.0f), 1e-9f));
        tables[static_cast<int>(TableId::ShapeGain)][v] =
            dbToLin(interpPoints(kShapeRms, x, false)) / morphRms;

        tables[static_cast<int>(TableId::ResoK)][v] = 1.0f / interpPoints(kResoQ, x, true);
        tables[static_cast<int>(TableId::ResoPassGain)][v] = dbToLin(interpPoints(kResoPb, x, false));
        tables[static_cast<int>(TableId::OscVol)][v] =
            (v == 0) ? 0.0f : (v < 16) ? dbToLin(-16.9f) * x / 16.0f : dbToLin(interpPoints(kOscVolDb, x, false));
        tables[static_cast<int>(TableId::VelAmpDb)][v] = interpPoints(kVelAmp, x, false);
        tables[static_cast<int>(TableId::PanLfo)][v] = interpPoints(kPanLfo, std::min(x, 64.0f), false);
        tables[static_cast<int>(TableId::FmIndex)][v] = interpPoints(kFmI, x, false);
    }

    for (int v = 0; v < 257; ++v)
    {
        const float c = static_cast<float>(v - 64);
        cmapLog2Hz[static_cast<std::size_t>(v)] = (c < 0.0f)
            ? abd::dsp::log2(24.75f) + c / 12.9f
            : (c > 127.0f)
                ? abd::dsp::log2(21807.0f) + (c - 127.0f) / 12.9f
                : abd::dsp::log2(interpPoints(kCutoffHz, c, true));
    }

    buildSpectralWavetables();
}

float MikroViusSharedTables::lookup(TableId id, float val) const noexcept
{
    const auto& t = tables[static_cast<std::size_t>(id)];
    if (val <= 0.0f) return t[0];
    if (val >= 127.0f) return t[127];
    const int i = static_cast<int>(val);
    const float f = val - static_cast<float>(i);
    return t[static_cast<std::size_t>(i)] + f * (t[static_cast<std::size_t>(i + 1)] - t[static_cast<std::size_t>(i)]);
}

float MikroViusSharedTables::cutoffLog2Hz(float step) const noexcept
{
    const float idx = std::clamp(step + 64.0f, 0.0f, 255.999f);
    const int i = static_cast<int>(idx);
    const float f = idx - static_cast<float>(i);
    return cmapLog2Hz[static_cast<std::size_t>(i)]
        + f * (cmapLog2Hz[static_cast<std::size_t>(i + 1)] - cmapLog2Hz[static_cast<std::size_t>(i)]);
}

float MikroViusSharedTables::cutoffHz(float step) const noexcept
{
    return abd::dsp::exp2(cutoffLog2Hz(step));
}

} // namespace abd::mikrovius
