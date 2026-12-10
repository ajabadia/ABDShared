#pragma once

#include <cstdint>

namespace abd::synth
{

struct VirusArpStep
{
    std::uint8_t gateQ4 { 16 };       // Gate length in 1/16th-note * 16 units (16 = 1 full 16th)
    std::uint8_t duration16ths { 1 }; // Step length in 16th notes (1..64)
    std::uint8_t velocity { 100 };    // MIDI velocity scale (1..127)
};

struct VirusArpPatternView
{
    const VirusArpStep* steps { nullptr };
    int stepCount { 0 };
    int totalSixteenths { 0 };
};

/**
 * @brief Authentic 64 rhythmic arpeggiator patterns extracted from the
 * Access Virus C (OS 6.6) DSP56362 ROM (X:0x02EBED pointer table).
 */
struct VirusArpPatterns
{
    static constexpr int kPatternCount = 64;

    [[nodiscard]] static VirusArpPatternView getPattern(int index0to63) noexcept;
};

} // namespace abd::synth
