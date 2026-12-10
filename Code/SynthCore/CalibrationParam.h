#pragma once

#include <algorithm>
#include <atomic>
#include <cmath>

namespace abd::synth
{

/**
 * @brief Atomic lock-free calibration/trim parameter shared across CalibrationLab and DSP.
 */
struct CalibrationParam
{
    const char* id { "" };
    float minVal { 0.0f };
    float maxVal { 1.0f };
    float defaultVal { 0.0f };
    std::atomic<float> value { 0.0f };

    CalibrationParam() noexcept = default;

    CalibrationParam(const char* paramId, float minV, float maxV, float defV) noexcept
        : id(paramId),
          minVal(std::min(minV, maxV)),
          maxVal(std::max(minV, maxV)),
          defaultVal(std::clamp(defV, std::min(minV, maxV), std::max(minV, maxV))),
          value(std::clamp(defV, std::min(minV, maxV), std::max(minV, maxV)))
    {
    }

    void reset() noexcept { value.store(defaultVal, std::memory_order_relaxed); }

    void setRaw(float raw) noexcept
    {
        const float safe = std::isfinite(raw) ? raw : defaultVal;
        value.store(std::clamp(safe, minVal, maxVal), std::memory_order_relaxed);
    }

    void setNormalized(float norm01) noexcept
    {
        const float n = std::clamp(std::isfinite(norm01) ? norm01 : 0.0f, 0.0f, 1.0f);
        setRaw(minVal + n * (maxVal - minVal));
    }

    [[nodiscard]] float getRaw() const noexcept { return value.load(std::memory_order_relaxed); }

    [[nodiscard]] float getNormalized() const noexcept
    {
        if (maxVal <= minVal)
            return 0.0f;
        return std::clamp((getRaw() - minVal) / (maxVal - minVal), 0.0f, 1.0f);
    }
};

} // namespace abd::synth
