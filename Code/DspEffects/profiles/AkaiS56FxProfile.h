/*
  ==============================================================================

    AkaiS56FxProfile.h
    Los efectos del port S5000/S6000 como PERFIL DE DATOS, no como motores nuevos.

    UBICACION CANONICA: ABDShared/Code/DspEffects/profiles/AkaiS56FxProfile.h
    NAMESPACE: abd::dsp

    QUE ES. Tres tablas (reverb, modulacion, retardo) y tres `find` que buscan
    por id. Los ids son NUESTROS (0..N), no direcciones de la ROM. Los nombres
    son la especificacion funcional que aparece en el OS; los numeros son
    formulas nuestras con una tolerancia declarada del 10 %. El consumidor
    configura con ellos motores que YA existen:

        ZitaReverb  <- ReverbVariant
        BbdChorus / Flanger / Ms2000Phaser <- ModVariant
        StereoDelay / SpaceEcho            <- DelayVariant

    QUE NO ES. No contiene ningun byte, coeficiente, tabla ni punto medido de
    la ROM. El OS x86 analizado manda parametros a un DSP de FX externo (EB20):
    el bucle sample-a-sample no esta en ese binario. `kMeasuredHardware` es
    false a proposito. Si una variante no suena igual, se corrige aqui; no se
    crea un `McxRackEngineType` por nombre comercial.

    `sin medir` nunca se convierte en cero: un id desconocido devuelve nullptr
    para que el llamador decida, igual que en ReverbProfile.

  ==============================================================================
*/

#pragma once

#include <cstdint>

namespace abd::dsp
{

// Tipos y formulas fuera de la struct: MSVC no evalua funciones constexpr
// miembro en el inicializador de un miembro estatico de la clase incompleta.
namespace akai_s56_fx_detail
{
enum class ModFamily : std::uint8_t { Chorus = 0, Flange, Phase };

struct ReverbVariant
{
    int id;                 // id del perfil, 0..10
    const char* name;       // nombre funcional del OS
    float sizeNorm;         // ZitaReverb size [0..1]
    float decayNorm;        // ZitaReverb decay [0..1]
    float dampingNorm;      // ZitaReverb damping [0..1]
    float preDelayNorm;     // ZitaReverb pre-delay [0..1]
    float levelNorm;        // retorno nominal del bus
    float panNorm;          // -1..+1, reservado: el rack no expone pan por slot
};

struct ModVariant
{
    int id;                 // id del perfil, 0..16
    const char* name;
    ModFamily family;
    float rateNorm;         // velocidad LFO [0..1]
    float depthNorm;        // profundidad [0..1]
    float feedbackNorm;     // realimentacion [0..1]
    float baseDelayNorm;    // retardo base [0..1]
    float phaseNorm;        // fase estereo [0..1]
    int stages;             // etapas para Phase; 0 si no aplica
};

struct DelayVariant
{
    int id;                 // id del perfil, 0..2
    const char* name;
    int mode;               // 0 estereo, 1 ping-pong, 3 caracter cinta
    float timeNorm;
    float feedbackNorm;
    float hiCutNorm;
    float levelNorm;
    bool tape;              // true -> SpaceEcho, false -> StereoDelay
    int chainReverbUnit;    // -1 = sin cadena; 0..3 = encadenar REVERB n
};

constexpr float clamp01(float x) noexcept
{
    return x < 0.0f ? 0.0f : (x > 1.0f ? 1.0f : x);
}

constexpr float mix(float a, float b, float t) noexcept
{
    return a + (b - a) * t;
}

// Regla propia: mas tamano implica cola mas larga y menos amortiguamiento.
// Los nombres solo aportan los sesgos semanticos (bright, distant, rattle).
constexpr ReverbVariant makeReverb(int id, const char* name, int step,
                                   float decayBias, float dampBias,
                                   float preBias, float pan) noexcept
{
    const float t = static_cast<float>(step) / 10.0f;
    return { id, name,
             mix(0.14f, 0.88f, t),
             clamp01(mix(0.18f, 0.82f, t) + decayBias),
             clamp01(mix(0.66f, 0.30f, t) + dampBias),
             clamp01(mix(0.005f, 0.09f, t) + preBias),
             mix(0.34f, 0.48f, t),
             pan };
}

// Regla propia: rate depende de la familia; depth y feedback crecen con t.
// BUBBLE/WATER/REZO son sesgos de criterio, no valores de fabrica.
constexpr ModVariant makeMod(int id, const char* name, ModFamily family,
                             float t, float depthBias, float fbBias,
                             float phase, int stages) noexcept
{
    const float base = family == ModFamily::Chorus ? 0.16f
                     : family == ModFamily::Flange ? 0.22f : 0.10f;
    const float span = family == ModFamily::Chorus ? 0.46f
                     : family == ModFamily::Flange ? 0.34f : 0.38f;
    return { id, name, family,
             clamp01(mix(base, base + span, t)),
             clamp01(0.30f + 0.42f * t + depthBias),
             clamp01((family == ModFamily::Phase ? 0.18f : 0.06f) + 0.30f * t + fbBias),
             clamp01(0.10f + 0.28f * t),
             clamp01(phase), stages };
}
} // namespace akai_s56_fx_detail

struct AkaiS56FxProfile
{
    static constexpr bool kMeasuredHardware = false;
    static constexpr float kTolerance = 0.10f;

    using ModFamily = akai_s56_fx_detail::ModFamily;
    using ReverbVariant = akai_s56_fx_detail::ReverbVariant;
    using ModVariant = akai_s56_fx_detail::ModVariant;
    using DelayVariant = akai_s56_fx_detail::DelayVariant;

    static constexpr int kNumReverbVariants = 11;
    static constexpr int kNumModVariants = 17;
    static constexpr int kNumDelayVariants = 3;

    static constexpr ReverbVariant kReverbVariants[kNumReverbVariants] = {
        akai_s56_fx_detail::makeReverb(0,  "TIGHT ROOM",    0,  0.00f,  0.00f,  0.000f, -0.20f),
        akai_s56_fx_detail::makeReverb(1,  "SMALL ROOM",    1,  0.02f,  0.02f,  0.000f, -0.12f),
        akai_s56_fx_detail::makeReverb(2,  "LIVE ROOM",     2,  0.04f,  0.00f,  0.005f,  0.00f),
        akai_s56_fx_detail::makeReverb(3,  "LARGE ROOM",    3,  0.06f, -0.02f,  0.010f,  0.10f),
        akai_s56_fx_detail::makeReverb(4,  "SMALL HALL",    4,  0.08f, -0.04f,  0.015f, -0.10f),
        akai_s56_fx_detail::makeReverb(5,  "LARGE HALL",    5,  0.10f, -0.06f,  0.020f,  0.15f),
        akai_s56_fx_detail::makeReverb(6,  "BRIGHT HALL",   6,  0.06f, -0.16f,  0.020f, -0.05f),
        akai_s56_fx_detail::makeReverb(7,  "DISTANT HALL",  7,  0.08f, -0.04f,  0.070f,  0.20f),
        akai_s56_fx_detail::makeReverb(8,  "LONG HALL",     8,  0.16f, -0.02f,  0.030f,  0.05f),
        akai_s56_fx_detail::makeReverb(9,  "RATTLE HALL",   9,  0.04f, -0.14f,  0.010f, -0.15f),
        akai_s56_fx_detail::makeReverb(10, "SPACE HALL",   10,  0.12f, -0.10f,  0.040f,  0.00f),
    };

    static constexpr ModVariant kModVariants[kNumModVariants] = {
        akai_s56_fx_detail::makeMod(0,  "CHORUS 1",       ModFamily::Chorus, 0.35f,  0.00f,  0.00f, 0.00f, 0),
        akai_s56_fx_detail::makeMod(1,  "FAST CHORUS",    ModFamily::Chorus, 1.00f,  0.00f,  0.00f, 0.00f, 0),
        akai_s56_fx_detail::makeMod(2,  "SUBTLE CHORUS",  ModFamily::Chorus, 0.15f, -0.18f,  0.00f, 0.25f, 0),
        akai_s56_fx_detail::makeMod(3,  "BUBBLE CHORUS",  ModFamily::Chorus, 0.45f,  0.10f,  0.26f, 0.50f, 0),
        akai_s56_fx_detail::makeMod(4,  "CHORUS WHIRL",   ModFamily::Chorus, 0.70f,  0.14f,  0.34f, 0.75f, 0),
        akai_s56_fx_detail::makeMod(5,  "PHASEY CHORUS",  ModFamily::Chorus, 0.55f,  0.06f,  0.42f, 1.00f, 0),
        akai_s56_fx_detail::makeMod(6,  "CLASSIC FLANGE", ModFamily::Flange, 0.50f,  0.00f,  0.00f, 0.00f, 0),
        akai_s56_fx_detail::makeMod(7,  "MILD FLANGE",    ModFamily::Flange, 0.25f, -0.15f,  0.00f, 0.00f, 0),
        akai_s56_fx_detail::makeMod(8,  "DEEP FLANGE",    ModFamily::Flange, 0.85f,  0.12f,  0.10f, 0.00f, 0),
        akai_s56_fx_detail::makeMod(9,  "WATER FLANGE",   ModFamily::Flange, 0.65f,  0.08f,  0.30f, 0.50f, 0),
        akai_s56_fx_detail::makeMod(10, "CLASSIC PHASE",  ModFamily::Phase,  0.45f,  0.00f,  0.00f, 0.00f, 4),
        akai_s56_fx_detail::makeMod(11, "DEEP PHASE",     ModFamily::Phase,  0.85f,  0.12f,  0.00f, 0.00f, 4),
        akai_s56_fx_detail::makeMod(12, "BUBBLE PHASE",   ModFamily::Phase,  0.35f,  0.06f,  0.28f, 0.50f, 4),
        akai_s56_fx_detail::makeMod(13, "REZO PHASE",     ModFamily::Phase,  0.60f,  0.04f,  0.40f, 0.75f, 4),
        akai_s56_fx_detail::makeMod(14, "PHASER 1",       ModFamily::Phase,  0.30f,  0.00f,  0.00f, 0.00f, 4),
        akai_s56_fx_detail::makeMod(15, "PHASER 2",       ModFamily::Phase,  0.70f,  0.04f,  0.06f, 0.25f, 4),
        akai_s56_fx_detail::makeMod(16, "BI-PHASE",       ModFamily::Phase,  0.55f,  0.10f,  0.14f, 1.00f, 6),
    };

    static constexpr DelayVariant kDelayVariants[kNumDelayVariants] = {
        { 0, "TAPE ECHO",      3, 0.38f, 0.55f, 0.42f, 0.40f, true,  -1 },
        { 1, "MOD/ECHO",       1, 0.30f, 0.48f, 0.70f, 0.42f, false, -1 },
        { 2, "MOD/ECHO + REV", 1, 0.34f, 0.52f, 0.66f, 0.44f, false,  1 },
    };

    [[nodiscard]] static constexpr const ReverbVariant* findReverb(int id) noexcept
    {
        return (id >= 0 && id < kNumReverbVariants) ? &kReverbVariants[id] : nullptr;
    }

    [[nodiscard]] static constexpr const ModVariant* findMod(int id) noexcept
    {
        return (id >= 0 && id < kNumModVariants) ? &kModVariants[id] : nullptr;
    }

    [[nodiscard]] static constexpr const DelayVariant* findDelay(int id) noexcept
    {
        return (id >= 0 && id < kNumDelayVariants) ? &kDelayVariants[id] : nullptr;
    }
};

} // namespace abd::dsp
