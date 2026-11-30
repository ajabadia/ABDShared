/*
  OscVcoMinMg.h: VCO de rampa, miembro de CIRCUITO de la familia de osciladores.
  Algoritmo propio; los números medidos están en OscVcoMinMgProfile.h (referencia
  externa GPL, sin copiar código). Habla Hz y también corriente; sin seno.
*/
#pragma once

#include "OscHalfbandDecimator.h"
#include "OscVcoMinMgDetail.h"
#include "OscVcoMinMgProfile.h"
#include "OscillatorFamily.h"

#include <algorithm>
#include <cmath>

namespace abd::synth
{

//==============================================================================
/** VCO de rampa: sierra, triangulo y rectangulo (sin seno), normalizado por su
    propio perfil. @tags{Audio} */
class OscVcoMinMg
{
public:
    //==========================================================================
    /** De que esta hecho, para el panel y el diagnostico. */
    static constexpr OscKind kind = OscKind::Circuit;

    /** Las tres formas del aparato. El seno NO esta, y no es un olvido: el nucleo
        no lo tiene y decir que si seria mentir en el idioma de la familia. */
    static constexpr unsigned supportedWaveforms = oscWaveformBit(OscWaveform::Sawtooth) | oscWaveformBit(OscWaveform::Triangle) | oscWaveformBit(OscWaveform::Rectangle);

    //==========================================================================
    /** El VCO del banco de pruebas a 44,1 kHz. */
    OscVcoMinMg() noexcept;

    /** El VCO hecho del perfil que le den: el hardware entra como datos. */
    explicit OscVcoMinMg(const OscVcoMinMgProfile& profile) noexcept;

    //==========================================================================
    /** Cambia el perfil (se COPIA: el oscilador no guarda un puntero a el). */
    void setProfile(const OscVcoMinMgProfile& profile) noexcept;

    /** El perfil que esta usando. */
    const OscVcoMinMgProfile& getProfile() const noexcept;

    /** La transferencia del triangulo, medida o como sea, en tensiones de
        separador CRECIENTES. Los puntos NO se copian: tienen que vivir mas que el
        oscilador. `count <= 0` o `points == nullptr` vuelve a la del perfil. */
    void setTriangleTable(const OscVcoMinMgTrianglePoint* points, int count) noexcept;

    //==========================================================================
    /** La frecuencia de muestreo. Como cambiar de fs no cambia ni una constante
        del nucleo (la rampa es de tiempo continuo), esto solo rehace el paso de
        integracion y los diezmadores: los ajustes y el estado se conservan. */
    void prepare(double sampleRate) noexcept;

    /** La nota arranca en el techo de la rampa, como despues de un reinicio. */
    void reset() noexcept;

    /** La frecuencia en Hz. Se recorta al recorrido de la familia y al de la
        pieza, y el resultado se puede preguntar con getFrequency(): la pieza
        devuelve lo que de verdad da, no lo que le pidieron. */
    void setFrequency(double hz) noexcept;

    /** La forma, si el aparato la sabe hacer. Devuelve `false` y NO cambia nada
        cuando no (el seno), que es lo que evita el fallo silencioso. */
    bool setWaveform(OscWaveform waveform) noexcept;

    /** El factor de sobremuestreo: 1, 2, 4 u 8 muestras internas por muestra de
        salida. Devuelve `false` y NO cambia nada con otro factor. Al cambiar, la
        rampa y sus sucesos siguen (no se mueve la fase), y los diezmadores
        arrancan de silencio, como en el aparato. */
    bool setOversampling(int factor) noexcept;

    /** El ancho de pulso 0..1 del rectangulo (0.5 cuadrada). Solo afecta al
        rectangulo; las otras dos formas lo ignoran y siguen igual.

        El aparato no llega a cualquier ancho: su comparador sube al reinicio
        solo si su umbral de subida queda por debajo del techo del separador, y
        mas estrecho que eso el rectangulo se quedaria ABAJO para siempre, que no
        es un pulso estrecho sino una averia. El minimo que da este VCO sale de su
        propio perfil (minPulseWidth) y aqui se recorta, en vez de sonar mal. */
    void setPulseWidth(double duty01) noexcept;

    //==========================================================================
    /** Una muestra. La forma que este puesta, bipolar y nominalmente +-1. */
    double processSample() noexcept;

    /** La frecuencia que SE ESTA usando, en Hz. */
    double getFrequency() const noexcept { return frequencyHz; }

    /** La forma que SE ESTA usando. */
    OscWaveform getWaveform() const noexcept { return waveform; }

    /** El factor de sobremuestreo que SE ESTA usando. */
    int getOversampling() const noexcept { return oversample; }

    /** El ancho de pulso que SE ESTA usando, 0..1. */
    double getPulseWidth() const noexcept { return pulseWidth; }

    /** La fase 0..1: cuanto le queda a la rampa de su caida, EN TIEMPO (0 en el
        techo, 1 en el umbral). Durante la espera del reinicio se queda en 0, como
        la rampa.

        En TIEMPO y no en tension a proposito: la rampa no es una recta (cae
        rapido al principio y se frena despues, porque la corriente baja con la
        tension), y la mitad de su RECORRIDO la alcanza en el 49,26% de su
        TIEMPO. Si la fase fuera la fraccion de tension, el ancho de pulso de la
        familia (que es una fraccion del ciclo, o sea de tiempo) mentiria un 0,7%
        en la mitad, y este es el numero que se comprueba. */
    double getPhase() const noexcept;

    /** Lo que la pieza retrasa su salida, en muestras de SALIDA. Lo ponen el
        diezmador (su retardo de grupo) y la linea de escalon limitado, que
        entrega la muestra ANTERIOR: a 1x vale 1,0 y sube con el sobremuestreo.
        El reinicio en si no retrasa nada: coloca el escalon en su instante. */
    double getLatencySamples() const noexcept;

    //==========================================================================
    /** Que formas sabe hacer. Estatica: se puede preguntar sin un oscilador. */
    static bool supportsWaveform(OscWaveform waveform) noexcept
    {
        if (static_cast<unsigned>(waveform) > static_cast<unsigned>(OscWaveform::Sine))
            return false;

        return (supportedWaveforms & oscWaveformBit(waveform)) != 0u;
    }

    /** Que factores de sobremuestreo sabe hacer. */
    static bool supportsOversampling(int factor) noexcept
    {
        return factor == 1 || factor == 2 || factor == 4 || factor == 8;
    }

    //==========================================================================
    /** LA PUERTA DEL CIRCUITO: la corriente de temporizacion (a rampa en 0 V), en
        amperios. Es lo que el aparato recibe de su convertidor; aqui sirve para
        modular en corriente (FM lineal) sin pasar por Hz, y para leer la
        calibracion que la pieza esta usando. Se recorta a (0, timingMax]. */
    void setTimingCurrent(double amps) noexcept;

    /** La corriente de temporizacion que SE ESTA usando, A. */
    double getTimingCurrent() const noexcept { return timingCurrent; }

    /** La tension de la rampa AHORA, V (el nodo que integra). Es lo que un
        osciloscopio veria en el condensador. */
    double getRampVoltage() const noexcept { return ramp; }

    /** La frecuencia mas alta que la pieza da: la que corresponde a la corriente
        maxima del perfil. Se recorta con ella, y por eso getFrequency() puede
        devolver menos de lo pedido. */
    double maxFrequencyHz() const noexcept;

    /** El ancho de pulso mas estrecho que el comparador de ESTA pieza puede dar,
        derivado de su perfil (unos 0,051 con el del banco de pruebas: el
        interruptor del aparato no baja de 0,18). */
    double minPulseWidth() const noexcept { return minDuty; }

    /** El ancho de pulso mas ancho: el tope de la familia, porque el comparador
        si sabe hacerlo. */
    double maxPulseWidth() const noexcept { return maxDuty; }

    /** El periodo del nucleo para una corriente de temporizacion, s: la ley del
        aparato (rampa + retardo del comparador + espera), sin invertir. */
    double periodSecondsForTimingCurrent(double amps) const noexcept;

private:
    //==========================================================================
    /** La ley de la rampa (C dv/dt = -(a + b v)) para una corriente de
        temporizacion: a y b en amperios y amperios por voltio, y c en faradios. */
    struct TimingLaw
    {
        double a;
        double b;
        double c;
    };

    TimingLaw timingLawFor(double amps) const noexcept;

    //==========================================================================
    /** Rehace lo que depende del perfil y del ancho de pulso: el barrido del
        separador y las tres normalizaciones del idioma de la familia. */
    void updateDerived() noexcept;

    /** La corriente de temporizacion que da el periodo pedido, por biseccion
        sobre periodSecondsForTimingCurrent (la ley es monotona). */
    double timingCurrentForFrequency(double hz) const noexcept;

    /** La pendiente de la corriente por volt de rampa para una corriente, A/V. */
    double timingSlopeFor(double amps) const noexcept
    {
        return amps * std::max(profile.core.earlySlope, 1.0e-6);
    }

    /** La tension del separador para una tension de rampa, V. */
    double bufferVoltageOf(double rampVolts) const noexcept
    {
        return profile.shaper.bufGain * rampVolts + profile.shaper.bufOffset;
    }

    /** La transferencia del triangulo en una tension de separador, V. */
    double triangleVoltageOf(double bufferVolts) const noexcept;

    /** La polarizacion de ancho, en voltios, que pone el umbral de bajada del
        comparador en la fase pedida: es la CURVA DE ANCHO de este miembro (la
        familia fija que 0.5 sea cuadrada; como se llega ahi es de la pieza). */
    double dutyToWidth(double duty) const noexcept;

    /** La tension de la rampa en una fase 0..1 (en tiempo, como getPhase) y su
        inversa. Es la ley del condensador despejada, y la usan la fase, la curva
        de ancho y el minimo de ancho: una sola cuenta para los tres, que es lo
        que impide que se separen. */
    double rampVoltageAtPhase(double phase) const noexcept;
    double phaseOfRampVoltage(double rampVolts) const noexcept;

    /** La fase a la que el comparador baja si su umbral esta en esta tension de
        separador: la inversa de dutyToWidth, que hace falta para saber hasta
        donde llega el aparato. */
    double dutyFromBufferVoltage(double bufferVolts) const noexcept;

    /** Los dos umbrales del comparador, en tension de separador, para el ancho
        que este puesto. */
    void updatePulseThresholds() noexcept;

    /** Un paso sobre-muestreado: la rampa y sus sucesos, tomados en orden de
        tiempo (el umbral, el reinicio tras el retardo, el fin de la espera, el
        paso por el umbral del rectangulo y sus flancos retrasados). */
    void step(double a, double b, double c, double vFall, double riseBuf) noexcept;

    /** El reinicio: la rampa salta a su techo, los escalones del diente de sierra
        y del triangulo entran en sus lineas, y el rectangulo queda citado para
        subir. */
    void doReset(double a, double b, double c, double frac, double riseBuf) noexcept;

    /** La rampa un tiempo despues: C dv/dt = -(a + b v), resuelta en cerrado. */
    double advanceRamp(double rampVolts, double seconds, double a, double b, double c) const noexcept
    {
        const double bigA = a / b;

        return -bigA + (rampVolts + bigA) * std::exp(-b * seconds / c);
    }

    /** Cuando la rampa pasa de `from` a `to`, s. */
    double crossingTime(double from, double to, double a, double b, double c) const noexcept
    {
        const double bigA = a / b;

        return (c / b) * std::log((from + bigA) / (to + bigA));
    }

    //==========================================================================
    OscVcoMinMgProfile profile = oscVcoMinMgReferenceProfile();

    double sampleRateHz = 44100.0;
    double dt           = 1.0 / 44100.0;
    int oversample      = 1;

    double frequencyHz   = 440.0;
    double timingCurrent = 0.0; // A, la que el modelo necesita para frequencyHz
    double pulseWidth    = 0.5;
    OscWaveform waveform = OscWaveform::Sawtooth;

    // --- estado de la rampa
    double ramp       = 0.0; // V
    double holdLeft   = 0.0; // s
    double resetIn    = 0.0; // s, hasta el reinicio (retardo del comparador)
    double riseIn     = 0.0; // s, hasta que el rectangulo sube
    double fallIn     = 0.0; // s, hasta que el rectangulo baja
    bool resetPending = false;
    bool risePending  = false;
    bool fallPending  = false;
    bool rectIsLow    = false;
    int sub           = 0; // que paso sobre-muestreado va dentro de la muestra

    OscVcoMinMgBlepLine sawLine;
    OscVcoMinMgBlepLine triLine;
    OscVcoMinMgBlepLine rectLine;

    OscHalfbandDecimator sawDecimator;
    OscHalfbandDecimator triDecimator;
    OscHalfbandDecimator rectDecimator;

    double outSaw  = 0.0;
    double outTri  = 0.0;
    double outRect = 0.0;

    // --- normalizaciones, derivadas del perfil (ver updateDerived)
    double sawScale    = 1.0;
    double triScale    = 1.0;
    double rectCenter  = 0.0;
    double rectHalf    = 1.0;
    double vFallBuffer = 0.0;              // tension de separador a la que el rectangulo baja
    double riseBuffer  = 0.0;              // tension de separador a la que el rectangulo sube
    double minDuty     = oscMinPulseWidth; // el estrecho que este comparador da
    double maxDuty     = oscMaxPulseWidth;
    double timingMinAmps = 0.0;
    double timingMaxAmps = 0.0;
};

} // namespace abd::synth