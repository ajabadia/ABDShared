#include "MikroViusCore.h"
#include "DspCore/DspSafety.h"

#include <algorithm>
#include <cmath>
#include <cstring>

#if defined(__SSE__) || defined(_M_X64) || (defined(_M_IX86_FP) && _M_IX86_FP >= 1)
#include <xmmintrin.h>
#include <pmmintrin.h>
#define ABD_MVIU_HAS_SSE_FTZ 1
#else
#define ABD_MVIU_HAS_SSE_FTZ 0
#endif

namespace abd::mikrovius
{

namespace
{
struct ScopedFtzDaz
{
#if ABD_MVIU_HAS_SSE_FTZ
    unsigned int prevMxcsr { _mm_getcsr() };
    ScopedFtzDaz() noexcept { _mm_setcsr(prevMxcsr | 0x8040u); }
    ~ScopedFtzDaz() noexcept { _mm_setcsr(prevMxcsr); }
#else
    ScopedFtzDaz() noexcept = default;
#endif
};

inline float sanitizeRtSample(float s) noexcept
{
    if (!std::isfinite(s) || std::fabs(s) > 16.0f)
        return 0.0f;
    return abd::dsp::flushDenorm(s);
}
} // namespace

MikroViusCore::MikroViusCore() noexcept
    : patch_(makeInitPatch())
{
}

void MikroViusCore::prepare(double sampleRate, int /*maxBlockSize*/) noexcept
{
    sampleRate_ = (sampleRate > 8000.0) ? sampleRate : 44100.0;
    (void)MikroViusSharedTables::instance();
    for (auto& v : voices_)
        v.prepare(sampleRate_);
    fx_.prepare(sampleRate_);
    arp_.prepare(sampleRate_);
    prepared_ = true;
    reset();
}

void MikroViusCore::reset() noexcept
{
    for (auto& v : voices_)
        v.reset();
    fx_.reset();
    arp_.reset();
    lastArpPattern_ = -1;
    arpWasEnabled_ = false;
    ageCounter_ = 1;
    lastMonoPitch_ = 60.0f;
    sustainDown_ = false;
    monoStackSize_ = 0;
    syncArpFromPatch();
}

void MikroViusCore::setMaxVoices(int maxVoices) noexcept
{
    maxVoices_ = std::clamp(maxVoices, 1, kMaxConfigurableVoices);
    for (int i = maxVoices_; i < kMaxConfigurableVoices; ++i)
        voices_[static_cast<std::size_t>(i)].reset();
}

void MikroViusCore::loadPatch(const MikroViusPatch& patch) noexcept
{
    patch_ = patch;
    lastArpPattern_ = -1;
    syncArpFromPatch();
    fx_.wake();
}

void MikroViusCore::setParamByte(int index, std::uint8_t value) noexcept
{
    if (index >= 0 && index < kPatchSize)
    {
        patch_.bytes[static_cast<std::size_t>(index)] = static_cast<std::uint8_t>(value & 0x7Fu);
        if (index >= param::kArpMode && index <= param::kArpClock)
            syncArpFromPatch();
        fx_.wake();
    }
}

void MikroViusCore::setShimmerByte(int index, std::uint8_t value) noexcept
{
    if (index >= 0 && index < kShimmerSize)
    {
        patch_.shim[static_cast<std::size_t>(index)] = static_cast<std::uint8_t>(value & 0x7Fu);
        fx_.wake();
    }
}

int MikroViusCore::allocateVoiceSlot() noexcept
{
    for (int i = 0; i < maxVoices_; ++i)
    {
        if (!voices_[static_cast<std::size_t>(i)].active)
            return i;
    }

    int best = -1;
    std::uint32_t oldestAge = 0xFFFFFFFFu;
    for (int i = 0; i < maxVoices_; ++i)
    {
        const auto& v = voices_[static_cast<std::size_t>(i)];
        if (!v.gate && v.age < oldestAge)
        {
            oldestAge = v.age;
            best = i;
        }
    }
    if (best >= 0)
        return best;

    best = 0;
    oldestAge = voices_[0].age;
    for (int i = 1; i < maxVoices_; ++i)
    {
        if (voices_[static_cast<std::size_t>(i)].age < oldestAge)
        {
            oldestAge = voices_[static_cast<std::size_t>(i)].age;
            best = i;
        }
    }
    return best;
}

int MikroViusCore::activeVoiceCount() const noexcept
{
    int count = 0;
    for (int i = 0; i < maxVoices_; ++i)
        if (voices_[static_cast<std::size_t>(i)].active)
            ++count;
    return count;
}

bool MikroViusCore::isIdle() const noexcept
{
    return activeVoiceCount() == 0 && !arp_.isActive() && fx_.isSilent();
}

void MikroViusCore::renderSubBlock(float* outL, float* outR, int n) noexcept
{
    std::memset(outL, 0, sizeof(float) * static_cast<std::size_t>(n));
    std::memset(outR, 0, sizeof(float) * static_cast<std::size_t>(n));

    if (arp_.isEnabled())
    {
        arp_.setTempoBPM(static_cast<float>(std::clamp(ctrl_.bpm, 30.0, 300.0)));
        arp_.generate(n, [&](const abd::synth::Arpeggiator::NoteEvent& ev) noexcept {
            if (ev.isNoteOn)
                triggerVoiceNoteOn(ev.note, ev.velocity, 0);
            else
                triggerVoiceNoteOff(ev.note, 0);
        });
    }

    const auto& tables = MikroViusSharedTables::instance();
    const float fs = static_cast<float>(sampleRate_);

    for (int i = 0; i < maxVoices_; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (!v.active)
            continue;
        // MPE member notes carry their own bend and pressure; a master-channel
        // voice (channel 0) keeps the global offsets, so normal mode does not move.
        ControlOffsets vctrl = ctrl_;
        if (mpeActive_ && v.channel > 0)
        {
            vctrl.mpePitchBend = chanBend_[static_cast<std::size_t>(v.channel)];
            vctrl.mpePressure = chanPress_[static_cast<std::size_t>(v.channel)];
            vctrl.aftertouch = vctrl.mpePressure;
        }
        (void)v.processBlock(outL, outR, n, fs, patch_, vctrl, tables);
    }

    fx_.processBlock(outL, outR, n, patch_, ctrl_.bpm, tables);
}

bool MikroViusCore::render(float* outL, float* outR, int numSamples) noexcept
{
    if (outL == nullptr || outR == nullptr || numSamples <= 0)
        return false;

    const ScopedFtzDaz ftzGuard;
    (void)ftzGuard;

    if (!prepared_)
        prepare(sampleRate_, numSamples);

    if (isIdle())
        return false;

    int offset = 0;
    while (offset < numSamples)
    {
        const int chunk = std::min(kControlBlockFrames, numSamples - offset);
        renderSubBlock(outL + offset, outR + offset, chunk);
        offset += chunk;
    }

    for (int i = 0; i < numSamples; ++i)
    {
        outL[i] = sanitizeRtSample(outL[i]);
        outR[i] = sanitizeRtSample(outR[i]);
    }

    return true;
}

} // namespace abd::mikrovius
