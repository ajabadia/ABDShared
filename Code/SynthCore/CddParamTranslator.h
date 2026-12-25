#pragma once
/**
 * @file CddParamTranslator.h
 * @brief Traductor aséptico centralizado en 3 dominios (Wire <-> Normalized <-> Domain <-> Host)
 *        para Common Data Dictionary (CDD v2.0). Cero JUCE, cero heap, noexcept.
 */

#include <algorithm>
#include <cmath>
#include <cstddef>
#include <cstdint>
#include <span>
#include <type_traits>

namespace abd::synth
{

enum class CddCurve : std::uint8_t
{
    Linear = 0,
    Exp = 1,
    Pow = 2,
    SymBipolar = 3,
    PiecewiseLinear = 4,
    Lut = 5
};

struct CddParamLaw
{
    float wireMin { 0.0f };
    float wireMax { 1.0f };
    float wireZeroCenter { 0.0f };
    float hostMin { 0.0f };
    float hostMax { 1.0f };
    float hostDefault { 0.0f };
    float domainMin { 0.0f };
    float domainMax { 1.0f };
    float curveP0 { 1.0f };
    float curveP1 { 1.0f };
    std::int32_t byteOffset { -1 };
    std::uint8_t bitShift { 0u };
    std::uint8_t bitMask { 0u };
    CddCurve curve { CddCurve::Linear };
    bool hasWireZeroCenter { false };
};

static_assert(std::is_trivially_copyable_v<CddParamLaw>, "CddParamLaw must be trivially copyable for RT-Safety");

namespace cdd_detail
{
inline float clamp01(float t) noexcept
{
    return std::isfinite(t) ? std::clamp(t, 0.0f, 1.0f) : 0.0f;
}

inline float evalLutAt(std::span<const float> lut, float tRaw) noexcept
{
    if (lut.empty()) return clamp01(tRaw);
    if (lut.size() == 1u) return lut[0];
    const float t = clamp01(tRaw);
    const float pos = t * static_cast<float>(lut.size() - 1u);
    const std::size_t idx = static_cast<std::size_t>(pos);
    if (idx + 1u >= lut.size()) return lut.back();
    const float frac = pos - static_cast<float>(idx);
    return lut[idx] + frac * (lut[idx + 1u] - lut[idx]);
}

inline float evalLutInverse(std::span<const float> lut, float val) noexcept
{
    if (lut.size() < 2u) return 0.0f;
    const bool asc = lut.back() >= lut.front();
    for (std::size_t i = 0; i + 1u < lut.size(); ++i)
    {
        const float a = lut[i], b = lut[i + 1u];
        const bool inSeg = asc ? (val >= a && val <= b) : (val <= a && val >= b);
        if (!inSeg) continue;
        const float span = b - a;
        const float frac = (std::abs(span) > 1e-9f) ? ((val - a) / span) : 0.0f;
        return clamp01((static_cast<float>(i) + frac) / static_cast<float>(lut.size() - 1u));
    }
    if (asc) return (val <= lut.front()) ? 0.0f : 1.0f;
    return (val >= lut.front()) ? 0.0f : 1.0f;
}
} // namespace cdd_detail

[[nodiscard]] inline float normalizedToDomain(const CddParamLaw& law, float tRaw, std::span<const float> lut = {}) noexcept
{
    const float t = cdd_detail::clamp01(tRaw);
    if (law.curve == CddCurve::Lut && !lut.empty()) return cdd_detail::evalLutAt(lut, t);
    const float dMin = law.domainMin, dMax = law.domainMax;
    const float p0 = (law.curveP0 > 0.0f) ? law.curveP0 : (dMin > 0.0f ? dMin : 1.0f);
    const float p1 = (law.curveP1 != 0.0f) ? law.curveP1
        : ((dMin > 0.0f && dMax > dMin) ? std::log(dMax / dMin) : 1.0f);

    float phys = dMin + t * (dMax - dMin);
    if (law.curve == CddCurve::Exp)
    {
        const float expAtOne = p0 * std::exp(p1);
        if (std::abs(p0 - dMin) <= 1e-4f && std::abs(expAtOne - dMax) / std::max(1.0f, std::abs(dMax)) <= 0.02f)
            phys = p0 * std::exp(p1 * t);
        else
        {
            const float denom = std::exp(p1) - 1.0f;
            const float shaped = (std::abs(denom) > 1e-9f) ? ((std::exp(p1 * t) - 1.0f) / denom) : t;
            phys = dMin + shaped * (dMax - dMin);
        }
    }
    else if (law.curve == CddCurve::Pow)
    {
        phys = dMin + std::pow(t, p1) * (dMax - dMin);
    }
    else if (law.curve == CddCurve::SymBipolar && dMin < 0.0f && dMax > 0.0f)
    {
        if (std::abs(t - 0.5f) < 1e-7f) return 0.0f;
        phys = (t < 0.5f) ? (dMin * ((0.5f - t) / 0.5f)) : (dMax * ((t - 0.5f) / 0.5f));
    }
    const float lo = std::min(dMin, dMax), hi = std::max(dMin, dMax);
    return std::clamp(phys, lo, hi);
}

[[nodiscard]] inline float domainToNormalized(const CddParamLaw& law, float domainRaw, std::span<const float> lut = {}) noexcept
{
    if (!std::isfinite(domainRaw)) return 0.0f;
    if (law.curve == CddCurve::Lut && !lut.empty()) return cdd_detail::evalLutInverse(lut, domainRaw);
    const float dMin = law.domainMin, dMax = law.domainMax;
    if (dMax == dMin) return 0.0f;
    const float domain = std::clamp(domainRaw, std::min(dMin, dMax), std::max(dMin, dMax));
    const float p0 = (law.curveP0 > 0.0f) ? law.curveP0 : (dMin > 0.0f ? dMin : 1.0f);
    const float p1 = (law.curveP1 != 0.0f) ? law.curveP1
        : ((dMin > 0.0f && dMax > dMin) ? std::log(dMax / dMin) : 1.0f);

    float t = (domain - dMin) / (dMax - dMin);
    if (law.curve == CddCurve::Exp)
    {
        const float expAtOne = p0 * std::exp(p1);
        if (std::abs(p0 - dMin) <= 1e-4f && std::abs(expAtOne - dMax) / std::max(1.0f, std::abs(dMax)) <= 0.02f)
            t = (domain <= p0) ? 0.0f : (std::log(domain / p0) / p1);
        else
        {
            const float rel = (domain - dMin) / (dMax - dMin);
            const float denom = std::exp(p1) - 1.0f;
            t = (std::abs(denom) > 1e-9f) ? (std::log(1.0f + rel * denom) / p1) : rel;
        }
    }
    else if (law.curve == CddCurve::Pow)
    {
        t = std::pow(cdd_detail::clamp01((domain - dMin) / (dMax - dMin)), 1.0f / p1);
    }
    else if (law.curve == CddCurve::SymBipolar && dMin < 0.0f && dMax > 0.0f)
    {
        if (std::abs(domain) < 1e-7f) return 0.5f;
        t = (domain < 0.0f) ? (0.5f * (1.0f - domain / dMin)) : (0.5f + 0.5f * (domain / dMax));
    }
    return cdd_detail::clamp01(t);
}

[[nodiscard]] inline float wireToDomain(const CddParamLaw& law, float rawWire, std::span<const float> lut = {}) noexcept
{
    if (law.hasWireZeroCenter && law.domainMin < 0.0f && law.domainMax > 0.0f)
    {
        const float zc = law.wireZeroCenter;
        if (std::abs(rawWire - zc) < 1e-6f) return 0.0f;
        if (rawWire > zc)
            return std::min(law.domainMax, law.domainMax * ((rawWire - zc) / std::max(1.0f, law.wireMax - zc)));
        const float effMin = (law.wireMin == 0.0f && zc == 64.0f) ? 1.0f : law.wireMin;
        return std::max(law.domainMin, law.domainMin * ((zc - std::max(effMin, rawWire)) / std::max(1.0f, zc - effMin)));
    }
    const float span = law.wireMax - law.wireMin;
    const float t = (span > 0.0f) ? ((rawWire - law.wireMin) / span) : 0.0f;
    return normalizedToDomain(law, t, lut);
}

[[nodiscard]] inline float domainToWire(const CddParamLaw& law, float domainValue, std::span<const float> lut = {}) noexcept
{
    if (law.hasWireZeroCenter && law.domainMin < 0.0f && law.domainMax > 0.0f)
    {
        const float zc = law.wireZeroCenter;
        if (std::abs(domainValue) < 1e-7f) return zc;
        if (domainValue > 0.0f)
            return std::round(zc + std::min(1.0f, domainValue / law.domainMax) * (law.wireMax - zc));
        const float effMin = (law.wireMin == 0.0f && zc == 64.0f) ? 1.0f : law.wireMin;
        return std::round(zc - std::min(1.0f, domainValue / law.domainMin) * (zc - effMin));
    }
    const float t = domainToNormalized(law, domainValue, lut);
    return std::round(law.wireMin + t * (law.wireMax - law.wireMin));
}

[[nodiscard]] inline float hostToDomain(const CddParamLaw& law, float hostVal, std::span<const float> lut = {}) noexcept
{
    const float span = law.hostMax - law.hostMin;
    const float t = (std::abs(span) > 1e-9f) ? ((hostVal - law.hostMin) / span) : 0.0f;
    return normalizedToDomain(law, t, lut);
}

[[nodiscard]] inline float domainToHost(const CddParamLaw& law, float domainVal, std::span<const float> lut = {}) noexcept
{
    const float t = domainToNormalized(law, domainVal, lut);
    return law.hostMin + t * (law.hostMax - law.hostMin);
}

} // namespace abd::synth
