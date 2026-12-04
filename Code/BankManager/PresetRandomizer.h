/*
  ==============================================================================

    PresetRandomizer.h
    Generador determinista de valores de preset para bancos genericos.
    Promovido desde ABDCZ101 y reescrito sin JUCE y sin depender de un modelo
    concreto: el consumidor aporta descriptores de parametro.

  ==============================================================================
*/

#pragma once

#include <cmath>
#include <cstddef>
#include <cstdint>

namespace abd::bank
{

/** Descriptor minimo de un parametro aleatorizable. */
struct RandomizableParam
{
    float minValue{0.0f};
    float maxValue{1.0f};
    float step{0.0f};     // 0 = continuo; > 0 cuantiza a multiplos desde minValue
    float probability{1.0f}; // probabilidad de tocar el parametro (0..1)
};

/**
 * @brief Rellena valores normalizados de un preset con un PRNG reproducible.
 *
 * No usa <random> para que la secuencia sea identica en todas las plataformas
 * (Windows, macOS, Linux, WebAssembly) y no reserve memoria.
 */
class PresetRandomizer
{
public:
    explicit PresetRandomizer(std::uint32_t seed = 0x9E3779B9u) noexcept { setSeed(seed); }

    void setSeed(std::uint32_t seed) noexcept { state_ = (seed != 0u) ? seed : 0x9E3779B9u; }

    std::uint32_t nextUInt() noexcept
    {
        // xorshift32: period 2^32-1, sin estado global.
        state_ ^= state_ << 13u;
        state_ ^= state_ >> 17u;
        state_ ^= state_ << 5u;
        return state_;
    }

    /** Uniforme en [0, 1). */
    float nextUnit() noexcept { return static_cast<float>(nextUInt() >> 8) * (1.0f / 16777216.0f); }

    /** Uniforme en [minValue, maxValue], cuantizado si step > 0. */
    float nextValue(const RandomizableParam& param) noexcept
    {
        const float span = (param.maxValue > param.minValue) ? (param.maxValue - param.minValue) : 0.0f;
        float value = param.minValue + span * nextUnit();
        if (param.step > 0.0f)
        {
            const float steps = std::floor((value - param.minValue) / param.step + 0.5f);
            value = param.minValue + steps * param.step;
        }
        if (value < param.minValue)
            value = param.minValue;
        if (value > param.maxValue)
            value = param.maxValue;
        return value;
    }

    /**
     * @brief Rellena `values` respetando la probabilidad de cada descriptor.
     *
     * Los parametros que no se tocan conservan su valor previo.
     */
    void randomize(float* values, const RandomizableParam* params, std::size_t count) noexcept
    {
        if (values == nullptr || params == nullptr)
            return;
        for (std::size_t i = 0; i < count; ++i)
        {
            const float probability = (params[i].probability < 0.0f)
                                          ? 0.0f
                                          : (params[i].probability > 1.0f ? 1.0f : params[i].probability);
            if (probability >= 1.0f || nextUnit() < probability)
                values[i] = nextValue(params[i]);
        }
    }

private:
    std::uint32_t state_{0x9E3779B9u};
};

} // namespace abd::bank
