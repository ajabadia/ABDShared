/*
  RolandS7xxFilter.h — Shim sobre abd::dsp::RolandTvf (Fujitsu MB87424A Q28).
  Preserva la API de RolandS7xxFilter para voz/tests y mantiene etapa opcional 12-bit.
*/
#pragma once

#include "../../DspCore/DspRolandTvf.h"

namespace abd::synth::roland_s7xx
{

class RolandS7xxFilter : public abd::dsp::RolandTvf
{
public:
    using abd::dsp::RolandTvf::prepare;
    using abd::dsp::RolandTvf::reset;
    using abd::dsp::RolandTvf::setParams;
    using abd::dsp::RolandTvf::process;
};

} // namespace abd::synth::roland_s7xx
