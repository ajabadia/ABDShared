/*
  OscVcoMinMgRender.cpp: muestra de salida, fase y sucesos de la rampa.
  Parte de la implementación de OscVcoMinMg; ver OscVcoMinMg.h para el contrato.
*/

#include "OscVcoMinMg.h"

namespace abd::synth
{

//==============================================================================
double OscVcoMinMg::processSample() noexcept
{
    const auto& sh = profile.shaper;

    const TimingLaw law = timingLawFor(timingCurrent);
    const double a      = law.a;
    const double b      = law.b;
    const double c      = law.c;

    // El rectangulo baja cuando el separador cae por debajo de su umbral, con el
    // sobrepico del comparador ya sumado (el comparador tarda en conmutar).
    const double vFall = (vFallBuffer - sh.bufOffset) / sh.bufGain - sh.rectFallOverdrive;

    for (int k = 0; k < oversample; ++k)
    {
        sub = k;

        step(a, b, c, vFall, riseBuffer);

        const double buffer = bufferVoltageOf(ramp);
        const double level  = rectIsLow ? sh.rectLow : sh.rectHigh;

        const double s = sawLine.push(sh.sawRatio * buffer);
        const double t = triLine.push(triangleVoltageOf(buffer));
        const double r = rectLine.push(level);

        double decimated = 0.0;

        if (sawDecimator.process(s, decimated))
            outSaw = decimated;

        if (triDecimator.process(t, decimated))
            outTri = decimated;

        if (rectDecimator.process(r, decimated))
            outRect = decimated;
    }

    switch (waveform)
    {
        case OscWaveform::Triangle:
            return outTri / triScale;

        case OscWaveform::Rectangle:
            return (outRect - rectCenter) / rectHalf;

        case OscWaveform::Sawtooth:
        default:
            return outSaw / sawScale;
    }
}

//==============================================================================
double OscVcoMinMg::getPhase() const noexcept
{
    const double phase = phaseOfRampVoltage(ramp);

    return std::min(std::max(phase, 0.0), 1.0);
}

//==============================================================================
void OscVcoMinMg::step(double a, double b, double c, double vFall, double riseBuf) noexcept
{
    const auto& core = profile.core;
    const auto& sh   = profile.shaper;

    const double threshold = core.vThreshold;

    double elapsed = 0.0;

    for (;;)
    {
        const double left  = dt - elapsed;
        const bool holding = holdLeft > 0.0;

        const double rampEnd = holding ? ramp : advanceRamp(ramp, left, a, b, c);

        double next = left;
        int which   = 0;

        const auto take = [&next, &which](double at, int what) {
            if (at < next)
            {
                next  = at;
                which = what;
            }
        };

        // El suceso mas temprano de lo que queda del paso.
        if (holding)
            take(holdLeft, 1);

        if (resetPending)
            take(resetIn, 2);

        if (risePending)
            take(riseIn, 3);

        if (fallPending)
            take(fallIn, 4);

        if (!holding && !resetPending && ramp > threshold && rampEnd <= threshold)
            take(std::min(std::max(crossingTime(ramp, threshold, a, b, c), 0.0), left), 5);

        if (!holding && !rectIsLow && !fallPending && ramp > vFall && rampEnd <= vFall)
            take(std::min(std::max(crossingTime(ramp, vFall, a, b, c), 0.0), left), 6);

        // Se lleva todo al instante del suceso.
        if (!holding)
            ramp = advanceRamp(ramp, next, a, b, c);

        holdLeft = std::max(holdLeft - next, 0.0);

        if (resetPending)
            resetIn -= next;

        if (risePending)
            riseIn -= next;

        if (fallPending)
            fallIn -= next;

        elapsed += next;

        const double frac = std::min(std::max(elapsed / dt, 1.0e-9), 1.0);

        switch (which)
        {
            case 2:
                resetPending = false;
                doReset(a, b, c, frac, riseBuf);
                break;

            case 3:
                risePending = false;

                if (rectIsLow)
                {
                    rectIsLow = false;
                    rectLine.step(sh.rectHigh - sh.rectLow, frac);
                }
                break;

            case 4:
                fallPending = false;

                if (!rectIsLow)
                {
                    rectIsLow = true;
                    rectLine.step(sh.rectLow - sh.rectHigh, frac);
                }
                break;

            case 5:
                // La rampa ha cruzado el umbral: el comparador cita el reinicio,
                // y su retardo depende de la pendiente (una rampa lenta tarda mas
                // en conmutar). El reinicio NO es instantaneo.
                ramp         = threshold;
                resetIn      = oscVcoMinMgDelayAt(core, (a + b * threshold) / c);
                resetPending = true;
                break;

            case 6:
                // El rectangulo ha pasado su umbral: su flanco sale un poco
                // despues (el transistor saliendo de saturacion).
                ramp        = vFall;
                fallIn      = sh.rectFallDelay;
                fallPending = true;
                break;

            default:
                break;
        }

        if (which == 0)
            break;
    }
}

void OscVcoMinMg::doReset(double a, double b, double c, double frac, double riseBuf) noexcept
{
    const auto& core = profile.core;
    const auto& sh   = profile.shaper;

    const double slope = (a + b * ramp) / c;
    const double vTop  = core.vTop0 - core.topPerSlope * slope;
    const double buf0  = bufferVoltageOf(ramp);
    const double buf1  = bufferVoltageOf(vTop);

    // Los escalones de los dos conformadores, en su instante exacto dentro de la
    // muestra, y las dos areas que el reinicio anade: el rizo del triangulo
    // mientras el separador barre el pliegue y el retraso del separador.
    sawLine.step(sh.sawRatio * (buf1 - buf0), frac);
    sawLine.impulse(sh.sawRatio * sh.bufLag / dt, frac);

    triLine.step(triangleVoltageOf(buf1) - triangleVoltageOf(buf0), frac);
    triLine.impulse(sh.triGlitch / dt, frac);

    // Si el rectangulo sigue abajo cuando la rampa vuelve arriba, su flanco de
    // subida queda citado (el transistor saliendo de saturacion tarda).
    if (rectIsLow && buf1 >= riseBuf)
    {
        risePending = true;
        riseIn      = sh.rectRiseDelay;
    }

    // Un flanco de bajada pendiente queda adelantado por el propio reinicio.
    fallPending = false;

    ramp     = vTop;
    holdLeft = core.tHold;
}

} // namespace abd::synth
