/*
  AkaiZ48TimeStretch.cpp — overlap-add propio, determinista y sin tablas ROM.

  La ventana se calcula en prepare() con Hann. El factor de solapamiento se
  deriva de `quality` (2, 4, 8 o 16 granos por ventana); no es un coeficiente
  medido del hardware. Todo lo no medido se declara como tal en el contrato.
*/
#include "AkaiZ48TimeStretch.h"

#include "AkaiZ48Curves.h"
#include "StructuredRompler/RomplerWavePool.h"

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdio>
#include <string>
#include <vector>

namespace abd::synth::akai_z48
{
namespace
{
constexpr float kMinRatio = 0.25f;
constexpr float kMaxRatio = 4.0f;
constexpr int kMaxFrames = 1 << 23;

float clampRatio(float ratio) noexcept
{
    if (!std::isfinite(ratio))
        return 1.0f;
    return std::clamp(ratio, kMinRatio, kMaxRatio);
}

int grainsForQuality(int quality) noexcept
{
    switch (std::clamp(quality, 0, 3))
    {
        case 0: return 2;
        case 1: return 4;
        case 2: return 8;
        default: return 16;
    }
}

int grainLength(int frames) noexcept
{
    if (frames <= 0)
        return 0;
    return std::min(AkaiZ48TimeStretch::kWindowSize, std::max(16, frames));
}

std::string ratioSuffix(float ratio, int quality) noexcept
{
    char buffer[48];
    std::snprintf(buffer, sizeof(buffer), "#z48stretch_r%.4f_q%d",
                  static_cast<double>(ratio), std::clamp(quality, 0, 3));
    return std::string(buffer);
}
} // namespace

void AkaiZ48TimeStretch::prepare(double sampleRate) noexcept
{
    sampleRate_ = sampleRate > 1000.0 ? sampleRate : 44100.0;
    constexpr double kPi = 3.14159265358979323846;
    for (int i = 0; i < kWindowSize; ++i)
    {
        const double phase = kPi * (static_cast<double>(i) + 0.5) /
                             static_cast<double>(kWindowSize);
        window_[static_cast<std::size_t>(i)] = static_cast<float>(
            0.5 - 0.5 * std::cos(2.0 * phase));
    }
}

float AkaiZ48TimeStretch::ratioForPanel(int panel) const noexcept
{
    return clampRatio(stretchRatio(std::clamp(panel, 0, 99)));
}

float AkaiZ48TimeStretch::ratioForTempo(int originalBpm, int targetBpm) const noexcept
{
    if (originalBpm <= 0 || targetBpm <= 0)
        return 1.0f;
    return clampRatio(static_cast<float>(originalBpm) /
                      static_cast<float>(targetBpm));
}

float AkaiZ48TimeStretch::effectiveRatio(int mode, int amount, int quality,
                                         int originalBpm, int targetBpm) const noexcept
{
    (void)quality; //La calidad afecta al grano, no a la razon temporal.
    switch (std::clamp(mode, 0, 3))
    {
        case 1: return ratioForPanel(amount);
        case 2: return ratioForTempo(originalBpm, targetBpm);
        case 3: return ratioForPanel(amount); // mismo algoritmo, declarado sin medir
        default: return 1.0f;
    }
}

bool AkaiZ48TimeStretch::stretchMono(const float* in, int frames, float ratio,
                                     int quality, float* out, int outCapacity,
                                     int& outFrames) const
{
    outFrames = 0;
    if (in == nullptr || out == nullptr || frames <= 0 || outCapacity <= 0)
        return false;

    const float safeRatio = clampRatio(ratio);
    const double wanted = std::ceil(static_cast<double>(frames) * safeRatio);
    if (wanted > static_cast<double>(kMaxFrames))
        return false;

    if (std::fabs(safeRatio - 1.0f) < 1e-4f)
    {
        const int count = std::min(frames, outCapacity);
        std::copy_n(in, static_cast<std::size_t>(count), out);
        outFrames = count;
        return count == frames;
    }

    const int grain = grainLength(frames);
    if (wanted + grain > static_cast<double>(outCapacity))
        return false;

    const int total = static_cast<int>(wanted) + grain;
    std::fill_n(out, static_cast<std::size_t>(total), 0.0f);
    std::vector<float> norm(static_cast<std::size_t>(total), 0.0f);

    const int hopIn = std::max(1, grain / grainsForQuality(quality));
    const int hopOut = std::max(1, static_cast<int>(std::lround(
        static_cast<double>(hopIn) * safeRatio)));

    int inputPos = 0;
    int grainIndex = 0;
    while (inputPos < frames && grainIndex * hopOut < total)
    {
        const int writeAt = grainIndex * hopOut;
        for (int i = 0; i < grain; ++i)
        {
            const int readAt = inputPos + i;
            if (readAt >= frames)
                break;
            const int outAt = writeAt + i;
            if (outAt >= total)
                break;
            const float weight = window_[static_cast<std::size_t>(
                i * kWindowSize / grain)];
            out[static_cast<std::size_t>(outAt)] += in[static_cast<std::size_t>(readAt)] * weight;
            norm[static_cast<std::size_t>(outAt)] += weight;
        }
        inputPos += hopIn;
        ++grainIndex;
    }

    for (int i = 0; i < total; ++i)
    {
        const float sum = norm[static_cast<std::size_t>(i)];
        if (sum > 1e-5f)
            out[static_cast<std::size_t>(i)] /= sum;
        else
            out[static_cast<std::size_t>(i)] = 0.0f;
    }

    outFrames = std::min(total, static_cast<int>(wanted));
    return true;
}

bool AkaiZ48TimeStretch::makeStretchedAsset(const abd::rompler::WaveAsset& source,
                                            abd::rompler::WaveAsset& destination,
                                            int mode, int amount, int quality,
                                            int originalBpm, int targetBpm) const
{
    const int frames = source.frameCount();
    if (frames <= 0 || frames > kMaxFrames)
        return false;

    const float ratio = effectiveRatio(mode, amount, quality, originalBpm, targetBpm);
    destination = source;
    destination.handle = abd::rompler::kInvalidWaveHandle;
    destination.waveId = source.waveId + ratioSuffix(ratio, quality);
    destination.name = source.name;

    if (std::fabs(ratio - 1.0f) < 1e-4f)
    {
        destination.sampleDataL = source.sampleDataL;
        destination.sampleDataR = source.sampleDataR;
        destination.loopStart = source.loopStart;
        destination.loopEnd = source.loopEnd;
        return true;
    }

    const int capacity = std::min(kMaxFrames, static_cast<int>(std::ceil(
        static_cast<double>(frames) * ratio)) + kWindowSize);
    int outFrames = 0;
    destination.sampleDataL.assign(static_cast<std::size_t>(capacity), 0.0f);
    if (!stretchMono(source.dataL(), frames, ratio, quality,
                     destination.sampleDataL.data(), capacity, outFrames))
        return false;
    destination.sampleDataL.resize(static_cast<std::size_t>(outFrames));

    if (source.isStereo && source.dataR() != nullptr)
    {
        destination.sampleDataR.assign(static_cast<std::size_t>(capacity), 0.0f);
        if (!stretchMono(source.dataR(), frames, ratio, quality,
                         destination.sampleDataR.data(), capacity, outFrames))
            return false;
        destination.sampleDataR.resize(static_cast<std::size_t>(outFrames));
    }
    else
    {
        destination.sampleDataR.clear();
        destination.isStereo = false;
    }

    const double scale = static_cast<double>(destination.frameCount()) /
                         static_cast<double>(frames);
    destination.loopStart = std::clamp(static_cast<int>(std::lround(
        static_cast<double>(source.loopStart) * scale)), 0,
        std::max(0, destination.frameCount() - 1));
    destination.loopEnd = std::clamp(static_cast<int>(std::lround(
        static_cast<double>(source.loopEnd) * scale)), destination.loopStart,
        destination.frameCount());
    return true;
}

} // namespace abd::synth::akai_z48
