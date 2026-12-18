#pragma once
// MultiBusFxRackAdapter.h — Generic adapter around abd::dsp::DspMultiBusFxRack.
// Holds the serialisable UI state (topology, returns, bus mutes, slot engines,
// limiter) and syncs it to the DSP on every prepare/syncToDsp call.
// Header-only, zero JUCE, RT-safe. Strictly < 300 lines.
//
// Concrete synths subclass this and override mapEngine()/applySlotPreset() to
// map their own algo IDs and per-slot preset indexes onto the DSP slots.

#include <DspEffects/DspMultiBusFxRack.h>

#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>
#include <string>
#include <string_view>

namespace abd::plugin
{

struct MultiBusFxRackState
{
    int topology{ 1 };
    std::array<std::string, 4> algoIds{ "bypass", "bypass", "bypass", "bypass" };
    std::array<int, 4> presetIdxs{ 0, 0, 0, 0 };
    std::array<bool, 4> busMutes{ true, true, true, true };
    std::array<float, 4> returns{ 0.35f, 0.35f, 0.30f, 0.20f };
    std::array<float, 4> gates{ 0.0f, 0.0f, 0.0f, 0.0f };
    bool tempoSync{ true };
    bool limiterEnabled{ true };
    float limiterCeilingDb{ -0.3f };
};

class MultiBusFxRackAdapter
{
public:
    MultiBusFxRackAdapter() = default;
    ~MultiBusFxRackAdapter() = default;
    MultiBusFxRackAdapter(const MultiBusFxRackAdapter&) = delete;
    MultiBusFxRackAdapter& operator=(const MultiBusFxRackAdapter&) = delete;

    void prepare(double sampleRate) noexcept
    {
        rack_.prepare(sampleRate);
        syncToDsp();
    }

    void reset() noexcept { rack_.reset(); }

    [[nodiscard]] bool isActive() const noexcept
    {
        const bool allBypass = std::all_of(state_.algoIds.begin(), state_.algoIds.end(),
            [](const std::string& id) { return id == "bypass" || id.empty(); });
        if (allBypass) return false;
        if (state_.topology == 3) return true;
        return std::any_of(state_.busMutes.begin(), state_.busMutes.end(),
                           [](bool m) { return !m; });
    }

    void syncToDsp() noexcept
    {
        using Topo = abd::dsp::DspMultiBusFxRack::Topology;
        rack_.setTopology(static_cast<Topo>(std::clamp(state_.topology, 0, 3)));
        rack_.setReturns(state_.returns[0], state_.returns[1], state_.returns[2], state_.returns[3]);
        for (int i = 0; i < 4; ++i)
        {
            rack_.setSendBusMute(i, state_.busMutes[static_cast<std::size_t>(i)]);
            rack_.setSlotEngine(i, mapEngine(i, state_.algoIds[static_cast<std::size_t>(i)]));
            applySlotPreset(i, state_.presetIdxs[static_cast<std::size_t>(i)]);
        }
        rack_.getLimiter().setEnabled(state_.limiterEnabled);
        rack_.getLimiter().setCeilingDb(std::clamp(state_.limiterCeilingDb, -12.0f, 0.0f));
    }

    void processBlock(float* outL, float* outR, int numSamples, double bpm) noexcept
    {
        if (!isActive() || !outL || !outR || numSamples <= 0) return;
        abd::dsp::DspMultiBusFxControlFrame ctrl{};
        ctrl.bpm = std::clamp(bpm, 20.0, 300.0);
        ctrl.tempoSync = state_.tempoSync;
        ctrl.gates = state_.gates;
        rack_.processMultiBus(outL, outR, outL, outR, outL, outR, outL, outR, outL, outR, numSamples, 1.0f, ctrl);
    }

    [[nodiscard]] float limiterGrDb() const noexcept
    {
        return isActive() ? rack_.getTelemetry().limiterGainReductionDb : 0.0f;
    }

    [[nodiscard]] const MultiBusFxRackState& state() const noexcept { return state_; }
    [[nodiscard]] MultiBusFxRackState& state() noexcept { return state_; }

    [[nodiscard]] abd::dsp::DspMultiBusFxRack& rack() noexcept { return rack_; }
    [[nodiscard]] const abd::dsp::DspMultiBusFxRack& rack() const noexcept { return rack_; }

protected:
    // ---- Subclass hooks (concrete synths override these) --------------------
    using SlotEngine = abd::dsp::DspMultiBusFxRack::SlotEngine;

    // Map a synth-specific algo ID string to a DSP slot engine for the given slot.
    [[nodiscard]] virtual SlotEngine mapEngine(int slot, std::string_view id) const noexcept
    {
        (void)slot; (void)id;
        return SlotEngine::Bypass;
    }

    // Apply a per-slot preset index (0-based) to the DSP slot.
    virtual void applySlotPreset(int slot, int idx) noexcept
    {
        (void)slot; (void)idx;
    }

protected:
    MultiBusFxRackState state_{};
    abd::dsp::DspMultiBusFxRack rack_{};
};

} // namespace abd::plugin
