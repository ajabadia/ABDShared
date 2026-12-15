# Estudio Transversal UX, Nav-Bar, Utilidades Compartidas y Contratos de la Suite

> **Tipo:** Seguimiento y auditoría de suite
> **Alcance:** Todos los sintetizadores activos (`11`), WIP (`ABDPro008`), herramientas (`ABDNeuModMakr`, `ABDAudioLab`, `ABDBankManager`), módulos compartidos (`ABDShared/Components/`, `Utils/`, `Contracts/`) e integración con `ABDAudioLab`
> **Estado:** Vigente (`2026-12-09`) — incluye brechas cerradas en `ABDShared` en este ciclo y backlog pendiente por repositorio

---

## 1. Resumen Ejecutivo y Alcance (`2026-12-09`)

Se han auditado los **14 repositorios activos** de la suite `ABDSynths` además del prototipo WIP `ABDPro008` y la carpeta auxiliar raíz `WebUI/`:

- **11 sintetizadores:** `ABDMikroVius`, `ABDMCX0X`, `ABDModular`, `ABDAxionikVS`, `ABDEep`, `ABDMS2000`, `ABDCZ101`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDNeural`, `ABDOmegaUnified` (`host/ui/` + IDE `web/`).
- **1 WIP:** `ABDPro008` (únicamente `DOCS/` y `ROADMAP.md`, sin WebUI ni DSP implementado).
- **3 herramientas de suite:** `ABDNeuModMakr` (PWA Vite/TS), `ABDAudioLab` (WebUI + C++ Profiling), `ABDBankManager` (standalone/embed WebUI).
- **Carpeta auxiliar:** `D:\desarrollos\ABDSynths\WebUI` (únicamente `src/theme.generated.css` + `tmp/`).

---

## 2. Mapa de Nav-Bar por Sintetizador (Menús, HUD y Colapso Responsive)

La referencia normativa es [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md) (`@abdsynths/shared` `createSynthNavBar`, colapso automático de menús a `< 860px` y overflow `...` de `rightSlot` mediante `ResizeObserver` respetando `data-nav-priority` / `data-nav-pin`).

### 2.1 Comparativa de implementación y responsividad de Nav-Bar

| Proyecto | Implementación Nav-Bar | Brand | Árbol de Menús Raíz | Right HUD / Center Slot | Colapso Responsive | Veredicto |
|---|---|---|---|---|---|---|
| **ABDMikroVius** | `StandaloneSynthShell` -> `SynthNavBar` | Izq. (`ABDMikroVius / ACCESS VIRUS B/C VA`) | `File` (Init Preset, Bank Browser, Import `.syx` Bank, Init Bank) · `Edit` (Undo, Redo, Synthesis/Mod/FX, Randomize, Compare A/B, Settings, Panic) · `View` (`Color Theme >` 11 familias + L/D, `Language >` ES/EN, Show/Hide Keyboard) · `Help` (`About...`) | Pill WASM, Voices `0/16`, `CompactStereoVu`, `MidiActivityLed`, Undo, Redo, MIDI/Settings, L/D, ES/EN (todos con `data-nav-priority`) | **100% nativo** (`860px` hamburguesa + overflow `...` por prioridades) | **Referencia** |
| **ABDMCX0X** | `SynthNavBar` (`McxNavbar.ts`) | Der. (vacío en bar; branding en Master) | `File` (New, New From Template ▸ 5, Open/Save/SaveAs `.mcxprj`, Save Part/Multi Preset, Export MIDI/WAV, Working Folder, Factory Reset) · `Edit` (Undo, Redo, Compare A/B, Settings, Panic, `Visual Theme >` 8 familias + L/D, `Language >`) · `Tools` (17 modales/drawers + Export) · `Help` (Updates, About) | Center: `CompactTransportBar`. Right: Undo/Redo/Compare A-B, `PERF`, `Scope`, Voices `0/64 V`, `AUDIO/48k` | **Doble/manual**: colapso manual a menú único a `1380px` + `@media 1380/1140/960` para HUD + `SynthNavBar` debajo | **Parcial** (duplica lógica de `SynthNavBar`) |
| **ABDModular** | `SynthNavBar` (`abdmNavbar.mjs`) | Der. (`ABDAXModular` + pill avisos `.brand-subtitle`) | `File` (Init, Examples ▸ 15, Open/Save Patch, Save/Load Preset & Selection, Import `.axp/.axs/.xml`/`.pd`/`.pch`, 4 bancos, Export AXP/Profile/Pd/WAV) · `Edit` (Undo, Redo, Compare A/B, Copy A->B, Language, Scheme Dark/Light, Settings, Randomize, Panic) · `Rack` (Add, Randomize, Notes, Cabinet Skin, Faceplates, Routing, Poly Voices, Cables/Tension/Signals/Minimap/CPU, Diag 440Hz, Audit) · `Help` | Center/Right: `CompactTransportBar`, `Audio ON/OFF`, `Panic`, `Zoom %`, `+ Module`, `Record WAV`, 6 accesos (`SEQ`, `ARP`, `CHORDS`, `PADS`, `DECK`, `MATRIX`) | **Doble/manual**: colapso manual a `1520px` + overflow local `.abdm-nav-more` coexistiendo con `SynthNavBar` | **Parcial** (duplica lógica + `File` plano de 14 entradas) |
| **ABDAxionikVS** | `SynthNavBar` (`Navbar.ts`) | Izq. (SVG logo) | `File` (NeuronDB Folder, Import Folder/ZIP, Load/Save Preset, Init) · `Edit` (Bank Browser, NUKE, Mod Matrix, MIDI Learn, SysEx Dumps, Calibration, Effects, Settings) · `View` (Zoom ▸, Color Theme ▸ 5 temas, Language ▸) · `Help` (Manual, Updates, About) | Center: Modo `CLASSIC/PLUS/EXTENDED` + Preset Pill. Right: Voices, CPU %, 8 botones drawer, `EN/ES`, clicado tema | **Conforme**: `SynthNavBar` nativo (`860px`) + `@media 1180/980/680` | **Bueno** (solo faltan todas las familias + L/D) |
| **ABDEep** | `SynthNavBar` (`abdeep_live_navbar_bridge.js`) | Der. (`ABDEEP / DM12`) | `File` (New, Bank Mgr, MIDI Dump, Save, Save As) · `Edit` (Copy, Paste, Undo, Redo, MIDI Learn, Settings) · `Mode` (AbyssMind Pro / DM12 WASM / DM12 HW, `Polyphony Mode >`) · `View` (`Theme >` 10 familias + L/D, Unison Debug, Calibration, Live SysEx, Scope, Shortcuts) · `Help` (Docs, Updates, About) | Mode select, `ACTIVATE WEB AUDIO`, overlay `PB/MW/AT`, MIDI LED, `RE-CONNECT HW`, L/D button | `SynthNavBar` nativo, **neutralizado** por chasis fijo `FitStage 1200x768` | **Parcial** (chasis rígido) |
| **ABDMCS48SE** | `SynthNavBar` (`main.js`) | Izq. (`BDMCS48SE / MCS-48 Instrument`) | `File` (Save/Load Preset, Export/Import `.syx`, Reset CPU, Panic) · `Edit` (Undo, Redo, Randomize/Reset Matrix, Firmware Manager, Reload FW, Working Dir) · `View` (Toggle Kbd, Theme 9 familias, Color Mode L/D, Toggle L/D, Language ES/EN) · `Help` (About) | Pill `#firmwareStatusPill` (`MCS-48`) | `SynthNavBar` nativo + `FitStage 980x680` (`onlyShrink`) | **Bueno en submenús**, chasis fijo |
| **ABDJUNiO601** | `SynthNavBar` (`junio-navbar-host.js`) | Der. (`ABD JUNiO / 601`) | `File` (Preset Browser, Import SysEx/CSV/JSON, Load Tape `.WAV`, Exit) · `Edit` (Undo, Redo, Copy SysEx, Randomize, Panic, MIDI TX, General Settings) · `Service` (Calibration, Voice Diagnostics, About) · `Browser` (Open Preset Browser) | `#wasm-audio-toggle-btn`, selector modelo (`Super Six` / `Juno-106/60/6`), `#active-model-spec` | `SynthNavBar` nativo, **sin responsive en `#synth-app`** (`1240x750` fijo) | **Parcial** (`File` plano sin submenús) |
| **ABDMS2000** | **Custom HTML/JS** (`app.js` L3001) | Izq. HTML | `File` (Bank Mgr, New, Open SysEx/Bank, Save, Export `.syx`, Factory Reset, FW Updater) · `Edit` (Undo, Redo, Copy/Paste/Swap Timbres, Randomize) · `Mode` (Voice Mono/Poly/Unison, MS2000/microKORG/Adv, Global Ch 1-16, MIDI Config) · `View` (Zoom, Scope, Kbd, Live SysEx) · `Help` | `BANK MGR`, `SCOPE`, `TEST MODE`, `START AUDIO`, `ThemeSwitcher` (3 modos) | **No colapsable** (`44px` flex fijo + `FitStage 1080x680` `onlyShrink`) | **Pendiente migrar** a `SynthNavBar` |
| **ABDCZ101** | **Custom HTML/JS** (`navbar.js`) | En `<header>` inferior | `File` (Load/Save Bank `.json`, Load Patch `.json/.syx`, Save Patch, Export `.syx`, Store/Rename, Init Bank/Patch) · `Edit` (Undo, Redo, Bank Mgr, Randomize, Settings, Audio Settings, MIDI Ch 1-16) · `Mode` (CZ-101/CZ-1/CZ-5000/Modern, Oversampling 1x/2x/4x) · `View` (Zoom, 6 temas, Live SysEx) · `Help` | **Ninguno en menu-bar** (`Oscilloscope`, `RNDM`, `ALL OFF`, MIDI LED, `START AUDIO` en cabecera inferior) | **No colapsable** (`FitStage 1409x768`) | **Pendiente migrar** a `SynthNavBar` |
| **ABDNeural** | **Sin WebUI NavBar** (menú C++ JUCE `NEURONiKEditor.cpp`) | WebUI `.panel-header` (`NEURONiK`) | C++ JUCE: `File` (New, Load/Save Preset, Exit) · `Edit` (Copy/Paste Patch, MIDI Ch, Voices, Zoom, Options) · `Help` (Random, MIDI Specs, About) | WebUI header: `SOUND ON` (WASM), contador voces, `ThemeSwitcher` Dark/Light, status | **No existe nav-bar WebUI** (`FitStage 1440x946`) | **Pendiente implementar** `SynthNavBar` |
| **ABDOmegaUnified** | **Custom** HTML (`host/ui`) y React (`web/`) | Custom | `host/ui`: `FILE`, `EDIT`, `MATRIX`, `HELP` / `web/`: `File`, `Edit`, `View`, `Window`, `Help` (IDE React) | `host/ui`: link LED, cable tension, schematic, versión | **No colapsable** | Ecosistema propio fuera de `ABDShared` |
| **ABDNeuModMakr** *(Tool Ref.)* | `SynthNavBar` (`Navbar.ts`) | Izq. | `File` (`Save... >`, `Universal Smart Import`, `Import Specific Formats >`, Configure NeuronDB, Export) · `Edit` · `Model` (`Tools >`, `Working Mode >`, `Export/Save Mode >`) · `View` (Drawers, `Theme >`, `Color Mode >`, `Language >`) · `Help` | Center: Target Model, Coverage, AI status. Right: Undo, Redo, Spectral, Bank, Batch, Copilot, Popover Look&Feel, Settings | **100% nativo** | **Referencia de submenús de 2 niveles** |

### 2.2 Regla Normativa Nueva para Menús Multi-Formato (`File / Archivo`)

Incorporada ya en [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md):
1. **Agrupación en 2 niveles:** siempre que exista más de una opción o formato para **Abrir**, **Importar**, **Guardar** o **Exportar** (p. ej. `.abdpatch` vs `.syx` vs `.mid` vs `.wav` vs `.axp`/`.pd`, o preset individual vs banco completo), las variantes se agrupan en un **submenú de 2 niveles** (`Archivo -> Importar > ...`, `Archivo -> Exportar > ...`) usando la propiedad `submenu` / cascada de `SynthNavBar` (referencia: `ABDNeuModMakr`), evitando listas planas extensas en primer nivel como las actuales de `ABDModular` (14 ítems) o `ABDCZ101` (11 ítems).
2. **Preferencia por importador inteligente unificado:** para operaciones de **entrada** (`Abrir...` / `Importar...`), siempre que sea viable debe ofrecerse un **único importador inteligente** capaz de detectar formato y ruta por extensión y cabecera mágica (en coordinación con [`FileDropRouter`](../../Utils/FileDropRouter.js)), reservando el segundo nivel para elecciones semánticas ambiguas o salidas/exportaciones múltiples.

---

## 3. Matriz UX Transversal y Utilidades por Sintetizador

### 3.1 Núcleo UX (LCD, Cajón Lateral, Teclado, Temas, i18n, Undo/Redo, Settings, Avisos)

| Sintetizador | LCD / Preset Strip | Cajón Lateral Deslizante (Básico + Expandido) | Teclado MIDI Inferior | Temas (`THEME_FAMILIES`) + L/D | i18n ES/EN | Undo / Redo | Audio/MIDI Settings | Notificaciones |
|---|---|---|---|---|---|---|---|---|
| **ABDMikroVius** | Shared `createLcdPanel` 2x20 + 10 botones (`topLcdBar`) + `UniversalLcd` | **Sí (Shared `createDrawer` der.)**: monta `primary + expanded + shared` + `when` | Shared, fijo abajo, **colapsable**, Pitch/Mod | **11/11 familias** + toggle L/D | **Shared Tier-2** ES/EN | **Shared `HistoryManager`** + A/B | **Shared `GlobalSettingsModal`** | **Shared `NoticeService`** |
| **ABDMCX0X** | Custom 2 líneas + `McxSceneBar` + Scope | No (`createModalDialog` tabs para Tono/Motor; Drawer inferior Song; BankDrawer) | Shared, fijo abajo, **colapsable**, Pitch/Mod + TR | 8/11 familias + toggle L/D | Local ES/EN | Local `McxHistoryManager` + A/B | Local `McxSettingsModal` | Solo LCD `#lcd-line2` |
| **ABDModular** | No (pill flotante bajo NavBar) | No para síntesis (rack 3U inline; solo audit Monaco) | Shared, fijo abajo, **colapsable** (cerrado por defecto), Pitch/Mod + TR | Solo `ms2000` L/D (+7 skins de rack) | Local ES/EN | Local `historyManager` + A/B | Local `abdmSettingsModal` | Local toast (3 cola) + pill |
| **ABDAxionikVS** | Shared 3x `LcdScreen` + `LcdPanel` + 7 SVG ADSR | **Sí (Custom der. `50vw`)**: 10 drawers para expandidos/utilidades | Shared, fijo abajo, **colapsable**, Pitch/Mod + AT | 5/11 familias (sin toggle L/D directo) | Local ES/EN | **No** | Parcial en `SettingsDrawer` (sin audio out) | Local `.hud-toast` |
| **ABDEep** | Shared `UniversalLcd` OLED + 12 LEDs + matriz 4x3 | **Sí (Custom izq. `310px`)**: `UnitKit v2` canvas + expandidos | Shared, fijo abajo, **NO colapsable**, Pitch/Mod | **10/11 familias** + toggle L/D | **No** (EN fijo) | Local (50 pasos) | Local `<settings-modal>` 8 tabs | `DisplayStateBus` LCD + `alert` |
| **ABDMS2000** | Custom 16x2 + popover 128 presets | **Sí (Custom der. `580px` `SlideDrawer`)**: cards resumen, todos los controles en drawer | Shared, fijo abajo, **colapsable**, Pitch/Mod | Solo 3 skins locales (MS2000/mK/Adv) | **No** (EN fijo) | Local (`paramStore`) | Local `#midi-config-modal` | LCD `flashNotice` |
| **ABDCZ101** | Custom 2-lin + barra SysEx gráfica 1x8 | **Sí (Custom der. `680px` `#block-drawer`)**: cards botón-only, 17 secciones en drawer | Shared, fijo abajo, **NO colapsable**, Pitch/Mod | 6 temas locales (sin L/D) | **No** (EN fijo) | Local (32 pasos) | Local en drawer `sys` (`setSinkId`) + LCD | LCD `flashLcd` |
| **ABDJUNiO601** | Custom 7-seg + LCD + log SysEx | No (popover LFO + carrusel sidebar + settings 4 tabs) | **Local**, fijo abajo, **NO colapsable**, Bender stick | 10 skins locales (usa tokens `juno.css` pero sin familias globales) | **No** (EN fijo) | C++ Undo/Redo | Local `#modal-globalSettings` (sin audio dev) | Local `#notification-toast` + LCD |
| **ABDMCS48SE** | Shared `UniversalLcd` + sub-toolbar custom | **Sí (Shared `createDrawer` der.)**, pero **solo Firmware/ROMs** | Shared, fijo abajo, **colapsable**, **sin ruedas** | 9/11 familias + selector L/D | Local ES/EN | Local sobre `paramStore` | **No** | Inline `#fault` |
| **ABDNeural** | Shared `createLcdPanel` 16x2 + D-pad | **Sí (6x Shared `createDrawer` der.)**: sin duplicar frontales | Shared, fijo abajo, **colapsable**, Pitch/Mod | Solo `ThemeSwitcher` Dark/Light (sin persistir) | **No** (mix ES/EN) | **No** | **No** en WebUI (solo menú C++) | Inline en ranuras + status |
| **ABDOmegaUnified** | No | No (modales en `host/ui`, docks en Next.js IDE) | No en `host/ui` / Local básico en `web/` | Temas propios locales | No (`host/ui`) / Sí (`web/`) | Sí | Local `#preferences-modal` | Local toast + consola |

### 3.2 Utilidades Opcionales por Sintetizador (`S` = Shared, `L` = Local, `H` = Híbrido, `-` = Ausente)

| Sintetizador | Arp | Seq | 16 Pads | Chord | Mod Matrix | XY / PerfDeck | Scope / VU | FX Rack | Bank / SysEx Manager | LiveSysEx Inspector | MIDI Learn | Recorder / Export | Drag & Drop |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **ABDMikroVius** | **S** (`GrooveArp`) | - | - | - | **S** (`ModMatrix v2`) | - | **S** (`CompactStereoVu`) | En panel (`UnitKit`) | **S** (`EnginePresetBrowser`) | - | - | - | **S** (`FileDropRouter` `.syx`) |
| **ABDMCX0X** | **S** (`GrooveArp`) | **S** (`PianoRoll` + `StepButtonStrip` + `GrooveShuffle`) + **L** Song | **S** (`MpcPadModal` + Strip) | **S** (`ChordModal`) | Por motor | **S** (`PerformanceDeck`) | **L** Scope + **S** `DiagnosticProbe` + `CompactStereoVu` | **S** (`MultiBusFxRack` + Rack) | **S** (`bankShell`) + `abdbank` | **S** | **S** (`midiLearn`) | **L** Export MID/WAV | **L** (`.abdbank`/drag DAW) |
| **ABDModular** | **S** (`GrooveArp`) | **S** (`PianoRoll` + `CompactTransportBar`) | **S** (`MpcPadModal`) | **S** (`ChordModal`) | **L** Patchbay Matrix | **S** (`PerformanceDeck`) + **L** XY | **L** Scope/FFT en módulos | Módulos en rack | **L** (`bankManagerModal`) | - | **L** (`midiLearnStore`) | **S** (`RecordWavModal`/`LiveRecordingSession`) + **L** Bounce | **L** (`.abdmod`/`.json`/`.pch`) |
| **ABDAxionikVS** | - | - | - | - | **L** (`MatrixDrawer`) | **S** (`PerformanceDeck` + `TrajectoryStick2D`) | - | **L** (`EffectsDrawer`) | **H** (`bankShell`) | **S** | **S** (`midiLearn`) | Grabador 2D stick | **L** (modelos/zip/carpetas) |
| **ABDEep** | **S** (`GrooveArp`) | **S** (`ControlSequencer`) | - | **S** (`ChordModal`) | **S** (`ModMatrix v2`) | - | **S** (`ABDScope`) + **L** mini | **H** (`FxFaceplateModal` + local) | **S** (`openUniversalBankManager`) | **S** | **L** | - | **L** (`.syx` en browser) |
| **ABDMS2000** | **L** drawer | **L** Mod Seq 3x16 | **L** 16 pads fijos | - | **L** drawer | - | **H** (copia sincronizada `ABDScope`) | **L** drawers FX/EQ | **S** (`@abdsynths/bank-manager-ui`) | **S** | - | - | **L** (DWGS wavetables) |
| **ABDCZ101** | **L** drawer | - | - | - | **L** (`Mod` Modern) | - | **L** canvas 200x60 | **L** drawers FX | **L** `bankManager` | **S** | **L** (clic derecho) | - | **L** (`.syx`/`.json` global) |
| **ABDJUNiO601** | **L** sidebar | - | - | - | - | - | - | Chorus **L** + **S** `RE-201` (`FxFaceplates`) | **L** `MODAL_BROWSER` | Log texto local | - | **L** WAV en Diagnostics | - |
| **ABDMCS48SE** | - | **S** (`StepMatrix` 8p) | - | - | - | - | **S** (`MiniWaveScope` + `VuMeter`) | - | Import/Export `.syx` | - | - | - | **L** (`.syx`/`.hex`/`.bin`/`.rom`) |
| **ABDNeural** | - | - | - | - | **L** 4 rutas + anillos | **S** (`XYPad` + anillos Z) | **L** espectral 64p | **L** + `fx.css` | Carga local `.neuronikmodel` | - | En LCD (`MIDI CONTROL`) | - | - |
| **ABDOmegaUnified** | - | Sim test en `web/` | - | - | **L** Patchbay + cables | - | **L** por módulo | **L** strip inferior | **L** modal presets | - | - | - | **L** en `web/` IDE |

---

## 4. Auditoría de Utilidades en `ABDShared`: qué NO usa ningún Sintetizador

### 4.1 Inventario de componentes y utilidades con `0` sintetizadores consumidores

| Categoría | Módulo / Utilidad (`ABDShared/...`) | Qué hace | Situación real observada |
|---|---|---|---|
| **Solo herramientas (0 sintes)** | `Components/CopilotShell/` (`CopilotShell`, `UnifiedAiSettingsPanel`, `copilotMarkdown`, `uiSpotlight`, `AiProviderSettingsPanel`) | Copiloto IA + panel de proveedores LLM | Usado solo por `ABDAudioLab` y `ABDNeuModMakr` (`AiProviderSettingsPanel` solo test). |
| **Solo herramientas (0 sintes)** | `Components/spectrumPlotter.js` | Analizador espectral logarítmico | Usado solo por `ABDNeuModMakr`. |
| **Solo herramientas (0 sintes)** | `Components/studioTopology.js` | Topología física de estudio interactiva | Usado solo por `ABDAudioLab`. |
| **Solo herramienta / interno** | `Components/vuMeter.js`, `Components/Scope/miniWaveScope.js` | Vúmetro vertical y mini osciloscopio 128 muestras | Sin imports directos de sintes: consumidos por `ABDAudioLab` (`VuMeter`) e **internamente** por `SynthEngines/Mcs48/mcs48VoiceView.js`. |
| **Promovidos P4 / solo test (0 sintes)** | `Components/bank/savePresetModal.js`, `Components/BankManager/bankManagerModal.js` (Zero-Iframe), `Components/WavetableBrowser/`, `Components/CalibrationLab/`, `Components/MidiFaceplates/`, `Components/Controls/{ModulationRings,HoldRepeat,msegEditor,msegCurve}.js`, `Components/PatchCables/{rackZoom,rackMinimap,rackSelection}.js`, `Components/UnitKit/signalProbeTooltip.js` | Guardar presets, BankManager sin iframe, buscador wavetables, calibración, faceplates MIDI FX, anillos modulación, auto-repeat, MSEG, utilidades rack 3U, tooltip metrología | Probados en tests Vitest de `ABDShared`, pero **ningún sintetizador ha migrado aún sus copias locales** (`ABDCZ101` mantiene `holdRepeat.js`; `ABDModular` mantiene `msegEditor.mjs`/`msegCurve.mjs`; `ABDNeural` mantiene `modulationRings.js`; `ABDEep`/`ABDMCX0X` mantienen iframe/paquete anterior de BankManager). |
| **Solo demo (0 sintes en prod.)** | `Components/Envelopes/EnvelopePad.js` (+ `EnvelopeGestures`), `Components/Controls/{SilverFilmstripKnob,PeakLED}.js` | Pad ADSR interactivo, knob RE-201, PeakLED RE-201 | Solo usados en `ABDShared/demo/` (`ABDNeural` solo importa la geometría pura `EnvelopeCurve`). |
| **Huérfanos totales (0 sintes, 0 tools, 0 tests)** | `Components/hardwareRoutingDiagram.js`, `Components/Theme/FxTheme.js` *(archivado 2026-12-09)*, `Components/PatchCables/{UnitRackShell,PortSocket}.js`, `Utils/{enhanceRangeInputs,cruceAira}.js` *(archivados 2026-12-09)*, `Utils/quarantine.js` | Diagrama HW SVG, índice temas FX, carcasas/sockets rack, auto-skin range, helpers | Sin imports directos en sintes JS (`UnitRackShell`/`PortSocket` se conservan para recuperar en `ABDModular`). *(Nota: `AudioMidiSettingsModal.js` sí es embebido en C++ por `PluginWrapper/embed_resources.py` y `ChocWebViewHost.cpp` para `openAudioMidiSettings()` en standalone nativo).* |

### 4.2 Situación crítica de `ABDShared/Utils/` (adopción 0 por múltiples sintes)

**Ninguna utilidad de `ABDShared/Utils/` tiene hoy 2 o más sintetizadores consumidores directos:**
- Solo **`ABDMikroVius`** consume `FileDropRouter.js`, `HistoryManager.js`, `WebViewBridgeClient.js`, `BaseWasmAudioBridge.js` y `WebMidiService.js`.
- Solo **`ABDModular`** consume `LiveRecordingSession.js` (que usa internamente `LiveRecorder.js` + `WavCodec.js`, aunque `ABDModular` conserva además una copia local `wavCodec.mjs`).
- **`Utils/` promovidos con 0 sintes consumidores (solo tests + copias locales vivas):**
  - `Utils/ParamStore.js` (copias locales en `ABDMCS48SE`, `ABDMS2000`, `ABDBankManager`).
  - `Utils/PatchFlow.js` y `Utils/Shortcuts.js` (copias locales en `ABDCZ101`).
  - `Utils/HardwareSync/*` (copias locales en `ABDEep`).
  - `Utils/Midi/webMidiDiscovery.js` y `Utils/MidiExporter.js` (copias locales en `ABDMCX0X`).
  - `Utils/PatchNameDictionaries.js` (copia local en `ABDEep`).
  - `Utils/Wasm/BaseWasmWorkletProcessor.js` (0 sintes conectados).

---

## 5. Auditoría de Contratos (`ABDShared/Contracts`), `ABDAudioLab` y `ABDBankManager`

### 5.1 Qué consume cada subsistema

| Subsistema | Archivo(s) de Contrato Leído(s) | Campos Clave Necesarios | Lo que Ignora |
|---|---|---|---|
| **`ABDAudioLab`** (C++ Profiling + Discovery) | **Únicamente** `hardware_profile.schema.json` (`<modelo>.json`) *(más local `profiles/targets/*.target.json`)* | `id`, `displayName`, `status` (`"quarantined"`), `deviceType`, `midiIdentification`, `routingGuide`/`wiringGuide`, `lifecycle`, `functions[]` (`id`, `name`, `blockType`, `suggestedStimulus`, `captureMode`, `measurementRecipe`, `controls[]`) | Ignora por completo `*_parameter_spec.json`, `lut_tables.json`, `*_modulation_matrix.json`, `bankManagement`, `isSoftsynth`, y `controls[].semanticRole`. |
| **`MidiTranslationEngine` / Codegen Sintes / `PerformanceDeck`** | `*_parameter_spec.json` + `lut_tables.json` + `hardwareIdentityCatalog.js` | `id`, `group`, `scope`, `semanticRole`, `type`, `min`/`max`/`default`, `domainMin`/`domainMax`, `curve`, `lutId`, `wire`, `cc`/`nrpnMsb`/`nrpnLsb`/`sysex`, `performanceDeck` | N/A |
| **`ModMatrix v2`** | `*_modulation_matrix.json` | Rutas, fuentes, destinos, polaridad | N/A |
| **`ABDBankManager`** | `bankManagement` de `<modelo>.json` + `Models/*.ts` + `jsonContractHydrator.ts` | `bankCapacity`, `banksCount`, `programsPerBank`, `patchDataSize`, `patchNameMaxLength`, `compatibleModels`, `sysexProtocol`, `functions[].controls[]` | `measurementRecipe` / `routingGuide` |

### 5.2 Cobertura y brechas por sintetizador

| Sintetizador | `<modelo>.json` (`hardware_profile`) | `*_parameter_spec.json` | `hardwareIdentityCatalog` | Compatible `ABDAudioLab` | Compatible `ABDBankManager` |
|---|---|---|---|---|---|
| **ABDMikroVius** | `access_virus_bc.json` (**reparado `blockType`**) | Sí (`55` params, usado en runtime JS) | Sí (`access_virus_bc`) | **Parcial** (faltan `routingGuide`/`lifecycle`/`recipe`; no en copia local AudioLab) | **Falta registrar** en `jsonContractHydrator.ts` y `allModelContracts` |
| **ABDMCX0X** | `abd_mcx0x.json` (`0 fn`, `MOCK_DSP`) + familia espejo | Sí (`26` + motores embebidos) | Sí (**añadidos** `minimoog`, `tr808`, `tr909`, `tr_digital`) | No (`MOCK_DSP` con 0 `functions`) + parcial espejos | **Oculto en WebUI** (`allJsonHydratedContracts` fuera de `allModelContracts`) |
| **ABDModular** | Solo AIRA (`torcido/bitrazer/demora/scooper`) + `behringer_modular_140` (`aira_submodules` en cuarentena) | No para el rack | **Añadido** `behringer_modular_140` | Sí para 4 AIRA + Behr. 140 | Sí para 4 AIRA; No para rack |
| **ABDEep** | `behringer_deepmind12/6/12d.json` | Sí (`232` params) | Sí | **Roto CC** (C++ ignora `ccNumber`) + copia stale en AudioLab | Sí |
| **ABDMS2000** | `korg_ms2000.json` + `microkorg`/`abd_sm002` (`0 fn`) | Sí (`342` params) | Sí | **Roto CC** en `ms2000` (`ccNumber`) + copia stale | Sí (referencia completa) |
| **ABDCZ101** | `casio_cz101.json` + `cz1000/5000/1` (`0 fn`) | Sí (`116` params) | Sí | **Roto CC** en `cz101` (`ccNumber`) + falta `lifecycle`/`recipe` | Sí |
| **ABDJUNiO601** | `roland_juno106.json` + `juno60/6/hs60` (`0 fn`) | Sí (`14` params vs 23 hardcodeados en script) | Sí | **Parcial** (`HardwareManager.cpp` enruta `AUTOMATED_SYSEX` a AIRA) | Sí standalone; plugin no lo integra |
| **ABDAxionikVS** | **Falta** `hartmann_neuron.json` | Sí (`445` params desde CSV) | **Falta** | **No** (falta `hardware_profile`) | **No** (falta `bankManagement`) |
| **ABDMCS48SE** | **Falta** `abd_mcs48.json` | Sí (`12` params) | **Falta** | **No** | **No** |
| **ABDNeural** | **Falta** (`s950_*` son auxiliares) | Solo `akai_s950` / `sampler_voice`, no `neuronik` | **Falta** | **No** | **No** (deshabilitado en CMake) |
| **ABDOmegaUnified** | **No** (manifiestos `.acemm` propios) | **No** | **No** | **No** | **No** |
| **ABDPro008** | **Falta en `ABDShared/Contracts`** (solo `.target.json` en AudioLab) | **Falta** `behringer_pro800_parameter_spec.json` | **Falta** | Sí vía `.target.json` local | Sí (`behringer-pro800.ts`) |

### 5.3 Brechas de contratos y repositorios hermanos

- **Cerradas en este ciclo dentro de `ABDShared`:**
  1. `access_virus_bc.json`: corregidos `blockType: "Oscillator"` -> `"WaveShaper"` y `"MultiFx"` -> `"TimeDynamic"` para cumplir `hardware_profile.schema.json`.
  2. `hardwareIdentityCatalog.js`: registrados los 5 perfiles ya presentes en `ABDShared/Contracts` (`behringer_modular_140`, `moog_minimoog`, `roland_tr808`, `roland_tr909`, `roland_tr_digital`).
- **Backlog pendiente fuera de `ABDShared`:**
  1. **`ABDAudioLab` (`HardwareContractRegistry.cpp:335`, `SharedHardwareContractAdapter.cpp:166`)**: añadir lectura de fallback `"ccNumber"` además de `"cc"` y `"midiCC"` (desbloquea 7 contratos: DeepMind 12/6, MS2000, Prophecy, CZ-101, JT-4000, Pro-VS Mini).
  2. **`ABDAudioLab` (`AudioLabWebComponent.cpp:4100-4101, 1493`)**: invertir precedencia para priorizar `ABDShared/Contracts` sobre `ABDAudioLab/contracts/hardware` o eliminar la copia stale local (hoy oculta 15+ modelos nuevos y pisa 8 contratos).
  3. **`ABDAudioLab` (`HardwareManager.cpp:144`)**: no enrutar todo `AUTOMATED_SYSEX` distinto de Casio a `AiraSysExController` (rompe Juno-106 / Virus / DX7).
  4. **`ABDBankManager` (`modelRegistry.js` + `jsonContractHydrator.ts`)**: incluir `allJsonHydratedContracts` en el catálogo visible de `ABDBankManager` WebUI y añadir `access_virus_bc`.
  5. **Altas pendientes de `hardware_profile`:** `hartmann_neuron.json`, `abd_mcs48.json`, `behringer_pro800.json` (+ `_parameter_spec.json`), `neuronik` y ampliación de `access_virus_bc.json` con `routingGuide`/`lifecycle`.

---

## 6. Propuesta de Mínimo Común Denominador (MCD) UI/UX — Checklist Base por Sintetizador

Plantilla de decisión para revisar **sintetizador por sintetizador** antes de migrar o cerrar cada producto:

### 6.1 Nivel 1 — Obligatorio Universal (Mínimo Común Denominador)

1. **`SynthNavBar` responsive compartido (`@abdsynths/shared/components`):**
   - Colapso automático a menú compacto `< 860px` + `data-nav-priority` en `rightSlot` (sin duplicar lógica local).
   - **Regla de 2 niveles multi-formato:** agrupar en submenú las acciones `Abrir`/`Importar`/`Guardar`/`Exportar` con más de un formato o modalidad, **prefiriendo un importador inteligente unificado** para entrada.
   - Conexión estándar de `Help > About...` (`AboutDialog`) y `Check for Updates...`.
2. **Zona LCD / Strip de Preset bajo la NavBar:** `createLcdPanel` / `mountUniversalLcd` + acciones esenciales de navegación/patch (`<`, `>`, `INIT`, `PANIC` y, según aplique, `RND`/`CMP`/`SAVE`).
3. **Controles Básicos + Avanzados (`UnitKit v2` + `createBlockDrawer`):**
   - Vista principal limpia con los controles esenciales del módulo y botón de expansión.
   - En standalone con parámetros ocultos: **cajón lateral deslizante compartido (`createBlockDrawer` sobre `createDrawer`)** mostrando **tanto los controles principales como los avanzados/compartidos** sincronizados en tiempo real con el DSP.
4. **Teclado MIDI inferior colapsable (`@abdsynths/midi-keyb`):** siempre anclado abajo, con botón de colapso, octavas y ruedas Pitch/Mod cuando el sinte las soporte (layout vertical responsive; `FitStage` reservado solo a réplicas hardware 1:1).
5. **Temas y Polaridad (`ThemeManager` + `THEME_FAMILIES`):** selector de todas las familias de `ABDShared` + conmutador Claro/Oscuro sincronizado.
6. **Internacionalización (`@abdsynths/i18n` Tier-2):** selector `ES / EN` en vivo en `View` / HUD / Settings preservando acrónimos técnicos sin traducir.
7. **Undo / Redo + Compare A/B (`Utils/HistoryManager.js`):** en menú `Edit`, atajos `Ctrl+Z`/`Ctrl+Y` y opcionalmente HUD.
8. **Ajustes Audio / MIDI unificados (`GlobalSettingsModal` sobre `WebFrame v2`):** directorio único `<SuiteWorkspaceRoot>` en disco (sin fallback silencioso a IndexedDB), idioma, apariencia, familia de tema, **dispositivo de salida de audio, frecuencia de muestreo, tamaño de buffer**, modo DAW y entradas/salidas MIDI (absorbiendo al antiguo `AudioMidiSettingsModal`).
9. **Avisos y Carga de Archivos:** `NoticeService` (`aria-live`) + `FileDropRouter` si admite `.syx`/patches por arrastre.
10. **Contratos completos:** `<modelo>.json` (`hardware_profile`), `<modelo>_parameter_spec.json` (`parameterSpecCatalog`) y registro en `hardwareIdentityCatalog.js`.

### 6.2 Nivel 2 — Utilidades Opcionales (Decidir y preguntar caso a caso)

- [ ] **Arpegiador** (`GrooveArpeggiatorModal`)
- [ ] **Secuenciador por pasos / Piano Roll / Control Seq** (`PianoRollModal`, `ControlSequencerModal`, `StepMatrix`)
- [ ] **16 Pads** (`MpcPadMatrix` / `MpcPadModal` / `StepButtonStrip`)
- [ ] **Chord Engine** (`ChordModal`)
- [ ] **Mod Matrix** (`ModMatrix v2`)
- [ ] **XY Pad / Performance Deck** (`XYPad`, `TrajectoryStick2D`, `PerformanceDeck`)
- [ ] **Osciloscopio / Espectro / VU** (`@abdsynths/scope`, `MiniWaveScope`, `CompactStereoVu`, `DiagnosticProbe`)
- [ ] **FX Rack Multi-Bus o Faceplates** (`MultiBusFxRackModal`, `FxFaceplateModal`)
- [ ] **Bank & SysEx Manager** (`EnginePresetBrowser`, `BankManagerModal`, `SavePresetModal`)
- [ ] **Live SysEx Inspector** (`LiveSysExInspector`)
- [ ] **MIDI Learn** (`Components/MidiLearn`)
- [ ] **Grabación / Exportación Audio y MIDI** (`RecordWavModal` + `LiveRecordingSession`, `MidiExporter`)
- [ ] **Control de Hardware Externo** (`WebMidiService` + `WebMidiDiscovery` + `Utils/HardwareSync/` + `HardwareMidiDetect` C++ sin JUCE, selector `INT / EXT / A+B` y botón de inicialización/Modo Módulo cuando emula hardware MIDI físico)
- [ ] **Backup / Restauración CAS de Workspace** (`workspaceBackupModal` + `onOpenBackup` en menú `File`, `ADR-011`)

### 6.3 Brechas Cerradas en `ABDShared` en este Ciclo (`2026-12-09`)

1. **`Drawer` (`Components/Drawer/` + `drawer.css`) + `createBlockDrawer` (`Components/UnitKit/unitBlockDrawer.js`):** alineado `z-index` con `WebFrame v2` (`70`/`80`), soporte `side: 'right' | 'left'`, cierre `Escape` LIFO coordinado vía `registerFloatingDialog`, componente genérico `createBlockDrawer` (`primary + expanded + shared`) y adopción directa en `ABDMikroVius/WebUI/src/ui/blockDrawer.js`.
2. **`GlobalSettingsModal` (`Components/AudioMidiSettings/`):** modularizado en `< 200` líneas (`GlobalSettingsModal.js` + `globalSettingsViews.js`) incorporando selectores de **Audio Output Device, Sample Rate y Buffer Size** (soporte standalone y modo DAW deshabilitado), conectado en `ABDMikroVius/WebUI/src/ui/settingsWiring.js`.
3. **`LiveSysExInspector` (`Components/LiveSysExInspector/`):** fragmentado desde 1.330 líneas a módulos `< 200` líneas e integrado con `registerFloatingDialog` / `bringToFront` de `WebFrame/dialogDragCore.js` manteniendo 100% de compatibilidad de API y DOM.
4. **Contratos (`access_virus_bc.json` + `hardwareIdentityCatalog.js`):** esquema `blockType` corregido y 5 perfiles existentes añadidos al catálogo de identidad.
