/*
  ==============================================================================

    CvToControl.h
    EL CONVERTIDOR EXPONENCIAL DEL MinMg: voltios de teclado y VTUNE a corriente
    de temporizacion (namespace abd::synth).

    QUE ES. El trozo que el VCO del MinMg reconoce como su propio comienzo: el
    que convierte voltios de teclado y VTUNE en corriente del condensador de
    temporizacion, con el par de transistores complementario (la referencia usa
    CA3046), los dos trimpots de escala y del centro, y la deriva termica del
    exponente.

    QUE NO ES. No es calibracion del modulo: el modulo habla en Hz, y quien pide
    Hz ya recorrio este camino. Es la PUERTA del aparato: la corriente que entra
    en el nucleo, y la forma en que el teclado y VTUNE se convierten en esa
    corriente. Por eso es PIEZA INDEPENDIENTE y no parte del nucleo del VCO: el
    mismo convertidor puede inyectarse en un VCO que resuelve frecuencia, en un
    VCO que recibe corriente directa, o en un motor de CV que no es un VCO.

    PARA QUE SIRVE. Para que un consumidor pueda modular el VCO en corriente o en
    voltios SEGUN EL APARATO, no segun lo que el motor de frecuencia de la familia
    pida. El VCO de rampa del MinMg tiene esa puerta abierta (setTimingCurrent /
    getTimingCurrent), y este convertidor es quien la cierra con la ley del
    aparato, no con una recta arbitraria:

        Vtune, semitonos del teclado, coarse/fine + temperatura -> corriente

    Y viceversa, si el motor lo pide: corriente -> lo que el teclado y VTUNE
    estarian haciendo.

    DE DONDE VIENEN LOS NUMEROS. De la idea del convertidor del sintetizador analogico
    de los anos 70 tal como esta descrita en su banco de pruebas: el par CA3046,
    dos trimpots de escala, temperatura del chip y deriva del exponente.

    LA NOTA GPL. El algoritmo de este convertidor esta escrito de nuevo desde la idea
    de un convertidor exponencial de pareja de transistores (Vbe = kT/q * ln Ic/I0,
    entonces Ic = I0 exp((Vbe - Vbe0) / (kT/q))), sin copiar codigo de la referencia,
    que esta bajo GPL. Quedan fuera, dichos en voz alta: la tabla medida de la
    beta a temperatura, el ruido de la fuente de corriente fija y los
    microcompensados que el banco de pruebas anadio. Lo que viaja son los
    parametros del modelo, no el codigo de la referencia.

  ==============================================================================
*/

#pragma once

#include <cmath>
#include <limits>

namespace abd::synth
{

//==============================================================================
/** Parametros del APARATO de un convertidor exponencial de pareja de transistores,
    a 25 C de referencia y sin carga (corriente de polarizacion por Vbe, trimpots
    de escala y del centro, beta del par y temperatura del chip).

    Es el equivalente, para el convertidor, de lo que OscVcoMinMgProfile.h es para
    el VCO: la pieza que hace que el motor no sepa de que hardware esta hecho. */
struct CvToControlProfile
{
    /** Vbe de referencia del par a la temperatura de referencia, V. */
    double vbe0 = 0.600;

    /** Temperatura de referencia, C. */
    double t0 = 25.0;

    /** Corriente de polarizacion de la pareja a Vbe0, A: la que define la escala
        del exponente. Es un parametro del circuito real, no una unidad de
        muestreo. */
    double i0 = 1.0e-6;

    /** Semitonos del teclado por voltio del arnes, positivo = hacia arriba.

        El MinMg maneja teclado en octavas; esto fija cuantos semitonos sube la
        entrada de teclado por voltio en el arnes del convertidor, para que un
        consumidor pueda expresar esa relacion sin meterla en el motor. El valor
        tipico del MinMg tipico es 12 semitonos / voltio. */
    double semitonesPerVolt = 12.0;

    /** Beta del par (ganancia de corriente) a la referencia. El exponente depende
        de la relacion Vbe -> Ic, pero la que entra en el VCO es la corriente que
        sale del colector, y eso lleva beta; sin beta la corriente de teclado es
        solo una forma de referir la misma corriente con tonos menos.

        Un dispositivo del CA3046 a 25 C ronda 150..250 en este modo; 200 es un
        valor razonable para el perfil a 25 C (el banco de pruebas lo mide, y lo
        que viaja aqui es el numero medido, no la tabla del dispositivo). */
    double beta = 200.0;

    /** El trimpot de ESCALA de la entrada VTUNE. Esto es la pendiente de
        VTUNE -> Vbe del convertidor (dato del potenciometro). Afecta a como un
        voltio de VTUNE se convierte en corriente, y por eso un trimpot mal puesto
        cambia tanto el intervalo como el acuerdo. */
    double tuneScale = 1.0;

    /** El trimpot de CENTRO (coarse + fine) del convertidor. Coarse y fine juntos
        ponen la corriente base del teclado; aqui se expresan como corrientes en el
        convertidor (unas cuantas nanoamperios para un piano). El MinMg tiene dos
        trimpots aqui, y el consumidor que quiera los dos los inyecta. */
    double coarseTrimCurrent = 1.0e-6;
    double fineTrimCurrent   = 0.0;

    /** El factor de temperatura: la razon T/T0 del par del convertidor, en la
        relacion que entra en el exponente (Vbe = kT/q * ln Ic/I0, entonces Ic =
        I0 exp((Vbe - Vbe0) / (kT/q))). Esto es el parametro de temperatura del
        chip, y lo que viaja es el numero medida del banco de pruebas.

        En el MinMg la temperatura del chip es el que mueve el exponente; aqui se
        pone como razon del coeficiente termico, con temperatureC_ = temperatura
        real del par. */
    double temperatureRatio = 1.0;

    /** La corriente maxima que el convertidor da al VCO, A. Por encima, se recorta
        y el VCO no la sigue; los trimpots mal puestos o un teclado muy alto la
        llegan a esta. */
    double timingMax = 5.0e-3;

    /** La corriente minima que el convertidor da al VCO, A. Por debajo, se recorta
        a 0 (silencio), porque el nucleo del VCO exige corriente positiva. */
    double timingMin = 0.0;
};

/** El perfil del MinMg como tabla de numeros. Es el banco de pruebas del
    convertidor: los valores de arriba con los que el convertidor del MinMg se
    comporta como el del aparato. */
inline constexpr CvToControlProfile cvToControlMinMgReferenceProfile() noexcept
{
    CvToControlProfile p;
    p.vbe0 = 0.600;
    p.t0 = 25.0;
    p.i0 = 1.0e-6;
    p.semitonesPerVolt = 12.0;
    p.beta = 200.0;
    p.tuneScale = 1.0;
    p.coarseTrimCurrent = 1.0e-6;
    p.fineTrimCurrent = 0.0;
    p.temperatureRatio = 1.0;
    p.timingMax = 5.0e-3;
    p.timingMin = 0.0;
    return p;
}

//==============================================================================
/** El convertidor exponencial del MinMg.

    Recibe los voltios del teclado y VTUNE, los trimpots de escala y centro, y la
    temperatura del par, y sale con la corriente de temporizacion del VCO.

    Es una PUERTA, no un motor: no tiene muestreo, no tiene forma de onda, no tiene
    sobremuestreo; solo convierte V -> A segun el modelo del aparato. El VCO que lo
    use pone el muestreo y el nucleo.

    @tags{Audio}
*/
class CvToControl
{
public:
    //==========================================================================
    CvToControl() noexcept;

    /** Con el perfil que le den: el convertidor del MinMg como los parametros del
        banco de pruebas. */
    explicit CvToControl(const CvToControlProfile& profile) noexcept;

    //==========================================================================
    /** Cambia el perfil (se COPIA). */
    void setProfile(const CvToControlProfile& profile) noexcept;

    /** El perfil que esta usando. */
    const CvToControlProfile& getProfile() const noexcept;

    //==========================================================================
    /** El convertidor no tiene frecuencia de muestreo, pero tiene temperatura del
        par (que es un estado continuo, no un parametro de muestra). Si la
        temperatura cambia, se pone aqui; la siguiente llamada sale con la nueva
        temperatura. */
    void setTemperature(double celsius) noexcept;

    /** La temperatura del par, C. */
    double getTemperature() const noexcept;

    //==========================================================================
    /** VTUNE que entra al convertidor, V. El MinMg maneja VTUNE como entrada del
        convertidor; aqui entra como parte de la diferencia de Vbe del par. */
    void setTuneVoltage(double v) noexcept;

    /** VTUNE que entra, V. */
    double getTuneVoltage() const noexcept;

    /** Semitonos del teclado (posicion del teclado, positivo arriba). Por
        defecto, 0 = LA de referencia del banco de pruebas del convertidor; el
        consumidor que quiera otro teclado lo pone en el perfil. */
    void setKeyboardSemitones(double semitones) noexcept;

    /** Semitonos del teclado. */
    double getKeyboardSemitones() const noexcept;

    //==========================================================================
    /** La corriente de temporizacion que el convertidor sale, A. Esta es la
        entrada del VCO del MinMg (la que setTimingCurrent del nucleo espera), y
        por eso la pieza se puede inyectar en un VCO que recibe corriente directa. */
    double timingCurrent() const noexcept;

    //==========================================================================
    /** La corriente -> semitonos del teclado que el convertidor usaria. Es la
        INVERSA del teclado, y para eso sirve si una pieza quiere saber que
        nota/tension hace esta corriente (un panel, un afinador, un convertidor
        CV que vaya al VCO en corriente). */
    double keyboardSemitonesForCurrent(double current) const noexcept;

    /** La corriente -> VTUNE que el convertidor usaria. Es la inversa de VTUNE,
        para el mismo motivo que la anterior. */
    double tuneVoltageForCurrent(double current) const noexcept;

private:
    //==========================================================================
    /** Recomputar el exponente y la corriente a partir de los parametros del
        convertidor y la temperatura. */
    double computeCurrent() const noexcept;

    /** T = temperatura absoluta, K. */
    double tKelvin() const noexcept
    {
        return getProfile().t0 + 273.15 + (getTemperature() - getProfile().t0);
    }

    /** Vt = kt/q en la temperatura actual, V. */
    double thermalVoltage() const noexcept
    {
        return 1.380649e-23 * tKelvin() / 1.602176634e-19;
    }

    //==========================================================================
    CvToControlProfile profile_;
    double temperatureC_ = 25.0;
    double tuneVoltage_  = 0.0;
    double keySemitones_ = 0.0;
};

} // namespace abd::synth
