#pragma once
// MicroTuningTable.h — Aseptic 12-note micro-tuning table (-100..+100 cents) for ABDSynths suite.
// Header-only, 0% JUCE, reusable across all synthesizers.

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <iomanip>
#include <sstream>
#include <string>

namespace abd::synth
{

struct MicroTuningTable
{
    static constexpr std::size_t kNotesPerOctave = 12;
    std::array<float, kNotesPerOctave> cents{};

    void reset12Tet() noexcept { cents.fill(0.0f); }

    void setNoteCents(int pitchClass, float c) noexcept
    {
        const int idx = ((pitchClass % 12) + 12) % 12;
        cents[static_cast<std::size_t>(idx)] = std::clamp(c, -100.0f, 100.0f);
    }

    [[nodiscard]] float centsForMidiNote(int midiNote) const noexcept
    {
        const int pc = ((midiNote % 12) + 12) % 12;
        return cents[static_cast<std::size_t>(pc)];
    }

    [[nodiscard]] float midiNoteToHz(float midiNote, float a4Hz = 440.0f) const noexcept
    {
        const int nearest = static_cast<int>(std::lround(midiNote));
        const float semi = (midiNote - 69.0f) + centsForMidiNote(nearest) * 0.01f;
        return a4Hz * std::exp2(semi / 12.0f);
    }

    static void clampArray(std::array<float, kNotesPerOctave>& centsArr) noexcept
    {
        for (float& c : centsArr)
            c = std::clamp(std::isfinite(c) ? c : 0.0f, -100.0f, 100.0f);
    }

    [[nodiscard]] static std::string formatCents(float value)
    {
        const float safe = std::isfinite(value) ? value : 0.0f;
        const float v = std::clamp(std::round(safe * 100.0f) / 100.0f, -100.0f, 100.0f);
        std::ostringstream os;
        os << std::fixed << std::setprecision(2) << v;
        std::string s = os.str();
        while (!s.empty() && s.back() == '0') s.pop_back();
        if (!s.empty() && s.back() == '.') s.pop_back();
        if (s == "-0") s = "0";
        return s;
    }

    [[nodiscard]] static std::string arrayToJson(const std::array<float, kNotesPerOctave>& centsArr)
    {
        std::string out = "[";
        for (std::size_t i = 0; i < kNotesPerOctave; ++i)
        {
            if (i > 0) out += ',';
            out += formatCents(centsArr[i]);
        }
        out += ']';
        return out;
    }

    [[nodiscard]] std::string toJson() const { return arrayToJson(cents); }
};

} // namespace abd::synth
