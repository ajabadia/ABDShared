/*
  ==============================================================================

    CvToControl.cpp
    Implementacion del convertidor exponencial del MinMg
    (namespace abd::synth).

    QUE ES. La mitad computable del convertidor exponencial del MinMg: el perfil
    entra como datos, la temperatura como estado del chip, y las dos entradas del
    arnes (VTUNE y semitonos del teclado) salen como corriente de temporizacion.

    QUE NO ES. No es el VCO, ni el limitado de banda, ni la tabla del triangulo.
    Es la PUERTA del aparato: lo que el teclado y el trimpot hacen con la
    corriente antes de que el condensador la integre.

  ==============================================================================
*/

#include "CvToControl.h"

#include <algorithm>
#include <cmath>

namespace abd::synth
{

// =============================================================================
// constructores

CvToControl::CvToControl() noexcept
    : CvToControl(cvToControlMinMgReferenceProfile())
{
}

CvToControl::CvToControl(const CvToControlProfile& profile) noexcept
    : profile_(profile)
    , temperatureC_(profile.t0)
    , tuneVoltage_(0.0)
    , keySemitones_(0.0)
{
}

// =============================================================================
// perfil

void CvToControl::setProfile(const CvToControlProfile& profile) noexcept
{
    profile_ = profile;
}

const CvToControlProfile& CvToControl::getProfile() const noexcept
{
    return profile_;
}

// =============================================================================
// temperatura del par

void CvToControl::setTemperature(double celsius) noexcept
{
    temperatureC_ = celsius;
}

double CvToControl::getTemperature() const noexcept
{
    return temperatureC_;
}

// =============================================================================
// entradas del arnes

void CvToControl::setTuneVoltage(double v) noexcept
{
    tuneVoltage_ = v;
}

double CvToControl::getTuneVoltage() const noexcept
{
    return tuneVoltage_;
}

void CvToControl::setKeyboardSemitones(double semitones) noexcept
{
    keySemitones_ = semitones;
}

double CvToControl::getKeyboardSemitones() const noexcept
{
    return keySemitones_;
}

// =============================================================================
// corriente de salida

double CvToControl::timingCurrent() const noexcept
{
    return computeCurrent();
}

// =============================================================================
// modelo del convertidor

double CvToControl::computeCurrent() const noexcept
{
    const auto& p = getProfile();

    if (p.i0 <= 0.0 || p.vbe0 <= 0.0)
        return 0.0;

    const double vt = thermalVoltage();
    if (!(vt > 0.0))
        return 0.0;

    // El MinMg lleva al teclado y a VTUNE al mismo nodo del convertidor.
    // La corriente del nucleo es Ic = I0 * exp((Vbe - Vbe0) / (vt / r)) con beta,
    // y el convertidor aplica el trimpot de escala de VTUNE a esa diferencia.

    // La entrada de teclado en voltios del par: semitonos -> voltios del arnes.
    const double lnRatio = std::log(p.semitoneRatio > 1.0 ? p.semitoneRatio : 2.0);
    const double keyVPerSemitone = (lnRatio / std::log(2.0)) * p.semitonesPerVolt;

    const double vbe = p.vbe0
                       + p.tuneScale * (getTuneVoltage() + keyVPerSemitone * getKeyboardSemitones());

    // Corriente del nucleo: Ic = I0 exp((Vbe - Vbe0) / (vt / r)) con beta,
    // y la temperatura del par como T/T0 del exponente.
    const double r = p.temperatureRatio > 0.0 ? p.temperatureRatio : 1.0;
    const double exponent = (vbe - p.vbe0) / (vt / r);

    double ic = p.i0 * std::exp(exponent);

    // beta del par y los trimpots de centro (corriente base del teclado).
    ic *= p.beta;
    ic *= 1.0 + p.coarseTrimCurrent / p.i0;
    ic *= 1.0 + p.fineTrimCurrent / p.i0;

    // Recorte: la corriente es positiva y dentro de los limites del VCO.
    const double clipped = ic < p.timingMin ? p.timingMin
                           : (ic > p.timingMax ? p.timingMax : ic);

    return std::isfinite(clipped) ? clipped : 0.0;
}

// =============================================================================
// inversas

double CvToControl::keyboardSemitonesForCurrent(double current) const noexcept
{
    const auto& p = getProfile();
    if (current <= 0.0)
        return -std::numeric_limits<double>::infinity();

    const double vt = thermalVoltage();
    if (!(vt > 0.0))
        return 0.0;

    const double lnRatio = std::log(p.semitoneRatio > 1.0 ? p.semitoneRatio : 2.0);
    const double keyVPerSemitone = (lnRatio / std::log(2.0)) * p.semitonesPerVolt;

    const double vbe = p.vbe0
                       + p.tuneScale * (getTuneVoltage() + keyVPerSemitone * getKeyboardSemitones());
    const double r = p.temperatureRatio > 0.0 ? p.temperatureRatio : 1.0;

    const double exponent = std::log(current / (p.i0 * p.beta
                                            * (1.0 + p.coarseTrimCurrent / p.i0)
                                            * (1.0 + p.fineTrimCurrent / p.i0))) * (vt / r);
    const double corrected = exponent - (vbe - p.vbe0);

    return corrected / keyVPerSemitone;
}

double CvToControl::tuneVoltageForCurrent(double current) const noexcept
{
    const auto& p = getProfile();
    if (current <= 0.0)
        return -std::numeric_limits<double>::infinity();

    const double vt = thermalVoltage();
    if (!(vt > 0.0))
        return 0.0;

    const double lnRatio = std::log(p.semitoneRatio > 1.0 ? p.semitoneRatio : 2.0);
    const double keyVPerSemitone = (lnRatio / std::log(2.0)) * p.semitonesPerVolt;

    const double vbe = p.vbe0
                       + p.tuneScale * (getTuneVoltage() + keyVPerSemitone * getKeyboardSemitones());
    const double r = p.temperatureRatio > 0.0 ? p.temperatureRatio : 1.0;

    const double exponent = std::log(current / (p.i0 * p.beta
                                            * (1.0 + p.coarseTrimCurrent / p.i0)
                                            * (1.0 + p.fineTrimCurrent / p.i0))) * (vt / r);
    const double corrected = exponent - (vbe - p.vbe0);

    return corrected / p.tuneScale;
}

} // namespace abd::synth


