# ESTÁNDAR DEL KIT DE SINTETIZADORES Y ARQUITECTURA DUAL-HOST (`ABDSynths`)

> **Tipo:** Estándar · **Alcance:** Toda la suite `ABDSynths` (plugins standalone icónicos y hosts multimotor / workstation) · **Estado:** ✅ Vigente (`2026-12-26`)

---

## 1. Propósito y Principio Zero-Fork

Este documento define el estándar oficial para **construir cada sintetizador e instrumento una sola vez** dentro de `ABDShared` y desplegarlo sin bifurcaciones en dos familias de host con necesidades estéticas y ergonómicas distintas:

1. **Host Multimotor / Workstation (`ABDMCX0X`):** aloja múltiples motores simultáneos (`AbyssMind`, `MS2000`, `LA-50`, `JV-880`, `TB-303`, samplers, drums) bajo una estética de estudio homogénea (`skin: 'ms2000'`, knobs compactos, expansión inline y LCD tipo `'strip'`).
2. **Host Standalone Icónico (`ABDEep`, `ABDJUNiO601`, `ABDCZ101`, `ABDMS2000`):** preserva la identidad visual del hardware original (faders verticales `vector`, `hw-switch`, cajón lateral para parámetros profundos, consola OLED o display de caracteres, temas dedicados claro/oscuro) sobre exactamente los **mismos bloques semánticos y motores DSP**.

La regla es estricta: **los datos, la lógica de parámetros, el DSP, las máquinas de estado LCD y la matriz de modulación viven en una sola fuente de verdad (`ABDShared`)**. Cada host aporta únicamente su capa de presentación (`registerUnitOverride`), su puente de parámetros (`bridge`) y su contenedor exterior.

---

## 2. Las 4 Capas del Kit de Sintetizadores (`ABDShared`)

```text
+-------------------------------------------------------------------------+
| Capa 4: Adaptadores Finos de Host                                       |
|   - ABDMCX0X: UnitEngineShell + EngineHeaderBar + Strip LCD + Knobs     |
|   - ABDEep: StandaloneSynthShell + registerUnitOverride + Drawer + OLED |
+-------------------------------------------------------------------------+
| Capa 3: Componentes Transversales Asépticos (0 window.__JUCE__)         |
|   - UnitKit v2 (unitKitBlocks / BlockLayout / Controls / Metrology)     |
|   - LcdDisplay (DisplayStateBus P0..P4 + mountUniversalLcd)             |
|   - ModMatrix v2 (8/32 slots + Graph Bezier) + UnifiedBankModal + Modals  |
+-------------------------------------------------------------------------+
| Capa 2: Contratos Declarativos SSOT                                     |
|   - Contracts/*_modulation_matrix.json, bloques semánticos y SysEx      |
+-------------------------------------------------------------------------+
| Capa 1: DSP C++20 Headless (`SynthEngineCore`, `ISoundEngine`, `SynthCore`) |
|   - Cero dependencias JUCE; SSOT para Desktop (wrapper), WASM, Pi y MCU  |
+-------------------------------------------------------------------------+
```

1. **Capa 1 — DSP C++20 SSOT:** Implementa `SynthEngineCore` / `ISoundEngine` (`ABDShared/Code/SynthEngines/`), reutilizando primitivos de `SynthCore` (`ModMatrixT`, `VoiceAllocator`, `MiniJsonParser`), `DspCore` y `DspEffects`. Compila sin cabeceras JUCE para **Desktop** (vía `ABDShared::PluginWrapper` en `CLAP` / `VST3` / `VST2` / `AUv2` / `Standalone` según [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)), **WebAssembly**, **Linux ARM64 (Raspberry Pi)** y **MCUs bare-metal** (`ABD_EMBEDDED_FLOAT32`, memoria estática, `-fno-exceptions -fno-rtti` y perfiles recortados como M-VAVE FM-1 sobre `felucca-bsp`). Ver reglas completas en [`GUIA_CREACION_SINTETIZADORES.md`](GUIA_CREACION_SINTETIZADORES.md) §4.9.
2. **Capa 2 — Contratos Declarativos:** Cada parámetro declara clave de motor, rango (`min`, `max`, `log`, `unit`, `defaultValue`), rol semántico (`continuous`, `boolean`, `choice`, `select`, `meter`, `display`, `action`), instancias (`instances`) y reglas condicionales (`when`, `whenMode`), junto con el contrato JSON de modulación y las especificaciones SysEx.
3. **Capa 3 — Componentes Transversales Asépticos:**
   - **UI de bloques:** `UnitKit v2` proyecta roles semánticos sin fijar la estética física.
   - **Displays:** `createDisplayStateBus` arbitra los 7 estados (`P0..P4` + filtro anti-eco `origin: 'engine_echo'`) y `mountUniversalLcd` los renderiza en `'strip'`, `'character'`, `'oled'` o `'seven-segment'`.
   - **Modulación y bancos:** `ModMatrix v2` y `UnifiedBankModal` ([`WORKSPACE_DISK_FIRST_STANDARD.md`](WORKSPACE_DISK_FIRST_STANDARD.md)) operan vía puente inyectado (`bridge`).
4. **Capa 4 — Adaptadores Finos de Host:** Caso de referencia **`AbyssMind` / `ABDEep`**:
   - Bloques y vista compartida: `Components/SynthEngines/AbyssMind/{abyssMindBlocks,abyssMindSynthView,abyssMindModMatrixView,AbyssMindEnginePanel}.js`.
   - Host `ABDEep`: `ABDEep/WebUI/js/{abdeep_unitkit,abdeep_abyssmind_host,abdeep_display_host}.js` traduce claves del contrato CDD / `FlatParamStore`, aplica `registerUnitOverride` (`fader` + `hw-switch` + `expandMode: 'drawer'`) y conecta `mountUniversalLcd(..., { variant: 'oled' })`.

---

## 3. Matriz de Responsabilidades: Qué Comparte el Motor vs Qué Decide el Host

| Aspecto | Responsabilidad del Motor (`ABDShared`) | Responsabilidad del Host (`ABDMCX0X` / Standalone) |
|---|---|---|
| **Módulos de síntesis, orden y visibilidad** | 100 % SSOT en `*_BLOCKS` (p. ej. `ABYSSMIND_BLOCK_ROWS`), instancias y reglas `when`. | Ninguna (no reordena ni duplica parámetros de síntesis). |
| **Estética física y tipo de widget** | Solo define el rol semántico (`continuous`, `boolean`, `choice`, `select`). | Proyecta con `registerUnitOverride` (`knob` `'ms2000'` vs `fader` vertical `vector`, tema claro/oscuro). |
| **Detalle avanzado (`primary` / `expanded`)** | Separa controles básicos vs avanzados y emite el estado del icono de 2 estados (`Sliders`). | Elige `expandMode: 'inline'` (en tarjeta) o `'drawer'` (cajón lateral vía `onBlockExpand`). |
| **Sub-instancias (`OSC 1/2`, `ENV 1/2/3`)** | Define array `instances` y controles `sharedBasic` / `sharedExpanded`. | Elige `instanceLayout: 'switcher'` (conmutador interno), `'split'` o `mountKitBlockSubTabs`. |
| **Pantalla y prioridad de mensajes** | `createDisplayStateBus()` (`P0..P4`, anti-eco, bloqueo `P3`) y `formatDisplayLines()`. | Elige `variant` (`'strip'`, `'oled'`, `'character'`, `'seven-segment'`) y dónde montarlo. |
| **Matriz de modulación** | `ModMatrix v2` (lista, canvas Bezier, `B1..B4`, `Compact`, `Reset`, `setLive`). | Inyecta el callback `onRouteChange` / `bridge.setModMatrixSlot` y `slots` (`8` o `32`). |
| **Teclado musical / transporte global** | **Prohibido** embeber teclados dentro del panel de un motor (`UnitEngineShell`). | El host decide si muestra teclado flotante, deck de pads o transporte global. |

### 3.1 Contrato de Registro Unificado (`Components/SynthEngines/`)

1. **`<engine>Blocks.js` (`UnitKit v2`):** exporta `MANIFEST` (`{ typeId, engineTypeId, displayName, defaultPresetName, defaultCategoryId, factoryPresets }`) y `BLOCK_ROWS` (`basic` vs `expanded`, `graphicType: 'osc' | 'filter' | 'env' | 'lfo'`, `bipolar`, `role`), derivando programáticamente `BLOCKS` y `PARAM_SPECS`.
2. **`<engine>UnifiedBindings.js`:** mapea los **17 controles comunes `UNIFIED_COMMON_SPECS`** (`coarse`, `fine`, `pulseWidth`, `portaTime`, `cutoffHz`, `resonance`, `filterEnvOct`, `drive`, `attack`, `decay`, `sustain`, `release`, `lfoRate`, `lfoDepth`, `chorusSend`, `level`, `pan`) en `unifiedEngineControlSpecs.js` junto a `ENGINE_DRAWER_CAPABILITIES`.
3. **Registro único y consulta en hosts:** `<Engine>EnginePanel.js` llama a `registerEngineDefinition({ typeId, createPanel, factoryPresets, isAlgorithmic })` en `enginePanelRegistry.js`. Los hosts **prohíben** tablas paralelas (`ENGINE_TAG_BY_TYPE`), sets de motores hardcodeados o presets fallback ad-hoc: leen `getEngineMetadata(typeId)`, `getEngineFactoryPresets(typeId)`, `isRegisteredAlgorithmicEngine(typeId)` y `resolveUnifiedEngineControls(typeId)`, montando exclusivamente mediante `EnginePanelHost` y `mountKitBlockGroup`.

---

## 4. Checklist Obligatorio para Nuevos Sintetizadores y Migraciones

Todo motor o migración hacia este estándar debe cumplir las siguientes compuertas antes de darse por cerrado:

1. **Modularidad `< 200` líneas:** ningún fichero `.js`, `.ts` o `.css` nuevo o refactorizado supera las `199` líneas.
2. **Estética 100 % tokenizada:** `0` literales `#hex`, `rgb(...)` ni `rgba(...)` en CSS ni tokens JS; paridad obligatoria de tema claro y oscuro mediante variables CSS (`--color-*`).
3. **Cero acoplamiento de puente:** `0` llamadas a `window.__JUCE__` dentro de `ABDShared/Components/`. Toda comunicación entra y sale por el objeto `bridge` inyectado y por `safeSetBridgeParam`.
4. **Cero emojis en UI o código:** toda iconografía funcional utiliza glifos SVG vectoriales monocromáticos (`data-icon-state` en iconos de estado) o texto plano.
5. **Cobertura dual verificada:**
   - Tests C++ headless del `ISoundEngine` (audio finito, presets, JSON, SysEx y parámetros).
   - Tests Vitest en JSDOM validando bloques, `when`, LCD (`P0..P4` + anti-eco), `ModMatrix` y traductor de puente del host standalone.
   - Build de producción de `ABDMCX0X` y del host standalone correspondiente en verde.

---

## 5. Guía Práctica de Integración en un Sintetizador Standalone (Lecciones de Referencia)

Las siguientes reglas recogen lo resuelto durante la adopción real en un sinte standalone (`ABDEep`) y son de cumplimiento obligatorio para cualquier nueva integración (`ABDMS2000`, `ABDJUNiO601`, `ABDCZ101` o futuros instrumentos):

1. **Barra superior (`SynthNavBar`) y temas Oscuro/Claro por familia:**
   - Montar `createSynthNavBar` con `rightSlot` para HUD/telemetría y `brandPosition: 'right'` cuando la marca deba cerrar el borde derecho.
   - **Navbar responsive y colapsable (estándar obligatorio):** `SynthNavBar` activa por defecto `responsive: true` (`ABDShared/Assets/styles/components/navbar/responsive.css` + `navBarResponsive.js`): oculta `.brand-subtitle` en `<= 1024px`, colapsa los menús de nivel superior en un único disparador compacto `Menú`/`Menu` (con submenús apilables en `<= 640px`, patrón `ABDMCX0X`) cuando el ancho baja de `compactMenuBreakpoint` (`860px`), y colapsa progresivamente los controles de `rightSlot` mediante `ResizeObserver` hacia el botón `...` / `.nav-overflow-menu` (patrón `ABDModular`, controlable mediante `data-nav-priority="1..N"` y `data-nav-pin="true"`). Debe garantizar **cero desbordamiento horizontal** hasta anchos móviles/ventanas DAW estrechas.
   - **Undo / Redo obligatorio (`createHistoryManager`):** Todo sintetizador debe implementar historial Undo/Redo mediante `createHistoryManager` (`@abdsynths/shared/components`, `ABDShared/Utils/HistoryManager.js`) con `maxSteps >= 40`, coalescencia de arrastre por parámetro (`~350 ms`) y exclusión de eventos transitorios de nota (`gate`), expuesto en el menú `Edit / Edición` (`Ctrl+Z` / `Ctrl+Y` / `Ctrl+Shift+Z`) y como botones rápidos en la navbar con estado `disabled` reactivo e integrados en el colapso `.nav-overflow-menu` usando `aria-label`/`title`.
   - Separar siempre la **polaridad (`Dark / Light`)** de la **familia de tema** (`parseThemeId` / `resolvePolarityToggle` / `resolveFamilyChange`): cambiar de familia conserva la polaridad vigente, y `View -> Theme` ofrece un conmutador directo Oscuro/Claro más las familias de `themeCatalog.js` (también recomendable un botón rápido Sol/Luna en barra).
   - Aplicar `data-theme` en `<html>` y `<body>` simultáneamente y mapear los tokens semánticos del host a `--color-*`.
   - **Regla de `<dialog>` flotantes (`WebFrame v2`):** todas las modales flotantes sobre `document.body` (`GrooveArpeggiatorModal`, `ControlSequencerModal`, `ChordModal`, `PerformanceDeck`, `AboutDialog`, `FxFaceplateModal`) deben montarse mediante **`WebFrame v2`** (`createModalDialog` / `dialogDragCore.js`, usando `mode: 'modal'` o `'modeless'`, tallas `sm..xl`, cierre `Escape` LIFO y soporte dual embebido/diálogo) y **no** deben congelar su propio `data-theme` (evitar `setAttribute('data-theme', ...)`; usar `removeAttribute('data-theme')` en `syncTheme()`) para heredar cambios de tema en caliente mientras están abiertos.
2. **`FitStage` (solo réplicas 1:1 de chasis rígido), escala CSS y colisiones de estilos legados:**
   - Nota de alcance (`2026-12-09`): el layout estándar por defecto en sintes standalone es **Viewport-Locked `100vh` responsive** (§5.5); `mountFitStage` aplica únicamente cuando un producto emula un chasis hardware con geometría rígida 1:1.
   - **Coordenadas escaladas:** los widgets con arrastre (`HardwareFader`) calculan el desplazamiento desde `getBoundingClientRect()` (píxeles en pantalla), pero deben convertir/limitar sus topes visuales con `clientHeight`/`clientWidth` (coordenadas CSS locales) cuando viven dentro de un `FitStage` transformado.
   - **Modales internos del chasis:** cualquier backdrop contenido dentro del chasis escalado debe usar `position: absolute; inset: 0; width: 100%; height: 100%;` (no `position: fixed; 100vw/100vh`) para centrarse sin salirse del marco.
   - **Aislamiento de botones y `<select>`:** los estilos globales del host deben excluir explícitamente los prefijos compartidos (`:not([class*="abd-"]):not([class*="nav-"])`), y los `<select>`/`<option>` compartidos deben declararse estilizados con tokens oscuros/claros (`unit-kit-controls.css`, `mod-matrix.css`).
3. **Gating dinámico Hardware Clásico vs. Modo Extendido:**
   - Cuando un sinte convive entre fidelidad hardware clásica (`8` slots Mod Matrix, arpegiador sin step-grid ni `Latch`) y un modo ampliado (`32` slots, step-grid 32 pasos), los componentes compartidos se configuran de forma aséptica vía opciones (`ModMatrix.setSlotCount(n)`, `GrooveArpeggiatorModal.setModeOptions({ motifs, rates, maxOctaves, latchModes, showStepGrid })`) sin bifurcar la vista.
   - Botones de acción opcionales en modales compartidos (`Print -> SEQ`, `Load`, `Save`) deben ocultarse automáticamente si el host no proporciona su callback.
4. **Persistencia completa de presets, eliminación de parpadeo (FOUC) y build híbrido Vite:**
   - **Guardado dual (`Save` / `Save As`):** en hosts con parámetros extendidos por encima del SysEx clásico del hardware, persistir `patch.params = { ...parameterCache }` y `patch.model` junto a los bytes `unpackedBytes` hardware.
   - **Arranque sin flash legado:** vaciar las plantillas HTML antiguas de los Web Components ya migrados (dejando únicamente el contenedor vacío con su `id` y proporción `flex`) y ocultar con `hidden` / `display: none` los nodos proxy legados desde el fotograma 0.
   - **Empaquetado mixto (`<script>` clásico + ESM):** cada nuevo módulo ESM puente que importe `@abdsynths/shared/*` debe añadirse a `EXTRA_MODULE_ENTRIES` en `vite.build.config.js` para que `vite build` lo incluya en `dist/` y no se copie crudo con bare imports sin resolver.

5. **Layout Viewport-Locked, Top LCD Bar y Teclado Fijo Abajo (`@abdsynths/midi-keyb`):**
   - La carcasa standalone bloquea el viewport a `100vh` (`display: flex; flex-direction: column; overflow: hidden`) en 4 bandas verticales: `SynthNavBar` arriba → **Top LCD Bar** operativa fija debajo de la navbar (`createLcdPanel` + botones rápidos de preset/modo/panic) → cuerpo central responsive con scroll vertical (`flex: 1 1 auto; min-block-size: 0; overflow-y: auto`) → teclado compartido `@abdsynths/midi-keyb` **siempre visible abajo**.
   - El host del teclado debe cumplir obligatoriamente el contrato de altura (`height: 155px` en `.keyboard-container` y `height: 100%` en `.keyboard-lower-section` y `#piano-keyboard`), incluir ruedas `PITCH`/`MOD` (`#pitch-wheel-container`, `#mod-wheel-container`, copiando `bender.png` en `vite.config`), controles `OCT +/-`, pedales nativos, soporte responsive (ocultando ruedas en móviles `< 640px`) y el bloque **`mountKeyboardMasterStrip`** (`@abdsynths/shared/components/unit-kit`) a la derecha del teclado (arriba `Tune` + `Pan`, abajo `Master Volume` con `RotaryLedKnob`).
   - En builds **Standalone / VST3 / CLAP / VST2** (fuera de `ABDMCX0X`), ocultar la franja de pestañas redundante pasando **`showTabBar: false`** a `UnitEngineShell`, conectar el **LCD bidireccional** (`mountUniversalLcd`) a los cambios de parámetros/presets, y exponer un menú **`Tools / Herramientas`** con **Scope** (`@abdsynths/shared/scope` + `ABDShared::ScopeCoreHeaders`), **GrooveArpeggiatorModal** (`abd::synth::GrooveArpeggiator`) y, si aplica, `PianoRollModal`.
   - Las secciones ampliadas de los bloques se abren en cajón deslizante lateral derecho (`createBlockDrawer` sobre `createDrawer` + `registerUnitOverride(..., { expandMode: 'drawer' })`) mostrando **tanto los controles normales (`basic` + `sharedBasic`) como los expandidos (`expanded` + `sharedExpanded`)** sincronizados bidireccionalmente con el módulo principal y el DSP.
6. **Internacionalización `i18n` en 2 Capas (ES / EN):**
   - Importar `SHARED_EN`, `SHARED_ES`, `deepMergeLocales`, `createSynthI18n` y `DEFAULT_STORAGE_KEY` desde `@abdsynths/shared/i18n`. No duplicar claves estándar (`menuFile`, `menuEdit`, `matrixMod`, `colorTheme`, `language`, `midi`, etc.); declarar solo el delta específico del sinte y respetar la regla de no traducir acrónimos universales (`LFO`, `OSC`, `VCF`, `CUTOFF`, `RESO`, `MIDI`, `CC`, `NRPN`, `SysEx`). Incluir selector de idioma `ES`/`EN` en HUD y menú `View -> Language`.
7. **Contrato Hardware, Diccionario de Parámetros (`ABDShared/Contracts/`) y Capa de Abstracción (`MidiTranslationEngine`):**
   - Todo instrumento declara su perfil MIDI/SysEx (`Contracts/<modelo>.json`: ID fabricante/modelo, puertos MIDI, comandos SysEx y CCs) y su diccionario CDD v2.0 (`Contracts/<modelo>_parameter_spec.json` conforme a `parameter_dictionary.schema.json`), validados mediante `Contracts.test.js`.
   - Entre los controles de UI, los mensajes MIDI (`CC` / `NRPN` / `SysEx`) y el DSP **debe existir siempre una capa de abstracción guiada por contrato** (`ABDShared/Contracts/<modelo>_parameter_spec.json` + `Scripts/registry/cli.mjs --check` generando `ParameterRegistry.gen.h` y `registry.gen.js`, `MidiRouter` C++ y `MidiTranslationEngine` en WebUI), quedando prohibido escribir directamente sobre offsets crudos del patch o duplicar tablas CC fijas en la vista. Promover filtros, osciladores y envolventes reutilizables a `ABDShared::{DspCore, SynthCore}` (con *shim* en el sinte donante).
8. **Audio Web WASM + Desbloqueo + Audio & MIDI Settings (`GlobalSettingsModal`):**
   - `build.bat` invoca `wasm/build_wasm.bat` al final del pipeline para compilar el núcleo DSP con Emscripten y copiar `.wasm`/`.js` a `WebUI/`. El motor web debe inicializar su parche por defecto con valores audibles abiertos (`Sustain=1.0`, `Cutoff=20kHz`, `OSC1=Saw`) para sonar desde la primera nota sin depender del DAC nativo.
   - El bridge WASM debe inicializar el `AudioContext`/`AudioWorklet` tanto desde un botón/pill explícito en la barra (`Audio ON`) como automáticamente al primer gesto del usuario (`pointerdown`/`keydown`), e implementar `getAudioMidiDevices()` / `setAudioMidiSettings()` con soporte Web MIDI para abrir el diálogo compartido [`GlobalSettingsModal`](../../Components/AudioMidiSettings/GlobalSettingsModal.js) (`WebFrame v2`, `Ctrl+,` y botón `MIDI`, con `<SuiteWorkspaceRoot>` en disco).
9. **Serialización DAW y Wrappers C++20 sin JUCE (`ABDShared::PluginWrapper`, `ADR-010`):**
   - Todo sintetizador standalone incluye su adaptador `abd::plugin::IPluginEngine` (heredando de `PluginEngineBase` + `FlatParamStore<N>` con acceso O(1), `serializeStateJson`/`deserializeStateJson` completos para guardado de proyecto en DAW y `handleRawMidi` CC/SysEx) y su `dry/CMakeLists.txt` con `abd_add_synth_plugin(...)` verificando roundtrip de estado en `ctest` y redimensionado HiDPI Win32 vía `GetClientRect` en `StandaloneHost.cpp`.

---

## 6. Guías Relacionadas

- [UNIT_UI_KIT_AND_SHELL_GUIDE.md](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) — API y taxonomía semántica de `UnitKit v2`, shells y `registerUnitOverride`.
- [WEB_FRONTEND_FRAMEWORK.md](../ui-ux/WEB_FRONTEND_FRAMEWORK.md) — Estándar `WebFrame v2` (`createModalDialog`, `dialogDragCore.js`, modos `modal`/`modeless`, tallas `sm..xl`, `popover="auto"` y `.abd-kit-tablist`).
- [LCD_GUIDE.md](../ui-ux/LCD_GUIDE.md) — Estándar `DisplayStateBus` (`P0..P4`) y presentaciones de `mountUniversalLcd`.
- [MOD_MATRIX_GUIDE.md](../ui-ux/MOD_MATRIX_GUIDE.md) — `ModMatrix v2` (`8/32` slots, grafo Bezier) y `ModMatrixT` C++.
- [SYNTH_ENGINE_INTEGRATION_GUIDE.md](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) — Checklist de integración en `ABDMCX0X` en 4 capas y 10 pasos.
- [GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) — Blueprint maestro y estándar multi-plataforma (§4.9: desacoplo de JUCE, `float32`/precisión, Raspberry Pi y MCU/M-VAVE FM-1).
