#include "Mc303SoundEngine.h"

#include <algorithm>
#include <array>

namespace abd::synth::mc303
{
namespace
{
int stealVoiceSlot(const std::array<Mc303Voice, kMaxVoices>& voices,
                   abd::synth::VoiceAllocator<kMaxVoices>& alloc, int note) noexcept
{
    std::array<abd::synth::StealHint, kMaxVoices> hints {};
    for (int i = 0; i < kMaxVoices; ++i)
    {
        const auto& v = voices[static_cast<std::size_t>(i)];
        hints[static_cast<std::size_t>(i)] = {
            i, v.getMidiNote(), v.isActive(), v.isKeyHeld(), v.isSustained(),
            v.isReleasing(), v.getEnvLevel(), v.getTriggerStamp()
        };
    }
    const int slot = alloc.findVoiceToSteal(hints.data(), kMaxVoices, note);
    alloc.commitAllocation(slot, note);
    return slot;
}
} // namespace

const abd::rompler::WaveAsset* Mc303SoundEngine::resolvePartialWave(
    const Mc303PartialParams& pp, int midiNote, int& outRootKey) const noexcept
{
    outRootKey = 60;
    if (vaFallbackActive_ || !bankIndex_.isValid()) return nullptr;
    std::uint16_t waveIdx = pp.waveIndex;
    const int nSplits = std::min<int>(pp.splitCount, kMaxSplits);
    for (int i = 0; i < nSplits; ++i)
    {
        const auto& sp = pp.splits[static_cast<std::size_t>(i)];
        if (midiNote >= sp.lowNote && midiNote <= sp.highNote) { waveIdx = sp.waveSlot; outRootKey = sp.rootKey; break; }
    }
    if (waveIdx >= melodicHandles_.size()) return nullptr;
    const auto h = melodicHandles_[waveIdx];
    return (h != abd::rompler::kInvalidWaveHandle) ? wavePool_.get(h) : nullptr;
}

const abd::rompler::WaveAsset* Mc303SoundEngine::resolveDrumWave(const Mc303DrumPadParams& pad) const noexcept
{
    if (vaFallbackActive_ || !bankIndex_.isValid() || pad.waveIndex >= drumHandles_.size()) return nullptr;
    const auto h = drumHandles_[pad.waveIndex];
    return (h != abd::rompler::kInvalidWaveHandle) ? wavePool_.get(h) : nullptr;
}

void Mc303SoundEngine::noteOn(int midiNote, float velocity01, float /*accent01*/) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    if (vel <= 0.0f) { noteOff(note); return; }
    if (arpeggiator_.isEnabled() && !state_.drumMode)
    {
        arpeggiator_.noteOn(note, vel);
        return;
    }
    triggerNoteOnDirect(note, vel);
}

void Mc303SoundEngine::triggerNoteOnDirect(int midiNote, float velocity01) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    const float vel = std::clamp(velocity01, 0.0f, 1.0f);
    if (vel <= 0.0f) { triggerNoteOffDirect(note); return; }

    ++triggerCounter_;
    fxTailSilentSamples_ = 0;
    if (state_.drumMode)
    {
        const auto& pad = state_.drumPads[static_cast<std::size_t>(note)];
        if (pad.muteGroup > 0)
            for (auto& v : voices_)
                if (v.isActive() && v.getMuteGroup() == pad.muteGroup) v.startChoke();
        const int slot = stealVoiceSlot(voices_, allocator_, note);
        voices_[static_cast<std::size_t>(slot)].startDrum(pad, note, vel, triggerCounter_, resolveDrumWave(pad));
        lastNote_ = note;
        return;
    }

    int slot = 0;
    bool legatoReuse = false;
    if (state_.voiceMono)
    {
        legatoReuse = state_.voiceLegato && voices_[0].isActive() && voices_[0].isKeyHeld();
        allocator_.commitAllocation(0, note);
    }
    else
        slot = stealVoiceSlot(voices_, allocator_, note);

    int root1 = 60, root2 = 60;
    const auto* w1 = resolvePartialWave(state_.partials[0], note, root1);
    const auto* w2 = resolvePartialWave(state_.partials[1], note, root2);
    const bool usePorta = state_.voicePortaOn && (!state_.voiceLegato || legatoReuse);
    const auto modScale = [&](ControlInputId id) noexcept {
        return std::clamp(abd::dsp::exp2(modInputs_[static_cast<std::size_t>(id)] * 2.0f), 0.25f, 4.0f);
    };
    voices_[static_cast<std::size_t>(slot)].startTone(
        state_, note, vel, triggerCounter_, w1, root1, w2, root2, usePorta, legatoReuse,
        modScale(ControlInputId::AmpEnvAttack), modScale(ControlInputId::AmpEnvDecay), modScale(ControlInputId::AmpEnvRelease));
    lastNote_ = note;
}

void Mc303SoundEngine::noteOff(int midiNote) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    if (arpeggiator_.isEnabled() && !state_.drumMode)
    {
        arpeggiator_.noteOff(note);
        return;
    }
    triggerNoteOffDirect(note);
}

void Mc303SoundEngine::triggerNoteOffDirect(int midiNote) noexcept
{
    const int note = std::clamp(midiNote, 0, 127);
    for (int i = 0; i < kMaxVoices; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (!v.isActive() || v.getMidiNote() != note) continue;
        if (sustainDown_ && !state_.drumMode) { v.setSustained(true); continue; }
        v.noteOff(state_); allocator_.markSlotReleased(i);
    }
}

void Mc303SoundEngine::allNotesOff() noexcept
{
    arpeggiator_.allNotesOff();
    sustainDown_ = false;
    for (int i = 0; i < kMaxVoices; ++i) { voices_[i].noteOff(state_); voices_[i].setSustained(false); }
    allocator_.allNotesOff();
}

void Mc303SoundEngine::setSustainPedal(bool down) noexcept
{
    sustainDown_ = down;
    if (down) return;
    for (int i = 0; i < kMaxVoices; ++i)
    {
        auto& v = voices_[static_cast<std::size_t>(i)];
        if (v.isActive() && v.isSustained()) { v.setSustained(false); v.noteOff(state_); allocator_.markSlotReleased(i); }
    }
}

int Mc303SoundEngine::getActiveVoiceCount() const noexcept
{
    int count = 0;
    for (const auto& v : voices_) if (v.isActive()) ++count;
    return count;
}

std::uint32_t Mc303SoundEngine::getVoiceActivityMask() const noexcept
{
    std::uint32_t mask = 0;
    for (int i = 0; i < kMaxVoices; ++i) if (voices_[i].isActive()) mask |= (1u << i);
    return mask;
}

} // namespace abd::synth::mc303