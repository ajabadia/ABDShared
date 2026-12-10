#pragma once

#include "DspCore/DspMath.h"

#include <array>
#include <cstdint>

namespace abd::mikrovius
{

inline constexpr int kWaveCount = 62;      // wave IDs 2..63
inline constexpr int kWaveMipLevels = 7;   // 64, 32, 16, 8, 4, 2, 1 harmonics
inline constexpr int kWaveSamples = 256;

enum class TableId : int
{
    Attack = 0,
    T60,
    Sustain,
    Slope,
    LfoHz,
    ChorusHz,
    LfoCents,
    L3Cents,
    FadeDelay,
    FadeRamp,
    PortaTau,
    UniDetune,
    Detune2,
    Detune3,
    FenvGain,
    ShapeA,
    ShapeC,
    ShapeGain,
    ResoK,
    ResoPassGain,
    OscVol,
    VelAmpDb,
    PanLfo,
    FmIndex,
    kCount
};

struct MikroViusSharedTables
{
    static constexpr int kTableCount = static_cast<int>(TableId::kCount);

    std::array<std::array<float, 128>, kTableCount> tables {};
    std::array<float, 257> cmapLog2Hz {}; // steps -64..192
    std::array<std::array<std::array<float, kWaveSamples + 1>, kWaveMipLevels>, kWaveCount> waves {};

    [[nodiscard]] static const MikroViusSharedTables& instance() noexcept;

    [[nodiscard]] float lookup(TableId id, float val) const noexcept;
    [[nodiscard]] float cutoffLog2Hz(float step) const noexcept;
    [[nodiscard]] float cutoffHz(float step) const noexcept;
    [[nodiscard]] float lookupWave(int waveId, int mipLevel, float phase01) const noexcept;
    [[nodiscard]] int selectMipLevel(float incCyclesPerSample) const noexcept;
    [[nodiscard]] float evalLfoShape(int shape, float phase01, float symmetry01, float shValue) const noexcept;

private:
    MikroViusSharedTables() noexcept;
    void buildSpectralWavetables() noexcept;
};

[[nodiscard]] inline float dbToLin(float db) noexcept
{
    return abd::dsp::exp2(db * 0.1660964047f); // db / (20 * log10(2))
}

} // namespace abd::mikrovius
