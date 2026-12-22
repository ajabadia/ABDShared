# Patrón Dual-Engine Sanctuary — motor clásico intocable y motor expandido

> **Tipo:** Patrón · **Alcance:** Separación entre motor de emulación vintage intocable y motor expandido con `ABDShared`, más paridad nativa <-> WASM · **Estado:** ✅ Vigente (`2026-12-21`, [`ADR-001`](../decisions/ADR-001-2026-arquitectura-modernizacion.md))
> **Plan de un producto concreto:** el plan histórico de `ABDCZ101` se archivó en [`PLAN_ESTANDARIZACION.md`](../../_Deprecados/Docs/PLAN_ESTANDARIZACION.md); este documento no contiene hojas de ruta.

## 1. Pilar 4 — Arquitectura DSP híbrida y seguridad en tiempo real

### Diagnóstico del problema
Al añadir nuevas funciones a un sintetizador clásico, se corre el riesgo de "romper el timbre original" o introducir asignaciones dinámicas de memoria prohibidas en audio profesional.

### Solución estandarizada
1. **Frontera de Código: Dual-Engine Sanctuary:**
   - **Motor Clásico (Santuario Intocable):**
     - Emulación de distorsión de fase Casio uPD933 (`DspCz1.h`).
     - Generadores de envolvente de 8 etapas (Rate / Level) con matemática entera/fraccionaria exacta.
     - Filtro DCW biquad original con su ventana de deformación.
     - Decodificador y cargador de bancos SysEx `.syx`.
   - **Motor Expandido (Innovación con `ABDShared`):**
     - `abd::synth::VoiceAllocator<16>`: Asignación polifónica probada con algoritmos de voice stealing (*LegacyTimestamp*, *Ms2000Ladder* o *RoundRobin*), liberando a CZ-101 de la limitación de 4/8 voces.
     - `abd::synth::PolyBLEP`: Osciladores anti-aliasing para enriquecer el timbre sin el coste de un sobremuestreo masivo.
     - `abd::synth::ADSREnvelope`: Curvas analógicas exponenciales para pads y leads modernos.
     - `abd::synth::LFO`: Modulación sincronizada al tempo del host (BPM Sync) con formas aleatorias Sample & Hold.
     - `DspEffects`: Cadena de efectos compartida (Chorus BBD analógico del CZ-5000, Reverb y Delay).
   - **Motor de Envelope y DAC Compartido (Integraciones Activas):**
     - `Code/DspCore/DspEnvelope.h`: Estructuras SSOT `Envelope8StageData` y `AuthenticCZ1Envelope` compartidas entre `Voice.cpp`, `DspCz1.cpp` y futuros sintetizadores. Incluye `ConvertSysExToEnvelope8Stage()`, `ConvertAuthenticToStandardEnvelope()` y `GetSafeEnvelopeDefaults()`.
     - `Code/DspCore/DspCz101Filter.h`: Cuantización fija de 12 bits vintage `CzQuantize12BitVintage()` compartida en `DspCore`.
     - `Components/LcdDisplay/`: Pantalla LCD compartida WebUI (`mountUniversalLcd` + `createDisplayStateBus`).

2. **Directrices de Real-Time DSP Safety:**
   - Cero llamadas a `malloc`, `free`, `new`, `delete` en el hilo de audio.
   - Cero uso de `std::string` o contenedores de tamaño dinámico (`std::vector::resize`, `std::vector::push_back`) dentro de `renderBlock()`.
   - Pre-asignación de todos los buffers y tablas en `prepare()`.

---

## 2. Pilar 5 — WebUI, estilos y batería de pruebas

### Diagnóstico del problema
Falta de uniformidad visual, uso de scripts no estandarizados y riesgo de regresiones silenciosas en la interfaz.

### Solución estandarizada
1. **Vanilla CSS Estricto:**
   - Prohibido el uso de frameworks pesados (Tailwind, Bootstrap). Toda la interfaz se estiliza mediante CSS nativo y tokens declarados en variables CSS de la suite (`--color-accent`, `--color-bg-surface`, etc.).
2. **Batería de Pruebas Automatizadas (CI/CD Local):**
   - **Tests C++:** Verificación de roundtrip `FlatParamStore` (`Cz101ParamsTests.cpp`), garantizando ratio de conversión 1.0 en todo el rango.
   - **Tests JS / Vitest:** Ejecución de `npm run test` validando contratos de esquemas, exportación, normalización de datos y teclado interactivo.

---

## 3. Integraciones compartidas ya disponibles (caso ABDCZ101)

- **`DspEnvelope.h`**: Estructuras SSOT `Envelope8StageData` y `AuthenticCZ1Envelope` en `Code/DspCore/`, con `ConvertSysExToEnvelope8Stage()`, `ConvertAuthenticToStandardEnvelope()` y fallback seguro cuando `isValid == false`.
- **`DspCz101Filter.h`**: Cuantización fija de 12 bits vintage `CzQuantize12BitVintage()` para garantizar consistencia sonora en la suite.
- **`Components/LcdDisplay/`**: Pantalla LCD WebUI compartida (`mountUniversalLcd` + `createDisplayStateBus`).

---

## 4. Ejecución por proyecto

Un patrón no se ejecuta: se aplica. El plan histórico de `ABDCZ101` vive en
[`PLAN_ESTANDARIZACION.md`](../../_Deprecados/Docs/PLAN_ESTANDARIZACION.md). Cada producto que
adopte este patrón mantiene su propio plan en `Docs/projects/<producto>/`.

---

## 5. Guía de Transferencia para Nuevos Sintetizadores (`PluginWrapper`)

```text
                  PLANTILLA DE TRANSFERENCIA (PluginWrapper)
                  ==========================================
1. CONTRATO JSON:
   Crear `Contracts/<modelo>_parameter_spec.json` y `Contracts/<modelo>.json`.

2. GENERADOR SSOT:
   Ejecutar `node ABDShared/Scripts/registry/cli.mjs` con `--check` en CI.

3. CMAKE MODULAR:
   Enlazar `ABDShared::PluginWrapper`, `ABDShared::DspCore`,
   `ABDShared::SynthCore` y `ABDShared::DspEffects`.

4. PUENTE NATIVO:
   `IPluginEngine` + `ChocWebViewHost` (`window.__ABD_BRIDGE__`).

5. INTERFAZ WEBUI:
   `UnitKit v2` (`@abdsynths/shared`) + `@abdsynths/midi-keyb` en CSS tokenizado.

6. BATERÍA CI/CD:
   Suite de pruebas C++ (`ctest`) y Vitest (`npm test`) automatizadas.
```

---

## 6. Paridad numérica nativa ↔ WASM y SIMD (2026-11-07)

### 6.1. El problema no es el código, es el resultado

`DspSources.cmake` garantiza que nativo y `wasm/` compilan **las mismas fuentes**. No garantiza que produzcan **las mismas muestras**, y esa diferencia no la detecta ningún test de compilación:

| Fuente de divergencia | Efecto |
|---|---|
| `std::sin` / `std::cos` / `std::pow` / `std::exp` de `libm` | Implementaciones distintas en MSVC, libc++ y Emscripten: 1–2 ULP de diferencia |
| Contracción FMA (`-ffp-contract`) | Clang/Emscripten fusionan `a*b+c` por defecto; MSVC no: cambia el redondeo intermedio |
| `-ffast-math` / `-ffinite-math-only` | Reordena y asume ausencia de NaN/Inf: resultados distintos, no solo imprecisos |
| Denormales | x64 los apaga con FTZ/DAZ hardware; **WASM no tiene FTZ** |

Reglas:

1. **Las trascendentes del camino crítico se implementan una vez.** `tanh` de saturación, `exp2` de envolventes y `pow` de curvas viven en `ABDShared::DspCore` como aproximaciones polinómicas (`fastTanh`, `fastExp2`, …). Una tabla y un polinomio dan el mismo bit en todas las plataformas; `libm` no.
2. **Flags alineados entre nativo y WASM.** Sin `-ffast-math` y con el mismo `-ffp-contract`: si nativo usa FMA, WASM también; si no, ninguno.
3. **Denormales explícitos en el algoritmo** (`if (std::abs(x) < 1e-30f) x = 0.0f;`), porque el flush de la FPU no existe en WASM.
4. **Vectores dorados en CI.** Un bloque fijo de entrada (sweep, ruido con semilla, ráfaga de notas) se renderiza en nativo y en `wasm/`; tolerancia declarada — **0 ULP** en el camino polinómico, ≤ 2 ULP donde quede `libm` — y el test falla indicando el índice de la primera muestra divergente.
5. **Promesa honesta:** paridad *bit a bit* en todo el motor no es realista mientras haya `std::` trascendentes en el camino. Lo defendible es mismo timbre medible con divergencia acotada y testeada.

### 6.2. SIMD: referencia escalar primero

Unificar x64/NEON/WASM128 con una capa propia no es gratis, y adoptarla antes de tener un perfil que lo justifique cambia el sonido sin que nadie lo note. Orden de trabajo:

1. **La implementación escalar es la verdad.** Todo camino vectorizado se compara contra ella.
2. SIMD solo donde el perfil lo pida (osciladores, etapas de filtro, el `LutEvaluatorSimd` que ya existe).
3. Si llega el momento de abstraer, la opción realista es **Google Highway** (SSE/AVX/NEON/WASM tras una API común). `SSE2NEON` no es eso: traduce intrínsecos NEON a SSE para compilar código ARM en x86, no unifica plataformas.
4. **Cada ruta SIMD lleva su test de equivalencia** contra la escalar con la tolerancia del §6.1. Una ruta SIMD sin ese test es un cambio de sonido silencioso.

---
