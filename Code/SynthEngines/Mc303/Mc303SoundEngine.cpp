#include "Mc303SoundEngine.h"

#include <algorithm>
#include <array>
#include <cerrno>
#include <charconv>
#include <cstdio>
#include <cstdlib>
#include <cstring>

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
    setPad(35, 0, 34, is808 ? 480.0f : 650.0f, is808 ? 420.0f : 280.0f, 0); // Acoustic BD
    setPad(36, 0, 36, is808 ? 520.0f : 720.0f, is808 ? 480.0f : 310.0f, 0); // Kick
    setPad(38, 1, 52, 8500.0f, is808 ? 210.0f : 240.0f, 0);                 // Snare
    setPad(39, 3, 60, 6200.0f, 260.0f, 0);                                  // Clap
    setPad(42, 2, 78, 16000.0f, 55.0f, 1);                                  // Closed HH (muteGroup 1)
    setPad(44, 2, 76, 15000.0f, 75.0f, 1);                                  // Pedal HH (muteGroup 1)
    setPad(46, 2, 78, 17500.0f, 480.0f, 1);                                 // Open HH (muteGroup 1)
    setPad(45, 4, 43, 1800.0f, 320.0f, 0);                                  // Low Tom
    setPad(47, 4, 48, 2200.0f, 280.0f, 0);                                  // Mid Tom
    setPad(50, 4, 53, 2800.0f, 240.0f, 0);                                  // High Tom
    setPad(49, 2, 84, 18000.0f, 950.0f, 0);                                 // Crash
    setPad(51, 2, 86, 16000.0f, 650.0f, 0);                                 // Ride
    setPad(56, 5, 67, 4200.0f, 160.0f, 0);                                  // Cowbell
}

constexpr const char* kSerializableKeys[] = {
    "p1.on", "p1.wave", "p1.coarse", "p1.level", "p1.fine", "p1.pan",
    "p1.velLo", "p1.velHi", "p1.pitchEnvDepth", "p1.pitchAttack", "p1.pitchDecay",
    "p2.on", "p2.wave", "p2.coarse", "p2.level", "p2.fine", "p2.pan",
    "p2.velLo", "p2.velHi", "p2.pitchEnvDepth", "p2.pitchAttack", "p2.pitchDecay",
    "part.balance", "tvf.cutoff", "tvf.resonance", "tvf.envDepth",
    "tvf.p1CutoffOffset", "tvf.p2CutoffOffset", "tvf.keyfollow", "tvf.velSens",
    "tvf.attack", "tvf.decay", "tvf.sustain", "tvf.release",
    "tva.attack", "tva.decay", "tva.sustain", "tva.release", "tva.t2", "tva.l1", "tva.l2", "tva.velSens", "tva.panKeyfollow",
    "tone.pan", "tone.level", "lfo.rate", "lfo.depth", "lfo.delay", "lfo.waveform",
    "lfo.bpmSync", "lfo.toTvf", "lfo.toTva", "voice.mono", "voice.portaOn",
    "voice.portaTime", "voice.legato", "voice.bendRange", "voice.octaveShift",
    "fx.reverbSend", "fx.chorusSend", "fx.delaySend", "fx.reverbMacro", "fx.reverbTime",
    "fx.chorusMacro", "fx.delayMacro", "fx.delayTime", "fx.delayFeedback", "fx.bypassInternal",
    "mode.drum", "drum.selectedNote",
    "drum.padPitch", "drum.padLevel", "drum.padPan", "drum.padReverb", "drum.padChorus",
    "drum.padMuteGroup", "drum.padWave", "drum.padTrigger", "drum.padCutoff",
    "drum.padResonance", "drum.padAttack", "drum.padDecay"
};
} // namespace

Mc303SoundEngine::Mc303SoundEngine()
{
    loadFactoryPreset(0);
}

void Mc303SoundEngine::prepare(double sampleRate, int maxBlockSize) noexcept
{
    sampleRate_ = (sampleRate >= 8000.0 && sampleRate <= 384000.0) ? sampleRate : 44100.0;
    maxBlockSize_ = std::clamp(maxBlockSize, 16, kMaxBlockSamples);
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
        try
        {
            const int tc = bankIndex_.getToneCount();
            const int kc = bankIndex_.getDrumKitCount();
            if (index < tc)
            {
                const auto* t = bankIndex_.getTone(index);
                if (!t) return false;
                currentPresetIndex_ = index;
                vaFallbackActive_ = false;
                state_ = Mc303PatchState {};
                state_.drumMode = false;
                state_.tvfCutoffHz = (t->partials[0].cutoffHz > 20.0f) ? t->partials[0].cutoffHz : 14000.0f;
                state_.tvfResonance = std::clamp(t->partials[0].resonance, 0.0f, 0.95f);
                state_.tvfEnvDepth = 0.12f;
                state_.tvaEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, 2.0f, 80.0f, 220.0f, 180.0f, 1.0f, 0.95f, 0.85f, 0.0f);
                state_.tvfEnv = abd::rompler::makeEnv4T4L(0.0f, 0.0f, 2.0f, 100.0f, 240.0f, 180.0f, 1.0f, 0.85f, 0.70f, 0.0f);
                releaseAllWaveHandles();
                std::uint16_t nextSlot = 0;

            for (std::size_t pIdx = 0; pIdx < 2; ++pIdx)
            {
                auto& dst = state_.partials[pIdx];
                dst.enabled = false;
                dst.splitCount = 0;
                const std::string& wId = t->partialWaveIds[pIdx];
                if (!t->partials[pIdx].enabled || wId.empty())
                    continue;

                struct SplitRef { int rootKey; std::string id; };
                std::vector<SplitRef> found;
                const auto nPos = wId.rfind("_n");
                if (wId.rfind("w_w", 0) == 0 && nPos != std::string::npos)
                {
                    const std::string prefix = wId.substr(0, nPos + 2);
                    const int wc = bankIndex_.getWaveDescriptorCount();
                    for (int wi = 0; wi < wc; ++wi)
                    {
                        const auto* wd = bankIndex_.getWaveDescriptor(wi);
                        if (wd && wd->id.rfind(prefix, 0) == 0)
                            found.push_back({ wd->rootKey, wd->id });
                    }
                    std::sort(found.begin(), found.end(), [](const SplitRef& a, const SplitRef& b) { return a.rootKey < b.rootKey; });
                }
                if (found.empty())
                {
                    const auto* wd = bankIndex_.findWaveDescriptor(wId);
                    found.push_back({ wd ? wd->rootKey : 60, wId });
                }

                const int count = std::min<int>(static_cast<int>(found.size()), kMaxSplits);
                int built = 0;
                for (int s = 0; s < count && nextSlot < melodicHandles_.size(); ++s)
                {
                    const auto h = bankIndex_.acquireWaveOnDemand(found[static_cast<std::size_t>(s)].id, wavePool_);
                    if (h == abd::rompler::kInvalidWaveHandle) continue;
                    const int low = (built == 0) ? 0 : ((found[static_cast<std::size_t>(s - 1)].rootKey + found[static_cast<std::size_t>(s)].rootKey) / 2 + 1);
                    const int high = (s == count - 1) ? 127 : ((found[static_cast<std::size_t>(s)].rootKey + found[static_cast<std::size_t>(s + 1)].rootKey) / 2);
                    melodicHandles_[nextSlot] = h;
                    dst.splits[static_cast<std::size_t>(built)] = {
                        static_cast<std::uint8_t>(std::clamp(low, 0, 127)),
                        static_cast<std::uint8_t>(std::clamp(high, 0, 127)),
                        static_cast<std::uint8_t>(std::clamp(found[static_cast<std::size_t>(s)].rootKey, 0, 127)),
                        nextSlot
                    };
                    ++nextSlot;
                    ++built;
                }
                if (built > 0)
                {
                    int displayWaveIdx = 0;
                    if (wId.rfind("w_w", 0) == 0 && nPos != std::string::npos && nPos > 3)
                        displayWaveIdx = std::clamp(std::atoi(wId.substr(3, nPos - 3).c_str()), 0, 140);
                    dst.enabled = true;
                    dst.splitCount = static_cast<std::uint8_t>(built);
                    dst.waveIndex = static_cast<std::uint16_t>(displayWaveIdx);
                    dst.level = t->partials[pIdx].level > 0.0f ? t->partials[pIdx].level : ((pIdx == 0) ? 0.85f : 0.65f);
                    dst.coarseSt = t->partials[pIdx].coarseSemitones;
                    dst.fineCents = t->partials[pIdx].fineCents;
                    dst.pan = t->partials[pIdx].pan;
                }
            }
            return true;
        }
            if (index < tc + kc)
            {
                const auto* kit = bankIndex_.getDrumKit(index - tc);
                if (!kit) return false;
                currentPresetIndex_ = index;
                vaFallbackActive_ = false;
                state_ = Mc303PatchState {};
                state_.drumMode = true;
                releaseAllWaveHandles();
                populateFallbackDrumPads(state_, false);
                for (int n = 0; n < 128; ++n)
                {
                    const auto& slot = kit->slots[static_cast<std::size_t>(n)];
                    if (slot.waveId.empty()) continue;
                    const auto h = bankIndex_.acquireWaveOnDemand(slot.waveId, wavePool_);
                    if (h == abd::rompler::kInvalidWaveHandle) continue;
                    drumHandles_[static_cast<std::size_t>(n)] = h;
                    auto& pad = state_.drumPads[static_cast<std::size_t>(n)];
                    pad.waveIndex = static_cast<std::uint16_t>(n);
                    pad.rootKey = static_cast<std::uint8_t>(n);
                    pad.level = slot.level;
                    pad.pan = slot.pan;
                    pad.muteGroup = slot.muteGroup;
                    pad.cutoffHz = slot.cutoffHzOverride;
                }
                return true;
            }
            vaIdx = index - (tc + kc);
        }
        catch (...)
        {
            return false;
        }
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

std::string Mc303SoundEngine::serializeStateJson() const
{
    std::string json = "{\"preset\":";
    json += std::to_string(currentPresetIndex_);
    char buf[64] {};
    for (const char* key : kSerializableKeys)
    {
        float val = 0.0f;
        if (getParamByKey(key, val))
        {
            std::snprintf(buf, sizeof(buf), ",\"%s\":%.6g", key, static_cast<double>(val));
            json += buf;
        }
    }
    {
        static constexpr const char* kDrumFields[] = {
            "pitch", "level", "pan", "reverb", "chorus", "muteGroup",
            "wave", "trigger", "cutoff", "resonance", "attack", "decay"
        };
        for (int n = 0; n < 128; ++n)
        {
            const auto& pad = state_.drumPads[static_cast<std::size_t>(n)];
            const bool hasChanges = (pad.coarseSt != 0) || (std::fabs(pad.level - 1.0f) > 0.001f)
                || (std::fabs(pad.pan) > 0.001f) || (std::fabs(pad.reverbSend - 0.315f) > 0.005f)
                || (std::fabs(pad.chorusSend) > 0.001f) || (pad.muteGroup != 0)
                || (pad.waveIndex != 0) || (pad.triggerMode != 0)
                || (std::fabs(pad.cutoffHz - 20000.0f) > 0.5f) || (std::fabs(pad.resonance) > 0.001f)
                || (std::fabs(pad.attackMs) > 0.001f) || (std::fabs(pad.decayMs - 350.0f) > 0.5f);
            if (!hasChanges) continue;
            for (const char* f : kDrumFields)
            {
                float val = 0.0f;
                const std::string dkey = "drum." + std::to_string(n) + "." + f;
                if (getParamByKey(dkey, val))
                {
                    std::snprintf(buf, sizeof(buf), ",\"%s\":%.6g", dkey.c_str(), static_cast<double>(val));
                    json += buf;
                }
            }
        }
    }
    json += "}";
    return json;
}

bool Mc303SoundEngine::deserializeStateJson(std::string_view jsonText)
{
    if (jsonText.empty() || jsonText.front() != '{') return false;
    bool applied = false;
    const auto presetPos = jsonText.find("\"preset\":");
    if (presetPos != std::string_view::npos)
    {
        std::size_t p = presetPos + 9;
        while (p < jsonText.size() && (jsonText[p] == ' ' || jsonText[p] == '\t')) ++p;
        int idx = -1;
        const auto res = std::from_chars(jsonText.data() + p, jsonText.data() + jsonText.size(), idx);
        if (res.ec == std::errc {} && idx >= 0 && idx < getFactoryPresetCount())
            applied = loadFactoryPreset(idx) || applied;
    }
    std::size_t i = 0;
    const std::size_t n = jsonText.size();
    while (i < n)
    {
        if (jsonText[i] != '"') { ++i; continue; }
        const std::size_t ks = i + 1;
        const std::size_t ke = jsonText.find('"', ks);
        if (ke == std::string_view::npos) break;
        const std::string_view key = jsonText.substr(ks, ke - ks);
        i = ke + 1;
        while (i < n && (jsonText[i] == ' ' || jsonText[i] == '\t' || jsonText[i] == '\r' || jsonText[i] == '\n')) ++i;
        if (i >= n || jsonText[i] != ':') continue;
        ++i;
        while (i < n && (jsonText[i] == ' ' || jsonText[i] == '\t' || jsonText[i] == '\r' || jsonText[i] == '\n')) ++i;
        if (i >= n || key == "preset" || key == "params" || jsonText[i] == '{' || jsonText[i] == '[' || jsonText[i] == '"') continue;
        float val = 0.0f;
        bool ok = false;
        if (jsonText.substr(i, 4) == "true") { val = 1.0f; ok = true; i += 4; }
        else if (jsonText.substr(i, 5) == "false") { val = 0.0f; ok = true; i += 5; }
        else
        {
            const auto res = std::from_chars(jsonText.data() + i, jsonText.data() + n, val);
            if (res.ec == std::errc {} && std::isfinite(val)) { ok = true; i = static_cast<std::size_t>(res.ptr - jsonText.data()); }
        }
        if (ok) applied = setParamByKey(key, val) || applied;
    }
    return applied;
}

} // namespace abd::synth::mc303
