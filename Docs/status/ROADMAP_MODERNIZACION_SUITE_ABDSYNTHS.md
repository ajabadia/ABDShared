# Roadmap de Modernización de la Suite ABDSynths (Técnico + Funcional)

> **Tipo:** Hoja de ruta viva de suite  
> **Alcance:** Infraestructura transversal (`ABDShared`, `ABDAudioLab`, `ABDBankManager`) y modernización integral de los 11 sintetizadores (patrón de referencia: `ABDMikroVius`)  
> **Estado:** Activo (`2026-12-09`) — basado en [`ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md`](ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md) y [`CHECKLIST_MAESTRO_ESTANDARES_SUITE.md`](CHECKLIST_MAESTRO_ESTANDARES_SUITE.md)

---

## Criterio de Terminado (Todo cambio)

- **Técnico:** `0` dependencias JUCE (solo `ABDShared::PluginWrapper`), paridad C++ <-> WASM, serialización DAW determinista, capa de abstracción MIDI (`MidiTranslationEngine`), contrato completo (`hardware_profile` + `parameter_spec` + `hardwareIdentityCatalog`), límites `< 200` JS/CSS y `< 300` C++, `0 #hex/rgb` en CSS, `security_scan = 0`, build + tests en verde.
- **Funcional / UX (MCD):** [`SynthNavBar`](../ui-ux/SYNTH_NAVBAR.md) responsive (`< 860px` + `§11` 2 niveles multi-formato e importador inteligente + [`AboutDialog`](../ui-ux/ABOUT_DIALOG.md) único), [`LcdDisplay`](../ui-ux/LCD_GUIDE.md), [`UnitKit v2`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) + `createBlockDrawer` (básicos + expandidos + compartidos), `@abdsynths/midi-keyb` colapsable abajo + layout responsive, `11/11` [`THEME_FAMILIES`](../ui-ux/STYLES_GUIDE.md) + Claro/Oscuro, [`I18n`](../architecture/I18N_MULTI_LANGUAGE_STANDARD.md) ES/EN, `HistoryManager` Undo/Redo + Compare A/B, `GlobalSettingsModal` (Audio Output / SR / Buffer + MIDI + directorio único `<SuiteWorkspaceRoot>` en disco, sin fallback silencioso a IndexedDB), `NoticeService`, `FileDropRouter` + utilidades opcionales confirmadas caso a caso.

---

## Fase 0 — Cimientos Compartidos en `ABDShared`

- [x] `PluginWrapper` JUCE-free (`CLAP` + `clap-wrapper` + `CHOC` + `miniaudio` + `libremidi`)
- [x] `Drawer` (`WebFrame v2` `side: 'right'|'left'`, `z-index` `70/80`, Escape LIFO) + `createBlockDrawer` (`UnitKit v2`)
- [x] `GlobalSettingsModal` con Audio Output Device, Sample Rate, Buffer Size y modo DAW
- [x] `LiveSysExInspector` modular (`< 200` líneas) + coordinación LIFO Escape / `bringToFront` (`WebFrame v2`)
- [x] Regla `SYNTH_NAVBAR.md §11` (submenús de 2 niveles para multi-formato; importador inteligente preferido)
- [x] Reparación de `access_virus_bc.json` (`blockType`) + alta de 5 perfiles en `hardwareIdentityCatalog.js`

---

## Fase 1 — Lo Crítico y Más Sencillo (Transversal / Suite)

- [ ] **1.1 `ABDAudioLab` C++ (`ccNumber` + precedencia SSOT)**
  - **Código aplicado (`2026-12-09`)**: añadido fallback `"ccNumber"` en `src/core/HardwareContractRegistry.cpp:335` y `src/core/SharedHardwareContractAdapter.cpp:166`, e invertida la precedencia en `src/gui/web/AudioLabWebComponent.cpp:1492,4100` para priorizar `core::sharedContractsDir()` sobre `core::contractsHardwareDir()`.
  - **Pendiente de verificación de build:** reconfiguración CMake bloqueada porque Visual Studio Build Tools 2026 (`18.12.2`) tiene `isRebootRequired: true` tras su actualización y `ABDAudioLab_Tests.vcxproj` conserva includes de rutas previas a la purga JUCE (`HardwareDrivers/*`, `StudioTopology/JuceStudioTopologyComponent.h`).
- [x] **1.2 `ABDBankManager` WebUI (contratos JSON hidratados + auditoría crítica)** (`2026-12-09`)
  - Unificados los **31 modelos** (`25` TS + `6` JSON hidratados incluyendo `access-virus-b`) desde `ABDShared/Code/BankManager/Contracts/Models/index.ts`, junto con `Adapters/index.ts` (`10` import, `10` export, `15` hardware links) y `ContractRegistry.ts`.
  - Eliminadas las listas hardcodeadas en `ABDBankManager/scripts/build_contractRegistry_web.js` (ahora deriva dinámicamente `contractRegistry.gen.js` de `createStandaloneRegistry()`), regenerado `modelContracts.gen.js`, y `npm run sync-contracts` a `0` errores `STRICT` (incluyendo alineación `behringer_deepmind12.json` <-> `behringer-dm12.ts` y `compatibleModels: []` en `access_virus_bc.json`).
  - Bugs críticos corregidos en la auditoría: exportación `.abdbank` corregida a `version: 2` (`buildAbdbankZip`) con retrocompatibilidad `v1/v2/v3` en `importEngine.js`; parser `roland-cm32.ts` (`parsePatchSysEx`) y `sysexParser.js` (`multiByte` + fabricante `00 20 33` Access Music); `id="app-header"` e icono SVG limpio en `WebUI/index.html`; alias `@abdsynths/shared/styles` corregido en `WebUI/vite.config.js` (de `ABDSharedAssets` a `ABDShared/Assets/styles`).
  - *(Deuda estructural detectada para Fase 2: migrar host JUCE 8 -> `PluginWrapper`, descomponer `app.js` de 2.945 líneas y 22 módulos `>= 200` líneas, adoptar `SynthNavBar` + `AboutDialog` + `I18n` ES/EN + `11/11` `THEME_FAMILIES` + `NoticeService`, y limpiar archivos temporales de raíz).*
- [x] **1.3 Limpieza de restos legacy de `About`** (`2026-12-09`)
  - Retirado el HTML muerto `#about-modal-backdrop` de `ABDEep/WebUI/js/components/settings_modal_tabs_system.js` y `#modal-about` de `ABDJUNiO601/Source/UI/WebUI/index.html` (delegando `showAbout()`/`hideAbout()` en `ui-modals.js` al `AboutDialog` único de `ABDShared`).
- [x] **1.4 Higiene de huérfanos en `ABDShared`** (`2026-12-09`)
  - [x] Archivados en `_Deprecados/WebUI_Legacy/` (`2026-12-09`, retirando re-exports en barriles): `Components/Theme/FxTheme.js`, `Components/fxTheme.js`, `Utils/enhanceRangeInputs.js` y `Utils/cruceAira.js`. *(Nota: `AudioMidiSettingsModal.js` se conserva activo en `Components/AudioMidiSettings/` porque `PluginWrapper/ChocWebViewHost.cpp` + `embed_resources.py` lo cargan en runtime para `openAudioMidiSettings()` en standalone nativo).*
  - [x] **`Components/PatchCables/{UnitRackShell,PortSocket}.js`:** ampliados con `createPortJack` y opciones 3U completas (`--module-hp`, `plateVars`, `pinned/locked/bypassed`, tornillos `0|2|4`, `screwStyle`, `headerExtras`, `customFaceplate`, `--jack-signal-color`/`--jack-activity`), cubiertos por `UnitRackShell.test.js` e integrados en `ABDModular` (`autoFaceplate.mjs` + `uiWidgets.mjs`) (`2026-12-09`).
  - [x] **`Utils/quarantine.js`:** compactado (`< 170` líneas) y activado en `Contracts/quarantine.test.js` (`2026-12-09`) para validar en `npm test` esquemas, `status` y `statusReason`.
  - [x] **`Components/hardwareRoutingDiagram.js`:** archivado en `_Deprecados/WebUI_Legacy/hardwareRoutingDiagram.js` (`2026-12-09`, retirado de `Components/index.js`).
- [x] **1.5 Siguiente bloque general pendiente (Nav-Bar duales + SysEx `HardwareManager` + `access_virus_bc`)** (`2026-12-09`)
  - Eliminado el colapso/overflow manual duplicado de Nav-Bar en `ABDMCX0X` (`1380px`, `Save Preset...` en 2 niveles) y `ABDModular` (`1520px`, menú `File` en 2 niveles y borrado `navbarOverflow.mjs`), delegando en `SynthNavBar` (`attachNavResponsive` con comprobación de `.nav-center`, `compactMenuBreakpoint`, `data-nav-pin` y `data-nav-priority`). *(Tests preexistentes ajenos de `mi_beads` en `ABDModular` siguen desincronizados fuera de `1.5`.)*
  - Corregido el despacho `AUTOMATED_SYSEX` en `ABDAudioLab/src/core/HardwareManager.cpp` para enrutar solo contratos AIRA a `AiraSysExController` y el resto de dispositivos SysEx no-Casio a `MidiCcController` (`resolveMidiKeyword`). *(Compilación C++ de `ABDAudioLab` pendiente del reinicio de Visual Studio Build Tools.)*
  - Añadido `access_virus_bc` a `jsonContractHydrator.ts` + `lifecycle` (`preSessionSetup`/`postSessionTeardown`), `routingGuide` por bloque y `bankCapacity: 1024`/`sysexProtocol` alineado a `hardware_profile.schema.json`.

---

## Fase 2 — Migración Integral por Sintetizador (Técnico + Funcional)

Antes de iniciar cada sintetizador se revisa el bloque técnico completo (JUCE-free, WASM, serialización DAW, contratos, RT smoke) **más** su checklist funcional MCD y utilidades opcionales:

- **Regla obligatoria previa al cambio de Nav-Bar:** antes de eliminar o sustituir una Nav-Bar existente, inventariar todas sus opciones, submenús, atajos y controles del HUD; **garantizar que no se pierde ninguna funcionalidad** y, si la Nav-Bar local tiene alguna capacidad que `SynthNavBar` aún no soporta, **migrarla primero a `ABDShared`**.

1. [x] **`ABDMikroVius`** (`2026-12-09`) — Referencia técnica (`PluginWrapper`, WASM, smoke) y funcional (`SynthNavBar`, `LcdPanel`, `createBlockDrawer`, `11/11` temas L/D, `I18n`, `HistoryManager`, `GlobalSettingsModal`, `NoticeService`, `FileDropRouter`). *(Contrato `access_virus_bc` completado en `1.5`.)*
2. [ ] **`ABDMCS48SE`** — *(WebUI MCD, `abd_mcs48.json` + `abdmcs48_parameter_spec.json`, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>`, `HistoryManager`, `NoticeService`, `I18n`, `11/11` temas, `@abdsynths/midi-keyb`, `UnifiedBankModal` Zero-Iframe, `dry/` `PluginWrapper`, WASM y `host-strip-height.test.js` ya implementados y en verde al `2026-12-12`; `nativeBridge.js` migrado a `window.__ABD_BRIDGE__`.)* Pendiente: verificar compilación y tests C++ nativos.
3. [ ] **`ABDEep`** — Alto valor; consolidar migración `UnitKit v2`, pasar panel izquierdo/drawer a `createBlockDrawer`, añadir `I18n` ES/EN, `@abdsynths/midi-keyb` colapsable, `GlobalSettingsModal` con `<SuiteWorkspaceRoot>`, `HistoryManager`/`HardwareSync` de `Utils/`, `NoticeService` y purga JUCE.
4. [ ] **`ABDAxionikVS`** — Moderno; crear `hartmann_neuron.json` + entrada en `hardwareIdentityCatalog.js`, añadir Undo/Redo (`HistoryManager`), `11/11` temas + L/D, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>`, migrar drawer a `createBlockDrawer` y purga JUCE.
5. [ ] **`ABDMS2000`** — Migrar Nav-Bar custom a `SynthNavBar` (2 niveles), `SlideDrawer` a `createBlockDrawer`, añadir `I18n` ES/EN, `11/11` temas + L/D, `NoticeService`, adoptar `ParamStore`/`HistoryManager`/`GlobalSettingsModal` (con `<SuiteWorkspaceRoot>`) y purga JUCE.
6. [ ] **`ABDCZ101`** — Migrar Nav-Bar custom a `SynthNavBar` (2 niveles + importador inteligente), `#block-drawer` a `createBlockDrawer`, teclado colapsable, `11/11` temas + L/D, `I18n`, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>`, retirar copias locales (`PatchFlow`, `Shortcuts`, `HoldRepeat`, `LcdPanel`, `midiLearn`) y purga JUCE.
7. [ ] **`ABDJUNiO601`** — Reemplazar teclado local por `@abdsynths/midi-keyb` colapsable, Nav-Bar `File` en 2 niveles, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>`, `I18n` ES/EN, temas `THEME_FAMILIES`, unificar `parameter_spec` vs script local y purga JUCE.
8. [ ] **`ABDNeural`** — Retirar injerto `akai_s950` (`s950Axes` / `s950PatchEditor`) de `panel.js`, añadir `SynthNavBar` + `AboutDialog` único en WebUI, crear `hardware_profile` + `parameter_spec` de `NEURONiK`, `I18n` ES/EN, `11/11` temas, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>` y purga JUCE.
9. [ ] **`ABDMCX0X` y `ABDModular`** — Desduplicar utilidades locales frente a `ABDShared/Utils/` (`HistoryManager`, `NoticeService`, `MidiExporter`, `webMidiDiscovery`, `WavCodec`, `msegEditor`) y converger Settings hacia `GlobalSettingsModal` con ruta única `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/` (ya aplicada en `ABDModular`, pendiente `McxLibraryService` en `ABDMCX0X`). *(La adopción de `UnitRackShell`/`PortSocket` de `ABDShared` en `ABDModular` quedó resuelta en `1.4`.)*
10. [ ] **`ABDPro008`** — Arranque limpio directo sobre `ABDShared::PluginWrapper`, `StandaloneSynthShell` + `UnitKit v2`, `GlobalSettingsModal` + `<SuiteWorkspaceRoot>`, y alta de `behringer_pro800.json` + `behringer_pro800_parameter_spec.json` en `ABDShared/Contracts`.
11. [ ] **`ABDOmegaUnified`** — Decidir alcance entre `host/ui/` (rack JUCE) y `web/` (IDE Next.js) y su eventual alineación con `ABDShared`.
12. [ ] **`ABDBankManager` → Convergencia Bank Manager Unificado Zero-Iframe** — *(Desacoplado de JUCE completado el `2026-12-09`: purgados `apps/juce-plugin`, `GITS/JUCE` + `.gitmodules` y `.github/workflows/JUCE`, migrados `CMakeLists.txt` + `cpp/` C++20 + `dry/` CHOC/`libremidi` y eliminados `window.__JUCE__` / `JuceFacade` de `WebUI/src`.)* Estrategia actualizada según [ADR-011](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md) y plan detallado en [`PLAN_BANK_MANAGER_UNIFICADO.md`](PLAN_BANK_MANAGER_UNIFICADO.md): no refactorizar el monolito `app.js` (2.945 L) para `iframe`, sino mantener el motor headless + unificar UI Zero-Iframe en `ABDShared` con `banksRootDir` compartido, clasificación/etiquetas/portadas visuales (sin JSON manual), `Format Importer Registry` (cintas FSK `ABDJUNiO601`), retirada de espejos `WebUI/abdbank/` y shell mínimo standalone en `ABDBankManager` (fases `B0`..`B6`).
