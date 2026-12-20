# Estudio Transversal UX, Nav-Bar, Utilidades Compartidas y Contratos de la Suite

> **Tipo:** Seguimiento y auditoría de suite  
> **Alcance:** Todos los sintetizadores activos, WIP, herramientas, módulos compartidos (`ABDShared/Components/`, `Utils/`, `Contracts/`) e integración con `ABDAudioLab`  
> **Estado:** Vigente (`2026-12-19`) — **Auditoría completa de nav-bars de toda la suite** (14 repos + 2 proyectos nuevos sin navbar) y propuesta de patrón canónico unificado `SynthNavBar`  
> **Restricción de esta fase:** Solo lectura en código de sintes; sin modificar `ABDShared/Components` ni código fuente de instrumentos.

---

## 1. Resumen Ejecutivo y Alcance (`2026-12-19`)

Se han auditado los **14 repositorios** de la suite `ABDSynths` además de los prototipos WIP y carpetas auxiliares:

- **11 sintetizadores con WebUI:** `ABDMikroVius`, `ABDMCX0X`, `ABDModular`, `ABDAxionikVS`, `ABDEep`, `ABDMS2000`, `ABDCZ101`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDNeural` (C++ JUCE), `ABDOmegaUnified` (`host/ui` + IDE `web/`).
- **3 sintetizadores nuevos con WebUI + SynthNavBar:** `ABDEMLTR-I`, `ABDRMC303`, `ABDPro008`.
- **3 herramientas de suite:** `ABDNeuModMakr` (PWA Vite/TS, referencia de submenús de 2 niveles), `ABDAudioLab` (WebUI + C++ Profiling), `ABDBankManager` (standalone/embed WebUI).
- **2 proyectos sin navbar de sintes:** `ABDfxbloader` (cargador de bancos .fxb, sin barra de menú de instrumento), `ABDJuno6ROMRE` (sin WebUI navbar detectado).
- **Carpeta auxiliar:** `D:\desarrollos\ABDSynths\WebUI` (únicamente `src/theme.generated.css` + `tmp/`).

### 1.1 Estado de adopción de `SynthNavBar` (componente canónico de `ABDShared`)

| Categoría | Proyectos | Cuántos |
|---|---|---|
| **100% nativo `createSynthNavBar`** (referencia) | `ABDMikroVius`, `ABDNeuModMakr` | 2 |
| **Usa `createSynthNavBar` con responsive parcial / custom** | `ABDMCX0X`, `ABDModular`, `ABDAxionikVS`, `ABDEep`, `ABDMCS48SE`, `ABDJUNiO601`, `ABDEMLTR-I`, `ABDRMC303`, `ABDPro008`, `ABDCZ101`, `ABDNeural`, `ABDMS2000` | 12 |
| **Deprecado / fuera de alcance** | `ABDOmegaUnified` (`host/ui/index.html`) | 1 |
| **Sin navbar de sintetizador** | `ABDfxbloader`, `ABDJuno6ROMRE` | 2 |

---

## 2. Mapa de Nav-Bar por Sintetizador (Menús, HUD y Colapso Responsive)

La referencia normativa es [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md) (`@abdsynths/shared` `createSynthNavBar`, colapso automático de menús a `< 860px` y overflow `...` de `rightSlot` mediante `ResizeObserver` respetando `data-nav-priority` / `data-nav-pin`).

### 2.1 Comparativa de implementación y responsividad de Nav-Bar

| Proyecto | Implementación Nav-Bar | Brand | Árbol de Menús Raíz | Right HUD / Center Slot | Colapso Responsive | Veredicto |
|---|---|---|---|---|---|---|
| **ABDMikroVius** | `StandaloneSynthShell` -> `SynthNavBar` | Izq. (`ABDMikroVius / ACCESS VIRUS B/C VA`) | `File` (Init Preset, Bank Browser, Unified Bank Manager, Import `.syx`, Init Bank) · `Edit` (Undo, Redo, Synth tab, Mod Matrix, FX Rack, Randomize, Compare A/B, MIDI Learn, Audio/MIDI Settings, Panic) · `View` (`Color Theme >` 11 familias + L/D, `Language >` ES/EN, Show/Hide Keyboard) · `Help` (`About...`) | Pill WASM, Voices `0/16`, `CompactStereoVu`, `MidiActivityLed`, Undo, Redo, MIDI/Settings, L/D, ES/EN (todos con `data-nav-priority`) | **100% nativo** (`860px` hamburguesa + overflow `...` por prioridades) | **Referencia** |
| **ABDNeuModMakr** *(Tool Ref.)* | `SynthNavBar` (`Navbar.ts`) | Izq. (logo MODELmaker) | `File` (`Save... >` 2 niveles, `Universal Smart Import`, `Import Specific Formats >`, Configure NeuronDB, Export) · `Edit` (Undo, Redo, Add/Remove/Reset Zones, Auto Repair, Validate Coverage, Settings) · `Model` (`Tools >`, `Working Mode >`, `Export/Save Mode >`, AI Pipeline, Companion) · `View` (Drawers, Spectral, Bank, Logs, `Theme >` 6 familias, `Color Mode >`, `Language >`) · `Help` (Copilot, Quick AI, Guide, Specs, Health, PWA Install, About) | Center: Target Model, Coverage, AI status. Right: Undo, Redo, Spectral, Bank, Batch, Copilot, Popover Look&Feel, Settings | **100% nativo** | **Referencia de submenús de 2 niveles** |
| **ABDMCX0X** | `SynthNavBar` (`McxNavbar.ts`) | Der. (vacío en bar; branding en Master) | `File` (New, New From Template ▸ 5, Open/Save/SaveAs `.mcxprj`, Save Part/Multi Preset ▸ 2, Export MIDI/WAV, Working Folder, Unified Bank Manager, Factory Reset) · `Edit` (Undo, Redo, Compare A/B, Capture Compare, Settings, Panic, `Visual Theme >` 8 familias + L/D, `Language >`) · `Tools` (17 modales/drawers + Export) · `Help` (Updates, About) | Center: `CompactTransportBar`. Right: Undo/Redo/Compare A-B (pin), `PERF`, `Scope`, Voices `0/64 V`, `AUDIO/48k` (pin) | **Doble/manual**: colapso manual a menú único a `1380px` + `@media 1380/1140/960` para HUD + `SynthNavBar` debajo | **Parcial** (duplica lógica de `SynthNavBar`) |
| **ABDModular** | `SynthNavBar` (`abdmNavbar.mjs`) | Der. (`ABDAXModular` + pill avisos `.brand-subtitle`) | `File` (Init, Examples ▸ 15, Open/Save Patch ▸ 2, Save/Load Preset & Selection ▸ 2, Import `.axp/.pd/.pch` ▸ 3, Banks, Export AXP/Pd/WAV ▸ 3, AXP Profile ▸ 2) · `Edit` (Undo, Redo, Compare A/B, Copy A->B, Language, Scheme Dark/Light, Settings, Randomize, Panic) · `Rack` (Add, Randomize, Notes, Cabinet Skin ▸ 3, Faceplates, Routing, Poly Voices ▸ 7, Cables/Tension/Signals/Minimap/CPU, Diag 440Hz, Audit si no nativo) · `Help` (Shortcuts, Notice Log, About) | Center/Right: `CompactTransportBar`, `Audio ON/OFF`, `Panic`, `Zoom %`, `+ Module`, `Record WAV`, Bank Mgr, 6 accesos (`SEQ`, `ARP`, `CHORDS`, `PADS`, `DECK`, `MATRIX`) | **Doble/manual**: colapso manual a `1520px` + overflow local `.abdm-nav-more` coexistiendo con `SynthNavBar` | **Parcial** (duplica lógica + `File` plano de 14 entradas) |
| **ABDAxionikVS** | `SynthNavBar` (`axionikNavBarHost.ts` + `axionikNavBarMenus.ts`) | Izq. (SVG logo) | `File` (Configure Folder, Import Folder/ZIP, Load/Save Preset, Init Preset, Unified Bank Manager) · `Edit` (Bank Browser, NUKE, Mod Matrix, MIDI Learn, SysEx Dumps, Calibration, Effects, Undo, Redo, Compare A/B, Global Settings) · `View` (Zoom ▸, Color Theme ▸ 11 familias × L/D, `Color Mode >`, `Language >`) · `Help` (Manual, Updates, About, Panic) | Center: ninguno. Right: ninguno (todos en menús) | **Conforme**: `SynthNavBar` nativo (`860px` por defecto) | **Bueno** |
| **ABDEep** | `SynthNavBar` (`abdeep_live_navbar_bridge.js` + `abdeep_live_navbar_menus.js`) | Der. (`ABDEEP / DM12`) | `File` (New, Bank Manager, MIDI Dump, Save, Save As) · `Edit` (Copy, Paste, Undo, Redo, MIDI Learn, Settings) · `Mode` (AbyssMind Pro / DM12 WASM / DM12 HW, `Polyphony Mode >` 7) · `View` (`Theme >` 10 familias + L/D, Language, Debug Unison, Calibration Lab, Live SysEx, Oscilloscope, Shortcuts) · `Help` (Docs, Updates, About) | Mode select, `ACTIVATE WEB AUDIO`, overlay `PB/MW/AT`, MIDI LED, `RE-CONNECT HW`, L/D button | `SynthNavBar` nativo, **neutralizado** por chasis fijo `FitStage 1200x768` | **Parcial** (chasis rígido) |
| **ABDMCS48SE** | `SynthNavBar` (`main.js` + `navBarConfig.js`) | Izq. (`BDMCS48SE / MCS-48 Instrument`) | `File` (`Import >` Smart/SysEx/ROM/Hex, `Export >` SysEx, Save/Load Preset, Reset Machine, Unified Bank Manager, Panic) · `Edit` (Undo, Redo, Compare, Randomize/Reset Matrix, MIDI Learn, Firmware Manager, Reload Firmwares, Workspace Settings, Audio Settings) · `View` (Toggle Kbd, Theme 9 familias, Color Mode L/D, Toggle Theme, Language ES/EN) · `Help` (About) | Pill `#firmwareStatusPill` (`MCS-48`), MIDI btn, Theme btn, Lang btn | `SynthNavBar` nativo + `FitStage 980x680` (`onlyShrink`) | **Bueno en submenús**, chasis fijo |
| **ABDJUNiO601** | `SynthNavBar` (`junio-navbar-host.js`) | Der. (`ABD JUNiO / 601`) | `File` (Preset Browser, Unified Bank Manager, Import SysEx/CSV/JSON, Load Tape `.WAV`, Exit) · `Edit` (Undo, Redo, Copy SysEx, Randomize, Panic, MIDI TX, General Settings) · `Service` (Calibration, Voice Diagnostics, About) · `Browser` (Open Preset Browser, Unified Bank Manager) | `#wasm-audio-toggle-btn`, selector modelo (`Super Six` / `Juno-106/60/6`), `#active-model-spec` | `SynthNavBar` nativo, **sin responsive en `#synth-app`** (`1240x750` fijo) | **Parcial** (`File` plano sin submenús) |
| **ABDEMLTR-I** | `SynthNavBar` (`navBarSetup.js` + `createNavRightHud`) | — | `File` (Init Patch, Presets/Banks, Unified Bank Manager, Open `.abdbank`) · `Edit` (Undo, Redo, Emulator I Panel, Panic) · `Tools` (Piano Roll, Show/Hide Keyboard, Diagnostic Probe, Audio & MIDI Settings) · `View` (`Theme >` 11 familias + L/D, `Language >`) · `Help` (`About...`) | Piano Roll btn, Undo, Redo, VU, AUDIO pill, L/D, ES/EN | `SynthNavBar` nativo (`860px` por defecto) | **Bueno** |
| **ABDRMC303** | `SynthNavBar` (`navBarSetup.js` + `createNavRightHud`) | — | `File` (Init Patch, Bank Manager CAS, Factory Reset) · `Edit` (Undo, Redo, [Drum: Drum Kit, Kit Overview], Compare A/B, Randomize, Panic) · `Tools` (`Hardware >` Detect Hardware, MIDI Bulks ▸ 2, Device Modes ▸ 2, Arpeggiator, Chord Memory, Piano Roll, 16 Pads, Diagnostic Probe, Live SysEx, Performance Deck, Audio & MIDI Settings) · `View` (`Theme >` 11 familias + L/D, `Language >`, Toggle Keyboard) · `Help` (`About...`) | HW Scan pill, WASM pill, Voices `0/28`, VU, MIDI Route (INT/EXT/A+B), HW Mode (MOD/GBX), Undo, Redo, MIDI, L/D, ES/EN | `SynthNavBar` nativo (`860px` por defecto) | **Bueno** (ejemplo de `Herramientas > Hardware`) |
| **ABDPro008** | `SynthNavBar` (`navBarConfig.js` + `createNavRightHud`) | — | `File` (Init Patch, Unified Bank Manager, Import `.syx`, Export `.syx`) · `Edit` (Undo, Redo, Tab Synth, Randomize, Compare A/B, Panic) · `Tools` (Scope, Arpeggiator, SEQ 1, SEQ 2, Mod Matrix, FX Rack 19'', FX Topology, Chord Memory, Micro-Tuning, Toggle Keyboard, Audio & MIDI Settings) · `View` (`Color Theme >` 11 familias + L/D, `Language >`, Toggle Keyboard) · `Help` (`About...`) | AUDIO pill, Voices `0/8`, `CompactStereoVu`, `MidiActivityLed`, Undo, Redo, MIDI, L/D, ES/EN (todos con `data-nav-priority`) | `SynthNavBar` nativo (`860px` por defecto) | **Referencia** (Pro-800 completo) |
| **ABDMS2000** | `SynthNavBar` (`navbarLegacy.js` → `createSynthNavBar` + `ms2000NavBarMenus.js`) | Izq. HTML | `File` (`Import >` Smart/SysEx/ROM/Hex, `Export >` SysEx, Save/Load Preset, Reset Machine, Unified Bank Manager, Panic) · `Edit` (Undo, Redo, Compare, Voice Mode ▸ 3, Init Patch, Randomize, Copy/Paste/Swap Timbres, Firmware Updater, Workspace/Audio Settings) · `View` (Oscilloscope, Virtual Keys, SysEx Inspector, Synth Mode ▸ 3 skins, Theme Family, Color Mode L/D, Toggle Theme, Language, Zoom) · `Tools` (MIDI Setup, MIDI Channel, MIDI CC Chart, Open Manual) · `Help` (About, Check for Updates) | `BANK MGR`, `SCOPE`, `TEST MODE`, `START AUDIO`, `ThemeSwitcher` (3 modos) | `SynthNavBar` nativo (`860px` por defecto) | **Migrado** (`ms2000NavBarHost` `7/7`) |
| **ABDCZ101** | `SynthNavBar` (`navbar.js` + `navbarModel.js`) | `ABD CZ-101` | `File` (Load/Save Bank `.json`, Load/Save Patch `.json/.syx`, Export `.syx`, Store/Rename, Init Bank/Patch) · `Edit` (Undo, Redo, Bank Mgr, Randomize, Settings System, Audio Settings, MIDI Ch 1-16) · `Mode` (CZ-101/CZ-1/CZ-5000/Modern, Oversampling 1x/2x/4x) · `View` (Zoom 100/125/150, temas, Live SysEx) · `Help` (Manual, Updates, About) | **Ninguno en menu-bar** (`Oscilloscope`, `RNDM`, `ALL OFF`, MIDI LED, `START AUDIO` en cabecera inferior) | `SynthNavBar` nativo (`860px` por defecto) | **Migrado** (`navbar.test.js` 22/22, `56/56` verde) |
| **ABDNeural** | `SynthNavBar` (`neuronikNavBarHost.js` opt-in) + menú C++ JUCE (`MainComponent.cpp`) | `NEURONiK` | `File` (Import Smart/SysEx/Bank, Export, Load/Save Preset, Unified Bank Manager) · `Edit` (Undo, Redo, Compare A/B, Randomize, Settings) · `View` (`Theme Family >`, Color Mode, Language) · `Help` (`About...`) | WebUI header: `SOUND ON` (WASM), contador voces, `ThemeSwitcher` Dark/Light, status | `SynthNavBar` nativo (`860px` por defecto) | **Parcial** (host `neuronikNavBarHost.js` ya creado con `createSynthNavBar`) |
| **ABDOmegaUnified** | **Custom** HTML (`host/ui`) y React (`web/`) | Custom | `host/ui`: `FILE`, `EDIT`, `MATRIX`, `HELP` | link LED, cable tension, schematic, versión | **No colapsable** | **Deprecado** (fuera de alcance) |

### 2.2 Detalle de menús por proyecto (opciones exactas, atajos y condiciones)

#### ABDMikroVius — `WebUI/src/ui/navBarConfig.js` (L17-83)
- **File**: `Init Patch` (`Ctrl+N`), `Bank Browser` (`Ctrl+B`), `Unified Bank Manager...`, `Import .syx` (`Ctrl+O`), `Init Bank` (Factory Reset).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Synth` (`Ctrl+1`), `Mod Matrix` (`Ctrl+2`), `FX Rack` (`Ctrl+3`), `Randomize` (`Ctrl+Shift+R`), `Compare A/B` (`Ctrl+Shift+B`), `MIDI Learn` (`Ctrl+M`), `Audio/MIDI` (`Ctrl+,`), `Panic` (`Ctrl+Q`).
- **View**: `Color Theme >` (L/D + 11 familias via `THEME_FAMILIES`), `Language >` (ES/EN), `Toggle Keyboard`.
- **Help**: `About...`.
- **Right HUD** (`createNavRightHud`, L85-162): WASM pill, Voices `0/16`, `CompactStereoVu`, `MidiActivityLed`, Undo/Redo (disabled por defecto), MIDI/Settings, Theme toggle, Lang ES/EN. Todos con `data-nav-priority`.
- **i18n**: usa `t()` de `../i18n/index.js`; `nameEs`/`nameEs` duplicados (misma clave para ES/EN).
- **Estado**: 100% nativo `SynthNavBar`. **Referencia de la suite.**

#### ABDNeuModMakr — `src/ui/Navbar.ts` (L94-99) + `src/ui/navbar/menusBuilder.ts` (L5-166)
- **File**: `New Session (Reset)`, `Open Session...` (`Ctrl+O`), `Save... >` (Save Session `Ctrl+S`, Save Session As `Ctrl+Shift+S`, Save Model to AxionikDB, Save Model to AxionikDB As, Export Time Capsule `Ctrl+T`, Export Time Capsule As `.zip` `Ctrl+Shift+T`), `Universal Smart Import...` (`Ctrl+I`), `Import Specific Formats >` (Audio `.wav/.aif/.flac`, Import Audio by Name `Ctrl+N`, Import Audio Folder, Import Sampler/Disk Image `.sf2/.sfz/.iso/.akp/.exb`, Import Model Folder `<NNN>.model`, Import Model Files `.zip`), `Configure NeuronDB Library Folder...`, `Export Instrument (Choose Destination)...` (`Ctrl+Shift+X`), `Export Active Zone as Legacy AIFF...`.
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Add Zone` (`Insert`), `Remove Zone` (`Delete`), `Reset Zones`, `Auto Repair Coverage`, `Validate MIDI Coverage (0..127)`, `Settings...` (`Ctrl+,`).
- **Model**: `Model Settings...` (`Ctrl+M`), `Tools >` (Audio Recorder, Loop Editor, Auto Loop All Zones, Audio Chopper, AI Cover Generator, Musician Wizard `Ctrl+Shift+W`), `Start Process` (`Ctrl+P`), `Batch Creator` (`Ctrl+Shift+B`), `Working Mode >` (Classic/Extended), `Export/Save Mode >` (Dual/Classic/Extended), `AI Pipeline`, `Companion`.
- **View**: `Zone Metadata Editor Drawer` (`Ctrl+J`), `Spectral` (`Ctrl+E`), `Bank` (`Ctrl+B`), `Logs` (`Ctrl+L`), `Theme >` (6 familias: Neuron, Virus Snow, AudioLab, MS2000, Hartmann Advanced, CZ-101), `Color Mode >` (Light/Dark + Toggle), `Language >` (ES/EN + Toggle).
- **Help**: `Copilot AI Assistant (F1)`, `Quick AI Command (Ctrl+K)`, `Guide`, `NASAnalysis.dll & Dual-Target Specs...`, `System Configuration Health & Diagnostics...`, `Install Desktop App (PWA)...`, `About...`.
- **Right HUD**: Undo, Redo, Spectral, Bank, Batch, Copilot, Popover Look&Feel, Settings.
- **i18n**: `tApp()` con claves `navbar.*`; flags ES/EN en `iconHtml`.
- **Estado**: 100% nativo `SynthNavBar`. **Referencia de submenús de 2 niveles (SYNTH_NAVBAR.md §11).**

#### ABDMCX0X — `WebUI/src/ui/McxNavbar.ts` (L108-124) + `McxNavbarMenus.ts` (L9-98)
- **File**: `New Project` (`Ctrl+N`), `New From Template >` (Empty, Factory Demo MC-303, Basic 8-Track, Electronic/Synthwave, Live Performance 64P), `Open Project...` (`Ctrl+O`), `Save Project` (`Ctrl+S`), `Save Project As...` (`Ctrl+Shift+S`), `Save Preset >` (Save Part Preset, Save Multi Preset), `Export MIDI / WAV Audio...` (`Ctrl+E`), `Configure Working Folder...`, `Unified Bank Manager...`, `Factory Preset Reset`.
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Compare A/B` (`Ctrl+Shift+B`), `Capture Compare Baseline (A)`, `Global Settings...` (`Ctrl+,`), `All Notes Off (Panic)` (`Esc`), `Visual Theme >` (L/D + 8 familias), `Language >` (ES/EN).
- **Tools**: `Master Multi-Bus FX Rack` (`Ctrl+F`), `Master Global LFOs` (`Ctrl+L`), `Piano Roll Sequencer` (`Ctrl+P`), `Master Groove & Shuffle` (`Ctrl+G`), `Song Mode & Live Scenes` (`Ctrl+M`), `Bar-Quantized Megamix` (`Ctrl+J`), `MIDI Learn Matrix` (`Alt+L`), `Performance Deck` (`Ctrl+K`), `Part Routing & Destination` (`Ctrl+I`), `Synth Engine Editor (DSP)` (`Alt+S`), `Groove Arpeggiator (Part)` (`Ctrl+Shift+A`), `MPC Pads Matrix (4x4)` (`Ctrl+Shift+D`), `Chord Voicing & Strum` (`Ctrl+Shift+C`), `Global Session Drawer` (`Alt+G`), `Live SysEx Inspector` (`Alt+X`), `Part Settings (Tone & Synthesis)` (`Ctrl+T`), `440 Hz Signal Probe` (`Ctrl+4`), `Export MIDI / Audio WAV...` (duplicado de File).
- **Help**: `Check for Updates...`, `About ABDMCX0X...` (`F1`).
- **Right HUD**: Undo/Redo/Compare A-B (`data-nav-pin="true"`), `PERF` (prio 3), `Scope` (prio 2), Voices `0/64 V` (prio 1), `AUDIO` btn (`data-nav-pin="true"`).
- **i18n**: `labelEs`/`labelEs` duplicados; `locale` action para ES/EN.
- **Estado**: `SynthNavBar` con `compactMenuBreakpoint: 1380` (no 860). `enableGlobalShortcuts: false`. **Parcial — duplica lógica de responsive.**

#### ABDModular — `WebUI/src/ui/abdmNavbar.mjs` (L105-169) + `abdmMenus.mjs` (L3-146)
- **File**: `Init` (`Ctrl+N`), `Examples >` (15 ejemplos), `Open/Save Patch >` (Open `Ctrl+O`, Load Patch Preset, Load Selection), `Save/Save Selection >` (Save `Ctrl+S`, Save Patch Preset, Save Selection disabled si no hay selección), `Import >` (AXP, Pd, Pch), `Banks` (Bank Manager), `Export >` (AXP `Ctrl+E`, Pd, WAV), `AXP Profile >` (Stock/custom con checkmark).
- **Edit**: `Undo` (`Ctrl+Z`, disabled si no puede), `Redo` (`Ctrl+Y`, disabled), `Compare A/B` (`Ctrl+Shift+B`, checkmark slot B), `Copy A->B` (disabled si no hay B), `Language >` (ES/EN), `Scheme >` (Dark/Light), `Settings` (`Ctrl+,`), `Randomize All`, `Panic` (`Esc`).
- **Rack**: `Add Module`, `Randomize All`, `Notes` (`Ctrl+T`), `Cabinet Skin >` (Moog/Doepfer/Industrial), `Faceplates`, `Routing`, `Poly Voices >` (1/2/4/6/8/12/16 con checkmark), `Normalled` (checkmark), `Cables` (`Ctrl+H`, checkmark), `Flow` (checkmark), `Tension >` (Low/Balanced/High con checkmark), `Visibility >` (Audio/CV/Gate), `Minimap` (checkmark), `CPU Meter` (`F3`, checkmark), `Diag 440Hz` (checkmark), `Audit` (`Ctrl+Alt+M`, solo si no nativo).
- **Help**: `Shortcuts`, `Notice Log`, `About` (`F1`).
- **Right HUD**: `Audio ON/OFF` (pin), `Panic` (pin), status span (pin), `Zoom 100%` (pin), `+ Module` (prio 7), `Record WAV` (pin), Bank Mgr (pin), `SEQ` (prio 6), `ARP` (prio 5), `CHORDS` (prio 4), `PADS` (prio 3), `DECK` (prio 2), `MATRIX` (prio 1).
- **i18n**: `t()` de `abdmI18n.mjs`; `uiScheme` y `cabinetSkin` en `activeValues`.
- **Estado**: `SynthNavBar` con `compactMenuBreakpoint: 1520`. Overflow local `.abdm-nav-more`. **Parcial — duplica lógica de responsive; `File` con 14 entradas planas.**

#### ABDAxionikVS — `WebUI/src/ui/axionikNavBarHost.ts` (L52-98) + `axionikNavBarMenus.ts` (L12-99)
- **File**: `Configure Folder`, `Import Model Folder`, `Import Model ZIP`, `Load Preset` (`Ctrl+O`), `Save Preset` (`Ctrl+S`), `Init Preset` (`Ctrl+N`), `Unified Bank Manager`.
- **Edit**: `Bank Browser` (`Ctrl+B`), `NUKE Remote` (`Ctrl+K`), `Mod Matrix` (`Ctrl+M`), `MIDI Learn` (`Ctrl+L`), `Hardware SysEx` (`Ctrl+.`), `DSP Calibration` (`Ctrl+;`), `Effects Rack` (`Ctrl+F`), `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Compare A/B`, `Global Settings` (`Ctrl+,`).
- **View**: `Zoom >` (100/125/150), `Color Theme >` (11 familias × Dark/Light, 22 ítems), `Color Mode >` (Dark/Light), `Language >` (EN/ES).
- **Help**: `Manual` (`F1`), `Check for Updates...`, `About...`, `Panic`.
- **Right HUD**: ninguno (todo en menús).
- **i18n**: `t()` de `../i18n/index.js`; `locale` param; `aboutDialog` custom `AboutDialog`.
- **Estado**: `SynthNavBar` nativo, `enableGlobalShortcuts: false`. **Bueno.**

#### ABDEep — `WebUI/js/abdeep_live_navbar_bridge.js` (L132-156) + `abdeep_live_navbar_menus.js` (L87-170)
- **File**: `New Patch` (`Ctrl+N`), `Bank Manager...`, `MIDI Dump...`, `Save Patch`, `Save Patch As...`.
- **Edit**: `Copy Preset` (`Ctrl+C`), `Paste Preset` (`Ctrl+V`), `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `MIDI Learn` (`Ctrl+L`), `Settings...`.
- **Mode**: `AbyssMind Pro (Web & HW)`, `DM12 Web Standalone (WASM)`, `DM12 HW Controller`, `Polyphony Mode >` (Poly, Mono, Unison2/3/4/6/12).
- **View**: `Theme >` (L/D + 10 familias via `ABDEEP_THEME_FAMILIES`), `Language >` (ES/EN), `Debug: Unison Stacking...`, `Calibration Lab Diagnostics...`, `Live SysEx Inspector...` (`Ctrl+I`), `Oscilloscope & Spectrum...` (`Ctrl+O`), `Keyboard Shortcuts` (`?`).
- **Help**: `Documentation / User Guide` (`F1`), `Check for Updates...`, `About ABD Eep...`.
- **Right HUD**: `#app-operating-mode-select`, `#wasm-audio-toggle-btn`, `#ctrl-overlay`, `#midi-activity-led`, `#reconnect-hw-btn`, `#midi-connection-indicator`, L/D polarity btn.
- **i18n**: `tr()` fallback; `setLocale` action.
- **Estado**: `SynthNavBar` nativo pero **neutralizado por chasis fijo `FitStage 1200x768`**. `aboutDialog: false`. `enableGlobalShortcuts: false`. Usa `PROXY_CLICK_MAP` para disparar clicks en elementos legacy del DOM.

#### ABDMCS48SE — `WebUI/src/ui/navBarConfig.js` (L8-105)
- **File**: `Import >` (Smart, SysEx, ROM, Hex), `Export >` (SysEx), `Save Preset` (`Ctrl+S`), `Load Preset` (`Ctrl+O`), `Reset Machine`, `Unified Bank Manager...`, `Panic` (`Ctrl+Q`).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Compare`, `Randomize Matrix`, `Reset Matrix`, `MIDI Learn`, `Firmware Manager`, `Reload Firmwares`, `Workspace Settings`, `Audio Settings` (`Ctrl+,`).
- **View**: `Toggle Keyboard` (`Ctrl+K`), `Theme >` (9 familias), `Color Mode >` (Dark/Light), `Toggle Theme`, `Language >` (EN/ES).
- **Help**: `About`.
- **Right HUD**: `firmwareStatusPill` (`MCS-48`, prio 1), MIDI btn (prio 3), Theme btn (prio 4), Lang btn (prio 5).
- **i18n**: `t()` de i18n local; `nameEs`/`nameEs` duplicados.
- **Estado**: `SynthNavBar` nativo. `FitStage 980x680` (`onlyShrink`). **Bueno en submenús de 2 niveles.**

#### ABDJUNiO601 — `Source/UI/WebUI/junio-navbar-host.js` (L13-62)
- **File**: `Preset Browser...`, `Unified Bank Manager (Workspace)...`, `Import SysEx / Syx...`, `Import CSV...`, `Import JSON / JNO...`, `Load Tape (.WAV)...`, `Exit`.
- **Edit**: `Undo`, `Redo`, `Copy SysEx Data`, `Randomize Sound`, `Panic (All Notes Off)`, `MIDI TX`, `General Settings...`.
- **Service**: `Calibration Settings...`, `Voice Diagnostics...`, `About ABD JUNiO 601...`.
- **Browser**: `Open Preset Browser...`, `Unified Bank Manager (Workspace)...`.
- **Right HUD**: `#wasm-audio-toggle-btn`, `#model-profile-select`, `#active-model-spec`.
- **Acciones**: `menu:` prefix -> `window.juce.menuAction()` (puente C++ JUCE).
- **i18n**: sin `labelEs`; menús en inglés puro.
- **Estado**: `SynthNavBar` nativo. `aboutDialog: false`. `enableGlobalShortcuts: false`. **Sin responsive en `#synth-app` (`1240x750` fijo). `File` plano sin submenús (importes planos).**

#### ABDEMLTR-I — `WebUI/src/ui/navBarSetup.js` (L12-76)
- **File**: `Init Patch` (`Ctrl+N`), `Presets / Banks` (`Ctrl+B`), `Unified Bank Manager...`, `Open .abdbank...` (`Ctrl+O`).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Emulator I Panel` (`Ctrl+1`), `Panic (All Notes Off)` (`Ctrl+Q`).
- **Tools**: `Piano Roll...` (`Ctrl+P`), `Show / Hide Keyboard`, `Diagnostic Probe`, `Audio & MIDI Settings` (`Ctrl+,`).
- **View**: `Theme >` (L/D + 11 familias via `THEME_FAMILIES`), `Language >` (ES/EN).
- **Help**: `About ABDEMLTR-I...`.
- **Right HUD**: Piano Roll btn (prio 1), Undo/Redo (prio 2, disabled), VU, AUDIO pill (prio 4), L/D (prio 3), ES/EN (prio 3).
- **i18n**: `t()` de `../i18n/index.js`; `nameEs` presente.
- **Estado**: `SynthNavBar` nativo (`860px` por defecto). **Bueno.**

#### ABDRMC303 — `WebUI/src/ui/navBarSetup.js` (L12-89)
- **File**: `Init Patch` (`Ctrl+N`), `Bank Manager (CAS)...` (`Ctrl+B`), `Factory Reset`.
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), [si Drum: `Drum Kit` (`Ctrl+2`), `Kit Overview` (`Ctrl+3`)], `Compare A/B` (`Ctrl+Shift+B`), `Randomize Patch` (`Ctrl+Shift+R`), `Panic (All Notes Off)` (`Ctrl+Q`).
- **Tools**: `Hardware >` (`Detect Hardware MC-303`, `MIDI Bulks >` (Send/Receive `.syx` disabled si !bulkEnabled), `Device Modes >` (Sound Module Mode DT1, Groovebox Mode DT1)), `Arpeggiator (Groove)...` (`Ctrl+Shift+A`), `Chord Memory...` (`Ctrl+Shift+C`), `Piano Roll (Sequencer)...` (`Ctrl+P`), `16 Pads (MPC 4x4)...` (`Ctrl+Shift+P`), `Diagnostic Probe`, `Live SysEx Inspector`, `Performance Deck`, `Audio & MIDI Settings` (`Ctrl+,`).
- **View**: `Theme >` (L/D + 11 familias), `Language >` (ES/EN), `Toggle Keyboard`.
- **Help**: `About ABDRMC-303...`.
- **Right HUD**: HW Scan pill (prio 5), WASM pill (prio 6), Voices `0/28` (prio 1), VU (prio 4), MIDI Route INT/EXT/A+B (prio 3, `aria-pressed`), HW Mode MOD/GBX (prio 3, `aria-pressed`), Undo/Redo (prio 4/3, disabled), MIDI btn, L/D (prio 3), ES/EN (prio 2).
- **i18n**: `t()` de `../i18n/index.js`; `nameEs` presente; `hud.routeInt/Ext/Both` = INT/EXT/A+B.
- **Estado**: `SynthNavBar` nativo (`860px` por defecto). **Bueno — ejemplo canónico de `Herramientas > Hardware > [Detectar Hardware, MIDI Bulks, Device Modes]`.**

#### ABDPro008 — `WebUI/src/ui/navBarConfig.js` (L18-170)
- **File**: `Init Patch` (`Ctrl+N`), `Unified Bank Manager` (`Ctrl+B`), `Import .syx` (`Ctrl+O`), `Export .syx` (`Ctrl+E`).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Tab Synth` (`Ctrl+1`), `Randomize` (`Ctrl+Shift+R`), `Compare A/B` (`Ctrl+Shift+B`), `Panic` (`Ctrl+Q`).
- **Tools**: `Scope (Oscilloscope)...` (`Ctrl+Shift+S`), `Arpeggiator (Groove)...` (`Ctrl+Shift+A`), `Sequencer SEQ 1...` (`Ctrl+P`), `Sequencer SEQ 2...` (`Ctrl+Shift+P`), `Modulation Matrix...` (`Ctrl+M`), `Show / Hide Effects Rack (19'')` (`Ctrl+Shift+F`), `FX Topology & Routing...` (`Ctrl+Alt+F`), `Chord Memory...` (`Ctrl+Shift+C`), `Micro-Tuning...` (`Ctrl+Shift+T`), `Toggle Keyboard`, `Audio & MIDI Settings` (`Ctrl+,`).
- **View**: `Color Theme >` (L/D + 11 familias via `THEME_FAMILIES`), `Language >` (ES/EN), `Toggle Keyboard`.
- **Help**: `About...`.
- **Right HUD** (`createNavRightHud`, L95-170): AUDIO pill (prio 6), Voices `0/8` (prio 1), `CompactStereoVu` (prio 4), `MidiActivityLed` (prio 4), Undo (prio 4, disabled), Redo (prio 3, disabled), MIDI/Settings (prio 5), Theme toggle (prio 3), Lang ES/EN (prio 2).
- **Estado**: `SynthNavBar` nativo (`860px` por defecto). **Referencia** de integración completa con herramientas de síntesis y rack FX.

#### ABDMS2000 — `SynthNavBar` (`WebUI/src/app/navbarLegacy.js` + `WebUI/src/ui/ms2000NavBarMenus.js`)
- **Montaje**: `boot.js` llama `setupNavbarMenus(ctx)` en `navbarLegacy.js`, que vacía `#navbar-menu` y monta `createSynthNavBar` con `buildMs2000NavMenus()` (HTML estático antiguo eliminado de `WebUI/index.html`).
- **File**: `Import >` (Smart, SysEx, ROM, Hex), `Export >` (SysEx), `Save Preset` (`Ctrl+S`), `Load Preset` (`Ctrl+O`), `Reset Machine`, `Unified Bank Manager...`, `Panic (All Notes Off)` (`Ctrl+Q`).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Compare A/B`, `Voice Mode >` (Single/Poly/Unison), `Init Patch`, `Randomize`, `Randomize Patch`, `Copy Timbre 1`, `Paste → Timbre 2`, `Copy T1→T2`, `Copy T2→T1`, `Swap Timbres`, `Firmware Updater`, `Workspace Settings`, `Audio/MIDI Settings` (`Ctrl+,`).
- **View**: `Oscilloscope`, `Virtual Keys`, `SysEx Inspector`, `Synth Mode >` (MS2000/microKORG/Advanced + 3 skins), `Theme Family` (`THEME_FAMILIES`), `Color Mode >` (Dark/Light), `Toggle Theme`, `Language >` (EN/ES), `Zoom 100/125/150`.
- **Tools**: `MIDI Setup`, `MIDI Channel`, `MIDI CC Chart`, `Open Manual`.
- **Help**: `About...`, `Check for Updates...`.
- **Right HUD**: `BANK MGR`, `SCOPE`, `TEST MODE`, `START AUDIO`, `ThemeSwitcher` (3 modos).
- **Estado**: **Migrado a `SynthNavBar`** (`ms2000NavBarHost.test.js` `7/7`).

#### ABDCZ101 — `SynthNavBar` (`WebUI/src/ui/navbar.js` + `WebUI/src/contracts/navbarModel.js`)
- **Montaje**: `navbar.js` monta `createSynthNavBar` dentro de `#menu-bar` usando `NAVBAR_MENUS` (botones estáticos antiguos eliminados de `WebUI/index.html`; `navbar-dropdown.js` se conserva solo para compatibilidad con `readNavbarSources.js`).
- **File**: `Load Bank (.json)...`, `Save Bank (.json)...` (`Ctrl+Shift+S`), `Load Patch (.json, .syx)...` (`Ctrl+O`), `Save Patch As (.json)...` (`Ctrl+S`), `Export Original SysEx (.syx)...` (`Ctrl+E`), `Store Patch (Override Slot)`, `Store to New Slot...`, `Rename Current Patch`, `Init Bank (Factory Reset)`, `Reset Current Patch` (`Ctrl+N`).
- **Edit**: `Undo` (`Ctrl+Z`), `Redo` (`Ctrl+Y`), `Bank Manager...`, `Randomize Patch`, `Settings (System Mode)` (`Ctrl+,`), `Audio Settings...`, `MIDI Channel` (submenu 1-16 con checkmark).
- **Mode**: `Classic CZ-101 (Hardware Strict)`, `Classic CZ-1 (Velocity & Chorus)`, `Classic CZ-5000 (Extended Polyphony)`, `Modern (Enhanced Features)`, `Oversampling >` (1x Eco / 2x High / 4x Ultra con checkmark).
- **View**: `Zoom 100/125/150`, `Dark Theme`, `Vintage Theme (ABD Z5001)`, `CyberGlow Theme`, `Neon Retro Theme`, `Steampunk Theme`, `Retro Terminal Theme`, `Live SysEx Inspector...` (`Ctrl+I`).
- **Help**: `Manual / Wiki` (`F1`), `Check for Updates...`, `About...`.
- **Right HUD**: ninguno en menu-bar; `Oscilloscope`, `RNDM`, `ALL OFF`, MIDI LED, `START AUDIO` en cabecera inferior.
- **Estado**: **Migrado a `SynthNavBar`** (`navbar.test.js` `22/22`, suite `56/56` verde).

#### ABDNeural — `SynthNavBar` (`WebUI/src/ui/neuronikNavBarHost.js` opt-in) + C++ JUCE (`Source/ModelMaker/MainComponent.cpp`)
- **WebUI (`neuronikNavBarHost.js`)**: ya usa `createSynthNavBar` con `File`, `Edit`, `View` (`Theme Family >`, `Color Mode`, `Language`), `Help` (`About...`); algunas acciones siguen como stubs (`randomize`, `panic`, `toggleKeyboard`, `import*`, `export`, `load/savePreset`).
- **MenuBarModel C++ JUCE**: `File` (Load Audio..., Export Model..., Exit) · `Edit` (Analyze, Play Original, Play Model, Stop, `Zoom >` 0.5x/1x/1.25x/1.5x/2x/3x, Options...) · `Help` (About NEURONiK Model Maker...).
- **Estado**: **Parcial** (`createSynthNavBar` presente en WebUI; faltan callbacks reales).

#### ABDOmegaUnified — Custom HTML (`host/ui/index.html` L114-158)
- **Navbar HTML**: `FILE` (New Preset, Save, Exit) · `EDIT` (Undo, Redo, Add Module..., Clear Rack / Init, Patchbay Matrix..., Presets..., Preferences...) · `MATRIX` (botón directo) · `HELP` (About OMEGA..., Console).
- **Status tray**: bridge-health LED, `ASEPTIC LINK`, cable tension slider, SCHEMATIC botón, versión `OMEGA Era 7.2.3 [ASEPTIC MODULAR]`.
- **Web/IDE (Next.js)**: `File`, `Edit`, `View`, `Window`, `Help`.
- **Estado**: **Ecosistema propio fuera de `ABDShared`.** No usa `SynthNavBar`. No colapsable.

---

## 2.3 Regla Normativa Nueva para Menús Multi-Formato (`File / Archivo`)

Incorporada ya en [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md):

1. **Agrupación en 2 niveles:** siempre que exista más de una opción o formato para **Abrir**, **Importar**, **Guardar** o **Exportar** (p. ej. `.abdpatch` vs `.syx` vs `.mid` vs `.wav` vs `.axp`/`.pd`, o preset individual vs banco completo), las variantes se agrupan en un **submenú de 2 niveles** (`Archivo -> Importar > ...`, `Archivo -> Exportar > ...`) usando la propiedad `submenu` / cascada de `SynthNavBar` (referencia: `ABDNeuModMakr`), evitando listas planas extensas en primer nivel como las actuales de `ABDModular` (14 ítems) o `ABDCZ101` (11 ítems).
2. **Preferencia por importador inteligente unificado:** para operaciones de **entrada** (`Abrir...` / `Importar...`), siempre que sea viable debe ofrecerse un **único importador inteligente** capaz de detectar formato y ruta por extensión y cabecera mágica (en coordinación con [`FileDropRouter`](../../Utils/FileDropRouter.js)), reservando el segundo nivel para elecciones semánticas ambiguas o salidas/exportaciones múltiples.

---

## 3. Matriz Comparativa Detallada de Nav-Bars

### 3.1 Presencia de entradas de menú por proyecto

| Entrada | MikroVius | NeuModMakr | MCX0X | Modular | AxionikVS | Deep | MCS48SE | JUNiO601 | EMLTR-I | RMC303 | MS2000 | CZ101 | Neural | Omega |
|---|---|---|---|---|---|---|---|---|---|---|---|---|---|---|
| **File > New / Init** | ✓ Init | ✓ New Session | ✓ New Project | ✓ Init | ✓ Init Preset | ✓ New Patch | — | — | ✓ Init Patch | ✓ Init Patch | ✓ Init Patch | ✓ Init Bank/Patch | — | ✓ New Preset |
| **File > Open / Load** | ✓ Bank Browser | ✓ Open Session | ✓ Open Project | ✓ Open Patch | ✓ Load Preset | ✓ Bank Mgr | ✓ Load Preset | ✓ Preset Browser | ✓ Open .abdbank | ✓ Bank Mgr CAS | ✓ Load Preset | ✓ Load Patch | ✓ Load Audio | — |
| **File > Save** | — | ✓ Save > 2 niv. | ✓ Save Project | ✓ Save Patch | ✓ Save Preset | ✓ Save | ✓ Save Preset | — | — | — | ✓ Save Preset | ✓ Save Patch | ✓ Export Model | ✓ Save |
| **File > Import > submenú** | — | ✓ Universal + Specific | — | ✓ Import > 3 | ✓ Import Folder/ZIP | — | ✓ Import > 4 | ✓ Import SysEx/CSV/JSON | — | — | ✓ Import > 4 | — | — | — |
| **File > Export > submenú** | — | ✓ Export > 2 niv. | ✓ Export MIDI/WAV | ✓ Export > 3 | — | ✓ MIDI Dump | ✓ Export > SysEx | — | — | — | ✓ Export > SysEx | ✓ Export .syx | — | — |
| **File > Factory Reset / Init Bank** | ✓ | — | ✓ | — | — | — | ✓ Reset Machine | — | — | ✓ Factory Reset | ✓ Reset Machine | ✓ Init Bank | — | ✓ Clear Rack |
| **File > Unified Bank Manager** | ✓ | ✓ | ✓ | ✓ Banks | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ Bank Mgr | — | ✓ Presets |
| **Edit > Undo / Redo** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ |
| **Edit > Compare A/B** | ✓ | — | ✓ | ✓ | ✓ | — | ✓ | — | — | ✓ | ✓ | — | — | — |
| **Edit > Randomize** | ✓ | — | — | ✓ | — | — | ✓ | ✓ | — | ✓ | ✓ | ✓ | — | — |
| **Edit > MIDI Learn** | ✓ | — | ✓ | — | ✓ | ✓ | ✓ | — | — | — | — | ✓ | — | — |
| **Edit > Panic / All Notes Off** | ✓ | — | ✓ | ✓ | — | — | ✓ | ✓ | ✓ | ✓ | ✓ | — | — | — |
| **Edit > Settings / Audio-MIDI** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ Preferences |
| **Edit > Firmware Updater** | — | — | — | — | — | — | ✓ | — | — | — | ✓ | — | — | — |
| **Tools > Hardware > Detect HW** | — | — | — | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Hardware > MIDI Bulks** | — | — | — | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Hardware > Device Modes** | — | — | — | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Arpeggiator** | — | — | ✓ | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Piano Roll** | — | ✓ Loop Editor | ✓ | — | — | — | — | — | ✓ | ✓ | — | — | — | — |
| **Tools > 16 Pads** | — | — | ✓ | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Chord** | — | — | ✓ | — | — | — | — | — | — | ✓ | — | — | — | — |
| **Tools > Diagnostic Probe 440Hz** | — | — | ✓ | ✓ | — | — | — | — | ✓ | ✓ | — | — | — | — |
| **Tools > Live SysEx Inspector** | — | — | ✓ | — | — | ✓ | — | — | — | ✓ | ✓ | ✓ | — | — |
| **Tools > Performance Deck** | — | — | ✓ | ✓ | — | — | — | — | — | ✓ | — | — | — | — |
| **View > Zoom** | — | — | — | ✓ | ✓ | ✓ | — | — | — | — | ✓ | ✓ | ✓ Zoom | — |
| **View > Theme > 11 familias** | ✓ | ✓ (6) | ✓ (8) | — | ✓ (11×2) | ✓ (10) | ✓ (9) | — | ✓ (11) | ✓ (11) | ✓ Theme Family | ✓ (6) | — | — |
| **View > Color Mode L/D** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | — | ✓ Switcher | — |
| **View > Language ES/EN** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | — | ✓ | ✓ | ✓ | — | — | — |
| **View > Toggle Keyboard** | ✓ | — | — | — | — | — | ✓ | — | — | ✓ | ✓ | — | — | — |
| **Help > About** | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ | ✓ |
| **Help > Check for Updates** | — | — | ✓ | — | ✓ | ✓ | — | — | — | — | ✓ | ✓ | — | ✓ Console |
| **Help > Manual / Docs** | — | ✓ | — | ✓ Shortcuts | ✓ | ✓ | — | — | — | — | ✓ Open Manual | ✓ Manual | — | — |

### 3.2 Duplicidades y nombres inconsistentes

| Funcionalidad | Nombres usados por proyecto | Proyecto con mejor nombre |
|---|---|---|
| Import inteligente | `Universal Smart Import` (NeuModMakr), `Import Smart` (MCS48SE/MS2000), `Import .syx` (MikroVius) | `Universal Smart Import` (NeuModMakr) |
| Export multiple | `Export >` (NeuModMakr, Modular, MCS48SE, MS2000), `Export MIDI / WAV` (MCX0X), `Export Original SysEx` (CZ101) | `Export >` submenú (NeuModMakr) |
| Canal MIDI | `MIDI Channel` (CZ101, MS2000), `Global Ch 1-16` (MS2000 Mode) | `MIDI Channel` submenu 1-16 (CZ101) |
| Tema Claro/Oscuro | `Toggle Light / Dark` (MikroVius, MCS48SE, EMLTR-I, RMC303), `Toggle Theme` (Modular, MS2000), `Color Mode >` (AxionikVS, NeuModMakr, MCX0X) | `Color Mode >` (AxionikVS/NeuModMakr) + `Toggle Light / Dark` |
| Idioma | `Language >` (casi todos), `Idioma` | `Language >` (estándar) |
| Panic | `Panic` (MikroVius, MCX0X, Modular, MCS48SE, JUNiO601, EMLTR-I, RMC303, MS2000), `All Notes Off (Panic)` (MCX0X) | `Panic (All Notes Off)` |
| Bank Manager | `Bank Browser` (MikroVius), `Unified Bank Manager` (MikroVius, MCX0X, MCS48SE, EMLTR-I, RMC303), `Banks` (Modular), `Bank Manager` (Deep, CZ101, MS2000) | `Unified Bank Manager` |
| 440 Hz | `Diag 440Hz` (Modular), `440 Hz Signal Probe` (MCX0X), `Diagnostic Probe` (EMLTR-I, RMC303) | `Diagnostic Probe` / `Diag 440Hz` |
| MIDI Route INT/EXT/A+B | solo RMC303 | **RMC303** (único con este control en HUD) |
| Hardware Detect | solo RMC303 (`Herramientas > Hardware > Detectar Hardware MC-303`) | **RMC303** |

### 3.3 Funcionalidades buenas de un sinte que faltan en los demás

1. **`Herramientas > Hardware > [Detectar Hardware, MIDI Bulks, Device Modes]`** — solo en **ABDRMC303** (`navBarSetup.js` L46-56). Patrón canónico para sintes con hardware MIDI externo.
2. **MIDI Route INT / EXT / A+B en HUD** — solo en **ABDRMC303** (`createNavRightHud` L125-140). Útil para synths que emulan hardware MIDI físico.
3. **Submenús de 2 niveles en `File`** — **ABDNeuModMakr** (`menusBuilder.ts` L13-47) y **ABDMCS48SE** (`navBarConfig.js` L14-31). Mejora `SYNTH_NAVBAR.md` §11.
4. **`Working Mode >` (Classic/Extended) y `Export/Save Mode >`** — **ABDNeuModMakr** (`menusBuilder.ts` L86-102). Útil para sintes con múltiples modos de operación.
5. **`Polyphony Mode >` con 7 valores** — **ABDEep** (`abdeep_live_navbar_menus.js` L124-131).
6. **`Color Theme >` con 11 familias × Dark/Light (22 ítems)** — **ABDAxionikVS** (`axionikNavBarMenus.ts` L13-16).
7. **`Voice Mode >` Single/Poly/Unison + `Synth Mode >` MS2000/microKORG/Advanced** — **ABDMS2000** (`ms2000NavBarMenus.js` L53-58, L83-92).
8. **`Bank Manager (CAS)`** — **ABDRMC303** (CAS = Content Addressable Storage, integración con `ABDBankManager`).

---

## 4. Auditoría de Utilidades en `ABDShared`: qué NO usa ningún Sintetizador

(Sin cambios respecto a la versión `2026-12-09`; véase sección 4 del documento previo. Resumen: `CopilotShell`, `spectrumPlotter.js`, `studioTopology.js`, `vuMeter.js`, `savePresetModal.js`, `bankManagerModal.js`, `WavetableBrowser/`, `CalibrationLab/`, `MidiFaceplates/`, `Controls/`, `PatchCables/`, `UnitKit/signalProbeTooltip.js`, `EnvelopePad.js`, `hardwareRoutingDiagram.js`, `FxTheme.js`, `UnitRackShell`, `PortSocket`, `enhanceRangeInputs`, `cruceAira`, `quarantine.js` tienen 0 consumidores de sintetizadores.)

### 4.2 Situación crítica de `ABDShared/Utils/` (adopción 0 por múltiples sintes)

(Sin cambios: `FileDropRouter.js`, `HistoryManager.js`, `WebViewBridgeClient.js`, `BaseWasmAudioBridge.js`, `WebMidiService.js` solo `ABDMikroVius`; `ParamStore.js`, `PatchFlow.js`, `Shortcuts.js`, `HardwareSync/*`, `webMidiDiscovery.js`, `MidiExporter.js`, `PatchNameDictionaries.js`, `BaseWasmWorkletProcessor.js` con 0-1 consumidores.)

---

## 5. Auditoría de Contratos (`ABDShared/Contracts`), `ABDAudioLab` y `ABDBankManager`

(Sin cambios respecto a la versión `2026-12-09`; véase sección 5 del documento previo.)

---

## 6. Propuesta de Mínimo Común Denominador (MCD) UI/UX — Checklist Base por Sintetizador

(Sin cambios estructurales respecto a la versión `2026-12-09`; véase sección 6 del documento previo. Se añade abajo la sección 8 con el patrón canónico unificado de `SynthNavBar`.)

---

## 7. Brechas Cerradas en `ABDShared` en este Ciclo (`2026-12-09`)

(Sin cambios: `Drawer`/`createBlockDrawer`, `GlobalSettingsModal`, `LiveSysExInspector`, contratos `access_virus_bc.json` + `hardwareIdentityCatalog.js`.)

---

## 8. Propuesta del Patrón Canónico Unificado — `SynthNavBar` para toda la suite

Este patrón define la estructura ideal de la barra superior de menús para todos los sintetizadores de ABDSynths, basada en lo mejor observado en la suite (especialmente `ABDMikroVius`, `ABDNeuModMakr`, `ABDRMC303` y `ABDNeuModMakr`).

### 8.1 Jerarquía canónica de menús (orden fijo)

```
File (Archivo)
  ├─ New Patch / Init Patch (Ctrl+N)
  ├─ Open... / Load Preset (Ctrl+O)
  ├─ Save... (Ctrl+S)        [submenú si >1 destino]
  ├─ Save As... (Ctrl+Shift+S)
  ├─ Import >                [submenú 2 niveles si >1 formato]
  │    ├─ Smart Import (auto-detecta formato)
  │    ├─ SysEx...
  │    ├─ .syx / .abdbank / .mid / .wav / .axp / .pd ...
  ├─ Export >                [submenú 2 niveles si >1 formato]
  │    ├─ SysEx...
  │    ├─ .syx / .abdbank / .mid / .wav ...
  ├─ Factory Reset / Init Bank
  ├─ Unified Bank Manager...
  ├─ Separator
  └─ Panic / All Notes Off (Ctrl+Q / Esc)

Edit (Edición)
  ├─ Undo (Ctrl+Z)
  ├─ Redo (Ctrl+Y)
  ├─ Compare A/B (Ctrl+Shift+B)
  ├─ Randomize
  ├─ MIDI Learn (Ctrl+M / Ctrl+L)
  ├─ Panic
  ├─ Separator
  ├─ Settings... (Ctrl+,)
  ├─ Audio / MIDI Settings... (Ctrl+,)
  └─ Firmware Updater (si aplica)

View (Vista)
  ├─ Zoom > (100/125/150)
  ├─ Color Theme > [familias de THEME_FAMILIES]
  ├─ Color Mode > (Dark / Light)
  ├─ Language > (ES / EN)
  ├─ Toggle Keyboard (si aplica)
  └─ (opcional) Oscilloscope / SysEx Inspector

Tools (Herramientas) — solo si el sinte tiene estas capacidades
  ├─ Hardware >              [solo si tiene hardware MIDI externo]
  │    ├─ Detect Hardware
  │    ├─ MIDI Bulks > (Send/Receive .syx)
  │    └─ Device Modes > (Sound Module / Groovebox / etc.)
  ├─ Arpeggiator (si aplica)
  ├─ Piano Roll / Sequencer (si aplica)
  ├─ 16 Pads / MPC (si aplica)
  ├─ Chord Memory (si aplica)
  ├─ Diagnostic Probe 440 Hz
  ├─ Live SysEx Inspector
  ├─ Performance Deck (si aplica)
  └─ Audio & MIDI Settings (Ctrl+,)

Help (Ayuda)
  ├─ Manual / Documentation (F1)
  ├─ Check for Updates...
  ├─ Separator
  └─ About... (F1 o clic)
```

### 8.2 Entradas obligatorias y fijas (todos los sintes)

| Menú | Entrada | Atajo | Notas |
|---|---|---|---|
| `File` | `New Patch` / `Init Patch` | `Ctrl+N` | Inicializa parche por defecto |
| `File` | `Open...` / `Load Preset` | `Ctrl+O` | Carga parche/banco |
| `File` | `Save...` | `Ctrl+S` | Guarda parche actual |
| `File` | `Save As...` | `Ctrl+Shift+S` | Guarda con nuevo nombre |
| `File` | `Panic / All Notes Off` | `Ctrl+Q` / `Esc` | Corta todas las notas |
| `Edit` | `Undo` | `Ctrl+Z` | Historial de cambios |
| `Edit` | `Redo` | `Ctrl+Y` | Rehace deshacer |
| `Edit` | `Settings...` / `Audio / MIDI Settings...` | `Ctrl+,` | Configuración global |
| `View` | `Color Mode >` (Dark/Light) | — | Polaridad de la UI |
| `View` | `Language >` (ES/EN) | — | i18n en vivo |
| `Help` | `About...` | — | Diálogo `AboutDialog` |
| `Help` | `Check for Updates...` | — | Actualizaciones |

### 8.3 Entradas condicionales por capacidades

| Capacidad | Entrada | Menú | Condición |
|---|---|---|---|
| Hardware MIDI externo | `Detect Hardware` | `Tools > Hardware` | Solo si `WebMidiService` detecta puertos |
| Hardware MIDI externo | `MIDI Bulks >` (Send/Receive) | `Tools > Hardware` | Solo si SysEx bulk disponible |
| Hardware MIDI externo | `Device Modes >` | `Tools > Hardware` | Solo si emula hardware con modos (DT1, etc.) |
| Arpegiador | `Arpeggiator` | `Tools` | Solo si tiene arp |
| Secuenciador | `Piano Roll` / `Sequencer` | `Tools` | Solo si tiene seq |
| 16 Pads | `16 Pads` / `MPC Pads` | `Tools` | Solo si tiene pads |
| Acordes | `Chord Memory` | `Tools` | Solo si tiene chord engine |
| Efectos | `Effects Rack` / `FX` | `Edit` o `Tools` | Solo si tiene FX |
| Modulación | `Mod Matrix` | `Edit` | Solo si tiene matriz de modulación |
| Voz polifonía | `Polyphony Mode >` | `Mode` o `View` | Solo si es polifónico |
| Multiple sintetizadores | `Synth Mode >` | `View` | Solo si emula varios modelos |
| Osciloscopio | `Oscilloscope` | `View` | Solo si tiene scope |
| SysEx | `Live SysEx Inspector` | `Tools` | Solo si recibe/envía SysEx |
| Bank Manager | `Unified Bank Manager` | `File` | Solo si gestiona bancos |
| Firmware | `Firmware Updater` | `Edit` | Solo si actualiza firmware |

### 8.4 Controles rápidos de la derecha (`rightSlot`)

Estos son los controles que deben ir en el `rightSlot` del `SynthNavBar`, con prioridades `data-nav-priority` para el overflow `...`:

| Control | Prioridad | Condición |
|---|---|---|
| Voces (`0/16 V`) | `1` | Siempre que tenga motor de voces |
| Undo | `2` | Siempre (con `HistoryManager`) |
| Redo | `3` | Siempre (con `HistoryManager`) |
| MIDI Route INT/EXT/A+B | `3` | Solo si hardware MIDI externo (RMC303) |
| Hardware Mode MOD/GBX | `3` | Solo si emula hardware con modos (RMC303) |
| Theme / Color Mode toggle | `3` | Siempre |
| Lang ES/EN toggle | `2` | Siempre (i18n) |
| `CompactStereoVu` / VU | `4` | Si tiene medidor de nivel |
| `MidiActivityLed` | `4` | Si recibe MIDI |
| HW Scan pill | `5` | Si detecta hardware externo (RMC303) |
| WASM / Audio pill | `6` | Si usa WebAudio/WASM |
| Undo/Redo A/B Compare | `pin` | Si tiene historial comparativo |
| Audio ON/OFF | `pin` | Siempre (control de audio principal) |
| Panic | `pin` | Siempre |

### 8.5 Mejoras de UX/accesibilidad faltantes en `ABDShared/Components/SynthNavBar`

Estas mejoras deben añadirse al componente compartido (sin modificar sintes en esta fase):

1. **ARIA completo en menús desplegables:** `role="menu"`, `aria-labelledby` vinculado al trigger, `aria-expanded` en triggers (ya parcial), `aria-checked` en ítems con checkmark, `aria-disabled` en ítems deshabilitados.
2. **Navegación por teclado dentro de desplegables:** `ArrowDown`/`ArrowUp` para moverse entre ítems, `Enter`/`Space` para activar, `ArrowRight`/`ArrowLeft` para abrir/cerrar submenús, `Escape` para cerrar, `Home`/`End` para ir al primero/último.
3. **`data-nav-pin` en `rightSlot`:** ya soportado por `attachNavRightOverflow`, pero no documentado en `SYNTH_NAVBAR.md`. Debe añadirse al contrato.
4. **Responsive `< 860px` con menú hamburguesa:** ya implementado (`buildCompactMenus`), pero necesita pruebas en todos los sintes que lo usan con chasis fijo (`FitStage`).
5. **Focus trap en desplegables:** cuando un menú está abierto, el foco debe quedar atrapado dentro del menú hasta cerrarse.
6. **Announcer `aria-live` para cambios de estado:** cuando se activa/desactiva un checkmark (tema, idioma, polariidad), anunciarlo a lectores de pantalla.
7. **`disabled` state visual consistente:** ítems deshabilitados deben tener `opacity` reducida y `pointer-events: none` en CSS.
8. **Atajos globales no consumen foco en inputs:** ya implementado (`isInputTarget`), pero debe extenderse a `contenteditable` y `div[role="textbox"]`.
9. **Soporte para íconos en ítems de menú:** `iconHtml` ya soportado (`renderMenuItemHtml` L133), pero no documentado en `SYNTH_NAVBAR.md`.
10. **`setMenus` preserva `activeValues`:** ya implementado, pero debe documentarse que `setActiveValues` se debe llamar tras `setMenus` para re-pintar checkmarks.
11. **Contrato de `aboutDialog`:** `about` y `checkForUpdates` ya abren `AboutDialog` automáticamente (L145-149), pero debe ser configurable vía `aboutDialog: false` para desactivar.
12. **`brand.position: 'right'`:** ya soportado (`brandPosition`), pero pocos proyectos lo usan (MCX0X, Modular, AxionikVS, Deep, JUNiO601).

### 8.6 Reglas de oro para el patrón unificado

1. **Un solo componente canónico:** todos los sintes deben usar `createSynthNavBar` de `@abdsynths/shared/components`. No más navbars custom HTML/JS ni C++ en WebUI.
2. **Menús en el orden canónico:** `File`, `Edit`, `View`, [`Tools`/`Mode`], `Help`. `Tools` antes que `View` si existe.
3. **Submenús de 2 niveles para multi-formato:** `Import >` y `Export >` nunca planos si hay más de una variante.
4. **Importador inteligente unificado:** un solo `Import...` que auto-detecte formato, con `FileDropRouter`.
5. **i18n nativo:** cada ítem con `label` + `labelEs` o `i18nKey`; cambio en vivo con `setLocale()`.
6. **Checkmarks reactivos:** `activeValues` como función para consultar estado en cada apertura.
7. **Responsive por defecto:** `compactMenuBreakpoint: 860` sin excepciones; `data-nav-priority` / `data-nav-pin` en `rightSlot`.
8. **HW Route INT/EXT/A+B:** patrón de RMC303 para sintes con hardware MIDI.
9. **440 Hz como diagnóstico único:** `Diag 440Hz` / `Diagnostic Probe` con un solo valor activo a la vez (SYNTH_NAVBAR.md §8).
10. **Pánico global:** `Panic (All Notes Off)` siempre visible y accesible.

---

## 9. Plan de migración (backlog, sin modificar código en esta fase)

1. **Conectar capas opt-in ya creadas:** `ABDMS2000` (`ms2000NavBarHost.js` → `boot.js` / `index.html`), `ABDNeural` (conectar acciones reales en `neuronikNavBarHost.js`) y evaluar `ABDOmegaUnified` (`host/ui`).
2. **Unificar responsive:** `ABDMCX0X` (1380px → 860px), `ABDModular` (1520px → 860px), `ABDEep` (chasis fijo), `ABDJUNiO601` (sin responsive).
3. **Aplicar regla de 2 niveles:** `ABDModular` (File plano 14 ítems), `ABDCZ101` (File plano 11 ítems).
4. **Añadir `Herramientas > Hardware`:** a sintes con hardware MIDI (patrón de `ABDRMC303`).
5. **Añadir MIDI Route INT/EXT/A+B:** a sintes con hardware MIDI externo (patrón de `ABDRMC303`).
6. **Mejorar `SynthNavBar` en `ABDShared`:** ARIA, focus trap, teclado en desplegables, `aria-live`, íconos, documentación de `iconHtml` y `data-nav-pin`.
7. **Registrar contratos pendientes:** `hartmann_neuron.json`, `abd_mcs48.json`, `behringer_pro800.json`, `neuronik`.

---