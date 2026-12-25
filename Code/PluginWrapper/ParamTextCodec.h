#pragma once
// ParamTextCodec.h — Locale-independent, zero-alloc DAW value <-> text formatter/parser.

#include "IPluginEngine.h"

#include <algorithm>
#include <cctype>
#include <cmath>
#include <cstdio>
#include <cstdlib>
#include <cstring>
#include <string_view>

namespace abd::plugin
{

namespace detail
{
[[nodiscard]] inline bool iequalsAscii(std::string_view a, std::string_view b) noexcept
{
    if (a.size() != b.size()) return false;
    for (std::size_t i = 0; i < a.size(); ++i)
    {
        const auto ca = static_cast<unsigned char>(a[i]);
        const auto cb = static_cast<unsigned char>(b[i]);
        if (std::tolower(ca) != std::tolower(cb)) return false;
    }
    return true;
}

[[nodiscard]] inline std::string_view trimAscii(std::string_view sv) noexcept
{
    while (!sv.empty() && std::isspace(static_cast<unsigned char>(sv.front()))) sv.remove_prefix(1);
    while (!sv.empty() && std::isspace(static_cast<unsigned char>(sv.back()))) sv.remove_suffix(1);
    return sv;
}
} // namespace detail

[[nodiscard]] inline bool formatDescriptorValue(
    const ParamDescriptor& d,
    double value,
    char* outBuf,
    std::uint32_t size) noexcept
{
    if (!outBuf || size == 0u) return false;
    if (!std::isfinite(value)) value = static_cast<double>(d.defaultValue);

    if (d.choices != nullptr && d.choiceCount > 0u)
    {
        const int maxIdx = static_cast<int>(d.choiceCount) - 1;
        const int idx = std::clamp(static_cast<int>(std::llround(value)), 0, maxIdx);
        const char* lbl = d.choices[idx];
        std::snprintf(outBuf, size, "%s", lbl ? lbl : "");
        return true;
    }

    if ((d.flags & kParamBoolean) != 0u)
    {
        std::snprintf(outBuf, size, "%s", value >= 0.5 ? "On" : "Off");
        return true;
    }

    const std::string_view unit(d.unit ? d.unit : "");
    if (unit == "Hz")
    {
        if (std::abs(value) >= 1000.0)
            std::snprintf(outBuf, size, "%.2f kHz", value / 1000.0);
        else
            std::snprintf(outBuf, size, "%.1f Hz", value);
        return true;
    }
    if (unit == "ms")
    {
        if (std::abs(value) >= 1000.0)
            std::snprintf(outBuf, size, "%.2f s", value / 1000.0);
        else
            std::snprintf(outBuf, size, "%.1f ms", value);
        return true;
    }
    if ((d.flags & kParamStepped) != 0u)
    {
        const int iv = static_cast<int>(std::llround(value));
        if (!unit.empty() && unit != "enum" && unit != "normalized")
            std::snprintf(outBuf, size, "%d %.*s", iv, static_cast<int>(unit.size()), unit.data());
        else
            std::snprintf(outBuf, size, "%d", iv);
        return true;
    }
    if (!unit.empty() && unit != "enum" && unit != "normalized")
    {
        std::snprintf(outBuf, size, "%.2f %.*s", value, static_cast<int>(unit.size()), unit.data());
        return true;
    }
    std::snprintf(outBuf, size, "%.2f", value);
    return true;
}

[[nodiscard]] inline bool parseDescriptorText(
    const ParamDescriptor& d,
    const char* text,
    double& outValue) noexcept
{
    if (!text) return false;
    const std::string_view trimmed = detail::trimAscii(text);
    if (trimmed.empty()) return false;

    const double lo = static_cast<double>((std::min)(d.minValue, d.maxValue));
    const double hi = static_cast<double>((std::max)(d.minValue, d.maxValue));

    if (d.choices != nullptr && d.choiceCount > 0u)
    {
        for (std::uint16_t i = 0; i < d.choiceCount; ++i)
        {
            if (d.choices[i] && detail::iequalsAscii(trimmed, d.choices[i]))
            {
                outValue = std::clamp(static_cast<double>(i), lo, hi);
                return true;
            }
        }
    }

    if ((d.flags & kParamBoolean) != 0u)
    {
        if (detail::iequalsAscii(trimmed, "on") || detail::iequalsAscii(trimmed, "true"))
        {
            outValue = hi;
            return true;
        }
        if (detail::iequalsAscii(trimmed, "off") || detail::iequalsAscii(trimmed, "false"))
        {
            outValue = lo;
            return true;
        }
    }

    char* endPtr = nullptr;
    double v = std::strtod(trimmed.data(), &endPtr);
    if (endPtr == trimmed.data() || !std::isfinite(v)) return false;

    const std::string_view suffix = detail::trimAscii(std::string_view(endPtr));
    const std::string_view unit(d.unit ? d.unit : "");
    if (unit == "Hz" && detail::iequalsAscii(suffix, "khz"))
        v *= 1000.0;
    else if (unit == "ms" && detail::iequalsAscii(suffix, "s"))
        v *= 1000.0;

    outValue = std::clamp(v, lo, hi);
    return true;
}

} // namespace abd::plugin
