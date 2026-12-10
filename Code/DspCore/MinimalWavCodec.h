#pragma once

#include <algorithm>
#include <cmath>
#include <cstdint>
#include <cstring>
#include <span>
#include <vector>

namespace abd::dsp
{

/**
 * @brief Decoded offline RIFF/WAVE payload (PCM16, PCM24, IEEE Float32). Not for audio-thread use.
 */
struct WavData
{
    std::uint32_t sampleRate { 44100 };
    std::uint16_t numChannels { 1 };
    std::uint16_t bitsPerSample { 16 };
    std::vector<float> interleaved;
};

namespace detail
{
inline void pushU16(std::vector<std::uint8_t>& out, std::uint16_t v)
{
    out.push_back(static_cast<std::uint8_t>(v & 0xFFu));
    out.push_back(static_cast<std::uint8_t>((v >> 8) & 0xFFu));
}

inline void pushU32(std::vector<std::uint8_t>& out, std::uint32_t v)
{
    out.push_back(static_cast<std::uint8_t>(v & 0xFFu));
    out.push_back(static_cast<std::uint8_t>((v >> 8) & 0xFFu));
    out.push_back(static_cast<std::uint8_t>((v >> 16) & 0xFFu));
    out.push_back(static_cast<std::uint8_t>((v >> 24) & 0xFFu));
}

inline std::uint16_t readU16(std::span<const std::uint8_t> b, std::size_t off) noexcept
{
    return static_cast<std::uint16_t>(b[off]) | (static_cast<std::uint16_t>(b[off + 1]) << 8);
}

inline std::uint32_t readU32(std::span<const std::uint8_t> b, std::size_t off) noexcept
{
    return static_cast<std::uint32_t>(b[off])
         | (static_cast<std::uint32_t>(b[off + 1]) << 8)
         | (static_cast<std::uint32_t>(b[off + 2]) << 16)
         | (static_cast<std::uint32_t>(b[off + 3]) << 24);
}

inline std::vector<std::uint8_t> makeWavHeader(
    std::uint16_t audioFormat,
    std::uint16_t numChannels,
    std::uint32_t sampleRate,
    std::uint16_t bitsPerSample,
    std::uint32_t dataByteSize)
{
    const std::uint16_t blockAlign = static_cast<std::uint16_t>(numChannels * (bitsPerSample / 8u));
    const std::uint32_t byteRate = sampleRate * static_cast<std::uint32_t>(blockAlign);

    std::vector<std::uint8_t> out;
    out.reserve(44u + dataByteSize);
    out.insert(out.end(), { 'R', 'I', 'F', 'F' });
    pushU32(out, 36u + dataByteSize);
    out.insert(out.end(), { 'W', 'A', 'V', 'E', 'f', 'm', 't', ' ' });
    pushU32(out, 16u);
    pushU16(out, audioFormat);
    pushU16(out, numChannels);
    pushU32(out, sampleRate);
    pushU32(out, byteRate);
    pushU16(out, blockAlign);
    pushU16(out, bitsPerSample);
    out.insert(out.end(), { 'd', 'a', 't', 'a' });
    pushU32(out, dataByteSize);
    return out;
}
} // namespace detail

inline std::vector<std::uint8_t> encodeWavPcm16(
    std::span<const float> interleaved,
    std::uint16_t numChannels,
    std::uint32_t sampleRate)
{
    const std::uint16_t safeCh = numChannels > 0 ? numChannels : 1;
    const std::uint32_t dataBytes = static_cast<std::uint32_t>(interleaved.size() * sizeof(std::int16_t));
    auto out = detail::makeWavHeader(1u, safeCh, sampleRate > 0 ? sampleRate : 44100u, 16u, dataBytes);
    for (float s : interleaved)
    {
        const float clamped = std::clamp(std::isfinite(s) ? s : 0.0f, -1.0f, 1.0f);
        const auto q = static_cast<std::int16_t>(std::lrint(clamped * 32767.0f));
        detail::pushU16(out, static_cast<std::uint16_t>(q));
    }
    return out;
}

inline std::vector<std::uint8_t> encodeWavFloat32(
    std::span<const float> interleaved,
    std::uint16_t numChannels,
    std::uint32_t sampleRate)
{
    const std::uint16_t safeCh = numChannels > 0 ? numChannels : 1;
    const std::uint32_t dataBytes = static_cast<std::uint32_t>(interleaved.size() * sizeof(float));
    auto out = detail::makeWavHeader(3u, safeCh, sampleRate > 0 ? sampleRate : 44100u, 32u, dataBytes);
    for (float s : interleaved)
    {
        const float clean = std::isfinite(s) ? s : 0.0f;
        std::uint32_t bits = 0;
        std::memcpy(&bits, &clean, sizeof(bits));
        detail::pushU32(out, bits);
    }
    return out;
}

inline bool decodeWav(std::span<const std::uint8_t> bytes, WavData& out)
{
    out = {};
    if (bytes.size() < 44u)
        return false;
    if (std::memcmp(bytes.data(), "RIFF", 4) != 0 || std::memcmp(bytes.data() + 8, "WAVE", 4) != 0)
        return false;

    bool hasFmt = false;
    bool hasData = false;
    std::uint16_t audioFormat = 0;
    std::uint16_t channels = 0;
    std::uint32_t sampleRate = 0;
    std::uint16_t bitsPerSample = 0;
    std::size_t dataOffset = 0;
    std::size_t dataSize = 0;

    std::size_t pos = 12u;
    while (pos + 8u <= bytes.size())
    {
        const std::uint32_t chunkSize = detail::readU32(bytes, pos + 4u);
        const std::size_t payloadOffset = pos + 8u;
        if (static_cast<std::size_t>(chunkSize) > bytes.size() - payloadOffset)
            return false;

        if (std::memcmp(bytes.data() + pos, "fmt ", 4) == 0)
        {
            if (chunkSize < 16u)
                return false;
            audioFormat = detail::readU16(bytes, payloadOffset);
            channels = detail::readU16(bytes, payloadOffset + 2u);
            sampleRate = detail::readU32(bytes, payloadOffset + 4u);
            bitsPerSample = detail::readU16(bytes, payloadOffset + 14u);
            hasFmt = true;
        }
        else if (std::memcmp(bytes.data() + pos, "data", 4) == 0)
        {
            dataOffset = payloadOffset;
            dataSize = static_cast<std::size_t>(chunkSize);
            hasData = true;
        }

        const std::size_t paddedSize = static_cast<std::size_t>(chunkSize) + (chunkSize & 1u);
        if (paddedSize > bytes.size() - payloadOffset)
            break;
        pos = payloadOffset + paddedSize;
    }

    if (!hasFmt || !hasData || channels == 0 || sampleRate == 0)
        return false;

    const bool isPcm16 = (audioFormat == 1u && bitsPerSample == 16u);
    const bool isPcm24 = (audioFormat == 1u && bitsPerSample == 24u);
    const bool isFloat32 = (audioFormat == 3u && bitsPerSample == 32u);
    if (!isPcm16 && !isPcm24 && !isFloat32)
        return false;

    const std::size_t bytesPerSample = bitsPerSample / 8u;
    const std::size_t totalSamples = dataSize / bytesPerSample;
    out.sampleRate = sampleRate;
    out.numChannels = channels;
    out.bitsPerSample = bitsPerSample;
    out.interleaved.resize(totalSamples);

    for (std::size_t i = 0; i < totalSamples; ++i)
    {
        const std::size_t off = dataOffset + i * bytesPerSample;
        if (isPcm16)
        {
            const auto raw = static_cast<std::int16_t>(detail::readU16(bytes, off));
            out.interleaved[i] = static_cast<float>(raw) / 32768.0f;
        }
        else if (isPcm24)
        {
            std::int32_t v = static_cast<std::int32_t>(bytes[off])
                           | (static_cast<std::int32_t>(bytes[off + 1]) << 8)
                           | (static_cast<std::int32_t>(bytes[off + 2]) << 16);
            if ((v & 0x800000) != 0)
                v |= static_cast<std::int32_t>(0xFF000000u);
            out.interleaved[i] = static_cast<float>(v) / 8388608.0f;
        }
        else
        {
            float f = 0.0f;
            std::memcpy(&f, bytes.data() + off, sizeof(float));
            out.interleaved[i] = std::isfinite(f) ? f : 0.0f;
        }
    }
    return true;
}

} // namespace abd::dsp
