# Guía Normativa de Integración de Motores de Síntesis (`ISoundEngine`)

> **Tipo:** Procedimiento · **Alcance:** Toda la suite `ABDSynths` (`ABDShared`, `ABDMCX0X` y plugins individuales) · **Estado:** ✅ Vigente (`2026-12-26`)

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
5. **Reglas Clean-Room DSP y portabilidad embebida:** fórmulas propias primero, ROM solo como oráculo offline, LUTs generadas por código propio, `PhaseReal` (`double` en desktop/Pi, `float` con `ABD_EMBEDDED_FLOAT32`), `-fno-exceptions -fno-rtti` / `ABD_EMBEDDED_STATIC` y perfiles `ABD_FX_PROFILE` según [`GUIA_CREACION_SINTETIZADORES.md`](../architecture/GUIA_CREACION_SINTETIZADORES.md) §4.8 y §4.9.

### Capa 2 — Contratos Declarativos en `ABDShared/Contracts/`
Todo motor integrado **debe** publicar dos ficheros JSON validados en `Contracts/`:
1. **`Contracts/<modelo>_parameter_spec.json`** (`parameter_dictionary.schema.json`, `schemaVersion: "2.0.0"`):
   - Conforme a [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) (`topology`, `wireTopology`, rango wire/físico, `curve`, `semanticRole`, `shortName`, `automatable`, `automationInterp`), declarando además `"performanceDeck"` (`macros[0..10]`, `xyPad | null`, `stickLayers`) y registrando el contrato + alias en `Contracts/parameterSpecCatalog.js` ([`INTEGRACION_PERFORMANCE_DECK.md`](INTEGRACION_PERFORMANCE_DECK.md) §2.2).
2. **`Contracts/<modelo>.json`** (`hardware_profile.schema.json`, `schemaVersion: "2.0"`):
   - Declarar `"isSoftsynth": false` cuando el instrumento emula un hardware físico real (aunque sea síntesis pura) y `"isSoftsynth": true` solo para motores puramente software sin contrapartida física.
   - Hidratado automáticamente por `abd::synth::HardwareProfileHydrator` en runtime y por `McxHardwareBridge` sin tablas CC/NRPN hardcodeadas en C++.
   - **Frontera `--mode incubate` vs Promoción Dual-Host:** `--mode incubate` (`STANDALONE_SPEC_IDS` en `tests/engineTypeIdContract.test.js`) es un andamio temporal para incubación aislada (`Source/Dsp/`, `WebUI/src/panel/`). Todo sintetizador musical destinado a `ABDMCX0X` **debe** promover su `ISoundEngine` + panel a `ABDShared`, retirarse de `STANDALONE_SPEC_IDS` y declarar `"graduatesFromBaseRompler": true` en `synth.manifest.json` para excluir sus bancos del `structured_rompler` base.
   - **Prohibido tocar `Contracts/fx-effects.json`**.

### Capa 3 — Puente Aséptico C++ (`ISoundEngine` ↔ Host)
1. **`getControlInputDescriptors()` completo:** cada destino modulable debe declarar un `roleHash` válido de `Code/SynthCore/SemanticRoleHash.h` (p. ej. `kFilterCutoff`, `kFilterResonance`, `kAmpEnvAttack`, `kAmpEnvRelease`, `kLfo1Depth`, `kPartPan`, `kPartVolume`), evitando dejar slots activos con `roleHash = 0` si existe rol semántico aplicable.
2. **Alias en dominio físico del host en `setParamByKey` / `getParamByKey`:** además de las claves propias del motor (normalizadas o nativas), `setParamByKey`/`getParamByKey` debe aceptar e invertir según su ley DSP los alias estándar del host cuando apliquen:
   - Filtro: `cutoffHz` / `p1.cutoffHz`, `p1.resonance`
   - Envolvente (ms / nivel): `p1.amp.t1Ms`, `p1.amp.t2Ms`, `p1.amp.l2` / `p1.amp.l3`, `p1.amp.t4Ms`
   - Afinación y slide: `coarse` / `p1.coarse`, `fine` / `p1.fine`, `tuningA4`, `porta.enabled` / `portaSwitch`, `porta.timeMs` / `slide` / `glide`
   - Modulación y salida: `lfo1.rate`, `lfo1.depth`, `p1.level`, `p1.pan`
3. **Registro, compilación y despliegue completo en host (`ABDMCX0X`):**
   - Slot pre-asignado en `McxEngineRegistry`, soporte de macros en `McxParamRouter.h` / `McxParamRouterExt.h` y enrutado aséptico de roles entrantes en `McxHardwareInbound.cpp` (evitando aplicar doble modulación sobre roles que ya consumen `TrackModRouter`).
   - Enlazar `ABDShared::<Motor>` **tanto** en `ABDMCX0X/CMakeLists.txt` **como** en `ABDMCX0X/wasm/CMakeLists.txt` (`target_link_libraries(mcx0x_dsp PRIVATE ...)`).
   - Añadir `<motor>.webp` en `ABDShared/Assets/models/` **y** declararlo en `MODEL_COVERS` dentro de `ABDMCX0X/vite.config.ts` para que se incluya en `WebUI/dist/assets/models/`.
   - Recompilar **obligatoriamente** el módulo WASM (`wasm\build_wasm.bat`) **y** los binarios nativos/WebUI (`build.bat full` o `npx vite build` + target `ABDMCX0X_All`) tras añadir un nuevo índice en `McxEngineRegistry`.

> [!WARNING]
> **Síntoma recurrente — "La tarjeta aparece en `ABDMCX0X`, pero al hacer clic no se selecciona y vuelve a `Structured Rompler`":**
> `McxInstrumentRouteModal` fusiona el catálogo backend con `DEFAULT_ENGINE_CATALOG` en TypeScript, por lo que la tarjeta se renderiza aunque el backend DSP no conozca ese índice. Si `ABDMCX0X/wasm/CMakeLists.txt` no enlaza `ABDShared::<Motor>` o no se recompilaron `WebUI/src/wasm/mcx0x_dsp.wasm` (`wasm\build_wasm.bat`) y `ABDMCX0X.exe` / `.vst3` (`build.bat full`), `selectPartEngineType()` rechaza el índice nuevo y `requestPartPresets()` devuelve `engineTypeIndex: 0`, revirtiendo la selección al instante.

### Capa 4 — WebUI Canónica sobre `UnitKit` (`UnitEngineShell`), Paridad `N/N` y Presets
1. **`Components/SynthEngines/<Motor>/<motor>ParamSpecs.js` (SSOT):**
   - Debe incluir la lista completa de `N` parámetros soportados por C++, metadatos `semanticRole`, `wire`, `cc`/`nrpnMsb`/`nrpnLsb`, `domainMin`/`domainMax`, `curve` y helpers puros de traducción `Wire ↔ Normalized ↔ Physical Domain` (`*WireToDomain`/`*DomainToWire` o `*WireToNorm`/`*NormToPhysicalDomain`) coherentes con `Contracts/MidiTranslationEngine.ts`.
   - Exportar specs y helpers en `Components/SynthEngines/index.js` y declararlos en `<motor>Types.d.ts`.
2. **Construcción obligatoria sobre `UnitKit` (`@abdsynths/shared/components/unit-kit`) y Paridad `100 %` (`N/N`):**
   - Todo `<Motor>EnginePanel.js` nuevo o migrado se monta con `createManifestEnginePanel` o `UnitEngineShell` + `mountKitSpecCell`, pasando `options` (`showHeaderBar: false` y `showTabBar: false` en standalone bajo `SynthNavBar`), `safeSetBridgeParam` y `runUnitBoundary`. En standalone, montar `mountKeyboardMasterStrip` a la derecha del teclado, conectar el LCD bidireccional y exponer el menú `Tools` (`Scope` + `GrooveArpeggiator`). Política de overrides en hosts multimotor (`0` overrides, `skin: 'ms2000'`) y prohibiciones embebidas (`<input type="range">`, `midi-keyb`, captura de audio) en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) §1 y §5.
3. **Presets diferenciados en síntesis pura:** cada preset de fábrica sin banco PCM cargado debe variar parámetros reales audibles más allá de un único ajuste cosmético y mover visualmente todos los controles asociados al cambiar de preset.
4. **Criterio canónico de `supportsBankArchives` (`BNK` vs `SYX` vs `FAC`):**
   - **`BNK` (`.abdbank`, `supportsBankArchives = true`):** motores basados en samples/ondas PCM o bancos de programa propios con loader (`*BankLoader` o `McxMultiBankManager`): `structured_rompler`, `u220_synth`, `d70_synth`, `emulator1_synth`, `emax_synth`, `eos_synth`, `akai_s950_synth`, `akai_s3k_synth`, `akai_s56_synth`, `akai_z48_synth`, `roland_s7xx_synth`, `mc303_synth`.
   - **`SYX` (`.syx`, `supportsBankArchives = true`):** motores algorítmicos, LA o híbridos que importan/exportan bancos de presets SysEx mediante `*SysexBankStore.js` / codec DT1 o dump: `la50_synth`, `d110_synth`, `cm32_synth`, `jv880_synth`, `abyssmind_synth`, `mikrovius_synth`, `pro800_synth`. *(No confundir `supportsDrumMode` con `supportsBankArchives`; p. ej. `jv880_synth` desactiva drum mode pero sí soporta bancos `.syx`.)*
   - **`FAC` (solo presets de fábrica internos, `supportsBankArchives = false`):** motores puramente algorítmicos/emulados o con PCM embebido fijo sin importación de archivos de usuario (`external_midi`, `minimoog_synth`, `tb303_synth`, `mcs48_synth`, `tr808_synth`, `tr909_synth`, `tr_digital_synth`).
   - **Paridad obligatoria:** el valor de `supportsBankArchives` en `getDescriptor()` (C++) **debe coincidir 1:1** con `DEFAULT_ENGINE_CATALOG` en el host (`McxEngineCatalogDefaults.ts`), y `engineMetadata.js` mantiene la SSOT de `displayName`, `shortBadge` único (`<= 4` chars) y `category` (`core`, `analog_va`, `hybrid_la`, `rompler_pcm`, `sampler`, `drums_groove`). `registerEngineMetadata()` nunca debe sobrescribir los campos canónicos de `DEFAULT_ENGINE_METADATA`.
5. **Límites UI, estilos y alta visual:**
   - Cumplir la política `0` hojas `<motor>-panel.css` redundantes, `.abd-kit-lcd`, `< 200` líneas por archivo JS/TS/CSS/JSON y basenames únicos (`q2-guard-test.test.js`) de [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) §1, más `0 #hex`/`rgb` de [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md).
   - Añadir la carátula `.webp` oficial única del motor (**512 px de ancho** optimizada) en `Assets/models/<motor>.webp` (y declararla en `MODEL_COVERS` del host), completar su **ficha `CoverPopup` de instrumento** en `Components/SynthEngines/engineMetadata.js` (`DEFAULT_ENGINE_METADATA[typeId]`: `displayName`, `shortBadge`, `category`, `description`, `defaultImage`, `iconSvg`, `accentToken`; guía [`COVER_POPUP_INTEGRATION.md`](COVER_POPUP_INTEGRATION.md)) y registrarlo en `Common/unifiedEngineControlSpecs.js` (`ENGINE_BINDINGS` y `ENGINE_DRAWER_CAPABILITIES`). Si el motor introduce un efecto nuevo en `ABDShared::DspEffects`, añadirlo también al rack y su ficha en `multiBusFxRegistry.js` (`buildFxCoverPopupData`; ver [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md)).

---

## 3. Checklist Definition of Done (10 Pasos)

1. [ ] Núcleo DSP C++20 compilado sin JUCE (`<synth>_core_pure`), RT-safe, auto-sleep verified, compatible `-fno-exceptions -fno-rtti` y `ABD_EMBEDDED_FLOAT32`/`ABD_FX_PROFILE`, componiendo bloques de `ABDShared::{SynthCore, DspCore, LutDSP, DspEffects}`, clean-room y `< 300` líneas por archivo.
2. [ ] Filtros u osciladores de circuito propios promovidos a `Code/DspCore/` o `Code/SynthCore/` verificando `IsFilterStage<T>` / `IsOscillator<T>`.
3. [ ] Tests C++ unitarios en `Code/SynthEngines/Tests/` verificando notas, silenciamiento, presets y serialización JSON.
4. [ ] Contratos `<modelo>_parameter_spec.json` (con `"performanceDeck"`, `automatable` y registro en `Contracts/parameterSpecCatalog.js`), `<modelo>.json` y capa de abstracción SSOT (`ABDShared/Contracts/<modelo>_parameter_spec.json` + `Scripts/registry/cli.mjs --check` + `MidiRouter` CC/NRPN/SysEx) creados y validados por esquema.
5. [ ] `getControlInputDescriptors()` con `SemanticRoleHash` y alias físicos completos en `setParamByKey`/`getParamByKey`.
6. [ ] `<motor>ParamSpecs.js` con capa `Wire ↔ Normalized ↔ Domain`, `<motor>Types.d.ts` y exports en `Components/SynthEngines/index.js`.
7. [ ] `<Motor>EnginePanel.js` construido sobre `UnitEngineShell` / `createManifestEnginePanel` (`UnitKit`), paridad `N/N` y reglas UI/tokens ([`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md)).
8. [ ] Alta en `Common/unifiedEngineControlSpecs.js`, `McxEngineRegistry`, `McxParamRouter.h`, `McxHardwareInbound.cpp`, `ABDMCX0X/CMakeLists.txt` y `ABDMCX0X/wasm/CMakeLists.txt`, retirando el `engineTypeId` de `STANDALONE_SPEC_IDS` y marcando `"graduatesFromBaseRompler": true` en `synth.manifest.json`.
9. [ ] Carátula `.webp` (512 px de ancho) instalada en `Assets/models/`, ficha `CoverPopup` en `Components/SynthEngines/engineMetadata.js` (`DEFAULT_ENGINE_METADATA`) + `MODEL_COVERS` de `ABDMCX0X/vite.config.ts` (y ficha FX en `multiBusFxRegistry.js` si aporta nuevos efectos al rack; ver [`COVER_POPUP_INTEGRATION.md`](COVER_POPUP_INTEGRATION.md) y [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md)).
10. [ ] Recompilación completa de `wasm\build_wasm.bat`, `npx vite build` y `build.bat full` (`ABDMCX0X_All`), más Vitest en verde (`Contracts/Contracts.test.js`, `Components/q2-guard-test.test.js`, `tests/unitKitAndShell.test.js`, `tests/performanceMapStore.test.js` y `tests/<motor>EnginePanel.test.js`).

---

## 4. Motores Activos en `ABDShared/Code/SynthEngines/` (`2026-12-21`)

| Engine Type ID | CMake Target (`ABDShared::*`) | Spec & Perfil en `Contracts/` | Panel Canónico WebUI | `PerformanceDeck` | Paridad Controles |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `structured_rompler` | `StructuredRompler` | `abdmcx0x_parameter_spec.json` / `abd_mcx0x.json` | `StructuredRomplerPanel` | 10 macros + XY | Completa + PCM/Drum |
| `mcs48_synth` | `Mcs48Synth` | `abdmcs48_parameter_spec.json` | `Mcs48EnginePanel` | 6 macros (`xyPad: null`) | Completa (12/12, Dual Host) |
| `la50_synth` | `LinearArithmetic` | `roland_d50_parameter_spec.json` / `roland_d50.json` | `La50EnginePanel` | 8 macros + XY | Completa + DT1 |
| `cm32_synth` | `LinearArithmetic` | `roland_mt32_parameter_spec.json` / `roland_mt32.json` | `La50EnginePanel` | 9 macros + XY | Completa + DT1 |
| `d110_synth` | `LinearArithmetic` | `roland_d110_parameter_spec.json` / `roland_d110.json` | `La50EnginePanel` | 8 macros + XY | 192 timbres + DT1 |
| `d70_synth` | `StructuredRompler` | `roland_d70_parameter_spec.json` / `roland_d70.json` | `StructuredRomplerPanel` | 8 macros + XY | 128 presets + DLM + 523 ondas |
| `u220_synth` | `StructuredRompler` | `roland_u220_parameter_spec.json` / `roland_u220.json` | `StructuredRomplerPanel` | Macros RS-PCM | 506 tonos + 410 ondas + SN-U110 |
| `jv880_synth` | `StructuredRompler` | `roland_jv880_parameter_spec.json` / `roland_sc55.json` | `StructuredRomplerPanel` | 10 macros + XY | Completa + DT1 `0x46` |
| `mc303_synth` | `Mc303Synth` | `roland_mc303_parameter_spec.json` / `roland_mc303.json` | `Mc303EnginePanel` | Macros Groove | Completa + GS FX |
| `tb303_synth` | `Tb303Synth` | `roland_tb303_parameter_spec.json` / `roland_tb303.json` | `Tb303EnginePanel` | 8 macros + XY | `15/15` + `DspTb303DiodeLadder` |
| `minimoog_synth` | `MinMgSynth` | `moog_minimoog_parameter_spec.json` / `moog_minimoog.json` | `MinMgEnginePanel` | Macros + Mod | Completa + `OscVcoMinMg` |
| `tr808_synth` / `tr909_synth` / `tr_digital_synth` | `TrDrumsSynth` | `roland_tr808/909/digital_*` | `TrDrumsEnginePanel` | Macros Kit | Completa (3 familias TR) |
| `emulator1_synth` | `Emulator1Synth` | `emu_emulator1_parameter_spec.json` | `Emulator1EnginePanel` | Macros Sampler | SSM2040 + Disk/Bank |
| `emax_synth` | `EmaxSynth` | `emu_emax2_parameter_spec.json` / `emu_emax2.json` | `EmaxEnginePanel` | 10 macros + XY | `37/37` + `DspEmaxHChipFilter` |
| `eos_synth` | `EosSynth` | `emu_eos_parameter_spec.json` / `emu_eos.json` | `EosEnginePanel` | Macros + Z-Plane | Completa (E4/E5) |
| `roland_s7xx_synth` | `RolandS7xxSynth` | `roland_s760_parameter_spec.json` | `RolandS7xxEnginePanel` | Macros + TVF | Completa (S-7xx / S-5xx) |
| `akai_s950_synth` / `akai_s3k_synth` / `akai_s56_synth` / `akai_z48_synth` | `Akai*Synth` | `akai_s950_parameter_spec.json` / `akai_s3k_parameter_spec.json` / `akai_s5000_parameter_spec.json` / `akai_z48_parameter_spec.json` | `Akai*EnginePanel` | Macros Sampler | Completa (S950 / S3000 / S5000-S6000 / Z4-Z8) |
| `abyssmind_synth` | `AbyssMindSynth` | `behringer_deepmind12_parameter_spec.json` | *(Panel DeepMind)* | 10 macros + XY | 232 params CDD v2.0 |
| `mikrovius_synth` | `MikroViusSynth` | `access_virus_bc_parameter_spec.json` / `access_virus_bc.json` | `MikroViusEnginePanel` | 8 macros + XY | 106+ params UnitKit v2 + SysEx |
| `pro008_synth` | `Pro008Synth` | `behringer_pro800_parameter_spec.json` / `behringer_pro800.json` | `Pro008EnginePanel` | 8 macros + XY | 59/59 UnitKit v2 + `DspCem3320Vcf` + SysEx |
