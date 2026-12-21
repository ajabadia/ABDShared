# Checklist Maestro de Cumplimiento Técnico de la Suite (`ABDSynths`)

> **Tipo:** Estándar (checklist verificable) · **Alcance:** Todos los sintetizadores, efectos y hosts de `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-21`)  
> **Origen:** Extraído y destilado de la auditoría transversal `CHECKLIST_MAESTRO_ESTANDARES_SUITE.md` (`_Deprecados/Docs/`).

Checklist operativo único para validar cualquier instrumento o PR antes de darlo por terminado. Cada bloque enlaza a su documento propietario SSOT.

---

## A. Arquitectura Dual-Host y Estructura de Proyecto
- [ ] **4 capas asépticas:** motor C++20 `ISoundEngine` en `ABDShared/Code/SynthEngines/` (`0 %` JUCE), `<engine>Blocks.js`, `UnitEngineShell` en `ABDMCX0X` y `StandaloneSynthShell` en standalone ([SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md)).
- [ ] **Registro único SSOT:** `<engine>Blocks.js` + `registerEngineDefinition` + `UNIFIED_COMMON_SPECS` (17 controles) + alta en `CMakeLists.txt`, `wasm/CMakeLists.txt`, `engineMetadata.js` y `MODEL_COVERS` ([SYNTH_ENGINE_INTEGRATION_GUIDE.md](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md)).
- [ ] **4 archivos obligatorios en raíz del repo:** `README.md`, `CHANGELOG.md`, `HANDOFF.md`, `ROADMAP.md` ([GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) §0).
- [ ] **Sin copias ni forks (`Zero-Fork`):** consumo exclusivo vía `@abdsynths/shared` (`workspace:*`) y `add_subdirectory(... ABDShared/Code)` ([MODULAR_PACKAGES_STANDARD.md](MODULAR_PACKAGES_STANDARD.md)).

## B. `PluginWrapper` (`0 %` JUCE) y Multi-Plataforma
- [ ] **Targets nativos:** `abd_add_synth_plugin` en `dry/CMakeLists.txt` compilando `CLAP`, `VST3`, `AUv2`, `VST2` (si aplica) y `Standalone` (`miniaudio` + `libremidi` + `CHOC`) ([PLUGIN_WRAPPER_DRY_STANDARD.md](PLUGIN_WRAPPER_DRY_STANDARD.md), [PLUGIN_WRAPPER_INTEGRATION_GUIDE.md](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md)).
- [ ] **Motor puro `<synth>_core_pure`:** `PhaseReal` (`double` por defecto; `float` bajo `ABD_EMBEDDED_FLOAT32=1`), `FlatParamStore`, `-fno-exceptions -fno-rtti` viable en perfil embebido ([GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) §4.9).
- [ ] **Portabilidad Windows:** `WebView2` estático (`0` dependencias de `WebView2Loader.dll`), `UserDataFolder` por PID en `%APPDATA%/ABDSynths/<plugin>/WebView2`, `WebUI/dist/` embebido vía `embed_resources.py` y verificado con `verify_embedded_bundle.mjs` ([CLEAN_MACHINE_VERIFICATION_CHECKLIST.md](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md)).

## C. DSP RT-Safety y Calidad de Audio
- [ ] **Zero-Allocation & Lock-Free RT:** `0` `new`/`malloc`/`std::vector::resize`/`std::string`/`std::mutex`/I/O/`printf` en `renderBlock()` y `processMidiEvent()`. `SpscQueue<T>` con `static_assert(std::is_trivially_copyable_v<T>)` ([CALIDAD_Y_ESTANDARES_VST3.md](CALIDAD_Y_ESTANDARES_VST3.md) §1).
- [ ] **Sincronización RPC ↔ Audio:** `engineMutex_` con `std::try_to_lock` en audio thread; `pendingProgramChange_` atómico fuera del lazo RT; telemetría publicada por `std::atomic`; `os.imbue(std::locale::classic())` al formatear JSON ([GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) Apéndice E).
- [ ] **Estabilidad numérica:** FTZ/DAZ explícito al entrar a `renderBlock()`, sin NaN/Inf, anti-zipper en parámetros continuos, limpieza de integradores en *voice stealing*, colas de delay/reverb activas en bypass y NRPN con aislamiento por canal + timeout 500 ms ([CALIDAD_Y_ESTANDARES_VST3.md](CALIDAD_Y_ESTANDARES_VST3.md) §§2–7).
- [ ] **Reutilización `DspCore` / `SynthCore` / `DspEffects` / `LutDSP`:** usar módulos promovidos (`DspJunoVCF`, `DspMoogLadder`, `DspKorgMS20`, `EnvelopeAnalog`, `LfoAnalog`, `GrooveArpeggiator`, `ControlSequencer`, `ModMatrixT`, `PolymorphicFxChassis`, `FilterLut`) antes de escribir código nuevo ([PIEZAS_ESTANDAR_ABDSHARED.md](../integration/PIEZAS_ESTANDAR_ABDSHARED.md)).

## D. Contratos `CDD v2.0`, Gestos y SysEx
- [ ] **CDD v2.0 & Codegen:** diccionario validado contra `parameter_dictionary.schema.json` v2.0.0, `SymBipolar` con `wireZeroCenter`, artefactos generados con `Scripts/registry/cli.mjs --cpp --js` y verificados con `--check` ([COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md), [REGISTRY_CODEGEN.md](../integration/REGISTRY_CODEGEN.md)).
- [ ] **Gestos de automatización:** un arrastre = un gesto (`beginGesture` / `endGesture`) vía `createGestureTracker` + `WebViewBridgeClient` + `CLAP_EVENT_PARAM_GESTURE_BEGIN/END`, con cierre automático en `pointercancel`/`blur`/`pagehide` ([PARAMETER_GESTURES.md](../integration/PARAMETER_GESTURES.md)).
- [ ] **SysEx & Hardware:** validación estricta de longitud/checksum antes de escribir estado, sin allocs en el codec y pruebas de *round-trip* ([ABDSYNTHS_SYSEX_SPEC.md](../specs/ABDSYNTHS_SYSEX_SPEC.md)). Todo sinte que incluya `buildStandardHardwareSubmenu` debe cablear las tres acciones (`scanHardware`, `sendBulkDump` y `fetchBulkDump`).

## E. `UnitKit v2`, `WebFrame v2`, Tokens, Iconos e `i18n`
- [ ] **Layout & Identidad:** `100vh` responsive por defecto (`mountFitStage` solo en réplicas 1:1 rígidas); `0` overrides en `ABDMCX0X` (`skin: 'ms2000'`) vs `registerUnitOverride` en standalones; temas Claro/Oscuro registrados en `themeCatalog.js` ([UNIT_UI_KIT_AND_SHELL_GUIDE.md](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md)).
- [ ] **Modales & Z-Index:** todos los modales y ventanas flotantes sobre `WebFrame v2` (`createModalDialog`, `<dialog>`, LIFO `Escape`, escala `z-index`) ([WEB_FRONTEND_FRAMEWORK.md](../ui-ux/WEB_FRONTEND_FRAMEWORK.md)).
- [ ] **NavBar, 16 Pads y Tabs:** `SynthNavBar` con `brand: { title, subtitle }`, `Undo/Redo`, único modal de ajustes (`openAudioMidiSettings`), `MpcPadModal` con `allowedModes` + `setPointerCapture` + `stopAllRolls()`, y tabs contextuales ocultas filtradas en navegación por teclado. En standalones mantener la barra canónica de `UnitEngineShell` (`showTabBar` activo), pasar **`showPresetsTab: false`** (la pestaña `Explorar` es exclusiva de `ABDMCX0X`; en standalones se navega con `BANCOS`/`UnifiedBankModal` y el LCD superior) y no duplicar botones de pestañas en `topLcdBar.js` ([SYNTH_NAVBAR.md](../ui-ux/SYNTH_NAVBAR.md), [GUIA_CREACION_SINTETIZADORES.md](GUIA_CREACION_SINTETIZADORES.md) Apéndice E).
- [ ] **Higiene de código y tokens:** C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; `0` `#hex`/`rgb()`/`rgba()` literales en CSS/JS; `0` emojis Unicode (solo SVGs de `ABDShared/Assets/icons/`); `i18n` ES/EN con acrónimos DSP invariables ([STYLES_GUIDE.md](../ui-ux/STYLES_GUIDE.md), [ICONS_GUIDE.md](../ui-ux/ICONS_GUIDE.md), [I18N_MULTI_LANGUAGE_STANDARD.md](I18N_MULTI_LANGUAGE_STANDARD.md)).

## F. Workspace Disk-First, `BankManager` y Componentes
- [ ] **Gate & Seeding:** `WorkspaceGateModal` bloqueante al arrancar si falta `WORKING FOLDER`, `ensureModelWorkspace` (`< 2 MB` embebido vs `>= 2 MB` en `FactoryBanks/<Modelo>/`), y `UnifiedBankModal` Zero-Iframe con `createWorkspacePropertiesSaver` ([WORKSPACE_DISK_FIRST_STANDARD.md](WORKSPACE_DISK_FIRST_STANDARD.md), [BANK_MANAGER_INTEGRATION.md](../integration/BANK_MANAGER_INTEGRATION.md)).
- [ ] **Carátulas y manifiestos de bancos (BankManager):** todo banco `.abdbank` debe llevar su carátula WebP embebida (`coverWebpDataUrl` en `manifest.json`) y/o sidecar en `_covers/`, decodificar tanto `tones` como `drumKits` devolviendo `presetNames` (vía `abdbankManifest.js`) y renderizar carátula en lista y cabecera de detalle de `UnifiedBankModal` / `ABDBankManager`.
- [ ] **Componentes transversales:** `mountUniversalLcd` (`DisplayStateBus` `P0..P4`), `DiagnosticProbe` 440 Hz, `ScopeCoreHeaders` + `@abdsynths/scope`, `AboutDialog` + `AutoUpdater`, `@abdsynths/midi-keyb` + `mountKeyboardMasterStrip`, `ModMatrix v2` y `PerformanceDeck` según corresponda.

## G. WASM & `AudioWorklet`
- [ ] **Build único:** compartido mediante `DspSources.cmake` y `abd_add_wasm_plugin` (`WasmWrapper.cmake`), `-s SINGLE_FILE=1`, `-s MALLOC=emmalloc`, `HEAPF32`/`HEAPU8`, PRNG determinista con semilla fija (`0` entropía de sistema) y `0` allocs en `process()` ([WASM_DSP_BUILD_GUIDE.md](../integration/WASM_DSP_BUILD_GUIDE.md)).

## H. Seguridad (`S1..S12`), QA (`pluginval` 10) y Release
- [ ] **Frontera C++ & Archivos:** validar `std::isfinite`, rangos y IDs de parámetro; prevenir path traversal (`std::filesystem::weakly_canonical`) y Zip-Slip en `.abdbank`/`.zip`; validación estricta de muestras en `SafeSampleLoader` ([SECURITY_STANDARDS.md](SECURITY_STANDARDS.md)).
- [ ] **Gates automáticos:** `ctest` / tests C++ (`RtAllocationGuard` `0` allocs en 500 bloques), `vitest`, `eslint`, `Scripts/registry/cli.mjs --check`, `audit_line_limits.py`, `pluginval --strictness-level 10`, `sync_obsidian_docs.py --check` y acta de equipo limpio Windows 11 ([PLUGINVAL_Y_CONVENCIONES_CI.md](PLUGINVAL_Y_CONVENCIONES_CI.md), [CLEAN_MACHINE_VERIFICATION_CHECKLIST.md](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md)).
