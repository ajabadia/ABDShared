# Guía Normativa de Integración de Motores de Síntesis (`ISoundEngine`)

> **Tipo:** Procedimiento  
> **Alcance:** Toda la suite `ABDSynths` (`ABDShared`, `ABDMCX0X` y plugins individuales)  
> **Estado:** ✅ Vigente (`2026-12-01` — Capa 4 estandarizada sobre `UnitKit` y `UnitEngineShell`; Capa 1 alineada con portabilidad multi-plataforma)

---

## 1. Propósito

Definir los requerimientos obligatorios y verificables para incorporar un nuevo motor de síntesis o muestreo (`ISoundEngine`) en `ABDShared` y exponerlo de extremo a extremo en hosts multitímbricos como `ABDMCX0X`. Esta guía complementa el estándar del Diccionario de Datos Común ([`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md)) y es el procedimiento oficial referido desde [`INTEGRATION_GUIDE.md`](INTEGRATION_GUIDE.md).

---

## 2. Las 4 Capas Asépticas Obligatorias

Todo motor integrado en `ABDShared/Code/SynthEngines/` debe cerrar el circuito completo sin acoplamientos ni bifurcaciones:

```text
MIDI / Hardware Wire (CC 0..127, NRPN, SysEx)
        ↕   (Contratos JSON + MidiTranslationEngine + HardwareProfileHydrator)
Roles Semánticos y Metadatos (SemanticRoleHash / parameter_spec.json)
        ↕   (setParamByKey / getControlInputDescriptors + McxParamRouter)
Interfaz WebUI Canónica (<Motor>EnginePanel + *ParamSpecs.js, paridad N/N)
        ↕   (Dominio físico DSP: Hz, ms, s, dB, st, cents, pan, norm)
Núcleo C++20 RT-Safe (ISoundEngine + filtros compartidos en DspCore)
```

### Capa 1 — Núcleo C++20 y Promoción a `DspCore`
1. **Aislamiento de JUCE y RT-Safety:** cero cabeceras `juce_*`, cero reservas dinámicas (`new`, `malloc`, `push_back`) y cero mutex en `noteOn()`, `noteOff()` y `renderBlock()`.
2. **Auto-sleep exacto (`0% CPU`):** `renderBlock()` debe devolver `false` en cuanto todas las voces/colas hayan alcanzado el silencio.
3. **Límite estricto de tamaño:** todo fichero `.h` o `.cpp` debe mantenerse **estrictamente < 300 líneas** (dividir en unidades limpias `*Params.cpp`, `*Render.cpp`, helpers `.h` si crece).
4. **Promoción de filtros hardware a `ABDShared::DspCore`:** cualquier topología de filtro modelada específicamente para el motor (p. ej. `Tb303DiodeLadderFilter` en `Code/DspCore/DspTb303DiodeLadder.h` o `EmaxHChipFilter` en `Code/DspCore/DspEmaxHChipFilter.h`) debe extraerse a `Code/DspCore/`, incluirse en `DspCore.h` y satisfacer el concepto `abd::dsp::IsFilterStage<T>`. Véase [`DSP_MODULE_PROMOTION_WORKFLOW.md`](../architecture/DSP_MODULE_PROMOTION_WORKFLOW.md).
5. **Regla de Oro Clean-Room DSP (Fórmulas Propias, Oráculo Offline y LUTs Generadas):**
   - **Fórmula matemática propia primero:** cada parámetro se calcula con una función matemática propia, documentada y derivable analíticamente. El código en tiempo real ejecuta nuestra formulación matemática.
   - **ROM / Hardware original como oráculo offline exclusivamente:** la ROM, volcados o mediciones del hardware físico se usan únicamente en fase offline para medir pares empíricos de calibración; queda terminantemente prohibido copiar bytes, transcribir tablas de coeficientes o volcar desensamblados al repositorio.
   - **Tolerancias declaradas a priori:** se fijan márgenes admisibles antes de codificar (frecuencia de corte $\le 1/24$ octava o $\sim 3\,\%$, resonancia $\le 5\,\%$, tiempos de envolvente $\le 10\,\%$, velocidad de LFO $\le 3\,\%$, delay/modulación $\le 5\,\%$).
   - **LUTs solo si son generadas por código propio:** si la CPU en tiempo real lo exige o la curva no alcanza la tolerancia analíticamente, se autoriza una LUT, pero debe ser generada deterministamente mediante código propio (`constexpr`, función en `prepare()` o script generador documentado) a partir de nuestra curva analítica. Jamás se copian tablas estáticas de la ROM.
   - **Aislamiento en módulo único de curvas:** concentrar todas las transformaciones en un único fichero (`*Curves.h/.cpp` o `*ParamCodec.cpp`); documentar lo no medido con certeza como `// sin medir`, sin inventar valores mágicos ni poner ceros ciegos.
6. **Portabilidad Multi-Plataforma (`float32`, memoria estática y perfiles embebidos):**
   - **Cero `double` fijo en el camino de audio:** parametrizar precisión de fase/cálculo con `PhaseReal` (`double` por defecto en PC/Mac/Raspberry Pi ARM64 para no perder resolución en VST; `float` bajo `ABD_EMBEDDED_FLOAT32`) o usar acumuladores de fase enteros `uint32_t`.
   - **Freestanding y sin heap opcional:** compilable con `-fno-exceptions -fno-rtti` y con `std::array` estáticos bajo `ABD_EMBEDDED_STATIC`, evitando `std::vector`/heap en runtime para caber en MCUs (p. ej. M-VAVE FM-1 / `AC7911B` con ~512 KB SRAM).
   - **Perfiles de FX y voces configurables:** soportar recorte en compilación (`ABD_NUM_VOICES`, `ABD_FX_PROFILE = FULL | CLASSIC_LITE | NONE`) y compuerta CMake `<synth>_core_pure` sin rutas JUCE. Detalle normativo completo en [`GUIA_CREACION_SINTETIZADORES.md`](../architecture/GUIA_CREACION_SINTETIZADORES.md) §4.9.

### Capa 2 — Contratos Declarativos en `ABDShared/Contracts/`
Todo motor integrado **debe** publicar dos ficheros JSON validados en `Contracts/`:
1. **`Contracts/<modelo>_parameter_spec.json`** (`parameter_dictionary.schema.json`, `schemaVersion: "2.0.0"`):
   - Declara `topology` (`"fixed" | "multi_part" | "hierarchical_sampler"`), `engineId`, `wireTopology` (`cc`, `nrpn`, `sysex`, `domainTargets`) y los `parameters[]` completos.
   - Cada entrada fija rango wire (`min`/`max`/`wireZeroCenter`), `wire`, `wireCodec`, `cc`/`nrpnMsb`/`nrpnLsb`, rango físico DSP (`domainMin`, `domainMax`, `unit` dentro del enum canónico), ley matemática (`curve: "Linear" | "Exp" | "Pow" | "SymBipolar" | "Lut"`, con `curveP0`/`curveP1` o `lutId`), `semanticRole`, y opcionalmente `shortName` (máx. 10 caracteres), `automatable` (`false` en parámetros globales no automatizables) y `automationInterp` (`"linear" | "step"`).
   - **Configuración obligatoria para `PerformanceDeck` (Nuke Aséptico):** declarar el bloque raíz `"performanceDeck"` con `macros` (`0..10` asignaciones `{ paramId, label?, minNorm?, maxNorm?, invert?, bipolar? }`), `xyPad` (`{ x, y, labels?: [N, E, S, W] } | null`) y `stickLayers` si aplica, y registrar el contrato + alias (`<typeId> -> <modelo>`) en `Contracts/parameterSpecCatalog.js`. Los slots no declarados quedan deshabilitados (`—`) sin duplicar el slot 0. Guía detallada: [`INTEGRACION_PERFORMANCE_DECK.md`](INTEGRACION_PERFORMANCE_DECK.md).
2. **`Contracts/<modelo>.json`** (`hardware_profile.schema.json`, `schemaVersion: "2.0"`, `"isSoftsynth": true`):
   - Hidratado automáticamente por `abd::synth::HardwareProfileHydrator` en runtime y por `McxHardwareBridge` sin tablas CC/NRPN hardcodeadas en C++.
   - **Prohibido tocar `Contracts/fx-effects.json`**.

### Capa 3 — Puente Aséptico C++ (`ISoundEngine` ↔ Host)
1. **`getControlInputDescriptors()` completo:** cada destino modulable debe declarar un `roleHash` válido de `Code/SynthCore/SemanticRoleHash.h` (p. ej. `kFilterCutoff`, `kFilterResonance`, `kAmpEnvAttack`, `kAmpEnvRelease`, `kLfo1Depth`, `kPartPan`, `kPartVolume`), evitando dejar slots activos con `roleHash = 0` si existe rol semántico aplicable.
2. **Alias en dominio físico del host en `setParamByKey` / `getParamByKey`:** además de las claves propias del motor (normalizadas o nativas), `setParamByKey`/`getParamByKey` debe aceptar e invertir según su ley DSP los alias estándar del host cuando apliquen:
   - Filtro: `cutoffHz` / `p1.cutoffHz`, `p1.resonance`
   - Envolvente (ms / nivel): `p1.amp.t1Ms`, `p1.amp.t2Ms`, `p1.amp.l2` / `p1.amp.l3`, `p1.amp.t4Ms`
   - Afinación y slide: `coarse` / `p1.coarse`, `fine` / `p1.fine`, `tuningA4`, `porta.enabled` / `portaSwitch`, `porta.timeMs` / `slide` / `glide`
   - Modulación y salida: `lfo1.rate`, `lfo1.depth`, `p1.level`, `p1.pan`
3. **Registro en host (`ABDMCX0X`):**
   - Slot pre-asignado en `McxEngineRegistry`, soporte de macros en `McxParamRouter.h` / `McxParamRouterExt.h` y enrutado aséptico de roles entrantes en `McxHardwareInbound.cpp` (evitando aplicar doble modulación sobre roles que ya consumen `TrackModRouter`).

### Capa 4 — WebUI Canónica sobre `UnitKit` (`UnitEngineShell`), Paridad `N/N` y Presets
1. **`Components/SynthEngines/<Motor>/<motor>ParamSpecs.js` (SSOT):**
   - Debe incluir la lista completa de `N` parámetros soportados por C++, metadatos `semanticRole`, `wire`, `cc`/`nrpnMsb`/`nrpnLsb`, `domainMin`/`domainMax`, `curve` y helpers puros de traducción `Wire ↔ Normalized ↔ Physical Domain` (`*WireToDomain`/`*DomainToWire` o `*WireToNorm`/`*NormToPhysicalDomain`) coherentes con `Contracts/MidiTranslationEngine.ts`.
   - Exportar specs y helpers en `Components/SynthEngines/index.js` y declararlos en `<motor>Types.d.ts`.
2. **Construcción obligatoria sobre `UnitKit` (`@abdsynths/shared/components/unit-kit`) y Paridad `100 %` (`N/N`):**
   - Todo `<Motor>EnginePanel.js` nuevo o migrado **debe** montarse mediante **`createManifestEnginePanel`** (cuando el motor es 100 % declarativo de pestañas + tarjetas) o **`UnitEngineShell`** + `createKitCard` / `createKitSubCard` / `createKitSubTabs` / `createKitStatusPill` / `createKitLcdStrip` / `mountKitSpecCell` (guía completa: [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md)).
   - **Política de homogeneidad y reutilización Dual Host:** en hosts multimotor (`ABDMCX0X`) rigen **`0` overrides activos** (`skin: 'ms2000'`, 4 tallas de knob `xs: 28`, `sm: 34`, `md: 38`, `lg: 48` con lectura `.abd-kit-val` visible). El panel debe reenviar `options` a `UnitEngineShell` para soportar `showHeaderBar: false` cuando se incrusta dentro de un sintetizador standalone bajo `SynthNavBar` (p. ej. `ABDMCS48SE`).
   - Toda mutación hacia el bridge pasa por `safeSetBridgeParam` (bloquea `NaN`/`Infinity`) y los hooks de render/sync quedan protegidos por `runUnitBoundary`.
   - Prohibido exponer `<input type="range">` crudos como superficie principal de un panel canónico y prohibido incrustar teclados virtuales (`midi-keyb`) o captura de audio dentro del panel embebido.
3. **Presets diferenciados en síntesis pura:** cada preset de fábrica sin banco PCM cargado debe variar parámetros reales audibles más allá de un único ajuste cosmético y mover visualmente todos los controles asociados al cambiar de preset.
4. **Reglas CSS, cero hojas duplicadas, líneas y activos:**
   - **Cero hojas `<motor>-panel.css` para tarjetas/grids estándar:** `Assets/styles/components/unit-kit.css` provee todas las tarjetas, pestañas WAI-ARIA, rejillas, truncado seguro de etiquetas y tiras `.abd-kit-lcd` (nunca usar `--color-text-main` sobre `--color-lcd-bg`). Solo se admite un CSS auxiliar si el motor incorpora un lienzo vectorial genuinamente único.
   - `< 200` líneas estrictas por cada `.js`, `.ts`, `.d.ts`, `.css` y fichero JSON de contrato nuevo; basenames `.js` únicos en todo `Components/` (`Components/q2-guard-test.test.js`).
   - `0` colores `#hex` o `rgb/rgba` literales (100 % variables `--color-*` / `--abd-kit-*`).
   - Añadir la carátula `.webp` oficial única del motor en `Assets/models/` (y `MODEL_COVERS` del host), declararla en `defaultImage` de `enginePanelRegistry.js` y registrarlo en `Common/unifiedEngineControlSpecs.js` (`ENGINE_BINDINGS` y `ENGINE_DRAWER_CAPABILITIES`).

---

## 3. Checklist Definition of Done (10 Pasos)

1. [ ] Núcleo DSP C++20 compilado sin JUCE (`<synth>_core_pure`), RT-safe, auto-sleep verified, compatible `-fno-exceptions -fno-rtti` y `ABD_EMBEDDED_FLOAT32`/`ABD_FX_PROFILE`, componiendo bloques de `ABDShared::{SynthCore, DspCore, LutDSP, DspEffects}`, clean-room y `< 300` líneas por archivo.
2. [ ] Filtros u osciladores de circuito propios promovidos a `Code/DspCore/` o `Code/SynthCore/` verificando `IsFilterStage<T>` / `IsOscillator<T>`.
3. [ ] Tests C++ unitarios en `Code/SynthEngines/Tests/` verificando notas, silenciamiento, presets y serialización JSON.
4. [ ] Contratos `<modelo>_parameter_spec.json` (con `"performanceDeck"`, `automatable` y registro en `Contracts/parameterSpecCatalog.js`) y `<modelo>.json` creados en `Contracts/` y validados por esquema.
5. [ ] `getControlInputDescriptors()` con `SemanticRoleHash` y alias físicos completos en `setParamByKey`/`getParamByKey`.
6. [ ] `<motor>ParamSpecs.js` con capa `Wire ↔ Normalized ↔ Domain`, `<motor>Types.d.ts` y exports en `Components/SynthEngines/index.js`.
7. [ ] `<Motor>EnginePanel.js` construido sobre `UnitEngineShell` o `createManifestEnginePanel` (`UnitKit`), con paridad `N/N`, `0` overrides en host multimotor, `0` `<motor>-panel.css` redundante, `.abd-kit-lcd` contrastado en modo claro/oscuro, `< 200` líneas por fichero y `0` `#hex`/`rgb`.
8. [ ] Alta en `Common/unifiedEngineControlSpecs.js`, `McxEngineRegistry`, `McxParamRouter.h` y `McxHardwareInbound.cpp`.
9. [ ] Carátula `.webp` única instalada en `Assets/models/`, `enginePanelRegistry.js` y `MODEL_COVERS` del host.
10. [ ] Vitest en verde (`Contracts/Contracts.test.js`, `Components/q2-guard-test.test.js`, `tests/unitKitAndShell.test.js`, `tests/performanceMapStore.test.js` y `tests/<motor>EnginePanel.test.js`).

---

## 4. Motores Activos en `ABDShared/Code/SynthEngines/` (`2026-11-28`)

| Engine Type ID | CMake Target (`ABDShared::*`) | Spec & Perfil en `Contracts/` | Panel Canónico WebUI | `PerformanceDeck` | Paridad Controles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `structured_rompler` | `StructuredRompler` | `abdmcx0x_parameter_spec.json` / `abd_mcx0x.json` | `StructuredRomplerPanel` | 10 macros + XY | Completa + PCM/Drum |
| `mcs48_synth` | `Mcs48Synth` | `abdmcs48_parameter_spec.json` | `Mcs48EnginePanel` | 6 macros (`xyPad: null`) | Completa (12/12, Dual Host) |
| `la50_synth` | `LinearArithmetic` | `roland_d50_parameter_spec.json` / `roland_d50.json` | `La50EnginePanel` | 8 macros + XY | Completa + DT1 |
| `cm32_synth` | `LinearArithmetic` | `roland_cm32l_parameter_spec.json` / `roland_mt32.json` | `La50EnginePanel` | 9 macros + XY | Completa + DT1 |
| `jv880_synth` | `StructuredRompler` | `roland_jv880_parameter_spec.json` / `roland_sc55.json` | `StructuredRomplerPanel` | 10 macros + XY | Completa + DT1 `0x46` |
| `tb303_synth` | `Tb303Synth` | `roland_tb303_parameter_spec.json` / `roland_tb303.json` | `Tb303EnginePanel` | 8 macros + XY | `15/15` + `DspTb303DiodeLadder` |
| `minimoog_synth` | `MinMgSynth` | `moog_minimoog_parameter_spec.json` / `moog_minimoog.json` | `MinMgEnginePanel` | Macros + Mod | Completa + `OscVcoMinMg` |
| `tr808_synth` / `tr909_synth` / `tr_digital_synth` | `TrDrumsSynth` | `roland_tr808/909/digital_*` | `TrDrumsEnginePanel` | Macros Kit | Completa (3 familias TR) |
| `emax_synth` | `EmaxSynth` | `emu_emax2_parameter_spec.json` / `emu_emax2.json` | `EmaxEnginePanel` | 10 macros + XY | `37/37` + `DspEmaxHChipFilter` |
| `eos_synth` | `EosSynth` | `emu_eos_parameter_spec.json` / `emu_eos.json` | `EosEnginePanel` | Macros + Z-Plane | Completa (E4/E5) |
| `roland_s7xx_synth` | `RolandS7xxSynth` | `roland_s7xx_parameter_spec.json` / `roland_s7xx.json` | `RolandS7xxEnginePanel` | Macros + TVF | Completa (S-7xx / S-5xx) |
| `akai_s950_synth` / `akai_s3k_synth` / `akai_s56_synth` / `akai_z48_synth` | `Akai*Synth` | `akai_s950 / s3000 / s56 / z48_*` | `Akai*EnginePanel` | Macros Sampler | Completa (S950 / S3000 / S5000-S6000 / Z4-Z8) |
| `abyssmind_synth` | *(DeepMind)* | `behringer_deepmind12_parameter_spec.json` | *(Panel DeepMind)* | 10 macros + XY | 232 params CDD v2.0 |
