/**
 * @file synth_new_templates_dsp.mjs
 * @brief Plantilla C++20 VoiceBlueprint (0 JUCE, 0 heap) para abd-tools synth:new.
 */

export function renderVoiceBlueprintH(ctx) {
  return `#pragma once
#include <algorithm>
#include <array>
#include <cmath>
#include <cstdint>

namespace ${ctx.cppNs}
{
struct VoiceState
{
    bool active { false };
    int note { 60 };
    float vel { 0.0f }, phase { 0.0f }, inc { 0.01f }, env { 0.0f }, lp { 0.0f };
    int stage { 0 };
};

class ${ctx.className}VoiceBlueprint
{
public:
    void prepare(double sr) noexcept { sr_ = (sr > 1000.0) ? sr : 48000.0; }
    void reset() noexcept { for (auto& v : voices_) v = {}; }
    void noteOn(int note, float vel) noexcept
    {
        auto* slot = &voices_[0];
        for (auto& v : voices_) if (!v.active) { slot = &v; break; }
        const float hz = 440.0f * std::pow(2.0f, static_cast<float>(note - 69) / 12.0f);
        slot->active = true; slot->note = note; slot->vel = std::clamp(vel, 0.01f, 1.0f);
        slot->inc = static_cast<float>(hz / sr_); slot->phase = 0.0f; slot->stage = 1;
    }
    void noteOff(int note) noexcept
    {
        for (auto& v : voices_) if (v.active && v.note == note) v.stage = 3;
    }
    void allNotesOff() noexcept { for (auto& v : voices_) v.stage = 3; }
    [[nodiscard]] int activeCount() const noexcept
    {
        int n = 0; for (const auto& v : voices_) if (v.active) ++n; return n;
    }
    bool render(float* outL, float* outR, int numSamples, const std::array<float, 8>& p) noexcept
    {
        const float atk = 1.0f / std::max(1.0f, p[5] * 0.001f * static_cast<float>(sr_));
        const float dec = 1.0f / std::max(1.0f, p[6] * 0.001f * static_cast<float>(sr_));
        const float rel = 1.0f / std::max(1.0f, p[7] * 0.001f * static_cast<float>(sr_));
        const float g = std::clamp(p[3] / static_cast<float>(sr_ * 0.35), 0.002f, 0.85f);
        const float panR = std::clamp(0.5f * (p[1] + 1.0f), 0.0f, 1.0f);
        const float panL = 1.0f - panR;
        bool any = false;
        for (int i = 0; i < numSamples; ++i)
        {
            float sum = 0.0f;
            for (auto& v : voices_)
            {
                if (!v.active) continue;
                any = true;
                if (v.stage == 1) { v.env += atk; if (v.env >= 1.0f) { v.env = 1.0f; v.stage = 2; } }
                else if (v.stage == 2) { v.env = std::max(0.65f, v.env - dec * 0.35f); }
                else if (v.stage == 3) { v.env -= rel; if (v.env <= 1e-4f) { v.active = false; v.env = 0.0f; continue; } }
                v.phase += v.inc; if (v.phase >= 1.0f) v.phase -= 1.0f;
                const float saw = 2.0f * v.phase - 1.0f;
                const float sq = (v.phase < 0.5f) ? 1.0f : -1.0f;
                const float osc = saw * (1.0f - p[2]) + sq * p[2];
                v.lp += g * (osc - v.lp);
                sum += v.lp * v.env * v.vel * 0.25f;
            }
            outL[i] = sum * p[0] * panL;
            outR[i] = sum * p[0] * panR;
        }
        return any;
    }
private:
    double sr_ { 48000.0 };
    std::array<VoiceState, 8> voices_ {};
};
} // namespace ${ctx.cppNs}
`;
}
