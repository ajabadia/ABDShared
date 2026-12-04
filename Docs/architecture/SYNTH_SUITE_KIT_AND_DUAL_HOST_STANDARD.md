# ESTÁNDAR DEL KIT DE SINTETIZADORES Y ARQUITECTURA DUAL-HOST (`ABDSynths`)

> **Tipo:** Estándar arquitectónico  
> **Alcance:** Toda la suite `ABDSynths` (plugins standalone icónicos y hosts multimotor / workstation)  
> **Estado:** Vigente (`2026-12-01`)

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
|   - ModMatrix v2 (8/32 slots + Graph Bezier) + ABDBankManager + Modals  |
+-------------------------------------------------------------------------+
| Capa 2: Contratos Declarativos SSOT                                     |
|   - Contracts/*_modulation_matrix.json, bloques semánticos y SysEx      |
+-------------------------------------------------------------------------+
| Capa 1: DSP C++20 Headless (`SynthEngineCore`, `ISoundEngine`, `SynthCore`) |
|   - Cero dependencias JUCE; SSOT para Desktop (wrapper), WASM, Pi y MCU  |
+-------------------------------------------------------------------------+
```

1. **Capa 1 — DSP C++20 SSOT:** Implementa `SynthEngineCore` / `ISoundEngine` (`ABDShared/Code/SynthEngines/`), reutilizando primitivos de `SynthCore` (`ModMatrixT`, `VoiceAllocator`, `MiniJsonParser`), `DspCore` y `DspEffects`. Compila sin cabeceras JUCE para **Desktop** (vía wrapper JUCE en VST3/AU/Standalone), **WebAssembly**, **Linux ARM64 (Raspberry Pi)** y **MCUs bare-metal** (`ABD_EMBEDDED_FLOAT32`, memoria estática, `-fno-exceptions -fno-rtti` y perfiles recortados como M-VAVE FM-1 sobre `felucca-bsp`). Ver reglas completas en [`GUIA_CREACION_SINTETIZADORES.md`](GUIA_CREACION_SINTETIZADORES.md) §4.9.
2. **Capa 2 — Contratos Declarativos:** Cada parámetro declara clave de motor, rango (`min`, `max`, `log`, `unit`, `defaultValue`), rol semántico (`continuous`, `boolean`, `choice`, `select`, `meter`, `display`, `action`), instancias (`instances`) y reglas condicionales (`when`, `whenMode`), junto con el contrato JSON de modulación y las especificaciones SysEx.
3. **Capa 3 — Componentes Transversales Asépticos:**
   - **UI de bloques:** `UnitKit v2` proyecta roles semánticos sin fijar la estética física.
   - **Displays:** `createDisplayStateBus` arbitra los 7 estados (`P0..P4` + filtro anti-eco `origin: 'engine_echo'`) y `mountUniversalLcd` los renderiza en `'strip'`, `'character'`, `'oled'` o `'seven-segment'`.
   - **Modulación y bancos:** `ModMatrix v2` y `ABDBankManager` operan vía puente inyectado (`bridge`).
4. **Capa 4 — Adaptadores Finos de Host:** Caso de referencia **`AbyssMind` / `ABDEep`**:
   - Bloques y vista compartida: `Components/SynthEngines/AbyssMind/{abyssMindBlocks,abyssMindSynthView,abyssMindModMatrixView,AbyssMindEnginePanel}.js`.
   - Host `ABDEep`: `ABDEep/WebUI/js/{abdeep_unitkit,abdeep_abyssmind_host,abdeep_display_host}.js` traduce claves APVTS, aplica `registerUnitOverride` (`fader` + `hw-switch` + `expandMode: 'drawer'`) y conecta `mountUniversalLcd(..., { variant: 'oled' })`.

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
   - Separar siempre la **polaridad (`Dark / Light`)** de la **familia de tema** (`parseThemeId` / `resolvePolarityToggle` / `resolveFamilyChange`): cambiar de familia conserva la polaridad vigente, y `View -> Theme` ofrece un conmutador directo Oscuro/Claro más las familias de `themeCatalog.js` (también recomendable un botón rápido Sol/Luna en barra).
   - Aplicar `data-theme` en `<html>` y `<body>` simultáneamente y mapear los tokens semánticos del host a `--color-*`.
   - **Regla de `<dialog>` flotantes (`WebFrame v2`):** todas las modales flotantes sobre `document.body` (`GrooveArpeggiatorModal`, `ControlSequencerModal`, `ChordModal`, `PerformanceDeck`, `AboutDialog`, `FxFaceplateModal`) deben montarse mediante **`WebFrame v2`** (`createModalDialog` / `dialogDragCore.js`, usando `mode: 'modal'` o `'modeless'`, tallas `sm..xl`, cierre `Escape` LIFO y soporte dual embebido/diálogo) y **no** deben congelar su propio `data-theme` (evitar `setAttribute('data-theme', ...)`; usar `removeAttribute('data-theme')` en `syncTheme()`) para heredar cambios de tema en caliente mientras están abiertos.
2. **`FitStage`, escala CSS y colisiones de estilos legados:**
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

---

## 6. Guías Relacionadas

- [UNIT_UI_KIT_AND_SHELL_GUIDE.md](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) — API y taxonomía semántica de `UnitKit v2`, shells y `registerUnitOverride`.
- [WEB_FRONTEND_FRAMEWORK.md](../ui-ux/WEB_FRONTEND_FRAMEWORK.md) — Estándar `WebFrame v2` (`createModalDialog`, `dialogDragCore.js`, modos `modal`/`modeless`, tallas `sm..xl`, `popover="auto"` y `.abd-kit-tablist`).
- [LCD_GUIDE.md](../ui-ux/LCD_GUIDE.md) — Estándar `DisplayStateBus` (`P0..P4`) y presentaciones de `mountUniversalLcd`.
- [MOD_MATRIX_GUIDE.md](../ui-ux/MOD_MATRIX_GUIDE.md) — `ModMatrix v2` (`8/32` slots, grafo Bezier) y `ModMatrixT` C++.
- [SYNTH_ENGINE_INTEGRATION_GUIDE.md](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) — Checklist de integración en `ABDMCX0X` en 4 capas y 10 pasos.
- [GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) — Blueprint maestro y estándar multi-plataforma (§4.9: desacoplo de JUCE, `float32`/precisión, Raspberry Pi y MCU/M-VAVE FM-1).
