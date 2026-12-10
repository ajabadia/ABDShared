#pragma once

#include <algorithm>
#include <array>
#include <cmath>
#include <cstddef>
#include <cstdlib>
#include <string>
#include <string_view>
#include <vector>

namespace abd::synth
{

/**
 * @brief JUCE-free microtuning frequency table (128 MIDI notes) with Scala (.scl) parser.
 */
class TuningManager
{
public:
    TuningManager() noexcept { resetToStandard(); }

    void resetToStandard() noexcept
    {
        for (int i = 0; i < 128; ++i)
            frequencies_[static_cast<std::size_t>(i)] = 440.0f * std::pow(2.0f, static_cast<float>(i - 69) / 12.0f);
        customTuning_ = false;
    }

    [[nodiscard]] const float* getTuningTable() const noexcept { return frequencies_.data(); }

    [[nodiscard]] float getFrequency(int midiNote) const noexcept
    {
        const int n = std::clamp(midiNote, 0, 127);
        return frequencies_[static_cast<std::size_t>(n)];
    }

    [[nodiscard]] bool isActive() const noexcept { return customTuning_; }

    bool parseScl(std::string_view sclContent, int tonicNote = 60, double tonicFreqHz = 261.625565)
    {
        int state = 0; // 0: description, 1: note count, 2: intervals
        int intervalCount = 0;
        std::vector<double> scale;
        scale.push_back(1.0);

        std::size_t pos = 0;
        while (pos < sclContent.size())
        {
            const std::size_t nl = sclContent.find('\n', pos);
            const std::size_t end = (nl == std::string_view::npos) ? sclContent.size() : nl;
            const std::string_view line = trimWs(sclContent.substr(pos, end - pos));
            pos = (nl == std::string_view::npos) ? sclContent.size() : (nl + 1);

            if (line.empty() || line.front() == '!')
                continue;

            if (state == 0)
            {
                state = 1;
                continue;
            }
            if (state == 1)
            {
                intervalCount = parseInt(line);
                if (intervalCount <= 0)
                    return false;
                state = 2;
                continue;
            }

            if (const std::size_t slash = line.find('/'); slash != std::string_view::npos)
            {
                const double num = parseDouble(line.substr(0, slash));
                const double den = parseDouble(line.substr(slash + 1));
                if (den != 0.0 && num > 0.0)
                    scale.push_back(num / den);
            }
            else if (line.find('.') != std::string_view::npos)
            {
                const double cents = parseDouble(line);
                scale.push_back(std::pow(2.0, cents / 1200.0));
            }
            else
            {
                const double ratio = parseDouble(line);
                if (ratio > 0.0)
                    scale.push_back(ratio);
            }

            if (static_cast<int>(scale.size()) > intervalCount)
                break;
        }

        if (intervalCount <= 0 || scale.size() <= 1u)
            return false;

        const double octaveRatio = scale.back();
        const std::size_t degreeCount = static_cast<std::size_t>(std::min<int>(intervalCount, static_cast<int>(scale.size() - 1)));
        for (int i = 0; i < 128; ++i)
        {
            const int diff = i - tonicNote;
            const double octaves = std::floor(static_cast<double>(diff) / static_cast<double>(intervalCount));
            int degree = diff % intervalCount;
            if (degree < 0)
                degree += intervalCount;
            const std::size_t idx = std::min<std::size_t>(static_cast<std::size_t>(degree), degreeCount);
            frequencies_[static_cast<std::size_t>(i)] = static_cast<float>(
                tonicFreqHz * std::pow(octaveRatio, octaves) * scale[idx]);
        }

        customTuning_ = true;
        return true;
    }

private:
    static std::string_view trimWs(std::string_view sv) noexcept
    {
        while (!sv.empty() && (sv.front() == ' ' || sv.front() == '\t' || sv.front() == '\r'))
            sv.remove_prefix(1);
        while (!sv.empty() && (sv.back() == ' ' || sv.back() == '\t' || sv.back() == '\r'))
            sv.remove_suffix(1);
        return sv;
    }

    static int parseInt(std::string_view sv)
    {
        const std::string buf(trimWs(sv));
        char* endPtr = nullptr;
        const long v = std::strtol(buf.c_str(), &endPtr, 10);
        return (endPtr != buf.c_str()) ? static_cast<int>(v) : 0;
    }

    static double parseDouble(std::string_view sv)
    {
        const std::string buf(trimWs(sv));
        char* endPtr = nullptr;
        const double v = std::strtod(buf.c_str(), &endPtr);
        return (endPtr != buf.c_str()) ? v : 0.0;
    }

    std::array<float, 128> frequencies_ {};
    bool customTuning_ { false };
};

} // namespace abd::synth
