# Guía Maestra de Creación de Sintetizadores `ABDSynths`

> **Tipo:** Blueprint · **Alcance:** Creación de sintetizadores, motores embebibles, efectos y aplicaciones de audio en `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-25`)

Blueprint reutilizable para crear instrumentos virtuales de la suite **`ABDSynths`** sobre **`ABDShared::PluginWrapper`** (`CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper` + `CHOC WebView` + `miniaudio` + `libremidi`), motores `ISoundEngine` en `ABDShared/Code/SynthEngines/<Modelo>/`, `UnitKit v2` en `WebUI/` y compilación `WASM` AudioWorklet (**0 % JUCE**, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)).

> **Runbook operativo `Synth Factory v3`:** para crear un instrumento nuevo con `abd-tools synth:new` o migrar/certificar un repositorio Zero-JUCE con `abd-tools synth:certify`, sigue paso a paso [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](../factory/09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md).

---

## 0. Documentación Obligatoria, Git y Tests

### 0.1 Los Cuatro Documentos Obligatorios desde el Día 1

| Archivo | Propósito | Cuándo actualizar |
|---|---|---|
| `README.md` | Visión general, características, build y plataformas | En cada fase entregada |
| `CHANGELOG.md` | Historial semántico por versión (sin reescribir pasado) | En cada tag / release |
| `HANDOFF.md` | Contexto técnico, decisiones, incidencias y siguientes pasos | Al cerrar cada fase o sesión |
| `ROADMAP.md` | Fases 0–5 con Definition of Done y checkboxes | En cada fase entregada |

### 0.7 Reglas de Git
> **SSOT:** convenciones `<type>(<scope>): <desc>`, historial lineal, `git tag -a` y checklist previo a commit en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §3.

### 0.8 Requisitos de Tests por Fase
Toda fase exige tests autocontenidos (0 skips silenciosos, sin rutas externas ni telemetría falsa, [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §1.1):
- **C++ puro / Catch2 (`Tests/`):** verificación NaN/Inf, curvas de filtro/envolvente, roundtrip SysEx (`encode -> decode`), asignación `0 allocs` (`RtAllocationGuard`), resiliencia a `sampleRate` (44.1–192 kHz) y bloques (`32..4096`).
- **WebUI (`WebUI/tests/` con Vitest):** validación de esquema de parámetros (`cli.mjs --check`), normalización, paridad bidireccional DSP <-> UI y roundtrip del bridge (`bridgeWasm.test.js` / `bridgeCore.test.js`).

---

## 1. Visión General de Arquitectura (0 % JUCE)

### 1.1 Los Cuatro Roles del Instrumento
1. **Synth Engine:** síntesis DSP en tiempo real (`ISoundEngine` / `IPluginEngine`).
2. **MIDI Controller:** envío de CC/NRPN/SysEx hacia hardware externo.
3. **MIDI Receiver:** recepción bidireccional desde hardware con supresión de eco.
4. **Bank Manager Unificado:** gestión en disco (`<SuiteWorkspaceRoot>`) e importación/exportación `.abdbank` y `.syx`.

### 1.2 Arquitectura en Capas

```text
+-------------------------------------------------------------------+
|  WebUI (CHOC WebView2 / WKWebView / WebKitGTK / Browser PWA)      |
|  UnitKit v2 (StandaloneSynthShell / UnitEngineShell) + ParamStore |
|  Bridge IPC: window.__ABD_BRIDGE__  |  AudioWorklet (WASM)        |
+-------------------------------------------------------------------+
|  ABDShared::PluginWrapper (C++20, 0% JUCE, SDKs/ vendoreados)     |
|  CLAP (ClapPluginInstance) -> VST3 / AUv2 (clap-wrapper) / VST2   |
|  StandaloneHost (miniaudio + libremidi + CHOC DesktopWindow)      |
+-------------------------------------------------------------------+
|  Adaptador del Sintetizador (IPluginEngine + ParamDescriptor[])   |
+-------------------------------------------------------------------+
|  Motor Puro (ABDShared/Code/SynthEngines/<Modelo>/, C++20)        |
|  DspCore + SynthCore + DspEffects + LutDSP (0% dependencias host) |
+-------------------------------------------------------------------+
```

### 1.3 Destinos Soportados y Stack
- **Desktop (Windows x64/x86, macOS Universal `x86_64;arm64`, Linux):** `CLAP`, `VST3`, `AUv2` (macOS), `VST2` legacy y `Standalone` vía `ABDShared::PluginWrapper`.
- **Web (PWA):** Emscripten -> `AudioWorklet` (`WasmPluginBridge.cpp` + `WasmWrapper.cmake`).
- **SBC Linux ARM64 (Raspberry Pi 5 / 4 / 400 / Zero 2 W):** binario headless nativo (ALSA/JACK/PipeWire + RawMIDI).
- **MCU Bare-Metal (M-VAVE FM-1 `AC7911B`/`pi32v2`, Daisy Seed / STM32H7):** firmware estático (`float32`, `-fno-exceptions -fno-rtti`).

---

## 2. Estructura Canónica del Proyecto *Thin-Shell* (`SynthFactory.cmake`)

Generada automáticamente por `node ../ABDShared/Scripts/abd-tools.mjs synth:new` (referencia maestra: `ABDRD50`):

```text
ABD<SYNTH_NAME>/
├── synth.manifest.json                  # Manifiesto v1.0.0 (identidad, motor, tema, bancos, tools)
├── build.bat                            # Wrapper 10 líneas -> `abd-tools.mjs synth:build`
├── package.json / vite.config.js / vitest.config.js  # Usa createSynthViteConfig / createSynthVitestConfig
├── CMakeLists.txt                       # Tests headless C++20 (`abd_add_synth_headless_test`)
├── DspSources.cmake                     # Lista única de fuentes C++20 (compartida por dry/ y wasm/)
├── README.md / CHANGELOG.md / HANDOFF.md / ROADMAP.md
├── dry/
│   └── CMakeLists.txt                   # `abd_declare_synth_engine` + `abd_declare_synth_plugin_from_manifest` + `abd_add_synth_tier1_gate`
├── Source/
│   ├── Engine/                          # Voice Blueprint C++20 (o enlace a ABDShared::*Synth)
│   ├── Generated/ParameterRegistry.gen.h# [GENERADO por ABDShared/Scripts/registry/cli.mjs desde Contracts/]
│   └── Plugin/<Class>PluginAdapter.h/.cpp # Hereda PluginEngineBase + AudioPatchMailbox
├── Tests/
│   ├── fixtures/golden_audio.json       # Baseline determinista para Tier1Gate
│   └── *Tests.cpp / *.test.js           # AdapterTests, AudioThreadSafety, DrySmoke, suiteCompliance
├── WebUI/
│   ├── index.html                       # Incluye .abd-boot-splash + favicon.png
│   └── src/
│       ├── main.js                      # Bootstrap (< 150 L) -> mountStandaloneSynthApp()
│       ├── bridge/                      # createUniversalSynthBridge() / WASM
│       ├── contracts/registry.gen.js    # [GENERADO por ABDShared/Scripts/registry/cli.mjs]
│       ├── panel/                       # Panel UnitKit v2/v3 (< 200 L/archivo)
│       └── styles/<id>-standalone.css   # @abdsynths/shared/styles/core + themes/<modelo>.css (0 #hex)
└── wasm/
    └── CMakeLists.txt / build_wasm.bat  # Enlaza DspSources.cmake con `abd_add_wasm_plugin` (WasmWrapper.cmake)
```

- **Motor DSP compartido:** vive en `ABDShared/Code/SynthEngines/<Modelo>/` cuando es reutilizable por `ABDMCX0X` y otros hosts; la UI canónica embebible vive en `ABDShared/Components/SynthEngines/<Modelo>/`.
- **Embebido WebUI en CMake:** `abd_add_synth_plugin(...)` invoca `embed_resources.py` excluyendo `*.abdbank` del binario nativo. Véase [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md).

---

## 3. Sistema de Registro de Parámetros (CDD v2.0)

> **SSOT:** especificación `CDD v2.0`, reglas de `sysexOffset` / normalización (`Exp`, `Pow`, `SymBipolar`, `Lut`), generación centralizada (`ABDShared/Scripts/registry/cli.mjs`) y artefactos (`ParameterRegistry.gen.h`, `Conversion.gen.h`, `registry.gen.js`, `parameter-registry.data.json`) en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md), [`REGISTRY_CODEGEN.md`](../integration/REGISTRY_CODEGEN.md) y [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md). Prohibido mantener generadores `registry_generator.js` locales por sinte.

---

## 4. Diseño del Motor DSP

### 4.0 Arquitectura Composicional Primero (Dual-Kit `ABDShared`)
Prohibido reimplementar bloques DSP estándar localmente. Ensamblar siempre desde `ABDShared`:
- **`ABDShared::DspCore` (`Code/DspCore/`):** `DspMath.h` (paridad Native <-> WASM sin `libm`), `JunoVCF_ZDF.h`, `MoogLadderVCF.h`, `KorgMS20VCF.h`, `MultiModeFilter.h`, `MinimalWavCodec.h`.
- **`ABDShared::SynthCore` (`Code/SynthCore/`):** `PolyBLEP`, `OscVcoMinMg`, `ADSREnvelope`, `LFO`, `PortamentoGlide`, `GrooveArpeggiator`, `ChordEngine`, `FlatParamStore.h`, `LinearSmoother.h`, `NrpnCodec.h`, `MidiEffects/`.
- **`ABDShared::LutDSP` (`Code/LutDSP/`):** evaluación SIMD de curvas medidas.
- **`ABDShared::DspEffects` (`Code/DspEffects/`):** `FxEngine`, `PolymorphicFxChassis`, BBD choruses, FDN/Zita/Roland/MS2000 delays y reverbs, `MasterSafetyLimiter`.

Reglas: cada `.h`/`.cpp` `< 300` líneas; promover bloques genéricos según [`DSP_MODULE_PROMOTION_WORKFLOW.md`](DSP_MODULE_PROMOTION_WORKFLOW.md); implementar `abd::engines::ISoundEngine` en `Code/SynthEngines/<Modelo>/` según [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).

### 4.8 Clean-Room DSP: Fórmulas Propias, Oráculo Offline y LUTs Generadas
1. **Fórmula analítica propia primero:** curvas de corte, resonancia, envolventes, LFOs y ganancia/pan deben implementarse con funciones matemáticas propias continuas o por tramos.
2. **ROM / hardware solo como oráculo offline:** el hardware original o su ROM se usan únicamente offline para medir pares empíricos ($0..127 \to \text{Hz}$, $\text{ms}$, coeficientes). **Terminantemente prohibido** copiar bytes, transcribir tablas de la ROM o volcar desensamblados al repositorio.
3. **Tolerancias de calibración declaradas a priori:**
   - Frecuencia de corte: error relativo $\le 1/24$ de octava ($\sim 3\,\%$) en $20\text{ Hz} - 20\text{ kHz}$.
   - Resonancia: error relativo $\le 5\,\%$.
   - Envolventes (Attack / Decay / Release): error relativo $\le 10\,\%$.
   - LFO Rate: error relativo $\le 3\,\%$.
   - Tiempos de delay / modulación: error relativo $\le 5\,\%$.
4. **LUTs solo si son generadas por código propio:** si la evaluación cerrada excede CPU, generar la LUT deterministamente en `constexpr`, `prepare()` o script documentado a partir de nuestra curva analítica. *(Excepción legacy acotada `2026-12-09`: `MS2000FirmwareTables.h` en `ADR-004`, prohibido repetir en desarrollos nuevos).*
5. **Punto único de calibración y RE Hygiene:** centralizar curvas en `*Curves.h/.cpp` o `*ParamCodec.cpp`; marcar lo no medido como `// sin medir`; prohibido incrustar offsets IDA o símbolos Ghidra `FUN_*` en C++/TS (solo en `DOCS/reverse-engineering/`); todo código y comentario técnico en **inglés**.

### 4.9 Portabilidad Multi-Plataforma (`PhaseReal`, Desktop, WASM, RPi, MCU)
Todo motor puro compila con `0 %` dependencias de plataforma (`IPluginEngine` / `ISoundEngine`), sin excepciones ni RTTI (`-fno-exceptions -fno-rtti`):
- **Frontera POD:** audio `float* left, float* right, int numSamples`; eventos MIDI POD (`MidiEvent`); parámetros en `FlatParamStore` ($O(1)$).
- **Alias de precisión obligatorio:**

```cpp
#if defined(ABD_EMBEDDED_FLOAT32)
using PhaseReal = float;
#else
using PhaseReal = double;
#endif
```

- **Acumuladores y denormales:** preferir acumuladores enteros `uint32_t` para fase de osciladores; usar `DspMath.h` en el *hot path* y limpieza explícita de denormales en integradores/feedbacks (sin depender solo de flags hardware).
- **Perfiles de compilación:**

| Perfil / Destino | Runtime | Voces (`ABD_NUM_VOICES`) | `PhaseReal` | Memoria (`ABD_EMBEDDED_STATIC`) | `ABD_FX_PROFILE` |
|---|---|---|---|---|---|
| **Desktop (`PluginWrapper`)** | CLAP / VST3 / AUv2 / Standalone | 12+ | `double` (`float32` audio) | Dinámica en `prepare()` | `FULL` |
| **Web (WASM / AudioWorklet)** | `WasmPluginBridge` | 12+ | `double` o `uint32_t` | Pre-alocada en `prepare()` | `FULL` |
| **SBC Linux ARM64 (RPi 4/5/Zero 2 W)** | Nativo ALSA/JACK/PipeWire | 12+ | `double` (NEON + FPU) | Pre-alocada en `prepare()` | `FULL` |
| **MCU (M-VAVE FM-1 `AC7911B` / STM32H7)** | Bare-metal (`-fno-exceptions -fno-rtti`) | 4–6 (`DEEP_TARGET_MODEL=0`) | `float` (`ABD_EMBEDDED_FLOAT32=1`) + `uint32_t` | Estática (`1`), 0 heap, LUTs en Flash `constexpr` | `CLASSIC_LITE` / `NONE` |

---

## 5. Seguridad en Tiempo Real (Real-Time Audio Safety)

> **SSOT:** reglas completas de zero-alloc, `SpscQueue`, atomics/RCU, FTZ/DAZ, `EngineTransportContext`, bypass con colas vivas, smoother 1-polo y voice stealing (`Re-trigger > Sustain held > Last note > FIFO`) en [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §§1–4; continuidad $C^1$ bipolar en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.3.

---

## 6. MIDI, SysEx y Workspace Disk-First

### 6.1–6.5 Protocolo SysEx, Telemetría y NRPN
- **SysEx:** `F0 [ManufacturerID] [DeviceID] [ModelID] [Command] [Data...] F7` con empaquetado 7-to-8 bits y checksum del fabricante en `ABDShared::HardwareDrivers::SysExCodec`.
- **Supresión de eco RX:** `createHardwareSyncStore` con TTL de `300 ms`.
- **Máquina de estados NRPN:** aislada por canal MIDI, reset en `CC#121`, `CC#123`, `Program Change` y timeout de `500 ms` ([`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §7.1).

### 6.6 Estándar DRY de Detección y Transporte MIDI Hardware
- **WebUI (obligatorio):** prohibido usar `navigator.requestMIDIAccess` o escáneres ad-hoc. Reutilizar `WebMidiService`, `WebMidiDiscovery` y `hardwareIdentityMatcher.js` (`@abdsynths/shared/utils/Midi/`).
- **Inyección acotada por sintetizador (obligatorio):** cada sinte importa e inyecta **únicamente** los contratos de los equipos que emula (`contracts: [...]` / `hardwareContracts: [...]` y `std::vector<HardwareContract>` en C++) para no empaquetar todo el catálogo en cada plugin. Solo herramientas multi-equipo (`ABDBankManager`, `ABDAudioLab`) cargan el catálogo completo.
- **Nativo C++:** usar `ABDShared::HardwareMidiDetect` (`LibreMidiHardwareBackend.h`, `HardwareContract.h`, `MidiHardwareBackend.h`) y `ABDShared::HardwareDrivers` (`HardwareMidiTransport.h`, `SysExCodec.h`).
- **Regla aséptica:** direcciones de memoria, capacidades (`bulk`, `dumpRequest`) y modos viven en `ModelContract` (`ABDShared/Code/BankManager/Contracts/Models/`), nunca hardcodeados en la UI.

### 6.7 Directorio de Trabajo Único (`<SuiteWorkspaceRoot>`) y CAS `_originals/`
> **SSOT:** estructura `<SuiteWorkspaceRoot>/<Marca>/<Modelo>/Banks/<Origen>/`, CAS `_originals/` + `_covers/`, ingestión de `singles.abdbank` y bloqueo sin directorio en [`WORKSPACE_DISK_FIRST_STANDARD.md`](WORKSPACE_DISK_FIRST_STANDARD.md).

---

## 7–12. Guías SSOT Transversales (WebUI, WASM, Bank Manager, CI y Release)

| Área | Documento SSOT | Contenido clave |
|---|---|---|
| **§7 WebUI (`UnitKit v2`)** | [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) | `StandaloneSynthShell`, `UnitEngineShell`, `< 200` L/archivo, `STYLES_GUIDE.md`, `CONTROLS_CATALOG_REFERENCE.md`, `WEBVIEW_BRIDGE_PROTOCOL.md` |
| **§8 WASM / AudioWorklet** | [`WASM_DSP_BUILD_GUIDE.md`](../integration/WASM_DSP_BUILD_GUIDE.md) | `WasmWrapper.cmake`, `WasmPluginBridge.cpp`, `emmalloc`, `ALLOW_MEMORY_GROWTH=1`, `INITIAL_MEMORY` (32 MB por defecto), diagnóstico AudioWorklet |
| **§9 Bank Manager** | [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md) | `UnifiedBankModal` (Zero-Iframe `ADR-011`), `allowedModels`, `ModelContract`, `BanksWorkspaceService` |
| **§10 QA & `pluginval`** | [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) | `pluginval --strictness-level 10 --timeout-ms 120000`, `RtAllocationGuard`, sonda 440 Hz (`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`) |
| **§11 Equipo Limpio & Build** | [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) | `S11.1`–`S11.12`, `verify_embedded_bundle.mjs`, `WebView2Loader.dll` embebida, firma/notarización (`BUILD_AND_PACKAGING_GUIDE.md`) |
| **§12 Cumplimiento Suite** | [`SUITE_COMPLIANCE_CHECKLIST.md`](SUITE_COMPLIANCE_CHECKLIST.md) | Checklist unificado de auditoría antes de release; ver también [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) |

---

## 14. Kickoff de Nuevo Proyecto (`PluginWrapper` + Disk-First + Boot Splash)

> **Implementación de referencia vigente (`2026-12-22`):** consultar `ABDRD50` como modelo certificado actual (`0 %` JUCE, `PluginEngineBase`, `AudioPatchMailbox`, `suiteCompliance.test.js`, `DrySmoke` + `NativeParity` + `WasmParity`, y `dry/CMakeLists.txt` + `vite.config.js` autocontenidos para clon limpio).

### Fase 0: Infraestructura
1. Crear `dry/CMakeLists.txt` con `abd_add_synth_plugin(...)` enlazando `ABDShared::PluginWrapper`.
2. Definir contrato en `ABDShared/Contracts/<modelo>_parameter_spec.json` y generar artefactos con `ABDShared/Scripts/registry/cli.mjs`.
3. Crear `build.bat` (desde `Docs/templates/build.bat.template`), `start.bat` (puerto dedicado + `nobrowser`), `README.md`, `ROADMAP.md`, `CHANGELOG.md`, `HANDOFF.md`.
4. Tests: `cli.mjs --check`, `registry.test.js`, compilación base y `ctest`.

### Fase 1: Motor DSP Puro
1. Implementar `ISoundEngine` en `ABDShared/Code/SynthEngines/<Modelo>/` ensamblando bloques de `DspCore`, `SynthCore` y `DspEffects`.
2. Declarar tolerancias clean-room (§4.8) y compilar perfil multi-plataforma (§4.9).
3. Tests: NaN/Inf, curvas de filtro/envolvente, voice stealing y `RtAllocationGuard` (`0 allocs`).

### Fase 2: MIDI, SysEx y Contratos
1. Cablear `handleRawMidi()` / `setParamByKey()` con paridad 1:1 respecto al contrato en `ABDShared/Contracts/`.
2. Registrar `<modelo>.json` en `hardwareIdentityCatalog.js` y `<modelo>_parameter_spec.json` en `parameterSpecCatalog.js`.
3. Tests: SysEx roundtrip byte-idéntico, NRPN 500 ms por canal, supresión de eco `300 ms`.

### Fase 3: WebUI (`UnitKit v2`), Disk-First y Boot Splash
1. Montar `StandaloneSynthShell` (`showTabBar: false`, `mountKeyboardMasterStrip`) y manifiesto `UnitKit v2` con paridad bidireccional DSP <-> UI (`0` controles muertos, `0` parámetros huérfanos).
2. Integrar `ensureWorkspaceGate`, `UnifiedBankModal` y `ensureModelWorkspace()` (bancos `< 2 MB` embebidos, `>= 2 MB` en `FactoryBanks/<Modelo>/`).
3. Añadir `.abd-boot-splash` en `WebUI/index.html` con `Assets/models/<modelo>.webp` y fade-out al activar `document.body.classList.add('is-ready')`, más `.ico` en `dry/CMakeLists.txt`.
4. Tests: `verify_embedded_bundle.mjs`, `bridgeWasm.test.js`, `Contracts.test.js`.

### Fase 4: QA y Validación
1. Ejecutar `pluginval --strictness-level 10 --skip-gui-tests --timeout-ms 120000`.
2. Verificar `0 allocs`, resiliencia `44.1..192 kHz` y `32..4096` samples, `8+` instancias simultáneas y roundtrip `serializeStateJson` / `deserializeStateJson`.

### Fase 5: Release
1. Verificar [`SUITE_COMPLIANCE_CHECKLIST.md`](SUITE_COMPLIANCE_CHECKLIST.md) y [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md).
2. Firmar binarios, actualizar `CHANGELOG.md` / `ROADMAP.md` / `HANDOFF.md` y etiquetar con `git tag -a v1.0.0`.

---

## Appendix E: Reglas Críticas de Integración (`2026-12`)

1. **Workspace Disk-First y semilla híbrida:** bloquear arranque con `ensureWorkspaceGate` si `suite_config.json` no apunta a una carpeta válida; usar `ensureModelWorkspace(modelFolder, seeds)` protegido por `#ifdef <TARGET>_HAS_WORKSPACE_SEEDER` (nunca en headless/WASM); persistir portadas `_covers/` y `.meta.json` con `createWorkspacePropertiesSaver`.
2. **Thread-safety RT y RPC (`PluginAdapter` + `PluginRpc`):**
   - Prohibido heap o I/O en `handleRawMidi()` / `processMidiEvent()`: encolar Program Change con `std::atomic<int> pendingProgramChange_` y consumir fuera del hilo de audio.
   - Encolar `noteOn`/`noteOff`/`allNotesOff`/`pitchBend`/`modWheel`/`sustainPedal` desde WebUI vía `SpscQueue` (`uiCmdQueue_`) y drenar al inicio de `renderBlock()`.
   - Usar `AudioPatchMailbox<SnapshotT>` + `LockFreeBankSlot<PoolT>` (`0` mutex en el hilo de audio) y cola SPSC `audioToControl` para CC/PC entrantes; queda prohibido escribir un array compartido de `std::atomic<float>` desde `renderBlock()`. En fachadas legacy con `engineMutex_`, usar `std::unique_lock<std::mutex> lock(engineMutex_, std::try_to_lock)` en `renderBlock()` y `processBlockBypassed()`.
   - En `processBlockBypassed()`, drenar Delay/Reverb internos con entrada `0.0f` hasta extinguir colas (prohibido `clearOnBypass()` destructivo).
   - Aplicar `os.imbue(std::locale::classic())` en todo `std::ostringstream` que serialice JSON numérico.
3. **UI/UX transversal y Dual-Host (`Standalone` vs `ABDMCX0X`):**
   - **16 Pads (`MpcPadModal` / `MpcPadMatrix`):** pasar `allowedModes` según `drum_map` vs `chromatic`, usar `setPointerCapture` en pads y llamar `stopAllRolls()` en `render()`/`destroy()`.
   - **Pestañas contextuales (`UnitEngineShell`):** ocultar pestañas no aplicables (`Tone` vs `Drum Kit`) y filtrarlas en navegación por teclado (`!b.hidden && b.offsetParent !== null`).
   - **Ajustes Audio/MIDI único:** si el sinte monta `createGlobalSettingsModal`, sobrescribir `window.__ABD_BRIDGE__.openAudioMidiSettings` y eliminar `#abd-standalone-am-btn`, restaurando el hook en `destroy()`.
   - **CSS 100 % tokenizado:** cero `#hex` o `rgba(...)`; usar `var(--color-...)` y `color-mix(in srgb, ...)`.
4. **Aislamiento de bancos y presets por motor dedicado (Zero-Leakage en `ABDMCX0X`):** bancos `.abdbank`/`.syx` deben declarar exclusivamente su `engineTypeId` en `compatibleEngines`; clases DSP compartidas (`La50SoundEngine`, `StructuredRomplerEngine`) deben bifurcar catálogo y carga de presets por perfil activo.
5. **Heap-Safety en `McxEngineRegistry` (`ABDMCX0X`):** alojar arrays por parte en `std::vector<Engine>` dimensionados en el constructor (nunca `std::array<Engine, 64>` inline) para no desbordar el stack de 1 MB en Windows.
6. **Higiene de repositorio, clon limpio y cobertura de `Scripts/` (`2026-12-22`):**
   - `audit_line_limits.py --strict` en `build.bat`, `ci.yml` y `Tests/suiteCompliance.test.js` debe cubrir `WebUI`, `Tests`, `Source` **y** `Scripts` (C++ y Python `< 300` L; Web/JS/MJS `< 200` L).
   - Prohibido usar fallbacks hacia repos hermanos (`../ABDMCX0X/...`) en `dry/CMakeLists.txt` y `vite.config.js` ni escribir `.webp` en repositorios ajenos (usar `abd-tools assets:model-webp` hacia `ABDShared/Assets/models/`). Los sidecars `.abdbank` deben vivir en raíz o en `Tests/fixtures/<Banco>.abdbank`, y los corpus WAV pesados de captura en `<SuiteWorkspaceRoot>/_captures/<Modelo>/`.
   - Inicializar Git desde el Paso 0 (`git init -b main` + `.gitignore` incluyendo `reports/`, `__pycache__/`, `*.pyc`, `build*/`, `WebUI/dist/`); prohibido trackear directorios generados (`build_headless/`, `wasm/build_wasm/`, `build-dry/`); mantener la versión sincronizada en `package.json`, `CMakeLists.txt`, `dry/CMakeLists.txt`, `getPluginDescriptor()`, `aboutDialog.version`, `CHANGELOG.md` y `HANDOFF.md`.

> **Catálogo de piezas estándar:** antes de crear un módulo nuevo, consultar [`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md) y [`MODULE_CATALOG.md`](MODULE_CATALOG.md).
