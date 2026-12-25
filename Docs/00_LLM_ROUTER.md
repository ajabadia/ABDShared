# Router LLM — Punto de Entrada Rápido (`ABDShared/Docs`)

> **Tipo:** Índice / Router LLM · **Alcance:** Toda la suite `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-25`)

Lee **solo** este archivo primero antes de abrir documentación extensa. Enruta cada tarea de ingeniería a los 1–3 documentos propietarios (SSOT) vigentes sin cargar actas históricas (`decisions/`) ni documentación de otros productos (`projects/`).

---

## 1. Invariantes Duros Vigentes (`2026-12-25`)

- **0 % JUCE en los 20/20 instrumentos y hosts + herramientas (`ADR-010` + `ADR-012`):** usar `ABDShared::PluginWrapper` (`SynthFactory.cmake`, `PluginEngineBase`, `AudioPatchMailbox`, `CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper` + `miniaudio`/`libremidi` Standalone + `CHOC WebView` con `window.__ABD_BRIDGE__`, CRT `/MT` verificado por `binary:deps`). Prohibido `juce_*`, `APVTS`, `juce_add_binary_data` y `WebView2Bridge`.
- **100 % Disk-First (`ADR-011`):** todo instrumento exige `WORKING FOLDER` (`suite_config.json` `banksRootDir`) al arrancar mediante `WorkspaceGateModal` + `BanksWorkspaceService` + `BanksWorkspaceSeeder` (`< 2 MB` embebido en `ABDFactoryBanks`; `>= 2 MB` hidratado por `banks:hydrate`). La UI de bancos es `UnifiedBankModal` Zero-Iframe (prohibido `iframe` / `bankwebui://`).
- **Dual-Host & `UnitKit v2 / v3` (`ADR-008` + `ADR-012`):** 4 capas asépticas (`ISoundEngine`, `<engine>Blocks.js`, `UnitEngineShell`/`UnitFxShell`, `StandaloneSynthShell` / `mountStandaloneSynthApp`). Layout `100vh` responsive por defecto con `@abdsynths/midi-keyb` + `mountKeyboardMasterStrip`; `20` familias de tema (`40` hojas Claro/Oscuro en `themeCatalog.js`).
- **Contratos `CDD v2.0` & `State Envelope v2` (`ADR-004`):** diccionario único `ABDShared/Contracts/<modelo>_parameter_spec.json`, `CddParamTranslator.h` (dominio físico), `clapId` FNV-1a estable + `aliases` generados por `Scripts/registry/cli.mjs` (`--cpp` / `--js` / `--check`), y gestos atómicos (`createGestureTracker`).
- **RT-Safety C++20 & `Tier1Gate`:** `0` asignaciones de heap, `0` mutex bloqueantes y `0` I/O en `renderBlock()`/`processMidiEvent()`; *sub-block splitting* *sample-accurate*, `StandaloneSynthTelemetry` con `std::to_chars`, `GoldenAudioRegression.h` y `ClapComplianceValidator` (`18/18` en toda la flota).
- **Tree-shaking y sub-path imports (`T1.1`/`T1.2`):** prohibido importar barriles monolíticos (`@abdsynths/shared/components`, `@abdsynths/shared/components/synth-engines` o `@abdsynths/shared/styles` entero) en sintes standalone; usar sub-paths directos (`@abdsynths/shared/standalone-host`, `@abdsynths/shared/components/unit-kit`, `@abdsynths/shared/styles/core` + pareja `<tema>.css`/`<tema>-light.css`) y carga diferida `import()` para modales pesados.
- **Límites de código y estilo:** C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; `0` literales `#hex`/`rgb()`/`rgba()` en CSS/JS compartido; `0` emojis Unicode en UI/docs; `i18n` ES/EN sin traducir acrónimos DSP (`VCF`, `LFO`, `ADSR`, `PWM`, `Cutoff`, `Resonance`).

---

## 2. Tabla de Enrutamiento por Tarea (`Qué leer según tu tarea`)

| Si vas a trabajar en... | Lee primero (SSOT) | Complemento puntual |
|---|---|---|
| **Synth Factory v3 (contrato único, LEGO DSP, runtime y bancos)** | [factory/README.md](factory/README.md) | [01_ROADMAP_SYNTH_FACTORY.md](factory/01_ROADMAP_SYNTH_FACTORY.md) · [04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md](factory/04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md) |
| **Crear, migrar o certificar un sinte (`synth:new` / `synth:certify`)** | [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](factory/09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) | [GUIA_CREACION_SINTETIZADORES.md](architecture/GUIA_CREACION_SINTETIZADORES.md) · [SUITE_COMPLIANCE_CHECKLIST.md](architecture/SUITE_COMPLIANCE_CHECKLIST.md) |
| **Estado maestro de flota, Tier-1 (`T1–T6`) y backlog abierto** | [ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md](status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) | [12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md](factory/12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md) |
| **Wrapper nativo sin JUCE (`CLAP`/VST3/AU/Standalone, `SynthFactory.cmake`)** | [PLUGIN_WRAPPER_DRY_STANDARD.md](architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) | [PLUGIN_WRAPPER_INTEGRATION_GUIDE.md](integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) |
| **Integrar motor en `ABDMCX0X` + Standalone Dual-Host** | [SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md](architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) | [SYNTH_ENGINE_INTEGRATION_GUIDE.md](integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) |
| **DSP RT-Safety, calidad de audio y filtros/LFO/ADSR/LUT** | [CALIDAD_Y_ESTANDARES_VST3.md](architecture/CALIDAD_Y_ESTANDARES_VST3.md) | [ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md](dsp/ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md) · [LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md](dsp/LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md) |
| **Efectos DSP y Rack FX 19''** | [FX_RACK_CHASSIS_STANDARD.md](architecture/FX_RACK_CHASSIS_STANDARD.md) | [FX_FACEPLATES_AND_MODAL_INTEGRATION.md](integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) · [EFECTOS_CATALOGO_EMULACION.md](dsp/EFECTOS_CATALOGO_EMULACION.md) |
| **Efectos MIDI y Faceplates MIDI** | [MIDI_EFFECTS_GUIDE.md](dsp/MIDI_EFFECTS_GUIDE.md) | [MIDI_EFFECTS_CREATION_AND_INTEGRATION.md](integration/MIDI_EFFECTS_CREATION_AND_INTEGRATION.md) |
| **Workspace Disk-First y `UnifiedBankModal`** | [WORKSPACE_DISK_FIRST_STANDARD.md](architecture/WORKSPACE_DISK_FIRST_STANDARD.md) | [BANK_MANAGER_INTEGRATION.md](integration/BANK_MANAGER_INTEGRATION.md) |
| **WebUI (`UnitKit v2/v3`, `WebFrame v2`, 20 temas, iconos, `i18n`)** | [UNIT_UI_KIT_AND_SHELL_GUIDE.md](ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) · [05_INTERFACES_VISUALES_UNITKIT_V3.md](factory/05_INTERFACES_VISUALES_UNITKIT_V3.md) | [STYLES_GUIDE.md](ui-ux/STYLES_GUIDE.md) · [ICONS_GUIDE.md](ui-ux/ICONS_GUIDE.md) · [I18N_MULTI_LANGUAGE_STANDARD.md](architecture/I18N_MULTI_LANGUAGE_STANDARD.md) |
| **Controles base, `MidiMonitor` y modales compartidos** | [CONTROLS_CATALOG_REFERENCE.md](ui-ux/CONTROLS_CATALOG_REFERENCE.md) | [SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md](ui-ux/SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md) · [SYNTH_NAVBAR.md](ui-ux/SYNTH_NAVBAR.md) |
| **Puente WebView, gestos y WASM AudioWorklet (`wasm:stamp`)** | [WEBVIEW_BRIDGE_PROTOCOL.md](integration/WEBVIEW_BRIDGE_PROTOCOL.md) | [PARAMETER_GESTURES.md](integration/PARAMETER_GESTURES.md) · [WASM_DSP_BUILD_GUIDE.md](integration/WASM_DSP_BUILD_GUIDE.md) |
| **Contratos `CDD v2.0`, `State Envelope v2`, Codegen y SysEx** | [COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) | [REGISTRY_CODEGEN.md](integration/REGISTRY_CODEGEN.md) · [DEPRECATION_POLICY.md](architecture/DEPRECATION_POLICY.md) §5 |
| **Reusar piezas compartidas (`DspCore`, `SynthCore`, `TapeTools`)** | [PIEZAS_ESTANDAR_ABDSHARED.md](integration/PIEZAS_ESTANDAR_ABDSHARED.md) | [MODULE_CATALOG.md](architecture/MODULE_CATALOG.md) |
| **CI Multi-OS (`0 €`), `Tier1Gate`, `pluginval` 10 y Seguridad** | [PLUGINVAL_Y_CONVENCIONES_CI.md](architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) · [07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md](factory/07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md) | [SECURITY_STANDARDS.md](architecture/SECURITY_STANDARDS.md) · [CLEAN_MACHINE_VERIFICATION_CHECKLIST.md](integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) |
| **Consola `/admin/`, Portal `ABDSynthsWeb`, Releases y `ABDPluginManager`** | [10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md](factory/10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md) · [11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md](factory/11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md) | [AUTO_UPDATER_RELEASES.md](integration/AUTO_UPDATER_RELEASES.md) · [BUILD_AND_PACKAGING_GUIDE.md](integration/BUILD_AND_PACKAGING_GUIDE.md) |
| **Scripts CLI (`abd-tools.mjs`), Auditor y Snapshots** | [SCRIPTS_AND_TOOLING_GUIDE.md](integration/SCRIPTS_AND_TOOLING_GUIDE.md) | [08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md](factory/08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md) |

> **Nota para LLMs:** No cargues `decisions/` (`ADR-*`) salvo para entender por qué se rechazó una alternativa, ni `projects/` salvo que estés trabajando en ese producto concreto.

---

## 3. Lista Negra de Patrones Deprecados (`NO GENERAR`)

| Patrón obsoleto / prohibido | Sustituto canónico vigente |
|---|---|
| `juce_*`, `APVTS`, `PluginProcessor`, `juce_add_plugin`, `juce_add_binary_data` | `ABDShared::PluginWrapper` (`SynthFactory.cmake`, `PluginEngineBase`, `FlatParamStore`, `embed_resources.py`) |
| `Code/WebView2Bridge/`, `JuceWebView2Component`, `ResourceProvider` | `ChocWebViewHost` + `window.__ABD_BRIDGE__` + `Utils/WebViewBridgeClient.js` |
| `ABDBankManagerCore` C++ JUCE, `iframe` (`bankwebui://`), `Scripts/sync_bankmanager.js` | `BanksWorkspaceService` + `BanksWorkspaceSeeder` + `UnifiedBankModal` + `WorkspaceGateModal` |
| `Source/State/parameters_schema.json` o `Scripts/registry_generator.js` por repo | `ABDShared/Contracts/<modelo>_parameter_spec.json` + `ABDShared/Scripts/registry/cli.mjs` (`--cpp` / `--js` / `--check`) |
| Barrel imports monolíticos (`@abdsynths/shared/components`, `.../synth-engines`, `.../styles`) en standalones | Sub-paths directos (`standalone-host`, `components/unit-kit`, `styles/core` + `<tema>.css`) + `import()` dinámico |
| Wrappers `ABD*.js`, `panelFactory.js`, `Components/vuMeter.js`, `VirtualKeyboardDrawer`, `enhanceRangeInputs.js` | `UnitKit v2/v3` (`mountKitSpecCell`), `CompactStereoVu` / `StereoVuMeter`, `@abdsynths/midi-keyb` fijo abajo |
| Rutas heredadas previas a `ABDShared/` (`Styles/` separado, `Assets/assets/`) | `ABDShared/Code/`, `ABDShared/Components/`, `ABDShared/Contracts/`, `ABDShared/Assets/` (`Assets/styles/`), `ABDShared/Scripts/` |
