#include "Mc303SoundEngine.h"

#include <algorithm>
#include <array>

namespace abd::synth::mc303
{
namespace
{
constexpr std::size_t kMaxBankBytes = 256u * 1024u * 1024u;

struct VaFallbackMeta
{
    const char* name;
    int category;
    bool drum;
    std::uint8_t p1Wave;
    bool p2On;
    std::uint8_t p2Wave;
    std::int8_t p2Coarse;
    float p2Fine;
    float cutoffHz;
    float reso;
    float envDepth;
    float atkMs;
    float decMs;
    float sus;
    float relMs;
};

constexpr std::array<VaFallbackMeta, kFactoryVaPresetCount> kVaPresets {{
    { "Init Acid Saw",    0, false, 0, false, 0,  0,  0.0f, 12000.0f, 0.12f, 0.20f, 2.0f, 180.0f, 0.75f, 180.0f },
    { "TB-303 Squelch",   1, false, 1, false, 0,  0,  0.0f,   950.0f, 0.68f, 0.65f, 1.0f, 260.0f, 0.15f, 120.0f },
    { "JP-8000 SuperPad", 2, false, 0, true,  0,  0, 12.0f,  4200.0f, 0.22f, 0.30f, 65.0f, 600.0f, 0.85f, 650.0f },
    { "101 Sub Bass",     1, false, 1, true,  3, -12, 0.0f,  1100.0f, 0.32f, 0.45f, 1.5f, 240.0f, 0.45f, 140.0f },
    { "Rave Hoover",      3, false, 0, true,  1, -12, 18.0f, 5400.0f, 0.40f, 0.42f, 8.0f, 380.0f, 0.70f, 260.0f },
    { "Classic E.Piano",  4, false, 3, true,  2, 12,  5.0f,  3600.0f, 0.08f, 0.35f, 1.0f, 950.0f, 0.25f, 320.0f },
    { "TR-909 Fallback",  5, true,  0, false, 0,  0,  0.0f, 16000.0f, 0.10f, 0.00f, 0.5f, 220.0f, 0.00f, 150.0f },
    { "TR-808 Fallback",  5, true,  3, false, 0,  0,  0.0f, 14000.0f, 0.12f, 0.00f, 0.5f, 320.0f, 0.00f, 200.0f },
}};
} // namespace

void populateFallbackDrumPads(Mc303PatchState& st, bool is808) noexcept
{
    for (int n = 0; n < 128; ++n)
    {
        auto& pad = st.drumPads[static_cast<std::size_t>(n)];
        pad = Mc303DrumPadParams {};
        pad.rootKey = static_cast<std::uint8_t>(n);
        pad.vaKind = 5;
        pad.decayMs = is808 ? 280.0f : 220.0f;
        pad.cutoffHz = 14000.0f;
    }
    auto setPad = [&](int note, std::uint8_t kind, int root, float cut, float dec, std::uint8_t mute) {
        auto& pad = st.drumPads[static_cast<std::size_t>(note)];
        pad.vaKind = kind;
        pad.rootKey = static_cast<std::uint8_t>(root);
        pad.cutoffHz = cut;
        pad.decayMs = dec;
        pad.muteGroup = mute;
    };
    setPad(35, 0, 34, is808 ? 480.0f : 650.0f, is808 ? 420.0f : 280.0f, 0);
    setPad(36, 0, 36, is808 ? 520.0f : 720.0f, is808 ? 480.0f : 310.0f, 0);
    setPad(38, 1, 52, 8500.0f, is808 ? 210.0f : 240.0f, 0);
    setPad(39, 3, 60, 6200.0f, 260.0f, 0);
    setPad(42, 2, 78, 16000.0f, 55.0f, 1);
    setPad(44, 2, 76, 15000.0f, 75.0f, 1);
    setPad(46, 2, 78, 17500.0f, 480.0f, 1);
    setPad(45, 4, 43, 1800.0f, 320.0f, 0);
    setPad(47, 4, 48, 2200.0f, 280.0f, 0);
    setPad(50, 4, 53, 2800.0f, 240.0f, 0);
    setPad(49, 2, 84, 18000.0f, 950.0f, 0);
    setPad(51, 2, 86, 16000.0f, 650.0f, 0);
    setPad(56, 5, 67, 4200.0f, 160.0f, 0);
}

Mc303SoundEngine::Mc303SoundEngine()
{
    loadFactoryPreset(0);
}

void Mc303SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
    maxBlockSize_ = std::clamp(maxBlockSize, 16, kMaxBlockSamples);
    smoothAlpha_ = 1.0f - std::exp(-1.0f / static_cast<float>(0.008 * sampleRate_));
    for (auto& v : voices_)
        v.prepare(sampleRate_);
    reverb_.prepare(sampleRate_);
    chorus_.prepare(sampleRate_);
    delay_.prepare(sampleRate_);
    arpeggiator_.prepare(sampleRate_);
    reset();
}

void Mc303SoundEngine::reset() noexcept
{
    for (auto& v : voices_)
        v.reset();
    allocator_.reset();
    arpeggiator_.reset();
    nrpn_.reset();
    nrpnTimeoutSamples_ = 0;
    reverb_.reset();
    chorus_.reset();
    delay_.reset();
    transport_ = {};
    modInputs_.fill(0.0f);
    sustainDown_ = false;
    expression01_ = 1.0f;
    modWheel01_ = 0.0f;
    midiPitchBendSt_ = 0.0f;
    channelAftertouch01_ = 0.0f;
    polyAftertouch_.fill(0.0f);
    bankSelectMsb_ = 0u;
    bankSelectLsb_ = 0u;
    smoothCutoffHz_ = state_.tvfCutoffHz;
    smoothReso_ = state_.tvfResonance;
    smoothLevel_ = state_.toneLevel;
    smoothPan_ = state_.tonePan;
    smoothPitchBendSt_ = 0.0f;
    lastNote_ = 60;
    triggerCounter_ = 0;
    circuitBreakerTripped_ = false;
    fxTailSilentSamples_ = static_cast<int>(sampleRate_ * 0.25);
    revWasActive_ = false;
    choWasActive_ = false;
    dlyWasActive_ = false;
}

const char* Mc303SoundEngine::getFactoryPresetName(int index) const noexcept
{
    if (index < 0) return "";
    if (bankIndex_.isValid())
    {
        const int tc = bankIndex_.getToneCount();
        const int kc = bankIndex_.getDrumKitCount();
        if (index < tc)
        {
            const auto* t = bankIndex_.getTone(index);
            return t ? t->name.c_str() : "";
        }
        if (index < tc + kc)
        {
            const auto* k = bankIndex_.getDrumKit(index - tc);
            return k ? k->name.c_str() : "";
        }
        index -= (tc + kc);
    }
    if (index < 0 || index >= kFactoryVaPresetCount) return "";
    return kVaPresets[static_cast<std::size_t>(index)].name;
}

int Mc303SoundEngine::getFactoryPresetCategory(int index) const noexcept
{
    if (index < 0) return 0;
    if (bankIndex_.isValid())
    {
        const int tc = bankIndex_.getToneCount();
        const int kc = bankIndex_.getDrumKitCount();
        if (index < tc) return 0;
        if (index < tc + kc) return 5;
        index -= (tc + kc);
    }
    if (index < 0 || index >= kFactoryVaPresetCount) return 0;
    return kVaPresets[static_cast<std::size_t>(index)].category;
}

bool Mc303SoundEngine::isFactoryPresetDrumMode(int index) const noexcept
{
    if (index < 0) return false;
    if (bankIndex_.isValid())
    {
        const int tc = bankIndex_.getToneCount();
        const int kc = bankIndex_.getDrumKitCount();
        if (index < tc) return false;
        if (index < tc + kc) return true;
        index -= (tc + kc);
    }
    if (index < 0 || index >= kFactoryVaPresetCount) return false;
    return kVaPresets[static_cast<std::size_t>(index)].drum;
}

const char* Mc303SoundEngine::getCurrentPresetName() const noexcept
{
    return getFactoryPresetName(currentPresetIndex_);
}

void Mc303SoundEngine::releaseAllWaveHandles() noexcept
{
    for (auto& h : melodicHandles_)
    {
        if (h != abd::rompler::kInvalidWaveHandle) wavePool_.release(h);
        h = abd::rompler::kInvalidWaveHandle;
    }
    for (auto& h : drumHandles_)
    {
        if (h != abd::rompler::kInvalidWaveHandle) wavePool_.release(h);
        h = abd::rompler::kInvalidWaveHandle;
    }
}

bool Mc303SoundEngine::loadVaFallbackPresetNoAlloc(int vaIdx) noexcept
{
    if (vaIdx < 0 || vaIdx >= kFactoryVaPresetCount) return false;
    const int bankOffset = bankIndex_.isValid() ? (bankIndex_.getToneCount() + bankIndex_.getDrumKitCount()) : 0;
    currentPresetIndex_ = bankOffset + vaIdx;
    vaFallbackActive_ = true;
    releaseAllWaveHandles();
    const auto& p = kVaPresets[static_cast<std::size_t>(vaIdx)];

    state_ = Mc303PatchState {};
    state_.partials[0].enabled = true;
    state_.partials[0].vaWaveform = p.p1Wave;
    state_.partials[0].level = 0.85f;
    state_.partials[1].enabled = p.p2On;
    state_.partials[1].vaWaveform = p.p2Wave;
    state_.partials[1].coarseSt = p.p2Coarse;
    state_.partials[1].fineCents = p.p2Fine;
    state_.partials[1].level = p.p2On ? 0.65f : 0.0f;

    state_.tvfCutoffHz = p.cutoffHz;
    state_.tvfResonance = p.reso;
    state_.tvfEnvDepth = p.envDepth;
    state_.tvaEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, p.atkMs, p.decMs * 0.35f, p.decMs, p.relMs, 1.0f, 0.9f, p.sus, 0.0f);
    state_.tvfEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, p.atkMs, p.decMs * 0.4f, p.decMs, p.relMs, 1.0f, 0.8f, p.sus * 0.7f, 0.0f);

    state_.drumMode = p.drum;
    populateFallbackDrumPads(state_, vaIdx == 7);
    return true;
}

bool Mc303SoundEngine::loadFactoryPreset(int index) noexcept
{
    if (index < 0) return false;
    int vaIdx = index;
    if (bankIndex_.isValid())
    {
        const int tc = bankIndex_.getToneCount();
        const int kc = bankIndex_.getDrumKitCount();
        if (index < tc) return loadBankTonePreset(index);
        if (index < tc + kc) return loadBankDrumKitPreset(index - tc, index);
        vaIdx = index - (tc + kc);
    }
    return loadVaFallbackPresetNoAlloc(vaIdx);
}

bool Mc303SoundEngine::mountBankFromFile(const std::string& filePath)
{
    unmountBank();
    if (!bankIndex_.indexFromFilePath(filePath, "roland_mc303")) return false;
    (void)loadFactoryPreset(0);
    return true;
}

bool Mc303SoundEngine::mountBankFromMemory(const void* data, std::size_t sizeBytes)
{
    unmountBank();
    if (data == nullptr || sizeBytes == 0 || sizeBytes > kMaxBankBytes) return false;
    if (!bankIndex_.indexFromMemory(data, sizeBytes, "roland_mc303", true)) return false;
    (void)loadFactoryPreset(0);
    return true;
}

void Mc303SoundEngine::unmountBank() noexcept
{
    releaseAllWaveHandles();
    for (auto& v : voices_)
        v.reset();
    bankIndex_.clear();
    wavePool_.clear();
}

} // namespace abd::synth::mc303