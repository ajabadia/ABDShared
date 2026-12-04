#pragma once

#include "DspEffects/FxDefaultCatalogue.h"
#include "DspEffects/FxEngine.h"

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string_view>

namespace abd::engines
{

/**
 * @brief Per-instance 4-slot stereo FX processor with 10 routing topologies (0..9)
 *        for AbyssMindSoundEngine, powered by JUCE-free abd::dsp::FxEngine.
 */
class AbyssMindFxRack
{
public:
    static constexpr int kNumSlots = 4;

    struct SlotConfig
    {
        int dmFxId { 0 };
        bool bypass { true };
        float p1 { 0.5f };
        float p2 { 0.5f };
        float mix { 0.5f };
        float gain { 1.0f };
    };

    [[nodiscard]] static int mapDeepMindFxIdToCatalogue(int dmFxId) noexcept
    {
        if (dmFxId <= 0)
            return -1;
        switch (dmFxId)
        {
            // Stereo / Analog Chorus, Flanger, Rotary, AutoPan, RingMod -> chorus (0)
            case 10: case 11: case 16: case 20: case 38:
            case 63: case 66: case 68: case 76: case 77: case 83: case 86:
                return 0;
            // Digital / Tape / Multi-Tap / Akai Delays -> delay (1)
            case 12: case 13: case 14: case 15: case 21: case 34:
            case 40: case 41: case 42: case 44: case 45:
            case 67: case 71: case 79: case 85: case 90: case 91:
                return 1;
            // Halls, Plates, Chambers, Vintage & Zita Reverbs -> reverb (2)
            case 1: case 3: case 4: case 22: case 23: case 24: case 25: case 26: case 28:
            case 52: case 53: case 61: case 62: case 65: case 78: case 82: case 84:
                return 2;
            // Drive, Tube, Amp, Tape Saturation, WaveShaper -> saturation (3)
            case 7: case 32: case 50: case 51: case 58: case 72: case 80:
                return 3;
            // Gated / Reverse / Room / Spring Tanks -> schroeder (4)
            case 2: case 5: case 6: case 27: case 39:
                return 4;
            // BBD Chorus, Dimension D, Solina Ensemble -> bbd (5)
            case 17: case 36: case 37: case 69: case 81:
                return 5;
            // EQ, Filter, Dynamics -> shelf (6)
            case 8: case 18: case 30: case 31: case 33:
            case 60: case 64: case 73: case 74: case 87: case 88:
                return 6;
            // Phaser, Comb, Pitch/Harmonizer, Vocoder, Freeze -> phaser (7)
            case 9: case 19: case 29: case 35: case 43:
            case 46: case 47: case 48: case 49: case 54: case 70:
                return 7;
            default:
                return 0;
        }
    }

    void prepare(double sampleRate, int maxBlockSize) noexcept
    {
        const double sr = (sampleRate > 1000.0) ? sampleRate : 44100.0;
        const int blk = std::max(maxBlockSize, 512);
        int count = 0;
        const auto* cat = abd::dsp::fxDefaultCatalogue(count);
        engine_.setCatalogue(cat, count);
        engine_.prepare(sr, 2, blk);
        engine_.setRouting(static_cast<abd::dsp::FxRouting>(routing_));
        engine_.setMode(static_cast<abd::dsp::FxMode>(mode_));
        engine_.setSendLevel(sendLevel_);
        engine_.setFeedbackGain(routing_ == 9 ? 0.28f : 0.0f);
        for (int i = 0; i < kNumSlots; ++i)
            applySlot(i);
    }

    void reset() noexcept { engine_.reset(); }

    void resetAll() noexcept
    {
        routing_ = 0;
        mode_ = 0;
        sendLevel_ = 0.8f;
        slots_ = {};
        engine_.setRouting(abd::dsp::FxRouting::Series);
        engine_.setMode(abd::dsp::FxMode::Insert);
        engine_.setSendLevel(sendLevel_);
        engine_.setFeedbackGain(0.0f);
        for (int i = 0; i < kNumSlots; ++i)
            applySlot(i);
        engine_.reset();
    }

    [[nodiscard]] bool hasActiveFx() const noexcept
    {
        if (mode_ == 2)
            return false;
        for (const auto& s : slots_)
        {
            if (!s.bypass && s.dmFxId > 0)
                return true;
        }
        return false;
    }

    bool setParam(std::string_view key, float value) noexcept
    {
        if (key == "fx.routing")
        {
            routing_ = std::clamp(static_cast<int>(std::lround(value)), 0, 9);
            engine_.setRouting(static_cast<abd::dsp::FxRouting>(routing_));
            engine_.setFeedbackGain(routing_ == 9 ? 0.28f : 0.0f);
            return true;
        }
        if (key == "fx.mode")
        {
            mode_ = std::clamp(static_cast<int>(std::lround(value)), 0, 2);
            engine_.setMode(static_cast<abd::dsp::FxMode>(mode_));
            return true;
        }
        if (key == "fx.sendLevel")
        {
            sendLevel_ = std::clamp(value, 0.0f, 1.0f);
            engine_.setSendLevel(sendLevel_);
            return true;
        }
        int slotIdx = -1;
        std::string_view field;
        if (!parseSlotKey(key, slotIdx, field))
            return false;
        auto& s = slots_[static_cast<std::size_t>(slotIdx)];
        if (field == "type")
        {
            s.dmFxId = std::clamp(static_cast<int>(std::lround(value)), 0, 127);
            s.bypass = (s.dmFxId == 0);
        }
        else if (field == "bypass") s.bypass = (value >= 0.5f);
        else if (field == "p1")     s.p1 = std::clamp(value, 0.0f, 1.0f);
        else if (field == "p2")     s.p2 = std::clamp(value, 0.0f, 1.0f);
        else if (field == "mix")    s.mix = std::clamp(value, 0.0f, 1.0f);
        else if (field == "gain")   s.gain = std::clamp(value, 0.0f, 1.5f);
        else return false;
        applySlot(slotIdx);
        return true;
    }

    bool getParam(std::string_view key, float& out) const noexcept
    {
        if (key == "fx.routing")   { out = static_cast<float>(routing_); return true; }
        if (key == "fx.mode")      { out = static_cast<float>(mode_); return true; }
        if (key == "fx.sendLevel") { out = sendLevel_; return true; }
        int slotIdx = -1;
        std::string_view field;
        if (!parseSlotKey(key, slotIdx, field))
            return false;
        const auto& s = slots_[static_cast<std::size_t>(slotIdx)];
        if (field == "type")        out = static_cast<float>(s.dmFxId);
        else if (field == "bypass") out = s.bypass ? 1.0f : 0.0f;
        else if (field == "p1")     out = s.p1;
        else if (field == "p2")     out = s.p2;
        else if (field == "mix")    out = s.mix;
        else if (field == "gain")   out = s.gain;
        else return false;
        return true;
    }

    void loadFromDeepMindRaw242(const std::uint8_t* raw) noexcept
    {
        if (raw == nullptr)
            return;
        routing_ = std::clamp(static_cast<int>(raw[165]), 0, 9);
        mode_ = std::clamp(static_cast<int>(raw[222]), 0, 2);
        engine_.setRouting(static_cast<abd::dsp::FxRouting>(routing_));
        engine_.setMode(static_cast<abd::dsp::FxMode>(mode_));
        engine_.setFeedbackGain(routing_ == 9 ? 0.28f : 0.0f);
        for (int i = 0; i < kNumSlots; ++i)
        {
            const std::size_t base = 166u + static_cast<std::size_t>(i) * 13u;
            auto& s = slots_[static_cast<std::size_t>(i)];
            s.dmFxId = std::clamp(static_cast<int>(raw[base]), 0, 127);
            s.p1 = static_cast<float>(raw[base + 1u]) / 255.0f;
            s.p2 = static_cast<float>(raw[base + 2u]) / 255.0f;
            s.mix = std::clamp(static_cast<float>(raw[218u + static_cast<std::size_t>(i)]) / 150.0f, 0.0f, 1.0f);
            s.gain = 1.0f;
            s.bypass = (s.dmFxId == 0 || mode_ == 2);
            applySlot(i);
        }
        engine_.reset();
    }

    void process(float* outL, float* outR, int numSamples) noexcept
    {
        if (!hasActiveFx() || outL == nullptr || outR == nullptr || numSamples <= 0)
            return;
        float* ch[2] = { outL, outR };
        abd::dsp::AudioBuffer<float> buf(ch, 2, numSamples);
        engine_.process(buf, numSamples);
    }

    [[nodiscard]] int getRouting() const noexcept { return routing_; }
    [[nodiscard]] int getMode() const noexcept { return mode_; }
    [[nodiscard]] float getSendLevel() const noexcept { return sendLevel_; }
    [[nodiscard]] const SlotConfig& getSlotConfig(int i) const noexcept { return slots_[static_cast<std::size_t>(std::clamp(i, 0, kNumSlots - 1))]; }

private:
    static bool parseSlotKey(std::string_view key, int& outIdx, std::string_view& outField) noexcept
    {
        if (key.size() < 7 || key.substr(0, 3) != "fx." || key[4] != '.')
            return false;
        const int idx = key[3] - '0';
        if (idx < 0 || idx >= kNumSlots)
            return false;
        outIdx = idx;
        outField = key.substr(5);
        return true;
    }

    void applySlot(int i) noexcept
    {
        auto& slot = engine_.getSlot(i);
        const auto& cfg = slots_[static_cast<std::size_t>(i)];
        if (cfg.bypass || cfg.dmFxId <= 0)
        {
            slot.setType(-1);
            return;
        }
        slot.setType(mapDeepMindFxIdToCatalogue(cfg.dmFxId));
        slot.setParameter(0, cfg.p1);
        slot.setParameter(1, cfg.p2);
        slot.setMix(cfg.mix);
        slot.setGain(cfg.gain);
    }

    abd::dsp::FxEngine engine_ {};
    std::array<SlotConfig, kNumSlots> slots_ {};
    int routing_ { 0 };
    int mode_ { 0 };
    float sendLevel_ { 0.8f };
};

} // namespace abd::engines
