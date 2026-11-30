#pragma once

// Clean-room C++20 aseptic chord generation / strumming / memory engine.
// Part of ABDShared::SynthCore. Zero hardware/SysEx/framework assumptions, RT-safe.

#include <algorithm>
#include <array>
#include <cstddef>
#include <cstdint>

namespace abd::synth
{
inline constexpr std::size_t kChordMaxNotes = 12;
inline constexpr std::size_t kChordMemorySlots = 16;
inline constexpr int kChordPpq = 96;

enum class ScaleType : uint8_t
{
    Major = 0, Minor, HarmonicMinor, MelodicMinor,
    MajorPentatonic, MinorPentatonic, Blues,
    Dorian, Mixolydian, Lydian, Count
};

// Persistable identifiers: append new values, never reorder existing ones.
enum class ChordQuality : uint8_t
{
    Major = 0, Minor, Dim, Flat5, Aug, Sus4, Sus2,
    Maj7, Min7, Dom7, Maj6, Min6, Maj9, Min9, Dom7Sharp9,
    HalfDim7, Dom9, Add9, Add11, Min11, Sus4_7, MinMaj7,
    Maj13, Six9, Dom7b9, Dom7Alt, Maj7Sharp11, Dom13, Dim7, Count
};

enum class ChordVoicing : uint8_t
{
    Close = 0, Open, Inversion1, Inversion2, Count
};

enum class StrumDirection : uint8_t
{
    Down = 0, Up, Alternate, Count
};

struct ChordNotes
{
    std::array<uint8_t, kChordMaxNotes> notes {};
    uint8_t count { 0 };

    [[nodiscard]] uint8_t at(uint8_t index) const noexcept
    {
        return index < count ? notes[static_cast<std::size_t>(index)] : 0u;
    }
};

struct ChordDefinition
{
    uint8_t rootMidiNote { 60 };
    ScaleType scale { ScaleType::Major };
    uint8_t degree { 1 };
    ChordVoicing voicing { ChordVoicing::Close };
    int8_t inversion { 0 };
    ChordQuality quality { ChordQuality::Major };
    std::array<char, 17> label {};
};

struct StrumConfig
{
    StrumDirection direction { StrumDirection::Down };
    float spacingMs { 40.0f };
    float humanizeMs { 0.0f };
    float velocitySpread { 0.0f };
    double bpm { 120.0 };
    uint32_t seed { 0x9E3779B9u };
};

struct StrumNote
{
    uint8_t note { 0 };
    uint8_t velocity { 0 };
    int32_t delayMs { 0 };
    int32_t delayTicks { 0 };
};

struct StrumSequence
{
    std::array<StrumNote, kChordMaxNotes> events {};
    uint8_t count { 0 };
};

struct ChordSlot
{
    ChordDefinition definition {};
    ChordNotes notes {};
    bool valid { false };
};

class ChordEngine
{
public:
    static ChordNotes generateChordNotes(uint8_t rootMidiNote, ScaleType scale,
                                         uint8_t degree, ChordVoicing voicing,
                                         int8_t inversion) noexcept;
    static ChordNotes generateChordNotes(uint8_t rootMidiNote, ChordQuality quality,
                                         ChordVoicing voicing, int8_t inversion) noexcept;
    static ChordNotes generateChordNotes(const ChordDefinition& definition) noexcept;
    static ChordNotes expandIntervals(uint8_t rootMidiNote, const int8_t* intervals,
                                      uint8_t count) noexcept;

    [[nodiscard]] static ChordQuality qualityForDegree(ScaleType scale, uint8_t degree) noexcept;
    [[nodiscard]] static uint8_t degreeRoot(uint8_t rootMidiNote, ScaleType scale, uint8_t degree) noexcept;
    [[nodiscard]] static uint8_t scaleLength(ScaleType scale) noexcept;
    [[nodiscard]] static const std::array<int8_t, 5>& qualityIntervals(ChordQuality quality) noexcept;

    StrumSequence strum(const ChordNotes& chord, const StrumConfig& config,
                        uint8_t baseVelocity) noexcept;
    void resetStrumState() noexcept { alternateUp_ = false; rngState_ = 0x9E3779B9u; }

private:
    static void sortCounted(std::array<uint8_t, kChordMaxNotes>& notes, uint8_t count) noexcept;
    static void raiseLowest(std::array<uint8_t, kChordMaxNotes>& notes, uint8_t count) noexcept;
    [[nodiscard]] float nextRandom() noexcept;

    bool alternateUp_ { false };
    uint32_t rngState_ { 0x9E3779B9u };
};

class ChordMemory
{
public:
    ChordMemory() noexcept { keyTriggerSlots_.fill(-1); }

    bool store(uint8_t pad, const ChordDefinition& definition,
               const ChordNotes* explicitNotes = nullptr) noexcept;
    bool capture(uint8_t pad, const uint8_t* notes, std::size_t count) noexcept;
    [[nodiscard]] const ChordSlot* get(uint8_t pad) const noexcept;
    [[nodiscard]] ChordSlot* get(uint8_t pad) noexcept;
    void clear(uint8_t pad) noexcept;
    void clearAll() noexcept;
    [[nodiscard]] uint8_t usedCount() const noexcept;

    bool setKeyTriggerSlot(uint8_t triggerMidiNote, int8_t padOrMinusOne) noexcept;
    [[nodiscard]] int8_t getKeyTriggerSlot(uint8_t triggerMidiNote) const noexcept;

private:
    std::array<ChordSlot, kChordMemorySlots> slots_ {};
    std::array<int8_t, 128> keyTriggerSlots_ {};
};
} // namespace abd::synth
