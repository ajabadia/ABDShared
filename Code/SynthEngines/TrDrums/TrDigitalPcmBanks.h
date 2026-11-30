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

    TrDigitalPcmBanks();
    ~TrDigitalPcmBanks();
    TrDigitalPcmBanks(TrDigitalPcmBanks&&) noexcept;
    TrDigitalPcmBanks& operator=(TrDigitalPcmBanks&&) noexcept;
    TrDigitalPcmBanks(const TrDigitalPcmBanks&) = delete;
    TrDigitalPcmBanks& operator=(const TrDigitalPcmBanks&) = delete;

    void prepare(double sampleRate) noexcept;
    void reset() noexcept;
    void trigger(int model, int pad, float level, float rate, int muteGroup) noexcept;
    [[nodiscard]] bool render(float* out, int numSamples) noexcept;
    [[nodiscard]] bool isIdle() const noexcept;
    [[nodiscard]] int activeVoiceCount() const noexcept;

private:
    void generate707(double sr) noexcept;
    void generate727(double sr) noexcept;
    void generate505(double sr) noexcept;
    void generate626(double sr) noexcept;

    struct Voice
    {
        const float* data { nullptr };
        float pos { 0.0f };
        float step { 1.0f };
        float gain { 0.0f };
        int group { -1 };
        bool active { false };
    };

    using PcmTable = std::array<std::array<std::array<float, kMaxFrames>, kPadCount>, kModelCount>;
    std::unique_ptr<PcmTable> pcm_;
    std::array<Voice, kMaxVoices> voices_ {};
    double sampleRate_ { 44100.0 };
};
} // namespace abd::trdrums
