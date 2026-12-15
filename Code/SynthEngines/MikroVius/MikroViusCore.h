#pragma once

#include "MikroViusFx.h"
#include "MikroViusPatch.h"
#include "MikroViusTables.h"
#include "MikroViusVoice.h"
#include "SynthCore/GrooveArpeggiator.h"

#include <array>
#include <cstdint>

namespace abd::mikrovius
{

inline constexpr int kMaxConfigurableVoices = 32;
inline constexpr int kDefaultMaxVoices = 16;
inline constexpr int kControlBlockFrames = 128;

class MikroViusCore
{
public:
    MikroViusCore() noexcept;

    void prepare(double sampleRate, int maxBlockSize) noexcept;
    void reset() noexcept;

    void setMaxVoices(int maxVoices) noexcept;
    [[nodiscard]] int maxVoices() const noexcept { return maxVoices_; }

    void loadPatch(const MikroViusPatch& patch) noexcept;
    [[nodiscard]] const MikroViusPatch& patch() const noexcept { return patch_; }
    [[nodiscard]] MikroViusPatch& patchMutable() noexcept { return patch_; }

    void setParamByte(int index, std::uint8_t value) noexcept;
    void setShimmerByte(int index, std::uint8_t value) noexcept;

    void setControlOffsets(const ControlOffsets& offsets) noexcept { ctrl_ = offsets; }
    [[nodiscard]] ControlOffsets& controlOffsets() noexcept { return ctrl_; }
    [[nodiscard]] const ControlOffsets& controlOffsets() const noexcept { return ctrl_; }

    void setSustainPedal(bool down) noexcept;
    // channel: 1..16 as it comes from MIDI. 1 is the master channel, 2..16 are
    // MPE members. Omitted (0) keeps the normal, channel-less behaviour.
    void noteOn(int midiNote, float velocity01, int channel = 0) noexcept;
    void noteOff(int midiNote, int channel = 0) noexcept;
    void setChannelPitchBend(int channel, float normalized) noexcept;
    void setChannelPressure(int channel, float pressure01) noexcept;
    [[nodiscard]] bool mpeActive() const noexcept { return mpeActive_; }
    void allNotesOff() noexcept;

    // Renders `numSamples` stereo frames into outL/outR.
    // Returns true if audio was rendered; false when all voices and FX tails are idle.
    [[nodiscard]] bool render(float* outL, float* outR, int numSamples) noexcept;

    [[nodiscard]] int activeVoiceCount() const noexcept;
    [[nodiscard]] bool isIdle() const noexcept;

private:
    int allocateVoiceSlot() noexcept;
    void pushMonoNote(int note) noexcept;
    void removeMonoNote(int note) noexcept;
    void syncArpFromPatch() noexcept;
    void triggerVoiceNoteOn(int midiNote, float velocity01, int channel) noexcept;
    void triggerVoiceNoteOff(int midiNote, int channel) noexcept;
    static int memberSlot(int channel) noexcept;
    void renderSubBlock(float* outL, float* outR, int n) noexcept;

    double sampleRate_ { 44100.0 };
    int maxVoices_ { kDefaultMaxVoices };
    bool prepared_ { false };

    MikroViusPatch patch_ {};
    ControlOffsets ctrl_ {};

    std::array<MikroViusVoice, kMaxConfigurableVoices> voices_ {};
    MikroViusFx fx_ {};
    abd::synth::GrooveArpeggiator arp_ {};
    int lastArpPattern_ { -1 };
    bool arpWasEnabled_ { false };

    std::uint32_t ageCounter_ { 1 };
    std::uint32_t rngSeed_ { 0x6D2B79F5u };
    float lastMonoPitch_ { 60.0f };
    bool sustainDown_ { false };
    bool mpeActive_ { false };
    std::array<float, 16> chanBend_ {};
    std::array<float, 16> chanPress_ {};

    static constexpr int kMonoStackCap = 16;
    std::array<int, kMonoStackCap> monoStack_ {};
    int monoStackSize_ { 0 };
};

} // namespace abd::mikrovius
