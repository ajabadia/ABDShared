#pragma once

// Politica derivada de los modelos digitales sampleados (SP-12 / DMX / RZ-1 / DX / Boss).
// Todo lo aqui declarado es diseno propio con measured=false: no reproduce
// curvas, coeficientes ni configuraciones leidas de las ROM del corpus.

namespace abd::engines
{
inline constexpr int kP4FirstModel = 4;
inline constexpr int kP4Sp12Model = 4;
inline constexpr int kP4DmxModel = 5;
inline constexpr int kP4Rz1Model = 6;
inline constexpr int kP4DxModel = 7;
inline constexpr int kP4Dr550Mk2Model = 8;
inline constexpr int kP4Dr660Model = 9;

[[nodiscard]] inline bool isP4Model(int model) noexcept
{
    return model >= kP4FirstModel && model <= kP4Dr660Model;
}

// Corte maestro derivado: mas cerrado en los modelos de 12 bits sintetizados.
[[nodiscard]] inline float p4CutoffHz(int model) noexcept
{
    if (model == kP4Sp12Model) return 12500.0f;
    if (model == kP4DmxModel) return 13500.0f;
    if (model == kP4DxModel) return 14000.0f;
    if (model == kP4Dr550Mk2Model) return 16000.0f;
    if (model == kP4Dr660Model) return 17000.0f;
    return 11500.0f;
}

// SP-12/DMX/RZ-1/DX usan velocity continua, sin acento de 707/727.
[[nodiscard]] inline bool p4UsesContinuousVelocity(int model) noexcept { return isP4Model(model); }

// Agrupa closed/open hat como en el resto de la familia digital.
[[nodiscard]] inline int p4MuteGroup(int model, int pad) noexcept
{
    if (!isP4Model(model)) return 0;
    return (pad == 11 || pad == 12) ? 1 : 0;
}
} // namespace abd::engines
