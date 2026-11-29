#include "EmuEosEnvelopeMap.h"

#include <algorithm>
#include <cmath>

namespace abd::eos
{
namespace
{

constexpr float kMinMs = 1.5f;
constexpr float kLogSpan = 9.4980224f; // ln(20000/1.5), derivado y declarado

float stageTime(const std::uint8_t* rates, int a, int b = -1) noexcept
{
    if (rates == nullptr) return 0.0f;
    float ms = eosRateToMs(rates[a]);
    if (b >= 0) ms += eosRateToMs(rates[b]);
    return ms;
}

float levelAt(const float* levels, int index) noexcept
{
    return levels == nullptr ? 0.0f : std::clamp(levels[index], 0.0f, 1.0f);
}

} // namespace

float eosRateToMs(int rate) noexcept
{
    const float r = std::clamp(static_cast<float>(rate), 0.0f, 127.0f) / 127.0f;
    return kMinMs * std::exp(kLogSpan * r);
}

float eosDbToGain(float db) noexcept
{
    return std::pow(10.0f, std::clamp(db, -96.0f, 10.0f) / 20.0f);
}

EosEnvelopeShape mapAmpEnvelope(const std::uint8_t* rates, const float* levels) noexcept
{
    EosEnvelopeShape shape {};
    shape.t1Ms = stageTime(rates, 0);
    shape.t2Ms = stageTime(rates, 1);
    shape.t3Ms = stageTime(rates, 2, 3);
    shape.t4Ms = stageTime(rates, 4, 5);
    shape.l1 = levelAt(levels, 1);
    shape.l2 = levelAt(levels, 2);
    shape.l3 = levelAt(levels, 4);
    return shape;
}

EosEnvelopeShape mapAuxEnvelope(const std::uint8_t* rates, float sustain, float depth) noexcept
{
    EosEnvelopeShape shape = mapAmpEnvelope(rates, nullptr);
    const float s = std::clamp(sustain, 0.0f, 1.0f);
    const float d = std::clamp(depth, 0.0f, 1.0f);
    shape.l1 = d;
    shape.l2 = d * s;
    shape.l3 = d * s * 0.5f;
    shape.l4 = 0.0f;
    return shape;
}

} // namespace abd::eos
