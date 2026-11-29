#include "EmuEosZoneRules.h"

#include <algorithm>
#include <cmath>

namespace abd::eos
{
namespace
{

constexpr float velocity01(int velocity) noexcept
{
    return static_cast<float>(std::clamp(velocity, 1, 127) - 1) / 126.0f;
}

constexpr float bipolarVelocity(int velocity) noexcept { return 2.0f * velocity01(velocity) - 1.0f; }

// Ley propia: crossfade de potencia constante en el solapamiento de velocity.
EosZoneMix crossfade(const EosZoneRule& a, const EosZoneRule& b, int velocity, int ia, int ib) noexcept
{
    const int lo = std::max(a.lowVel, b.lowVel);
    const int hi = std::min(a.highVel, b.highVel);
    EosZoneMix mix { ia, ib, 1.0f, 0.0f };
    if (lo <= hi && velocity >= lo && velocity <= hi &&
        (a.flags & kZoneSwitch) == 0 && (b.flags & kZoneSwitch) == 0)
    {
        const float t = static_cast<float>(velocity - lo) /
                        static_cast<float>(std::max(1, hi - lo));
        const float phase = std::clamp(t, 0.0f, 1.0f) * 0.5f * 3.14159265358979323846f;
        mix.primaryGain = std::cos(phase);
        mix.secondaryGain = std::sin(phase);
    }
    return mix;
}

} // namespace

EosZoneMix selectZoneMix(const EosZoneRule* rules, int count, int velocity) noexcept
{
    if (rules == nullptr || count <= 0) return {};

    bool anySolo = false;
    for (int i = 0; i < count; ++i)
        anySolo = anySolo || ((rules[i].flags & kZoneSolo) != 0);

    int best = -1;
    int second = -1;
    for (int i = 0; i < count; ++i)
    {
        const auto& rule = rules[i];
        if ((rule.flags & kZoneMute) != 0) continue;
        if (anySolo && (rule.flags & kZoneSolo) == 0) continue;
        if (velocity < rule.lowVel || velocity > rule.highVel) continue;

        // Orden determinista: capa primero, luego índice de zona.
        if (best < 0 || rule.layer < rules[best].layer ||
            (rule.layer == rules[best].layer && i < best))
        {
            second = best;
            best = i;
        }
        else if (second < 0 || rule.layer < rules[second].layer ||
                 (rule.layer == rules[second].layer && i < second))
        {
            second = i;
        }
    }

    if (best < 0) return {};
    if (second < 0) return { best, -1, 1.0f, 0.0f };
    // Un zone switch fuerza prioridad estricta: la segunda capa no se dispara.
    if (((rules[best].flags | rules[second].flags) & kZoneSwitch) != 0)
        return { best, -1, 1.0f, 0.0f };
    return crossfade(rules[best], rules[second], velocity, best, second);
}

float velocityLevelGain(const EosZoneRule& rule, int velocity) noexcept
{
    // Ley propia: ±12 dB según profundidad normalizada; sin curva copied.
    const float db = std::clamp(rule.velToLevel, -1.0f, 1.0f) * 12.0f * bipolarVelocity(velocity);
    return std::pow(10.0f, db / 20.0f);
}

float velocityPitchCents(const EosZoneRule& rule, int velocity) noexcept
{
    return std::clamp(rule.velToPitchCents, -1200.0f, 1200.0f) * bipolarVelocity(velocity);
}

float velocityCutoffStops(const EosZoneRule& rule, int velocity) noexcept
{
    return std::clamp(rule.velToCutoff, -1.0f, 1.0f) * 2.0f * bipolarVelocity(velocity);
}

} // namespace abd::eos
