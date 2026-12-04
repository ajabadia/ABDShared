#pragma once

#include "TrDrumsCore.h"

#include <array>
#include <cstdint>
#include <memory>

namespace abd::trdrums
{
class TrDigitalPcmBanks final
{
public:
    // 0..3 = TR-707/727/505/626; 4..6 = P4 (SP-12/DMX/RZ-1), ley 12 bits derivada.
    static constexpr int kModelCount = 10;
    static constexpr int kPadCount = 16;
    static constexpr int kMaxFrames = 4096;
    static constexpr int kMaxVoices = 16;
    static constexpr int kHatMuteGroup = 1;
    static constexpr int kWhistleMuteGroup = 2;

    using PadTable = std::array<float, kMaxFrames>;
    using ModelTable = std::array<PadTable, kPadCount>;
    using PcmTable = std::array<ModelTable, kModelCount>;

    TrDigitalPcmBanks() = default;
    ~TrDigitalPcmBanks() = default;
    TrDigitalPcmBanks(TrDigitalPcmBanks&&) noexcept = default;
    TrDigitalPcmBanks& operator=(TrDigitalPcmBanks&&) noexcept = default;
    TrDigitalPcmBanks(const TrDigitalPcmBanks&) = delete;
    TrDigitalPcmBanks& operator=(const TrDigitalPcmBanks&) = delete;

    /** Comparte (o construye una vez) el banco inmutable de la frecuencia dada. No es RT: no llamar con audio sonando. */
    void prepare(double sampleRate) noexcept;
    void reset() noexcept;
    void trigger(int model, int pad, float level, float rate, int muteGroup) noexcept;
    [[nodiscard]] bool render(float* out, int numSamples) noexcept;
    [[nodiscard]] bool isIdle() const noexcept;
    [[nodiscard]] int activeVoiceCount() const noexcept;
    [[nodiscard]] const float* padData(int model, int pad) const noexcept;

private:
    struct Voice
    {
        const float* data { nullptr };
        float pos { 0.0f };
        float step { 1.0f };
        float gain { 0.0f };
        int group { -1 };
        bool active { false };
    };

    // Tabla inmutable compartida por todas las instancias de la misma frecuencia de muestreo.
    std::shared_ptr<const PcmTable> pcm_;
    std::array<Voice, kMaxVoices> voices_ {};
};
} // namespace abd::trdrums
