# Guía de Diseño e Integración — Filtros Analógicos Modelados (`abd::dsp`)

> **Tipo:** Guía de diseño · **Alcance:** `ABDShared/Code/DspCore/` (`ABDShared::DspCore`, namespace `abd::dsp`) · **Estado:** 🟡 Vigente con deuda ADR-002 (`2026-12-21`)
>
> **Estándar:** C++17 / C++20 puro (sin JUCE), *zero-alloc*, `noexcept`/RT-safe, acumuladores `double` y modelado no lineal de saturación analógica.
> **Cabeceras principales:** `DspJunoVCF.h`, `DspVcfVoicing.h`, `DspVAOnePole.h`, `DspMoogLadder.h`, `DspKorgMS20.h`, `DspTb303DiodeLadder.h`, `DspEmaxHChipFilter.h`, `DspCem3320Vcf.h`, `DspProphetVCF.h`, `DspCz101Filter.h`, `DspRolandTc6116.h`.

> **Estado de revisión:** Los filtros de este documento ya operan en topología ZDF/TPT (incluidos `MoogLadderVCF` y `KorgMS20VCF`, cuyo lazo resonante implícito ya está resuelto). Plan y prioridades vigentes: [`ADR-002-2026-dsp-filtros-oversampling.md`](../decisions/ADR-002-2026-dsp-filtros-oversampling.md) §2.1.

---

## 1. Contexto y Objetivos

Dentro del ecosistema ABDSynths (especialmente en **ABDEep** y extensiones multi-modelo para **ABDJUNiO601**, **ABDMS2000** y **ABDCZ101**), los sintetizadores incorporan modelos avanzados de filtrado analógico virtual:
1. **Filtro OTA IR3109 / 80017A en Cascada ZDF (`JunoVCF_ZDF` + `VcfVoicing`):** Emulación de la clásica topología de 4 polos OTA con sobremuestreo polifásico IIR (2x/4x), aproximación Padé 3/3 de saturación $\tanh$, solucionador no lineal Newton-Raphson de 1 paso y perfiles de sonoridad inyectados (Juno-106 vs DeepMind).
2. **Filtro CEM3320 4-Pole OTA-C ZDF (`Cem3320Vcf`, `DspCem3320Vcf.h`):** Promovido desde `ABDPro008` (`Pro008Vcf3320.h` actúa como shim). Topología TPT/ZDF de 4 polos con sobremuestreo interno 2x, ganancia DC con fuga de polo (`0.5 Hz`), compensación de graves en realimentación (`OUT4 - [0.70·OUT2 + 0.30·LP(OUT2)]`) tras paso alto de acoplamiento `1.6 Hz`, y saturación OTA suave Padé 3/3.
3. **Filtro de Escalera de Transistores Moog (`MoogLadderVCF`):** Emulación de la clásica topología de escalera de 4 polos con lazo ZDF resuelto, saturación no lineal diferencial y compensación de pérdida de graves por resonancia.
4. **Filtro Sallen-Key Korg MS-20 (`KorgMS20VCF`):** Emulación de la topología Korg35 basada en pares Sallen-Key con solucionador implícito Newton-Raphson de 4 pasos y acoplamiento AC en el lazo de realimentación.
5. **Bloque Primario TPT ZDF de 1 Polo (`VAOnePoleFilter`):** El bloque integrador elemental utilizado para construir las topologías Moog y MS-20.

Originalmente estos componentes residían localmente en `ABDEep/Source/DSP/`. El objetivo de esta promoción es:
* Elevar estos bloques a **`Code/DspCore`** como parte del sustrato analógico compartido.
* Desvincularlos de tipos JUCE o dependencias de plataforma (100% C++ estándar).
* Mantener precisión numérica con acumuladores `double` y protección anti-denormales.
* Sustituir los originales en **ABDEep** por *shims* delegados de coste cero que preservan la jerarquía polimórfica de `ABD::Filter`.

---

## 2. Mapa Arquitectónico

```mermaid
graph TD
    subgraph "Code/DspCore"
        VOICING["DspVcfVoicing.h<br/>abd::dsp::VcfVoicing<br/>• Curvas de resonancia / ganancia<br/>• Calibración analógica DeepMind vs J106"]

        JUNOVCF["DspJunoVCF.h<br/>abd::dsp::JunoVCF_ZDF<br/>• Resamplers IIR 2x/4x<br/>• Solver Newton-Raphson Padé 3/3<br/>• Modos J106 / DeepMind<br/>• 4-pole / 2-pole"]

        POLE["DspVAOnePole.h<br/>abd::dsp::VAOnePoleFilter<br/>• TPT ZDF 1-pole<br/>• Prewarp g = tan(pi fc / fs)<br/>• Subtractive lp + hp = in"]
        
        MOOG["DspMoogLadder.h<br/>abd::dsp::MoogLadderVCF<br/>• 4x VAOnePoleFilter en cascada<br/>• Saturación tanh en entrada<br/>• Passband compensation 1/(1+k)<br/>• 4-pole (24dB) / 2-pole (12dB)<br/>• Submodos: LP, BP, HP"]
        
        KORG["DspKorgMS20.h<br/>abd::dsp::KorgMS20VCF<br/>• Sallen-Key K35 (LP/HP cascada)<br/>• Diodo tanh en realimentación<br/>• k = 0.1 .. 6.1 auto-oscilación<br/>• 24dB / 12dB rolloff<br/>• Submodos: K35 LP / K35 HP"]
        
        VOICING --> JUNOVCF
        POLE --> MOOG
        POLE --> KORG
    end

    subgraph "ABDEep (Consumidor)"
        FILTER_BASE["Filter.h (Polimórfico)<br/>virtual void setCutoff / process"]
        
        SHIM_JUNO["Source/DSP/JunoVCF_ZDF.h<br/>using JunoVCF_ZDF = abd::dsp::JunoVCF_ZDF;"]
        SHIM_VOICE["Source/DSP/VcfVoicing.h<br/>using VcfVoicing = abd::dsp::VcfVoicing;"]
        SHIM_POLE["Source/DSP/VAOnePoleFilter.h<br/>using VAOnePoleFilter = abd::dsp::VAOnePoleFilter;"]
        SHIM_MOOG["Source/DSP/MoogLadderVCF.h<br/>class MoogLadderVCF : public Filter<br/>{ mFilter: abd::dsp::MoogLadderVCF }"]
        SHIM_KORG["Source/DSP/KorgMS20VCF.h<br/>class KorgMS20VCF : public Filter<br/>{ mFilter: abd::dsp::KorgMS20VCF }"]
        
        FILTER_BASE --> SHIM_MOOG
        FILTER_BASE --> SHIM_KORG
        JUNOVCF -.-> SHIM_JUNO
        VOICING -.-> SHIM_VOICE
        MOOG -.-> SHIM_MOOG
        KORG -.-> SHIM_KORG
        POLE -.-> SHIM_POLE
    end
```

---

## 3. Fundamentos Matemáticos y Algorítmicos

### 3.1. Filtro OTA IR3109 / 80017A ZDF (`JunoVCF_ZDF` + `VcfVoicing`)

* **Aproximación Padé [3/3] de Saturación OTA:**
  Para modelar la transconductancia no lineal del chip IR3109 / 80017A sin el alto coste de funciones trascendentes por etapa:
  $$\text{OTASat}(x) \approx x \frac{27 + x^2}{27 + 9 x^2} \quad (|x| \le 3.0)$$
  $$\text{OTASatDeriv}(x) \approx \frac{27 (27 - 3 x^2)}{(27 + 9 x^2)^2}$$
* **Solucionador no lineal Newton-Raphson de 1 paso:**
  Cada una de las 4 etapas integra $s$ resolviendo el lazo implícito:
  $$y = s + g_1 (x - s), \quad f = y - s - g \cdot \frac{\text{OTASat}(sd)}{\text{otaScale}}$$
  $$y \leftarrow y - \frac{f}{1 + g \cdot \text{OTASatDeriv}(sd)}, \quad s \leftarrow 2y - s$$
* **Sobremuestreo Polifásico IIR (Laurent de Soras):**
  Filtros alógenos de fase mínima con 12 coeficientes optimizados para subida y bajada 2x/4x sin ringing en fase de audio.
* **Perfiles Inyectados (`VcfVoicing`):**
  * **Juno-106:** Curva polinómica de 4º orden $ResK\_J106(res)$, ganancia unitaria, saturación estándar.
  * **DeepMind 12:** Curva $ResK\_J106(res)$ combinada con compensación de ganancia $1 / (1 + 2 res^2)$ y saturación de etapa en $0.70$.

> **🔵 Marca de revisión (2026-11-07) — resolución implícita de 1 paso.**
> El solucionador Newton-Raphson de **un solo paso** es suficiente mientras el residuo sea pequeño, pero con `res → 1` (cerca de la auto-oscilación) y `g` alto el error de la solución implícita crece y el timbre se separa del circuito.
> **Alternativa:** segunda iteración **condicional** (`if (|f| > tol) y -= f/deriv`) o paso adaptativo; el coste en régimen normal es cero, porque el segundo paso casi nunca se ejecuta. Medir con benchmark antes de fijar `tol`.
> **Prioridad:** media. Ver `ADR-002-2026-dsp-filtros-oversampling.md` §2.1 y el plan §3.

---

### 3.2. Integrador Elemental TPT ZDF (`VAOnePoleFilter`)

Basado en la transformada conservadora de topología (*Topology-Preserving Transform*):
* **Fórmula de pre-warping bilineal:**
  $$f_c = \text{clamp}(cutoffHz, 10.0, f_s \times 0.49)$$
  $$g = \tan\left(\frac{\pi f_c}{f_s}\right)$$
  $$\alpha = \frac{g}{1 + g} \quad \in [0, 1)$$

* **Ecuaciones de proceso por muestra:**
  $$v_n = \alpha (x_n + fb) - z_1 \alpha$$
  $$lp = v_n + z_1$$
  $$z_{1,\text{next}} = v_n + lp = 2 v_n + z_1$$
  $$hp = x_n - lp$$

* **Protección denormal:**  
  Si $|z_1| < 10^{-15}$, se restablece $z_1 = 0$ para evitar degradación de rendimiento por números subnormales.

---

### 3.3. Filtro de Escalera Moog (`MoogLadderVCF`)

* **Estructura:** Cuatro etapas `VAOnePoleFilter` conectadas en serie con lazo ZDF resuelto desde la cuarta etapa.
* **Ganancia de realimentación y resonancia:**
  $$k = 4.20 \times \text{resonance} \quad (k \in [0, 4.20])$$
* **Compensación de paso de banda (Bass Compensation):**
  $$\text{inputGain} = \frac{1}{1 + k}$$
* **Lazo ZDF sin retardo y saturación diferencial:**
  Con $a = \alpha$, $G = a^4$ y $S = (1 - a)(a^3 z_1 + a^2 z_2 + a z_3 + z_4)$, siendo $x = \tanh(\text{sample})$:
  $$y_4 = \frac{G \cdot \text{inputGain} \cdot x + S}{1 + k \cdot G}$$
  $$in = \text{inputGain} \cdot x - k \cdot \tanh(y_4)$$
* **Salidas y Modos (`poleMode` `0..3`):**
  * **Pole Mode 0 (4 polos, 24 dB/oct):** Salida de la etapa 4 ($lp_4$).
  * **Pole Mode 1 (2 polos, 12 dB/oct):** Salida de la etapa 2 ($lp_2$).
  * **Pole Mode 2 (1 polo, 6 dB/oct):** Salida de la etapa 1 ($lp_1$).
  * **Pole Mode 3 (3 polos, 18 dB/oct):** Salida de la etapa 3 ($lp_3$).
  * **SubMode 0 (Lowpass):** Salida de polos seleccionada.
  * **SubMode 1 (Bandpass):** $lp_2 - lp_4$ (énfasis en banda media).
  * **SubMode 2 (Highpass):** $\text{sample} - lp_4$ (sustractivo).

> **Marca de revisión — saturación en un solo punto:**
> La saturación se aplica en la entrada (`tanh(sample)`) y en la salida del lazo (`tanh(y4)`), sin saturación por cada etapa intermedia. Sustituir por Padé [3/3] por etapa dentro del lazo ZDF si se busca el comportamiento armónico exacto de los 4 pares diferenciales. Ver `ADR-002-2026-dsp-filtros-oversampling.md` §2.1 y §4.

---

### 3.4. Filtro Sallen-Key Korg MS-20 K35 (`KorgMS20VCF`)

* **Estructura:** Parejas en cascada de etapas pasa-bajos (`lp1`, `lp2`) y pasa-altos (`hp1`, `hp2`) con acoplamiento capacitivo AC en el camino de realimentación.
* **Ganancia de resonancia y auto-oscilación:**
  $$k = 0.1 + 6.0 \times \text{resonance} \quad (k \in [0.1, 6.1])$$
  En valores altos de $k$, el filtro entra en auto-oscilación agresiva característica del circuito K35.
* **Solucionador implícito Newton-Raphson (`solveLoop`) y acoplamiento AC (`fbLpState`):**
  Para evitar el retardo de una muestra en el lazo y el enganche en continua (*DC latch-up* cuando $k > 1$), `solveLoop` resuelve de forma implícita la ecuación $x = u + \tanh(k \cdot \text{ac} \cdot (c x + d - \text{fbLpState}))$ mediante **4 iteraciones de Newton-Raphson** (acotando el nodo a $\pm 32.0$), donde $\text{ac} = 1 - \text{fbLpCoef}$ modela el paso alto de realimentación con polo sintonizado en `cutoffHz`.
* **Modos de Operación:**
  * **SubMode 0 (K35 Lowpass):** Procesa `lp1` y `lp2` vía `solveLoop`. `poleMode == 1` selecciona `lp1` (12 dB/oct); `poleMode == 0` selecciona `lp2` (24 dB/oct).
  * **SubMode 1 (K35 Highpass):** Procesa `hp1` y `hp2` sintonizados a $2 \times f_c$ (convención MS-20, acotado a $0.48 f_s$). `poleMode == 1` selecciona `hp1` (12 dB/oct); `poleMode == 0` selecciona `hp2` (24 dB/oct).

---

### 3.5. Escalera de Diodos TB-303 (`Tb303DiodeLadderFilter` — `DspTb303DiodeLadder.h`)

* **Estructura:** Modelo TeeBee de 4 polos en escalera de diodos ejecutado a **sobremuestreo 2x** con diezmador elíptico polifásico de media banda en 6 etapas all-pass (`decimHb1`), conforme al rasgo `abd::dsp::IsFilterStage<Tb303DiodeLadderFilter>`.
* **Acondicionamiento y realimentación:** HPF de acoplamiento AC de entrada (`44.486 Hz`), HPF de lazo resonante (`150 Hz`), cadena post-filtro (`all-pass 14.008 Hz`, `HPF 24.167 Hz` y rechazo `4.7 oct @ 7.5164 Hz`).
* **Interfaz de bloque rápido y de familia:** Además de `processSample(double)`, expone `computeCoeffs(fcHz, resoSkewed)` y `processOversampledPair(osc0, osc1, coeffs)` para que `Tb303DspCore` opere sin duplicar coeficientes ni estados.

---

### 3.6. Filtro H-Chip E-mu (`EmaxHChipFilter` — `DspEmaxHChipFilter.h`)

* **Estructura:** Dos secciones biquad de 2 polos en cascada en coma fija `Q2.14` referenciadas a `39.0625 kHz`, conforme a `abd::dsp::IsFilterStage<EmaxHChipFilter>`. Compartido por Emax II y EOS.
* **Parametrización polar logarítmica:** Tabla de 512 entradas `cos(theta)` en formato `Q1.15` con desplazamiento escalonado de polos (`±36` índices por etapa). Se codifican `1-a2` (distancia al círculo unitario) y `1+a1+a2` (energía angular) en Q8.8 `log2`, ley propia inspirada en US5170369A / ARMAdillo; `measured=false`.
* **Suavizado y saturación:** *Slewing* entero `current += (target - current) >> 6` por muestra **en el dominio codificado**, descodificando con `exp2` antes de cada muestra; `b0=b1/2=b2=(1+a1+a2)/4` mantiene ganancia DC unitaria. Saturación asimétrica de 16 bits (`softSaturate` + `quantize16`) entre ambas etapas. `DualState` se comparte por voz/capa en `EmaxSoundEngine` y por parte en `RomplerFilterBank`.

---

### 3.7. Otros Filtros en `DspCore` y Tablas Medidas (`LutDSP`)

- `Code/DspCore/DspCem3320Vcf.h`: filtro OTA-C de 4 polos CEM3320 (2x TPT/ZDF, compensación de graves en realimentación).
- `Code/DspCore/DspProphetVCF.h`: filtro analógico Prophet (CEM3320/SSM2040).
- `Code/DspCore/DspCz101Filter.h`: filtro digital de fase/resonancia estilo Casio CZ-101.
- `Code/DspCore/DspRolandTc6116.h`: filtro digital TVF estilo Roland TC6116.
- **Filtros calibrados por LUT medida:** véase [LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md](LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md) (`ABDShared::LutDSP`).

---

## 4. Integración y Uso

### 4.1. Enlace CMake

El módulo `ABDShared::DspCore` es `INTERFACE` (header-only). Para consumirlo:

```cmake
target_link_libraries(TuProyecto PRIVATE ABDShared::DspCore)
```

Las cabeceras se incluyen desde `DspCore/`:
```cpp
#include "DspCore/DspVAOnePole.h"
#include "DspCore/DspMoogLadder.h"
#include "DspCore/DspKorgMS20.h"
```
O directamente mediante `#include "DspCore/DspCore.h"`.

### 4.2. Ejemplo de Uso Directo C++ (Agnóstico / Sin JUCE)

```cpp
#include "DspCore/DspMoogLadder.h"

abd::dsp::MoogLadderVCF filter;
filter.prepare(44100.0);
filter.setCutoff(1200.0f);     // En Hz
filter.setResonance(0.75f);    // 0..1
filter.setPoleMode(0);         // 4-pole (24 dB)
filter.setSubMode(0);          // Lowpass

for (int i = 0; i < numSamples; ++i)
{
    outputBuffer[i] = filter.process(inputBuffer[i]);
}
```

---

## 5. Batería de Pruebas y Validación

La promoción cuenta con doble barrera de pruebas:

1. **Suite Standalone de `DspCore` (`ABDShared_DspCore_Tests`):**
   * Función `testAnalogModeledFilters()` añadida a `DspCore/DspCoreTests.cpp`.
   * Verifica la convergencia DC de `VAOnePoleFilter`, la identidad sustractiva $lp + hp = in$, y el restablecimiento de estado.
   * Verifica que `MoogLadderVCF` converge a $\tanh(1.0) \approx 0.762$, se mantenga acotado $\le 3.0$ a máxima resonancia con saturación suave, y atenúe frecuencias agudas (5 kHz con corte en 100 Hz $< 0.1$).
   * Verifica que `KorgMS20VCF` mantenga auto-oscilación acotada $\le 10.0$ gracias al clipper de diodos, rechace altas frecuencias y conmute entre modos LP y HP.

2. **Suite de Integración de `ABDEep`:**
   * `SynthEngineVCFUnitTests`: Comprueba las instancias polimórficas de `MoogLadderVCF` y `KorgMS20VCF` bajo `DEEP_TARGET_MODEL >= 2`.
   * `SynthEngineRapidSweepTests`: Realiza barridos rápidos multidimensionales (corte, resonancia, submodos, polos) verificando ausencia total de NaN/Inf.
