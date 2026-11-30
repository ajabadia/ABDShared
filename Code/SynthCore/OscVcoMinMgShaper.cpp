/*
  OscVcoMinMgShaper.cpp: normalizaciones, ancho de pulso y transferencia del triángulo.
  Parte de la implementación de OscVcoMinMg; ver OscVcoMinMg.h para el contrato.
*/

#include "OscVcoMinMg.h"

namespace abd::synth
{

//==============================================================================
void OscVcoMinMg::updateDerived() noexcept
{
    const auto& core = profile.core;
    const auto& sh   = profile.shaper;

    const double bufferTop    = bufferVoltageOf(core.vTop0);
    const double bufferBottom = bufferVoltageOf(core.vThreshold);

    // Diente de sierra: se normaliza por el lado mayor de su barrido.
    sawScale = std::max(std::abs(sh.sawRatio) * std::max(std::abs(bufferTop), std::abs(bufferBottom)), 1.0e-9);

    // Triangulo: por el mayor de los tres valores que visita (el pliegue y los dos
    // extremos del barrido), y sin salirse del barrido si la tabla es mas larga.
    double triMax = std::max(std::abs(triangleVoltageOf(bufferTop)), std::abs(triangleVoltageOf(bufferBottom)));

    for (int i = 0; i < profile.triangleTableSize; ++i)
    {
        const auto& point = profile.triangleTable[i];

        if (point.buffer >= bufferBottom && point.buffer <= bufferTop)
            triMax = std::max(triMax, std::abs(point.out));
    }

    triScale = std::max(triMax, 1.0e-9);

    // Rectangulo: sus dos niveles, centrados.
    rectCenter = 0.5 * (sh.rectHigh + sh.rectLow);
    rectHalf   = std::max(0.5 * std::abs(sh.rectHigh - sh.rectLow), 1.0e-9);

    // El ancho de pulso mas estrecho que este comparador da. La condicion es que
    // su umbral de SUBIDA quede por debajo del techo del separador (si no, el
    // rectangulo no sube al reinicio y se queda abajo para siempre); el umbral de
    // subida esta la histeresis por encima del de bajada, asi que el limite es el
    // de bajada que cae histeresis por debajo del techo. El maximo solo lo pone el
    // idioma de la familia: hacia arriba el comparador si sabe llegar.
    minDuty = oscMinPulseWidth;
    maxDuty = oscMaxPulseWidth;

    if (sh.rectPerWidth < 0.0)
    {
        const double bufferAtFall = bufferTop + (sh.rectFall0 - sh.rectRise0);
        const double narrowest    = dutyFromBufferVoltage(bufferAtFall);

        minDuty = std::min(std::max(narrowest, oscMinPulseWidth), oscMaxPulseWidth);
    }

    timingMinAmps = timingCurrentForFrequency(oscMinFrequencyHz);
    timingMaxAmps = timingCurrentForFrequency(oscMaxFrequencyHz);

    updatePulseThresholds();
}

//==============================================================================
double OscVcoMinMg::dutyToWidth(double duty) const noexcept
{
    const auto& sh = profile.shaper;

    if (std::abs(sh.rectPerWidth) < 1.0e-12)
        return 0.0;

    // La fase pedida (en TIEMPO), llevada a tension de rampa y de ahi a tension
    // de separador: el umbral de bajada tiene que estar donde la rampa esta
    // cuando lleva esa parte de su caida. Ojo con "la fraccion de la tension":
    // como la rampa es concava, la mitad del recorrido cae en el 49,26% del
    // tiempo, y usar la tension mentiria el ancho de pulso.
    const double bufferFall = bufferVoltageOf(rampVoltageAtPhase(duty));

    return (bufferFall - sh.rectFall0) / sh.rectPerWidth;
}

double OscVcoMinMg::dutyFromBufferVoltage(double bufferVolts) const noexcept
{
    const auto& sh = profile.shaper;

    if (std::abs(sh.bufGain) < 1.0e-12)
        return 0.5;

    return phaseOfRampVoltage((bufferVolts - sh.bufOffset) / sh.bufGain);
}

void OscVcoMinMg::updatePulseThresholds() noexcept
{
    const auto& sh     = profile.shaper;
    const double width = dutyToWidth(pulseWidth);

    vFallBuffer = sh.rectFall0 + sh.rectPerWidth * width;
    riseBuffer  = sh.rectRise0 + sh.rectPerWidth * width;
}

//==============================================================================
double OscVcoMinMg::triangleVoltageOf(double bufferVolts) const noexcept
{
    const auto* table = profile.triangleTable;
    const int count   = profile.triangleTableSize;

    // Sin tabla, la transferencia es la identidad: el triangulo sale del propio
    // barrido, que es lo que un perfil sin tabla puede prometer.
    if (table == nullptr || count <= 0)
        return bufferVolts;

    if (count == 1)
        return table[0].out;

    if (bufferVolts <= table[0].buffer)
        return table[0].out;

    if (bufferVolts >= table[count - 1].buffer)
        return table[count - 1].out;

    // La tabla es pequena (tres puntos por defecto) pero puede inyectarse larga:
    // biseccion, que es logaritmica y no depende del tamano.
    int lo = 0;
    int hi = count - 1;

    while (hi - lo > 1)
    {
        const int mid = (lo + hi) / 2;

        if (table[mid].buffer <= bufferVolts)
            lo = mid;
        else
            hi = mid;
    }

    const double span = table[hi].buffer - table[lo].buffer;

    if (!(span > 0.0))
        return table[lo].out;

    const double t = (bufferVolts - table[lo].buffer) / span;

    return table[lo].out + (table[hi].out - table[lo].out) * t;
}

} // namespace abd::synth
