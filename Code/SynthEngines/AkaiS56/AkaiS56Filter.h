/*
  AkaiS56Filter.h — envolvente del filtro del port Akai sobre el TPT de ABDShared.

  No es el H-Chip de Emax. Se usa el primitivo generico abd::dsp::FilterTpt (un
  filtro de variable de estado TPT con los tres taps) y se le aplica el mapeo
  propio de FILTER TYPE (0 LPF, 1 HPF, 2 BPF) y la Q derivada en AkaiS56Curves.
  Cualquier tipo desconocido cae a LPF y se declara; nunca se inventa un modo.
*/
#pragma once

#include "DspCore/DspFilterTpt.h"

#include <cmath>

namespace abd::synth::akai_s56
{

class AkaiFilter
{
public:
    void prepare(double sampleRate) noexcept { core_.prepare(sampleRate); }
    void reset() noexcept { core_.reset(); }

    /** Devuelve false si el tipo no es 0/1/2; en ese caso conserva el modo anterior. */
    bool setType(int type) noexcept
    {
        using abd::dsp::FilterMode;
        switch (type)
        {
            case 0: return core_.setMode(FilterMode::LowPass);
            case 1: return core_.setMode(FilterMode::HighPass);
            case 2: return core_.setMode(FilterMode::BandPass);
            default: return false;
        }
    }

    void setFrequency(double hz) noexcept { core_.setCutoff(hz); }

    /** Q fisica (0.7..20 segun el contrato) convertida al idioma 0..1 de la familia. */
    void setQ(double q) noexcept
    {
        core_.setResonance(abd::dsp::filterQToResonance(q));
    }

    float process(float input) noexcept
    {
        return static_cast<float>(core_.processSample(static_cast<double>(input)));
    }

    [[nodiscard]] double frequency() const noexcept { return core_.getCutoff(); }
    [[nodiscard]] bool validType() const noexcept
    {
        return core_.getMode() == abd::dsp::FilterMode::LowPass
            || core_.getMode() == abd::dsp::FilterMode::HighPass
            || core_.getMode() == abd::dsp::FilterMode::BandPass;
    }

private:
    abd::dsp::FilterTpt core_ {};
};

} // namespace abd::synth::akai_s56
