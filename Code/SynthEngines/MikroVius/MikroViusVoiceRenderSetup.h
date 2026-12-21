#pragma once

#include "MikroViusVoiceInternal.h"

namespace abd::mikrovius::detail
{

// Todo lo que el bucle de render necesita, calculado una vez por bloque.
struct VoiceRenderParams
{
    double inc1 { 0.0 }, inc2 { 0.0 }, inc3 { 0.0 }, incSub { 0.0 };

    float sh1 { 0.0f }, sh2 { 0.0f };
    float pw1 { 0.0f }, pw2 { 0.0f };
    int w1 { 0 }, w2 { 0 };
    int mip1 { 0 }, mip2 { 0 }, mip3 { 0 };

    float g1 { 0.0f }, g2 { 0.0f }, oscDrive { 1.0f };
    float subG { 0.0f }, subTri { 0.0f }, noiseG { 0.0f }, ringG { 0.0f };

    float fmIdx { 0.0f };
    int fmMode { 0 }, o3Mode { 0 };
    bool syncOn { false }, o3On { false };
    float o3G { 0.0f };

    float ncol { 0.0f }, nAlpha { 0.0f };

    int m1 { 0 }, m2 { 0 }, route { 0 }, satType { 0 };
    // Balance de filtros (byte 48) ya resuelto por la ley medida: ganancia de
    // la salida del filtro 1, de la del filtro 2, y parte del mix que entra
    // directa al filtro 2 en los modos serie.
    float balA { 0.0f }, balB { 1.0f }, balC { 0.0f };
    float fbal { 0.0f };   // mando crudo 0..1 (solo lo usa el split)
    // Mando de la saturación: (volumen de oscilador - 64) / 63. El tipo 6
    // (shaper) cambia su periodo y su altura con este valor.
    float satDrive01 { 0.0f };
    float pg1 { 1.0f }, pg2 { 1.0f };
    int f1Tap { 0 };
    float f1TapGain { 1.0f }, f2TapGain { 1.0f };

    // Mezcla a seco del TPT cuando el corte pedido llega a su techo (0.49*Nyquist).
    // El rampa empieza en 8 kHz: sobre 10 kHz solo caben 2 pasos del mando y el
    // brillo saltaba 4 dB por paso.
    float dryLo { 8000.0f }, dryHi { 11760.0f };

    float stepGainL { 0.0f }, stepGainR { 0.0f };
    float curGL { 0.0f }, curGR { 0.0f };
    float targetGainL { 0.0f }, targetGainR { 0.0f };
};

[[nodiscard]] float evalMorphOsc(double phase, double inc, float shapeVal, float pw01,
                                 int waveId, int mipLevel,
                                 const MikroViusSharedTables& tables) noexcept;

[[nodiscard]] float runTptFilter(abd::dsp::FilterTpt& flt, float x, int virusMode) noexcept;

[[nodiscard]] float applySaturation(float x, int satType, float shaperK, float satDrive01, MikroViusVoice& v) noexcept;

// Aplica los suavizados, los modos de filtro y las ganancias del bloque, y
// devuelve los coeficientes que usa el bucle.
[[nodiscard]] VoiceRenderParams prepareVoiceRender(
    MikroViusVoice& v, const MikroViusPatch& patch, const ControlOffsets& ctrl,
    const MikroViusSharedTables& tables, const VoiceModResult& m,
    float fs, float invFs, float blockSec, int numSamples) noexcept;

void finalizeVoiceFilterAndGain(
    VoiceRenderParams& p, MikroViusVoice& v, int numSamples,
    const MikroViusPatch& patch, const ControlOffsets& ctrl,
    const MikroViusSharedTables& tables, const VoiceModResult& m,
    float r1Val, float r2Val, float mpePress, float punchAmt, float punchEnv, float uniPan) noexcept;

} // namespace abd::mikrovius::detail
