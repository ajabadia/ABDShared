#include "TrDigitalPcmBanks.h"
#include "TrP4PcmGenerators.h"

#include <algorithm>
#include <cmath>

namespace abd::trdrums
{
namespace
{
inline float softClip(float x) noexcept
{
    return std::clamp(x * (1.5f - 0.5f * x * x), -1.0f, 1.0f);
}
} // namespace

TrDigitalPcmBanks::TrDigitalPcmBanks() : pcm_(std::make_unique<PcmTable>()) {}
TrDigitalPcmBanks::~TrDigitalPcmBanks() = default;
TrDigitalPcmBanks::TrDigitalPcmBanks(TrDigitalPcmBanks&&) noexcept = default;
TrDigitalPcmBanks& TrDigitalPcmBanks::operator=(TrDigitalPcmBanks&&) noexcept = default;

void TrDigitalPcmBanks::prepare(double sampleRate) noexcept
{
    if (!pcm_) pcm_ = std::make_unique<PcmTable>();
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    generate707(sampleRate_);
    generate727(sampleRate_);
    generate505(sampleRate_);
    generate626(sampleRate_);
    for (int p = 0; p < kPadCount; ++p)
    {
        generateSp12Pad((*pcm_)[4][p].data(), p, sampleRate_);
        generateDmxPad((*pcm_)[5][p].data(), p, sampleRate_);
        generateRz1Pad((*pcm_)[6][p].data(), p, sampleRate_);
    }
    reset();
}

void TrDigitalPcmBanks::reset() noexcept
{
    for (auto& v : voices_) v = {};
}

void TrDigitalPcmBanks::trigger(int model, int pad, float level, float rate, int muteGroup) noexcept
{
    if (!pcm_) return;
    const int m = std::clamp(model, 0, kModelCount - 1);
    const int p = std::clamp(pad, 0, kPadCount - 1);
    if (muteGroup > 0)
    {
        for (auto& v : voices_)
            if (v.active && v.group == muteGroup) v.active = false;
    }
    Voice* slot = &voices_[0];
    for (auto& v : voices_)
    {
        if (!v.active) { slot = &v; break; }
    }
    slot->data = (*pcm_)[m][p].data();
    slot->pos = 0.0f;
    slot->step = std::clamp(rate, 0.25f, 4.0f);
    slot->gain = std::clamp(level, 0.0f, 2.0f);
    slot->group = muteGroup;
    slot->active = true;
}

bool TrDigitalPcmBanks::render(float* out, int numSamples) noexcept
{
    if (out == nullptr || numSamples <= 0) return false;
    std::fill_n(out, numSamples, 0.0f);
    for (auto& v : voices_)
    {
        if (!v.active || v.data == nullptr) continue;
        for (int i = 0; i < numSamples; ++i)
        {
            const auto idx = static_cast<int>(v.pos);
            if (idx >= kMaxFrames - 1) { v.active = false; break; }
            const float frac = v.pos - static_cast<float>(idx);
            out[i] += (v.data[idx] + (v.data[idx + 1] - v.data[idx]) * frac) * v.gain;
            v.pos += v.step;
            v.gain *= 0.9992f;
            if (v.gain <= kSilenceThreshold) { v.active = false; break; }
        }
    }
    bool produced = false;
    for (int i = 0; i < numSamples; ++i)
    {
        out[i] = std::clamp(out[i], -1.0f, 1.0f);
        produced = produced || (std::fabs(out[i]) > kSilenceThreshold);
    }
    return produced;
}

bool TrDigitalPcmBanks::isIdle() const noexcept
{
    for (const auto& v : voices_) if (v.active) return false;
    return true;
}

int TrDigitalPcmBanks::activeVoiceCount() const noexcept
{
    int n = 0;
    for (const auto& v : voices_) if (v.active) ++n;
    return n;
}

void TrDigitalPcmBanks::generate707(double sr) noexcept
{
    Xorshift32 rng(0x70707071u);
    for (int p = 0; p < kPadCount; ++p)
    {
        float prevN = 0.0f;
        for (int i = 0; i < kMaxFrames; ++i)
        {
            const float t = static_cast<float>(i) / static_cast<float>(sr);
            const float n = rng.nextFloat();
            float v = 0.0f;
            float decay = 15.0f;

            if (p == 0) { // BD1
                decay = 18.0f;
                v = std::sin(2.0f * kPi * (130.0f - 80.0f * t) * t) + 0.15f * (n - prevN);
            } else if (p == 1) { // BD2
                decay = 24.0f;
                v = std::sin(2.0f * kPi * (165.0f - 110.0f * t) * t);
            } else if (p == 2) { // SD1
                decay = 22.0f;
                v = std::sin(2.0f * kPi * 185.0f * t) * 0.45f + (n - prevN) * 0.65f;
            } else if (p == 3) { // SD2
                decay = 28.0f;
                v = std::sin(2.0f * kPi * 235.0f * t) * 0.4f + (n - prevN) * 0.7f;
            } else if (p >= 4 && p <= 6) { // Low, Mid, Hi Tom
                const float f0 = (p == 4) ? 95.0f : ((p == 5) ? 135.0f : 190.0f);
                decay = 12.0f + static_cast<float>(p);
                v = std::sin(2.0f * kPi * (f0 - 25.0f * t) * t);
            } else if (p == 7) { // Rimshot
                decay = 65.0f;
                v = std::sin(2.0f * kPi * 1400.0f * t) * 0.8f + (n - prevN) * 0.2f;
            } else if (p == 8) { // Cowbell
                decay = 20.0f;
                v = (std::sin(2.0f * kPi * 580.0f * t) > 0.0f ? 0.5f : -0.5f) +
                    (std::sin(2.0f * kPi * 840.0f * t) > 0.0f ? 0.5f : -0.5f);
            } else if (p == 9) { // Clap
                decay = 22.0f;
                const float tap = ((i < 300) || (i > 450 && i < 750) || (i > 900)) ? 1.0f : 0.2f;
                v = (n - prevN) * tap;
            } else if (p == 10) { // Tambourine
                decay = 35.0f;
                v = (n - prevN) * ((i % 256 < 32) ? 1.0f : 0.25f);
            } else if (p == 11) { // Closed Hat
                decay = 60.0f;
                v = (n - prevN);
            } else if (p == 12) { // Open Hat
                decay = 9.0f;
                v = (n - prevN);
            } else if (p == 13) { // Crash
                decay = 3.5f;
                v = (n - prevN) * 0.85f + std::sin(2.0f * kPi * 420.0f * t) * 0.15f;
            } else { // Ride / Pedal Hat
                decay = 2.5f;
                v = (n - prevN) * 0.5f + std::sin(2.0f * kPi * 810.0f * t) * 0.5f;
            }
            (*pcm_)[0][p][i] = softClip(v * std::exp(-t * decay));
            prevN = n;
        }
    }
}

void TrDigitalPcmBanks::generate727(double sr) noexcept
{
    Xorshift32 rng(0x72772772u);
    for (int p = 0; p < kPadCount; ++p)
    {
        float prevN = 0.0f;
        for (int i = 0; i < kMaxFrames; ++i)
        {
            const float t = static_cast<float>(i) / static_cast<float>(sr);
            const float n = rng.nextFloat();
            float v = 0.0f;
            float decay = 18.0f;

            if (p == 0) { // Bongo Hi
                decay = 24.0f;
                v = std::sin(2.0f * kPi * (480.0f - 80.0f * t) * t) + (n - prevN) * 0.2f;
            } else if (p == 1) { // Bongo Lo
                decay = 20.0f;
                v = std::sin(2.0f * kPi * (290.0f - 50.0f * t) * t);
            } else if (p == 2) { // Conga Mute Hi
                decay = 50.0f;
                v = std::sin(2.0f * kPi * 350.0f * t) + (n - prevN) * 0.3f;
            } else if (p == 3) { // Conga Open Hi
                decay = 14.0f;
                v = std::sin(2.0f * kPi * (330.0f - 30.0f * t) * t);
            } else if (p == 4) { // Conga Low
                decay = 12.0f;
                v = std::sin(2.0f * kPi * (195.0f - 25.0f * t) * t);
            } else if (p == 5) { // Timbale Hi
                decay = 18.0f;
                v = std::sin(2.0f * kPi * 520.0f * t) * 0.7f + std::sin(2.0f * kPi * 1100.0f * t) * 0.3f;
            } else if (p == 6) { // Timbale Lo
                decay = 16.0f;
                v = std::sin(2.0f * kPi * 360.0f * t) * 0.7f + std::sin(2.0f * kPi * 750.0f * t) * 0.3f;
            } else if (p == 7) { // Agogo Hi
                decay = 15.0f;
                v = std::sin(2.0f * kPi * 1420.0f * t);
            } else if (p == 8) { // Agogo Lo
                decay = 13.0f;
                v = std::sin(2.0f * kPi * 940.0f * t);
            } else if (p == 9) { // Cabasa
                decay = 40.0f;
                v = (n - prevN) * ((i % 128 < 32) ? 1.0f : 0.3f);
            } else if (p == 10) { // Maracas
                decay = 45.0f;
                v = (n - prevN);
            } else if (p == 11) { // Quijada
                decay = 15.0f;
                const float click = (i % 384 < 24) ? 1.0f : 0.1f;
                v = click * std::sin(2.0f * kPi * 850.0f * t) + (n - prevN) * 0.3f;
            } else if (p == 12) { // Short Whistle
                decay = 25.0f;
                v = std::sin(2.0f * kPi * (2400.0f + 120.0f * std::sin(2.0f * kPi * 24.0f * t)) * t);
            } else if (p == 13) { // Long Whistle
                decay = 6.0f;
                v = std::sin(2.0f * kPi * (2350.0f + 140.0f * std::sin(2.0f * kPi * 22.0f * t)) * t);
            } else if (p == 14) { // Star Chime
                decay = 7.0f;
                const float freq = 3200.0f + static_cast<float>((i / 256) * 450);
                v = std::sin(2.0f * kPi * freq * t) * 0.7f + (n - prevN) * 0.3f;
            } else { // Claves
                decay = 55.0f;
                v = std::sin(2.0f * kPi * 2150.0f * t);
            }
            (*pcm_)[1][p][i] = softClip(v * std::exp(-t * decay));
            prevN = n;
        }
    }
}

void TrDigitalPcmBanks::generate505(double sr) noexcept
{
    Xorshift32 rng(0x50550550u);
    for (int p = 0; p < kPadCount; ++p)
    {
        for (int i = 0; i < kMaxFrames; ++i)
        {
            const float t = static_cast<float>(i) / static_cast<float>(sr);
            const float n = rng.nextFloat();
            const float decay = 16.0f + static_cast<float>(p);
            (*pcm_)[2][p][i] = softClip(((*pcm_)[0][p][i] * 0.65f + n * 0.35f) * std::exp(-t * decay));
        }
    }
}

void TrDigitalPcmBanks::generate626(double sr) noexcept
{
    Xorshift32 rng(0x62662662u);
    for (int p = 0; p < kPadCount; ++p)
    {
        for (int i = 0; i < kMaxFrames; ++i)
        {
            const float t = static_cast<float>(i) / static_cast<float>(sr);
            const float n = rng.nextFloat();
            const float decay = 14.0f + static_cast<float>(p % 8);
            const float src = (p < 8) ? (*pcm_)[0][p][i] : (*pcm_)[1][p - 8][i];
            (*pcm_)[3][p][i] = softClip((src * 0.8f + n * 0.2f) * std::exp(-t * decay));
        }
    }
}
} // namespace abd::trdrums
