#include "Emulator1SoundEngine.h"

#include <algorithm>
#include <cmath>

namespace abd::emulator1
{
namespace
{
constexpr float kTwoPi = 6.28318530717958647692f;
} // namespace

Emulator1SoundEngine::Emulator1SoundEngine() noexcept
{
    for (int i = 0; i < kFallbackFrames; ++i)
    {
        const float ph = (kTwoPi * static_cast<float>(i)) / static_cast<float>(kFallbackFrames);
        fallbackWave_[static_cast<std::size_t>(i)] =
            0.60f * std::sin(ph) + 0.25f * std::sin(2.0f * ph) + 0.12f * std::sin(3.0f * ph);
    }
    setCurrentPresetName("E1 Warm Organ (Init)");
}

void Emulator1SoundEngine::attachWavePool(abd::rompler::RomplerWavePool* pool) noexcept { waveHandles_.attachPool(pool); }
void Emulator1SoundEngine::adoptWaveHandles(std::vector<abd::rompler::WaveHandle> handles) { waveHandles_.adopt(std::move(handles)); }

void Emulator1SoundEngine::releaseActiveWaves() noexcept
{
    allNotesOff();
    for (auto& z : zones_) z = Zone{};
    banks_ = {};
    params_.naturalReleaseLower = false;
    params_.naturalReleaseUpper = false;
    params_.soundModeLower = 0;
    params_.soundModeUpper = 0;
    waveHandles_.releaseAll();
}

bool Emulator1SoundEngine::applyZone(int zoneIndex, const ZoneFields& fields, abd::rompler::WaveHandle handle) noexcept
{
    if (zoneIndex < 0 || zoneIndex >= kZoneCount) return false;
    auto& z = zones_[static_cast<std::size_t>(zoneIndex)];
    z.fields = fields;
    z.handle = handle;
    z.occupied = (handle != abd::rompler::kInvalidWaveHandle);
    const int half = std::clamp(fields.half, 0, 1);
    const int st = std::clamp(fields.soundType, 0, 2);
    banks_[static_cast<std::size_t>(half)].soundType = st;
    if (half == 0) params_.soundModeLower = st;
    else params_.soundModeUpper = st;
    const bool nat = fields.naturalRelease || fields.loopRelease;
    banks_[static_cast<std::size_t>(half)].naturalRelease = nat;
    if (half == 0) params_.naturalReleaseLower = nat;
    else params_.naturalReleaseUpper = nat;
    return true;
}

void Emulator1SoundEngine::applyBankState(int half, int soundType, bool naturalRelease, int keysPerZone) noexcept
{
    if (half < 0 || half > 1) return;
    auto& b = banks_[static_cast<std::size_t>(half)];
    b.soundType = std::clamp(soundType, 0, 2);
    b.naturalRelease = naturalRelease;
    b.keysPerZone = std::clamp(keysPerZone, 1, 25);
    if (half == 0) { params_.naturalReleaseLower = naturalRelease; params_.soundModeLower = b.soundType; }
    else { params_.naturalReleaseUpper = naturalRelease; params_.soundModeUpper = b.soundType; }
}

bool Emulator1SoundEngine::hasMountedZones() const noexcept
{
    for (const auto& z : zones_) if (z.occupied) return true;
    return false;
}

void Emulator1SoundEngine::prepare(double sampleRate, int) noexcept
{
    sampleRate_ = (sampleRate > 1000.0) ? sampleRate : 44100.0;
    for (auto& v : voices_)
    {
        v.filter.prepare(sampleRate_);
        v.filter.setPoleMode(0);
        v.filter.setSubMode(0);
        v.filter.setResonance(0.05f);
    }
    reset();
}

void Emulator1SoundEngine::reset() noexcept
{
    for (auto& v : voices_)
    {
        v.active = false;
        v.gateHeld = false;
        v.sustHeld = false;
        v.fadingOut = false;
        v.stage = VoiceStage::Idle;
        v.cutGain = 1.0f;
        v.phase = 0.0;
        v.filter.reset();
    }
    lfoPhase_ = 0.0;
    sustainDown_ = false;
}

int Emulator1SoundEngine::findZone(int note) const noexcept
{
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& z = zones_[static_cast<std::size_t>(i)];
        if (z.occupied && note >= z.fields.lowKey && note <= z.fields.highKey) return i;
    }
    for (int i = 0; i < kZoneCount; ++i) if (zones_[static_cast<std::size_t>(i)].occupied) return i;
    return -1;
}

int Emulator1SoundEngine::findZoneForHalf(int note, int half) const noexcept
{
    for (int i = 0; i < kZoneCount; ++i)
    {
        const auto& z = zones_[static_cast<std::size_t>(i)];
        if (z.occupied && z.fields.half == half && note >= z.fields.lowKey && note <= z.fields.highKey) return i;
    }
    for (int i = 0; i < kZoneCount; ++i)
        if (zones_[static_cast<std::size_t>(i)].occupied && zones_[static_cast<std::size_t>(i)].fields.half == half) return i;
    return -1;
}

int Emulator1SoundEngine::allocateVoice(int half) noexcept
{
    const bool dyn = params_.dynamicAllocation;
    const int lo = dyn ? 0 : (half == 0 ? 0 : 5);
    const int hi = dyn ? kMaxVoices : (half == 0 ? 5 : 8);
    const int mask = params_.channelMask & 0xFF;
    int firstFree = -1;
    int oldest = -1;
    std::uint64_t oldestAge = 0;
    for (int i = lo; i < hi; ++i)
    {
        if (((mask >> i) & 1) == 0) continue;
        const auto& v = voices_[static_cast<std::size_t>(i)];
        if (!v.active) { firstFree = i; break; }
        if (oldest < 0 || v.age < oldestAge || (v.gateHeld == false && voices_[static_cast<std::size_t>(oldest)].gateHeld))
        {
            if (oldest < 0 || v.age < oldestAge) { oldest = i; oldestAge = v.age; }
        }
    }
    if (firstFree >= 0) return firstFree;
    return oldest;
}

bool Emulator1SoundEngine::zoneHasLoop(const ZoneFields& z) const noexcept
{
    return z.loop && z.loopLength >= 4 && z.loopEnd > z.loopStart;
}

int Emulator1SoundEngine::localKeyFor(const ZoneFields& z, int note) const noexcept
{
    const int base = (z.baseMidi >= 0) ? z.baseMidi : std::clamp(z.rootKey - 12, 0, 115);
    return std::clamp(note - base, 0, 24);
}

float Emulator1SoundEngine::readSample(const Voice& v, double phase) const noexcept
{
    if (v.zoneIndex >= 0 && waveHandles_.pool() != nullptr)
    {
        const auto& z = zones_[static_cast<std::size_t>(v.zoneIndex)];
        if (const auto* w = waveHandles_.pool()->get(z.handle))
        {
            const int nFrames = w->frameCount();
            if (nFrames <= 0 || w->sampleDataL.empty()) return 0.0f;
            // Hardware Zero-Order Hold (ZOH) clocked by variable 10-bit timer (no linear interpolation)
            const int i0 = std::clamp(static_cast<int>(phase), 0, nFrames - 1);
            return w->sampleDataL[static_cast<std::size_t>(i0)];
        }
    }
    const int idx0 = ((static_cast<int>(phase) % kFallbackFrames) + kFallbackFrames) % kFallbackFrames;
    const int idx1 = (idx0 + 1) % kFallbackFrames;
    const float frac = static_cast<float>(phase - std::floor(phase));
    return fallbackWave_[static_cast<std::size_t>(idx0)] * (1.0f - frac)
         + fallbackWave_[static_cast<std::size_t>(idx1)] * frac;
}

bool Emulator1SoundEngine::effectiveNatural(int half) const noexcept
{
    const bool bankNat = (half == 0) ? params_.naturalReleaseLower : params_.naturalReleaseUpper;
    if (bankNat) return true;
    if (!params_.releasePedalDown) return false;
    return params_.releasePedalAssign == 2 || params_.releasePedalAssign == half;
}

void Emulator1SoundEngine::releaseVoice(Voice& v) noexcept
{
    if (!v.active) return;
    if (effectiveNatural(v.half))
    {
        if ((v.stage == VoiceStage::Attack || v.stage == VoiceStage::Loop) && v.zoneIndex >= 0)
        {
            const auto& z = zones_[static_cast<std::size_t>(v.zoneIndex)];
            if (zoneHasLoop(z.fields))
                v.phase = static_cast<double>(z.fields.loopEnd);
        }
        v.stage = VoiceStage::Tail;
    }
    else
    {
        v.fadingOut = true;
        v.stage = VoiceStage::Tail;
    }
}

void Emulator1SoundEngine::noteOff(int midiNote) noexcept
{
    for (auto& v : voices_)
    {
        if (!v.active || v.triggerNote != midiNote || !v.gateHeld) continue;
        v.gateHeld = false;
        if (sustainDown_) v.sustHeld = true;
        else releaseVoice(v);
    }
}

void Emulator1SoundEngine::allNotesOff() noexcept
{
    for (auto& v : voices_)
    {
        v.active = false;
        v.gateHeld = false;
        v.sustHeld = false;
        v.fadingOut = false;
        v.stage = VoiceStage::Idle;
        v.cutGain = 1.0f;
    }
    sustainDown_ = false;
}

void Emulator1SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (down) return;
    for (auto& v : voices_)
    {
        if (v.active && v.sustHeld)
        {
            v.sustHeld = false;
            if (!v.gateHeld) releaseVoice(v);
        }
    }
}

int Emulator1SoundEngine::getActiveVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& v : voices_) if (v.active) ++count;
    return count;
}

} // namespace abd::emulator1
