# Router LLM — Punto de Entrada Rápido (`ABDShared/Docs`)

> **Tipo:** Índice / Router LLM · **Alcance:** Toda la suite `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-22`)

Lee **solo** este archivo primero antes de abrir documentación extensa. Enruta cada tarea de ingeniería a los 1–3 documentos propietarios (SSOT) vigentes sin cargar actas históricas (`decisions/`) ni documentación de otros productos (`projects/`).

---

## 1. Invariantes Duros Vigentes (`2026-12`)

- **0 % JUCE en los 20 instrumentos y hosts de la suite (`ADR-010` + `ADR-012`):** usar `ABDShared::PluginWrapper` (`IPluginEngine` / `PluginEngineBase`, `CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper` + `miniaudio`/`libremidi` Standalone + `CHOC WebView` con `window.__ABD_BRIDGE__`). Prohibido `juce_*`, `APVTS`, `juce_add_binary_data`, `WebView2Bridge` (este último aislado bajo `ABDSHARED_ENABLE_LEGACY_WEBVIEW2_BRIDGE=OFF` solo para el host ARA/LV2 de `ABDAudioLab`).
- **100 % Disk-First (`ADR-011`):** todo instrumento exige `WORKING FOLDER` (`suite_config.json` `banksRootDir`) al arrancar mediante `WorkspaceGateModal` + `BanksWorkspaceService` + `BanksWorkspaceSeeder` (`< 2 MB` embebido en binario; `>= 2 MB` adjunto en `FactoryBanks/<Modelo>/`). La UI de bancos es `UnifiedBankModal` Zero-Iframe (prohibido `iframe` / `bankwebui://` / `sync_bankmanager.js`).
- **Dual-Host & `UnitKit v2` (`ADR-008`):** 4 capas asépticas (`ISoundEngine`, `<engine>Blocks.js`, `UnitEngineShell`/`UnitFxShell`, `StandaloneSynthShell`). Layout `100vh` responsive por defecto con teclado `@abdsynths/midi-keyb` + `mountKeyboardMasterStrip` abajo; `mountFitStage` **solo** para réplicas 1:1 rígidas. `0` overrides en `ABDMCX0X` (`skin: 'ms2000'`) vs `registerUnitOverride` en standalones icónicos.
- **Contratos `CDD v2.0` (`ADR-004`):** `SymBipolar` con centro exacto `0.5` (`wireZeroCenter`), generación única vía `Scripts/registry/cli.mjs` (`--cpp` / `--js` / `--check`), y gestos atómicos (`createGestureTracker` + `WebViewBridgeClient`).
- **RT-Safety C++20:** `0` asignaciones de heap, `0` mutex bloqueantes, `0` I/O y `0` logs en `renderBlock()`/`processMidiEvent()`. Usar `SpscQueue<T>` con `static_assert(std::is_trivially_copyable_v<T>)`, `std::try_to_lock` sobre `engineMutex_`, `pendingProgramChange_` atómico, FTZ/DAZ explícito y `os.imbue(std::locale::classic())` en JSON.
- **Límites de código y estilo:** C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; `0` literales `#hex`/`rgb()`/`rgba()` en CSS/JS compartido; `0` emojis Unicode en UI/docs; `i18n` ES/EN sin traducir acrónimos DSP (`VCF`, `LFO`, `ADSR`, `PWM`, `Cutoff`, `Resonance`).

---

## 2. Tabla de Enrutamiento por Tarea (`Qué leer según tu tarea`)

| Si vas a trabajar en... | Lee primero (SSOT) | Complemento puntual |
|---|---|---|
| **Synth Factory v3 (contrato único, LEGO DSP, runtime y bancos)** | [factory/README.md](factory/README.md) | [01_ROADMAP_SYNTH_FACTORY.md](factory/01_ROADMAP_SYNTH_FACTORY.md) · [04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md](factory/04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md) |
| **Crear, migrar o certificar un sinte (`synth:new` / `synth:certify`)** | [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](factory/09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) | [GUIA_CREACION_SINTETIZADORES.md](architecture/GUIA_CREACION_SINTETIZADORES.md) · [SUITE_COMPLIANCE_CHECKLIST.md](architecture/SUITE_COMPLIANCE_CHECKLIST.md) |
| **Wrapper nativo sin JUCE (`CLAP`/VST3/AU/Standalone)** | [PLUGIN_WRAPPER_DRY_STANDARD.md](architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) | [PLUGIN_WRAPPER_INTEGRATION_GUIDE.md](integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) |
| **Integrar motor en `ABDMCX0X` + Standalone Dual-Host** | [SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md](architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) | [SYNTH_ENGINE_INTEGRATION_GUIDE.md](integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) |
| **DSP RT-Safety, calidad de audio y filtros/LFO/ADSR/LUT** | [CALIDAD_Y_ESTANDARES_VST3.md](architecture/CALIDAD_Y_ESTANDARES_VST3.md) | [ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md](dsp/ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md) · [LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md](dsp/LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md) |
| **Efectos DSP y Rack FX 19''** | [FX_RACK_CHASSIS_STANDARD.md](architecture/FX_RACK_CHASSIS_STANDARD.md) | [FX_FACEPLATES_AND_MODAL_INTEGRATION.md](integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) · [EFECTOS_CATALOGO_EMULACION.md](dsp/EFECTOS_CATALOGO_EMULACION.md) |
| **Efectos MIDI y Faceplates MIDI** | [MIDI_EFFECTS_GUIDE.md](dsp/MIDI_EFFECTS_GUIDE.md) | [MIDI_EFFECTS_CREATION_AND_INTEGRATION.md](integration/MIDI_EFFECTS_CREATION_AND_INTEGRATION.md) |
| **Workspace Disk-First y `UnifiedBankModal`** | [WORKSPACE_DISK_FIRST_STANDARD.md](architecture/WORKSPACE_DISK_FIRST_STANDARD.md) | [BANK_MANAGER_INTEGRATION.md](integration/BANK_MANAGER_INTEGRATION.md) |
| **WebUI (`UnitKit v2`, `WebFrame v2`, tokens, iconos, `i18n`)** | [UNIT_UI_KIT_AND_SHELL_GUIDE.md](ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) · [WEB_FRONTEND_FRAMEWORK.md](ui-ux/WEB_FRONTEND_FRAMEWORK.md) | [STYLES_GUIDE.md](ui-ux/STYLES_GUIDE.md) · [ICONS_GUIDE.md](ui-ux/ICONS_GUIDE.md) · [I18N_MULTI_LANGUAGE_STANDARD.md](architecture/I18N_MULTI_LANGUAGE_STANDARD.md) |
| **Controles base y modales compartidos** | [CONTROLS_CATALOG_REFERENCE.md](ui-ux/CONTROLS_CATALOG_REFERENCE.md) | [SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md](ui-ux/SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md) · [SYNTH_NAVBAR.md](ui-ux/SYNTH_NAVBAR.md) |
| **Puente WebView, gestos y WASM AudioWorklet** | [WEBVIEW_BRIDGE_PROTOCOL.md](integration/WEBVIEW_BRIDGE_PROTOCOL.md) | [PARAMETER_GESTURES.md](integration/PARAMETER_GESTURES.md) · [WASM_DSP_BUILD_GUIDE.md](integration/WASM_DSP_BUILD_GUIDE.md) |
| **Contratos `CDD v2.0`, Codegen y SysEx** | [COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) | [REGISTRY_CODEGEN.md](integration/REGISTRY_CODEGEN.md) · [ABDSYNTHS_SYSEX_SPEC.md](specs/ABDSYNTHS_SYSEX_SPEC.md) |
| **Reusar piezas compartidas antes de programar** | [PIEZAS_ESTANDAR_ABDSHARED.md](integration/PIEZAS_ESTANDAR_ABDSHARED.md) | [MODULE_CATALOG.md](architecture/MODULE_CATALOG.md) |
| **QA (`pluginval` 10), CI, Seguridad y Equipo Limpio** | [PLUGINVAL_Y_CONVENCIONES_CI.md](architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) · [SECURITY_STANDARDS.md](architecture/SECURITY_STANDARDS.md) | [CLEAN_MACHINE_VERIFICATION_CHECKLIST.md](integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) |
| **Scripts CLI, Lanzador `abd-tools` y Tooling CI** | [SCRIPTS_AND_TOOLING_GUIDE.md](integration/SCRIPTS_AND_TOOLING_GUIDE.md) | [REGISTRY_CODEGEN.md](integration/REGISTRY_CODEGEN.md) · `Scripts/abd-tools.mjs` |

> **Nota para LLMs:** No cargues `decisions/` (`ADR-*`) salvo para entender por qué se rechazó una alternativa, ni `projects/` salvo que estés trabajando en ese producto concreto.

---

## 3. Lista Negra de Patrones Deprecados (`NO GENERAR`)

| Patrón obsoleto / prohibido | Sustituto canónico vigente |
|---|---|
| `juce_*`, `APVTS`, `PluginProcessor`, `juce_add_plugin`, `juce_add_binary_data` | `ABDShared::PluginWrapper` (`IPluginEngine` / `PluginEngineBase`, `FlatParamStore`, `abd_add_synth_plugin`, `embed_resources.py`) |
| `Code/WebView2Bridge/`, `JuceWebView2Component`, `ResourceProvider` | `ChocWebViewHost` + `window.__ABD_BRIDGE__` + `Utils/WebViewBridgeClient.js` |
| `ABDBankManagerCore` C++ JUCE, `iframe` (`bankwebui://`), `Scripts/sync_bankmanager.js` | `BanksWorkspaceService` + `BanksWorkspaceSeeder` + `UnifiedBankModal` + `WorkspaceGateModal` |
| `ABDShared::AudioComparator`, `ABDShared::LcdDisplay`, `ABDShared::ScopeWebAssets`, `ABDShared::StudioTopologyAssets`, `ABDShared::MidiKeyboardCpp` | `ABDAudioLab_Cli.exe`, `mountUniversalLcd` + `Code/SynthCore/Lcd*Formatter.h`, `@abdsynths/scope` + `ScopeCoreHeaders`, `@abdsynths/midi-keyb` |
| `Scripts/registry_generator.js` por repositorio | `ABDShared/Scripts/registry/cli.mjs` (`--cpp` / `--js` / `--check`) |
| Wrappers `ABD*.js`, `panelFactory.js`, `Components/vuMeter.js`, `VirtualKeyboardDrawer`, `enhanceRangeInputs.js` | `UnitKit v2` (`mountKitSpecCell`), `CompactStereoVu` / `StereoVuMeter`, `@abdsynths/midi-keyb` fijo abajo |
| Rutas `ABDSharedCode/` o `ABDSharedAssets/` | `ABDShared/Code/`, `ABDShared/Components/`, `ABDShared/Contracts/`, `ABDShared/Assets/`, `ABDShared/Styles/` |
