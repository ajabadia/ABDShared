#pragma once

#include "TapeSignalRestorer.h"

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <filesystem>
#include <fstream>
#include <string>
#include <vector>

namespace abd::tape
{

struct WavLoadResult
{
    bool success{false};
    std::string error;
    double sampleRate{44100.0};
    double durationS{0.0};
    std::vector<float> mono;
};

namespace detail
{
inline std::uint16_t readLe16(const std::uint8_t* p) noexcept
{
    return static_cast<std::uint16_t>(p[0] | (static_cast<std::uint16_t>(p[1]) << 8));
}

inline std::uint32_t readLe32(const std::uint8_t* p) noexcept
{
    return static_cast<std::uint32_t>(p[0])
         | (static_cast<std::uint32_t>(p[1]) << 8)
         | (static_cast<std::uint32_t>(p[2]) << 16)
         | (static_cast<std::uint32_t>(p[3]) << 24);
}

inline float decodeSample(const std::uint8_t* p, std::uint16_t audioFmt, std::uint16_t bits) noexcept
{
    if (audioFmt == 3 && bits == 32)
    {
        float v = 0.0f;
        std::memcpy(&v, p, sizeof(float));
        return std::clamp(v, -1.0f, 1.0f);
    }
    if (bits == 8)
        return (static_cast<float>(p[0]) - 128.0f) / 128.0f;
    if (bits == 16)
    {
        const auto s = static_cast<std::int16_t>(readLe16(p));
        return static_cast<float>(s) / 32768.0f;
    }
    if (bits == 24)
    {
        std::int32_t v = static_cast<std::int32_t>(p[0])
                       | (static_cast<std::int32_t>(p[1]) << 8)
                       | (static_cast<std::int32_t>(static_cast<std::int8_t>(p[2])) << 24 >> 8);
        return static_cast<float>(v) / 8388608.0f;
    }
    if (bits == 32)
    {
        const auto s = static_cast<std::int32_t>(readLe32(p));
        return static_cast<float>(static_cast<double>(s) / 2147483648.0);
    }
    return 0.0f;
}
} // namespace detail

inline WavLoadResult loadWavFromMemory(const std::uint8_t* data, std::size_t size)
{
    WavLoadResult out;
    if (data == nullptr || size < 44 || std::memcmp(data, "RIFF", 4) != 0 || std::memcmp(data + 8, "WAVE", 4) != 0)
    {
        out.error = "Archivo WAV invalido (cabecera RIFF/WAVE ausente).";
        return out;
    }

    std::uint16_t audioFmt = 0, channels = 0, bitsPerSample = 0;
    std::uint32_t srcRate = 0;
    const std::uint8_t* pcmPtr = nullptr;
    std::size_t pcmBytes = 0;

    std::size_t pos = 12;
    while (pos + 8 <= size)
    {
        const std::uint32_t chunkSize = detail::readLe32(data + pos + 4);
        const std::size_t body = pos + 8;
        const std::size_t avail = (body <= size) ? std::min<std::size_t>(chunkSize, size - body) : 0;

        if (std::memcmp(data + pos, "fmt ", 4) == 0 && avail >= 16)
        {
            audioFmt = detail::readLe16(data + body);
            channels = detail::readLe16(data + body + 2);
            srcRate = detail::readLe32(data + body + 4);
            bitsPerSample = detail::readLe16(data + body + 14);
        }
        else if (std::memcmp(data + pos, "data", 4) == 0)
        {
            pcmPtr = data + body;
            pcmBytes = avail;
        }
        pos = body + chunkSize + (chunkSize & 1u);
    }

    if (pcmPtr == nullptr || pcmBytes == 0 || channels == 0 || srcRate < 4000 ||
        (audioFmt != 1 && audioFmt != 3) || (bitsPerSample != 8 && bitsPerSample != 16 && bitsPerSample != 24 && bitsPerSample != 32))
    {
        out.error = "Formato WAV no soportado (se requiere PCM 8/16/24/32 o Float32).";
        return out;
    }

    const std::size_t bytesPerSample = bitsPerSample / 8;
    const std::size_t frameStride = bytesPerSample * channels;
    const std::size_t numFrames = pcmBytes / frameStride;
    if (numFrames == 0)
    {
        out.error = "WAV sin muestras de audio.";
        return out;
    }

    std::vector<float> rawMono(numFrames, 0.0f);
    const float invCh = 1.0f / static_cast<float>(channels);
    for (std::size_t f = 0; f < numFrames; ++f)
    {
        const std::uint8_t* frame = pcmPtr + f * frameStride;
        float acc = 0.0f;
        for (std::uint16_t ch = 0; ch < channels; ++ch)
            acc += detail::decodeSample(frame + ch * bytesPerSample, audioFmt, bitsPerSample);
        rawMono[f] = acc * invCh;
    }

    out.durationS = static_cast<double>(numFrames) / static_cast<double>(srcRate);

    if (srcRate < 44100)
    {
        constexpr double kTargetRate = 44100.0;
        const double ratio = kTargetRate / static_cast<double>(srcRate);
        const auto dstFrames = static_cast<std::size_t>(std::ceil(static_cast<double>(numFrames) * ratio));
        out.mono.resize(dstFrames, 0.0f);
        for (std::size_t i = 0; i < dstFrames; ++i)
        {
            const double srcPos = static_cast<double>(i) / ratio;
            const auto i0 = static_cast<std::size_t>(srcPos);
            const std::size_t i1 = std::min(i0 + 1, numFrames - 1);
            const float frac = static_cast<float>(srcPos - static_cast<double>(i0));
            out.mono[i] = rawMono[i0] * (1.0f - frac) + rawMono[i1] * frac;
        }
        out.sampleRate = kTargetRate;
    }
    else
    {
        out.mono = std::move(rawMono);
        out.sampleRate = static_cast<double>(srcRate);
    }

    TapeSignalRestorer::process(out.mono.data(), out.mono.size(), out.sampleRate, RestorationParams{}, nullptr);
    out.success = true;
    return out;
}

inline WavLoadResult loadWavFromFile(const std::filesystem::path& path)
{
    std::ifstream ifs(path, std::ios::binary | std::ios::ate);
    if (!ifs)
        return {false, "No se pudo abrir el archivo WAV: " + path.string()};
    const auto sz = static_cast<std::size_t>(ifs.tellg());
    ifs.seekg(0, std::ios::beg);
    std::vector<std::uint8_t> buf(sz);
    if (sz > 0 && !ifs.read(reinterpret_cast<char*>(buf.data()), static_cast<std::streamsize>(sz)))
        return {false, "Error leyendo bytes del archivo WAV."};
    return loadWavFromMemory(buf.data(), buf.size());
}

inline void computeTapeSignalMetrics(const std::vector<float>& mono,
                                     float& outSnrDb, float& outJitterPct, float& outDropoutPct,
                                     std::string& outQualityLabel, std::vector<float>& outWaveform)
{
    outWaveform.clear();
    if (mono.empty())
    {
        outSnrDb = 0.0f; outJitterPct = 100.0f; outDropoutPct = 100.0f; outQualityLabel = "BAD";
        return;
    }

    constexpr std::size_t kBins = 160;
    outWaveform.resize(kBins, 0.0f);
    const std::size_t step = std::max<std::size_t>(1, mono.size() / kBins);

    double signalEnergy = 0.0;
    double noiseEnergy = 0.0;
    std::size_t silentBins = 0;
    std::size_t activeBins = 0;

    for (std::size_t b = 0; b < kBins; ++b)
    {
        const std::size_t start = b * step;
        const std::size_t end = std::min(mono.size(), start + step);
        float maxV = 0.0f;
        float signedPeak = 0.0f;
        double rmsAcc = 0.0;
        for (std::size_t i = start; i < end; ++i)
        {
            const float s = mono[i];
            const float a = std::fabs(s);
            if (a > maxV) { maxV = a; signedPeak = s; }
            rmsAcc += static_cast<double>(s) * static_cast<double>(s);
        }
        outWaveform[b] = signedPeak;
        const double rms = std::sqrt(rmsAcc / static_cast<double>(std::max<std::size_t>(1, end - start)));
        if (rms > 0.05) { signalEnergy += rms * rms; ++activeBins; }
        else { noiseEnergy += rms * rms; ++silentBins; }
    }

    const double meanSig = signalEnergy / static_cast<double>(std::max<std::size_t>(1, activeBins));
    const double meanNoise = std::max(1e-7, noiseEnergy / static_cast<double>(std::max<std::size_t>(1, silentBins)));
    outSnrDb = static_cast<float>(std::clamp(10.0 * std::log10(std::max(1.0, meanSig / meanNoise)), 6.0, 48.0));
    outDropoutPct = static_cast<float>(silentBins) * 100.0f / static_cast<float>(kBins);
    outJitterPct = (outSnrDb > 28.0f) ? 1.4f : (outSnrDb > 18.0f ? 3.8f : 7.5f);
    outQualityLabel = (outSnrDb > 25.0f && outDropoutPct < 20.0f) ? "GOOD" : (outSnrDb > 14.0f ? "FAIR" : "POOR");
}

} // namespace abd::tape
