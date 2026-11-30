/*
  ==============================================================================

    OscVcoMinMg.cpp
    El VCO de rampa: el nucleo, sus conformadores y el limitado de banda
    (namespace abd::synth). Ver la cabecera del .h para el contrato y para las
    decisiones de fidelidad.

    LA NORMALIZACION DEL IDIOMA SALE DEL PROPIO PERFIL. La familia pide una salida
    bipolar y nominalmente +-1, y el aparato no da eso: da tensiones de circuito
    abierto (el separador tiene una desviacion de continua de casi 4 V, el diente
    de sierra no sube lo mismo que baja, el rectangulo conmuta entre 0 y -4,3 V).
    En vez de meter tres constantes magicas, la pieza las DERIVA de su perfil en
    cada `updateDerived`: mira donde llega cada conformador en el barrido real del
    nucleo y divide por ahi. Asi, cambiar el perfil cambia las normalizaciones con
    el, y no hay dos numeros que puedan separarse.

    LO QUE ESO DEJA ASIMETRICO, Y NO SE TAPA. El diente de sierra del aparato
    sube menos de lo que baja (se normaliza por el lado grande y el otro queda en
    +-0,94); el triangulo tiene el pliegue descentrado y sus dos picos no valen lo
    mismo (se normaliza por el mayor y el otro queda en 0,86). Es como es: la
    alternativa era recortar o recentrar, o sea sonar como otro oscilador.

  ==============================================================================
*/

#include "OscVcoMinMg.h"

namespace abd::synth
{

//==============================================================================
OscVcoMinMg::OscVcoMinMg() noexcept
{
    prepare(44100.0);
    setFrequency(440.0);
    reset();
}

OscVcoMinMg::OscVcoMinMg(const OscVcoMinMgProfile& wantedProfile) noexcept
{
    setProfile(wantedProfile);
    prepare(44100.0);
    reset();
    timingCurrent = 0.0;
    setFrequency(440.0);
}

//==============================================================================
void OscVcoMinMg::setProfile(const OscVcoMinMgProfile& wantedProfile) noexcept
{
    const double wanted = frequencyHz;

    profile = wantedProfile;

    // Un perfil de cero no puede colgar el lazo de audio: se sanean SOLO los
    // divisores y las leyes que lo colgarian, no los numeros del aparato.
    if (!(profile.core.earlySlope > 0.0))
        profile.core.earlySlope = 1.0e-3;

    if (!(profile.core.c1 + profile.core.cPar > 0.0))
        profile.core.c1 = 1.0e-8;

    if (!(std::abs(profile.shaper.bufGain) > 1.0e-9))
        profile.shaper.bufGain = 1.0;

    if (profile.triangleTable == nullptr || profile.triangleTableSize <= 0)
    {
        profile.triangleTable     = oscVcoMinMgDefaultTriangle;
        profile.triangleTableSize = 3;
    }

    updateDerived();

    // La ley del aparato ha cambiado: la corriente que daba esta frecuencia ya no
    // es la misma, asi que se resuelve de nuevo.
    timingCurrent = 0.0;
    frequencyHz   = wanted;
    setFrequency(wanted);
}

const OscVcoMinMgProfile& OscVcoMinMg::getProfile() const noexcept
{
    return profile;
}

void OscVcoMinMg::setTriangleTable(const OscVcoMinMgTrianglePoint* points, int count) noexcept
{
    if (points == nullptr || count <= 0)
    {
        profile.triangleTable     = oscVcoMinMgDefaultTriangle;
        profile.triangleTableSize = 3;
    }
    else
    {
        profile.triangleTable     = points;
        profile.triangleTableSize = std::min(count, oscVcoMinMgMaxTrianglePoints);
    }

    updateDerived();
}

//==============================================================================
void OscVcoMinMg::prepare(double sampleRate) noexcept
{
    if (sampleRate > 0.0 && std::isfinite(sampleRate))
        sampleRateHz = sampleRate;
    else
        sampleRateHz = 44100.0;

    dt = 1.0 / (sampleRateHz * static_cast<double>(oversample));

    sawDecimator.prepare(oversample);
    triDecimator.prepare(oversample);
    rectDecimator.prepare(oversample);

    updateDerived();
}

void OscVcoMinMg::reset() noexcept
{
    ramp         = profile.core.vTop0;
    holdLeft     = 0.0;
    resetIn      = 0.0;
    riseIn       = 0.0;
    fallIn       = 0.0;
    resetPending = false;
    risePending  = false;
    fallPending  = false;
    rectIsLow    = false;
    sub          = 0;

    sawLine.reset();
    triLine.reset();
    rectLine.reset();

    sawDecimator.reset();
    triDecimator.reset();
    rectDecimator.reset();

    outSaw  = 0.0;
    outTri  = 0.0;
    outRect = 0.0;
}

//==============================================================================
void OscVcoMinMg::setFrequency(double hz) noexcept
{
    const double ceiling = std::min(oscMaxFrequencyHz, maxFrequencyHz());

    double wanted = oscClampFrequencyHz(hz);

    if (!(wanted <= ceiling))
        wanted = ceiling > oscMinFrequencyHz ? ceiling : oscMinFrequencyHz;

    if (wanted == frequencyHz && timingCurrent > 0.0)
        return;

    frequencyHz   = wanted;
    timingCurrent = timingCurrentForFrequency(frequencyHz);

    // Lo que de verdad sale del modelo. Si la biseccion se ha quedado en el tope
    // del perfil, la frecuencia pedida no se alcanza y aqui se ve: la pieza
    // devuelve la suya, no la que le pidieron. Si SI se alcanza (a una parte en
    // mil millones), se declara lo pedido, para que getFrequency() sea el numero
    // que pidio el panel y no un 19999,999999998.
    const double achieved = 1.0 / periodSecondsForTimingCurrent(timingCurrent);

    if (!(achieved > 0.0) || !std::isfinite(achieved))
        return;

    if (std::abs(achieved - frequencyHz) > frequencyHz * 1.0e-9)
        frequencyHz = achieved;
}

bool OscVcoMinMg::setWaveform(OscWaveform wanted) noexcept
{
    if (!supportsWaveform(wanted))
        return false;

    waveform = wanted;

    return true;
}

bool OscVcoMinMg::setOversampling(int factor) noexcept
{
    if (!supportsOversampling(factor))
        return false;

    if (factor == oversample)
        return true;

    oversample = factor;
    dt         = 1.0 / (sampleRateHz * static_cast<double>(oversample));

    // La rampa y sus sucesos NO se tocan: el nucleo es de tiempo continuo y
    // cambiar el factor no mueve la fase. Lo que arranca de silencio es el
    // limitado de banda, como en el aparato al cambiar de modo.
    sawDecimator.prepare(oversample);
    triDecimator.prepare(oversample);
    rectDecimator.prepare(oversample);

    sawLine.reset();
    triLine.reset();
    rectLine.reset();

    outSaw  = 0.0;
    outTri  = 0.0;
    outRect = 0.0;
    sub     = 0;

    return true;
}

void OscVcoMinMg::setPulseWidth(double duty01) noexcept
{
    // Primero el idioma de la familia (recorta y trata el NaN) y despues lo que
    // este comparador puede dar de verdad. Mas estrecho que su minimo el
    // rectangulo no subiria nunca al reinicio, y eso no es un pulso fino: es un
    // rectangulo pegado abajo.
    const double wanted = oscClampPulseWidth(duty01);

    pulseWidth = std::min(std::max(wanted, minDuty), maxDuty);

    updatePulseThresholds();
}

void OscVcoMinMg::setTimingCurrent(double amps) noexcept
{
    // La puerta del circuito se recorta al recorrido de la FAMILIA: la pieza no
    // sale con una frecuencia que su idioma no sabe pedir.
    const double lo = (timingMinAmps > 0.0) ? timingMinAmps : timingCurrentForFrequency(oscMinFrequencyHz);
    const double hi = (timingMaxAmps > 0.0) ? timingMaxAmps : timingCurrentForFrequency(oscMaxFrequencyHz);

    double wanted = amps;

    if (!(wanted > lo))
        wanted = lo;

    if (wanted > hi)
        wanted = hi;

    if (wanted == timingCurrent)
        return;

    timingCurrent = wanted;

    const double achieved = 1.0 / periodSecondsForTimingCurrent(timingCurrent);

    frequencyHz = achieved > 0.0 && std::isfinite(achieved) ? achieved : frequencyHz;
}


} // namespace abd::synth
