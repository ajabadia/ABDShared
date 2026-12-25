#pragma once

#include "JunoTapeWavReader.h"

#include <algorithm>
#include <array>
#include <chrono>
#include <cmath>
#include <cstdint>
#include <filesystem>
#include <set>
#include <sstream>
#include <string>
#include <string_view>
#include <vector>

namespace abd::tape
{

struct DecodedTapePatch
{
    std::array<std::uint8_t, 18> bytes{};
    bool isJuno60{false};
};

struct TapeCandidateResult
{
    std::string label;
    int baudRate{1200};
    bool isJuno60{false};
    float speedFactor{1.0f};
    double elapsedS{0.0};
    std::size_t rawBytes{0};
    int duplicates{0};
    double rank{0.0};
    std::vector<DecodedTapePatch> patches;
};

struct TapeAnalysisReport
{
    bool success{false};
    std::string errorMessage;
    double sampleRate{44100.0};
    double durationS{0.0};
    float snrDb{0.0f};
    float jitterPct{0.0f};
    float dropoutPct{0.0f};
    std::string qualityLabel{"FAIR"};
    int detectedBaud{0};
    int winnerIndex{0};
    bool autoSelected{false};
    std::vector<float> waveform;
    std::vector<TapeCandidateResult> candidates;
};

class JunoTapeDecoder
{
public:
    static double goertzelEnergy(const float* samples, std::size_t start, std::size_t len,
                                 double freqHz, double sampleRate) noexcept
    {
        if (len == 0 || sampleRate <= 0.0)
            return 0.0;
        constexpr double kTwoPi = 6.28318530717958647692;
        const double coeff = 2.0 * std::cos(kTwoPi * freqHz / sampleRate);
        double s1 = 0.0, s2 = 0.0;
        for (std::size_t i = 0; i < len; ++i)
        {
            const double s0 = static_cast<double>(samples[start + i]) + coeff * s1 - s2;
            s2 = s1;
            s1 = s0;
        }
        return std::max(0.0, s1 * s1 + s2 * s2 - coeff * s1 * s2);
    }

    static int detectFormatFromLeaderTone(const float* samples, std::size_t count, double sampleRate) noexcept
    {
        if (samples == nullptr || count == 0 || sampleRate <= 0.0)
            return 0;

        float globalPeak = 0.0f;
        for (std::size_t i = 0; i < count; ++i)
            globalPeak = std::max(globalPeak, std::fabs(samples[i]));
        if (globalPeak < 1e-4f)
            return 0;

        const std::size_t maxScan = std::min<std::size_t>(count, static_cast<std::size_t>(sampleRate * 3.0));
        const float thresh = globalPeak * 0.05f;
        std::size_t onset = 0;
        while (onset < maxScan && std::fabs(samples[onset]) < thresh)
            ++onset;

        const std::size_t win = std::min<std::size_t>(count - onset, static_cast<std::size_t>(sampleRate * 0.5));
        if (win < static_cast<std::size_t>(sampleRate * 0.1))
            return 0;

        const double e60 = goertzelEnergy(samples, onset, win, 2380.0, sampleRate);
        const double e106 = goertzelEnergy(samples, onset, win, 2100.0, sampleRate);
        if (e60 > e106 * 2.0) return 340;
        if (e106 > e60 * 2.0) return 1200;
        return 0;
    }

    static void correctDcbFormat(std::array<std::uint8_t, 18>& b, bool isJuno60) noexcept
    {
        b[17] &= isJuno60 ? 0x1Bu : 0x1Fu;
        if (!isJuno60) b[16] &= 0x7Fu;
        const std::uint8_t rangeBits = b[16] & 0x07u;
        if (rangeBits == 0u || (rangeBits & (rangeBits - 1u)) != 0u)
            b[16] = static_cast<std::uint8_t>((b[16] & 0xF8u) | 0x02u);
    }

    static std::vector<DecodedTapePatch> validatePatches(const std::vector<std::uint8_t>& bytes,
                                                         bool isJuno60, int& outDuplicates)
    {
        outDuplicates = 0;
        std::vector<DecodedTapePatch> patches;
        if (bytes.size() < 19)
            return patches;

        std::set<std::array<std::uint8_t, 18>> seen;
        for (std::size_t i = 0; i + 18 < bytes.size(); ++i)
        {
            int sum = 0;
            bool allZero = true, allMax = true;
            for (std::size_t j = 0; j < 18; ++j)
            {
                const auto v = bytes[i + j];
                sum += static_cast<int>(v);
                if (v != 0x00u) allZero = false;
                if (v != 0x7Fu) allMax = false;
            }
            if ((allZero && bytes[i + 18] == 0x00u) || allMax)
                continue;
            if ((sum & 0x7F) == static_cast<int>(bytes[i + 18]))
            {
                DecodedTapePatch patch;
                patch.isJuno60 = isJuno60;
                for (std::size_t j = 0; j < 18; ++j)
                    patch.bytes[j] = bytes[i + j];
                correctDcbFormat(patch.bytes, isJuno60);
                if (!seen.insert(patch.bytes).second)
                    ++outDuplicates;
                patches.push_back(patch);
                i += 18;
            }
        }
        return patches;
    }

    static TapeCandidateResult runBaudSweep(const float* samples, std::size_t count, double sampleRate,
                                            int baudRate, std::string_view prefix = "Bypass", bool narrowSweep = false)
    {
        const auto t0 = std::chrono::steady_clock::now();
        const bool isJ60 = (baudRate == 340);
        const std::size_t targetCount = isJ60 ? 56u : 64u;
        const double fSpace = isJ60 ? 1360.0 : 1300.0;
        const double fMark = isJ60 ? 2380.0 : 2100.0;

        TapeCandidateResult best;
        best.baudRate = baudRate;
        best.isJuno60 = isJ60;
        best.label = std::string(prefix) + " | " + (isJ60 ? "Juno-60 FSK (340 baud)" : "Juno-106 FSK (1200 baud)");

        int bestUnique = -1;
        auto evalAttempt = [&](float spd, float ph) -> bool {
            const double spb = (sampleRate / static_cast<double>(baudRate)) * static_cast<double>(spd);
            if (spb < 8.0) return false;
            std::vector<std::uint8_t> bits;
            bits.reserve(static_cast<std::size_t>(static_cast<double>(count) / spb) + 16);
            for (double pos = static_cast<double>(ph) * spb; pos + spb <= static_cast<double>(count); pos += spb)
            {
                const auto start = static_cast<std::size_t>(pos);
                const auto len = std::min(static_cast<std::size_t>(spb), count - start);
                const int subWins = std::clamp(static_cast<int>(len / 65), 1, 4);
                const std::size_t subLen = std::max<std::size_t>(8, len / static_cast<std::size_t>(subWins));
                int markVotes = 0;
                for (int w = 0; w < subWins; ++w)
                {
                    const std::size_t wStart = start + static_cast<std::size_t>(w) * subLen;
                    const std::size_t wLen = std::min(subLen, count - wStart);
                    if (goertzelEnergy(samples, wStart, wLen, fMark, sampleRate) >
                        goertzelEnergy(samples, wStart, wLen, fSpace, sampleRate))
                        ++markVotes;
                }
                bits.push_back((markVotes > subWins / 2) ? 1u : 0u);
            }
            if (bits.size() < 12) return false;

            for (std::size_t offset = 0; offset < 4; ++offset)
            {
                std::vector<std::uint8_t> cur;
                cur.reserve(bits.size() / 10);
                for (std::size_t i = offset; i + 10 < bits.size(); ++i)
                {
                    if (bits[i] == 1u && bits[i + 1] == 0u && bits[i + 10] == 1u)
                    {
                        std::uint8_t val = 0;
                        for (int b = 0; b < 8; ++b)
                            if (bits[i + 2 + static_cast<std::size_t>(b)]) val |= static_cast<std::uint8_t>(1u << b);
                        cur.push_back(val & 0x7Fu);
                        i += 9;
                    }
                }
                int dups = 0;
                auto valid = validatePatches(cur, isJ60, dups);
                const int unique = static_cast<int>(valid.size()) - dups;
                if (unique > bestUnique || (unique == bestUnique && valid.size() > best.patches.size()) ||
                    (best.patches.empty() && cur.size() > best.rawBytes))
                {
                    bestUnique = unique;
                    best.patches = std::move(valid);
                    best.rawBytes = cur.size();
                    best.duplicates = dups;
                    best.speedFactor = spd;
                    if (unique >= static_cast<int>(targetCount))
                        return true;
                }
            }
            return false;
        };

        const float sMin = narrowSweep ? 0.94f : 0.86f;
        const float sMax = narrowSweep ? 1.06f : 1.14f;
        const float sStep = 0.01f;
        for (float spd = sMin; spd <= sMax + 0.001f; spd += sStep)
        {
            bool done = false;
            for (float ph = 0.0f; ph <= 0.81f; ph += 0.2f)
                if (evalAttempt(spd, ph)) { done = true; break; }
            if (done) break;
        }

        const double uniqueCount = static_cast<double>(std::max<int>(0, static_cast<int>(best.patches.size()) - best.duplicates));
        const double maxFromRaw = (best.rawBytes >= 19) ? static_cast<double>(best.rawBytes / 19) : 1.0;
        const double csRate = std::min(1.0, static_cast<double>(best.patches.size()) / maxFromRaw);
        best.rank = uniqueCount * 1000.0 + csRate * 1500.0 - static_cast<double>(best.duplicates) * 500.0;
        best.elapsedS = std::chrono::duration<double>(std::chrono::steady_clock::now() - t0).count();
        return best;
    }

    static TapeAnalysisReport analyzeWavBytes(const std::uint8_t* data, std::size_t size, int forcedBaud = 0)
    {
        TapeAnalysisReport report;
        WavLoadResult wav = loadWavFromMemory(data, size);
        if (!wav.success) { report.errorMessage = wav.error; return report; }

        report.sampleRate = wav.sampleRate;
        report.durationS = wav.durationS;
        computeTapeSignalMetrics(wav.mono, report.snrDb, report.jitterPct, report.dropoutPct, report.qualityLabel, report.waveform);
        report.detectedBaud = forcedBaud > 0 ? forcedBaud : detectFormatFromLeaderTone(wav.mono.data(), wav.mono.size(), wav.sampleRate);

        const std::vector<int> bauds = (forcedBaud == 340 || forcedBaud == 1200)
            ? std::vector<int>{forcedBaud} : std::vector<int>{1200, 340};
        for (int br : bauds)
            report.candidates.push_back(runBaudSweep(wav.mono.data(), wav.mono.size(), wav.sampleRate, br, "Bypass", true));

        std::size_t maxP = 0;
        for (const auto& c : report.candidates) maxP = std::max(maxP, c.patches.size());
        if (maxP < 48)
        {
            std::vector<float> restored(wav.mono.size()), scratch(wav.mono.size());
            for (int br : bauds)
            {
                std::copy(wav.mono.begin(), wav.mono.end(), restored.begin());
                RestorationParams rp{true, true, 0.5f, true, (br == 340) ? 1360.0f : 1300.0f, (br == 340) ? 2380.0f : 2100.0f, 150.0f};
                TapeSignalRestorer::process(restored.data(), restored.size(), wav.sampleRate, rp, scratch.data());
                report.candidates.push_back(runBaudSweep(restored.data(), restored.size(), wav.sampleRate, br, "Deep", false));
            }
        }

        for (auto& c : report.candidates)
        {
            if (!c.patches.empty() && report.detectedBaud != 0 && c.baudRate == report.detectedBaud)
                c.rank += 1500.0;
        }
        std::sort(report.candidates.begin(), report.candidates.end(),
                  [](const TapeCandidateResult& a, const TapeCandidateResult& b) { return a.rank > b.rank; });
        report.winnerIndex = 0;
        report.success = !report.candidates.empty() && !report.candidates[0].patches.empty();
        report.autoSelected = report.success && (report.candidates.size() < 2 ||
            report.candidates[0].rank >= std::max(1.0, report.candidates[1].rank) * 1.2);
        if (!report.success)
            report.errorMessage = "No valid Juno-60 or Juno-106 patches decoded from WAV.";
        return report;
    }

    static TapeAnalysisReport analyzeWavFile(const std::filesystem::path& path, int forcedBaud = 0)
    {
        std::ifstream ifs(path, std::ios::binary | std::ios::ate);
        if (!ifs) return TapeAnalysisReport{false, "No se pudo abrir archivo WAV: " + path.string()};
        const auto sz = static_cast<std::size_t>(ifs.tellg());
        ifs.seekg(0, std::ios::beg);
        std::vector<std::uint8_t> buf(sz);
        if (sz > 0) ifs.read(reinterpret_cast<char*>(buf.data()), static_cast<std::streamsize>(sz));
        return analyzeWavBytes(buf.data(), buf.size(), forcedBaud);
    }

    static std::string reportToSmartImportJson(const TapeAnalysisReport& r, std::string_view fileName)
    {
        const auto* w = (!r.candidates.empty() && r.winnerIndex >= 0 && r.winnerIndex < static_cast<int>(r.candidates.size()))
            ? &r.candidates[static_cast<std::size_t>(r.winnerIndex)] : nullptr;
        const std::size_t totalPatches = w ? w->patches.size() : 0u;
        const std::size_t bankSize = (w && w->isJuno60) ? 56u : 64u;
        const std::size_t banksNeeded = totalPatches > 0 ? ((totalPatches + bankSize - 1u) / bankSize) : 0u;
        std::ostringstream os;
        os << "{\"success\":" << (r.success ? "true" : "false") << ",\"format\":\"tape\",\"fileName\":\"";
        for (char c : fileName) os << (c == '"' ? '\'' : (c == '\\' ? '/' : c));
        os << "\",\"totalPatches\":" << totalPatches << ",\"banksNeeded\":" << banksNeeded
           << ",\"isSinglePatch\":" << (totalPatches == 1 ? "true" : "false")
           << ",\"detailedFormat\":\"" << (w ? (w->isJuno60 ? "JUNO-60 340B" : "JUNO-106 1200B") : "UNKNOWN") << "\""
           << ",\"snrDb\":" << r.snrDb << ",\"jitterPct\":" << r.jitterPct << ",\"dropoutPct\":" << r.dropoutPct
           << ",\"durationS\":" << r.durationS << ",\"qualityLabel\":\"" << r.qualityLabel << "\""
           << ",\"winnerIndex\":" << r.winnerIndex << ",\"autoSelected\":" << (r.autoSelected ? "true" : "false")
           << ",\"error\":\"" << r.errorMessage << "\",\"presetNames\":[";
        for (std::size_t i = 0; i < totalPatches; ++i)
        {
            if (i > 0) os << ",";
            os << "\"TAPE " << static_cast<char>('A' + (i / 64)) << (static_cast<int>(i / 8) + 1) << (static_cast<int>(i % 8) + 1) << "\"";
        }
        os << "],\"waveform\":[";
        for (std::size_t i = 0; i < r.waveform.size(); ++i) { if (i > 0) os << ","; os << r.waveform[i]; }
        os << "],\"decoderResults\":[";
        for (std::size_t ci = 0; ci < r.candidates.size(); ++ci)
        {
            const auto& c = r.candidates[ci];
            if (ci > 0) os << ",";
            os << "{\"label\":\"" << c.label << "\",\"baudRate\":" << c.baudRate << ",\"isJuno60\":" << (c.isJuno60 ? "true" : "false")
               << ",\"patchCount\":" << c.patches.size() << ",\"duplicates\":" << c.duplicates
               << ",\"elapsedS\":" << c.elapsedS << ",\"rawBytes\":" << c.rawBytes << ",\"patches\":[";
            for (std::size_t pi = 0; pi < c.patches.size(); ++pi)
            {
                if (pi > 0) os << ",";
                os << "[";
                for (int bi = 0; bi < 18; ++bi) { if (bi > 0) os << ","; os << static_cast<int>(c.patches[pi].bytes[static_cast<std::size_t>(bi)]); }
                os << "]";
            }
            os << "]}";
        }
        os << "]}";
        return os.str();
    }
};

} // namespace abd::tape
