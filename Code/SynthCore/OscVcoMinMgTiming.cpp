/*
  OscVcoMinMgTiming.cpp: leyes de corriente, periodo y frecuencia del VCO de rampa.
  Parte de la implementación de OscVcoMinMg; ver OscVcoMinMg.h para el contrato.
*/

#include "OscVcoMinMg.h"

namespace abd::synth
{

OscVcoMinMg::TimingLaw OscVcoMinMg::timingLawFor(double amps) const noexcept
{
    const auto& core = profile.core;

    const double current = std::max(amps, minTimingCurrent);

    return TimingLaw{std::max(current - core.iLeak, minTimingCurrent),
                     std::max(timingSlopeFor(current), 1.0e-30),
                     std::max(core.c1 + core.cPar, 1.0e-18)};
}

//==============================================================================
double OscVcoMinMg::rampVoltageAtPhase(double phase) const noexcept
{
    const auto& core = profile.core;

    const TimingLaw law = timingLawFor(timingCurrent);
    const double bigA   = law.a / law.b;
    const double v0     = core.vTop0;
    const double sw     = std::log(std::max((v0 + bigA) / (core.vThreshold + bigA), 1.0 + 1.0e-12));
    const double p      = std::min(std::max(phase, 0.0), 1.0);

    // v(p) = (v0 + A) e^(-p sw) - A: la caida del condensador despejada por la
    // parte del tiempo que lleva.
    return (v0 + bigA) * std::exp(-p * sw) - bigA;
}

double OscVcoMinMg::phaseOfRampVoltage(double rampVolts) const noexcept
{
    const auto& core = profile.core;

    const TimingLaw law = timingLawFor(timingCurrent);
    const double bigA   = law.a / law.b;
    const double v0     = core.vTop0;
    const double above  = rampVolts + bigA;

    if (!(above > 0.0) || !(v0 + bigA > 0.0))
        return 0.0;

    const double sw = std::log((v0 + bigA) / (core.vThreshold + bigA));

    if (!(sw > 0.0))
        return 0.0;

    return std::log((v0 + bigA) / above) / sw;
}

double OscVcoMinMg::getLatencySamples() const noexcept
{
    return sawDecimator.latencySamples() + 1.0 / static_cast<double>(oversample);
}

double OscVcoMinMg::maxFrequencyHz() const noexcept
{
    const double top = 1.0 / periodSecondsForTimingCurrent(profile.core.timingMax);

    return std::min(oscMaxFrequencyHz, top);
}

//==============================================================================
double OscVcoMinMg::periodSecondsForTimingCurrent(double amps) const noexcept
{
    const auto& core = profile.core;

    const TimingLaw law = timingLawFor(amps);
    const double a      = law.a;
    const double b      = law.b;
    const double c      = law.c;

    // El techo de la rampa baja un poco cuando la rampa corre; se evalua dos
    // veces y ya esta (la correccion que se aplica a si misma es de milesimas de
    // voltio sobre cuatro, asi que la segunda pasada no mueve nada medible).
    double vTop = core.vTop0;

    for (int i = 0; i < 2; ++i)
        vTop = core.vTop0 - core.topPerSlope * ((a + b * vTop) / c);

    const double bigA = a / b;

    // La rampa cae de vTop a vThreshold con C dv/dt = -(a + b v): el tiempo sale
    // del logaritmo de los dos extremos desplazados por a/b.
    const double ratio = std::max((vTop + bigA) / (core.vThreshold + bigA), 1.0);
    const double tRamp = (c / b) * std::log(ratio);

    const double slopeAtThreshold = (a + b * core.vThreshold) / c;
    const double tDelay           = oscVcoMinMgDelayAt(core, slopeAtThreshold);

    return tRamp + tDelay + core.tHold;
}

double OscVcoMinMg::timingCurrentForFrequency(double hz) const noexcept
{
    const double target = 1.0 / std::max(hz, oscMinFrequencyHz);

    // EN LOGARITMO, y no es un detalle: la corriente util va de las decimas de
    // nanoamperio de la nota mas grave al miliamperio del tope, cuatro decadas.
    // Bisecar en lineal da la misma precision ABSOLUTA en todo el recorrido, o
    // sea una precision relativa pesima en la parte baja (que es donde la ley
    // del nucleo es mas sensible: el periodo va como 1/i0).
    double lo = std::log(minTimingCurrent);
    double hi = std::log(std::max(profile.core.timingMax, 2.0 * minTimingCurrent));

    // Ni a tope llega el nucleo a esa frecuencia: se devuelve el tope (y
    // getFrequency() dira cual es la que de verdad sale).
    if (periodSecondsForTimingCurrent(std::exp(hi)) > target)
        return std::exp(hi);

    for (int i = 0; i < timingSolves; ++i)
    {
        const double mid = 0.5 * (lo + hi);

        if (periodSecondsForTimingCurrent(std::exp(mid)) > target)
            lo = mid;
        else
            hi = mid;
    }

    return std::exp(0.5 * (lo + hi));
}

} // namespace abd::synth
