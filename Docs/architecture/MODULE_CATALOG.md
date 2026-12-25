# Catálogo de Módulos Compartidos `ABDShared`

> **Tipo:** Referencia · **Alcance:** Todos los módulos C++20, TypeScript/JS, contratos, assets y scripts de `ABDShared` · **Estado:** ✅ Vigente (`2026-12-25`)

Inventario activo de `ABDShared` (100 % libre de `_Deprecados/Code_JUCE/`). Para reglas de integración CMake/npm véase [`INTEGRATION_GUIDE.md`](../integration/INTEGRATION_GUIDE.md) y [`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md).

---

## 1. Módulos C++20 y Librerías (`Code/`)

### 1.1 Wrapper, DSP Base, Síntesis y Efectos

| Directorio | Target CMake (`ABDShared::*`) | Tipo | Rol principal |
|---|---|---|---|
| `Code/PluginWrapper/` | `ABDShared_PluginWrapper` | `OBJECT` | Host unificado `CLAP` -> `VST3`/`AUv2`/`VST2`/`Standalone` (`CHOC`, `miniaudio`, `libremidi`), `SynthFactory.cmake`, `PluginEngineBase`, `AudioPatchMailbox`, `StandaloneSynthRpc`, `StandaloneSynthTelemetry`, `ParamTextCodec`, `BanksWorkspaceService`, `WasmPluginBridge.cpp` |
| `Code/DspCore/` | `ABDShared::DspCore` | `INTERFACE` | Primitivas matemáticas (`DspMath.h` sin `libm`), filtros (`JunoVCF_ZDF.h`, `MoogLadderVCF.h`, `KorgMS20VCF.h`, `DspCem3320Vcf.h`, `MultiModeFilter.h`), `MinimalWavCodec.h`, `LatencyCompensator.h` |
| `Code/DspPrimitives/` | Headers C++20 | Header-only | Bloques modulares (`abd_morph_osc_3340.hpp`, `abd_bob_filter.hpp`, `abd_svf_moffatt_12db.hpp`, `abd_bbd_delay_mn3207.hpp`, `abd_low_pass_gate.hpp`, `abd_wavefolder.hpp`, `abd_analog_overdrive.hpp`, `abd_slew.hpp`, `abd_sample_and_hold.hpp`) |
| `Code/SynthCore/` | `ABDShared::SynthCore` | `STATIC` | `PolyBLEP`, `OscVcoMinMg`, `ADSREnvelope`, `Envelope5Stage`, `LFO`, `LfoAnalog`, `PortamentoGlide`, `GrooveArpeggiator`, `ChordEngine`, `ControlSequencer`, `ModSequencer`, `DriftEngine`, `FlatParamStore.h`, `CddParamTranslator.h`, `MidiMonitorRingBuffer.h`, `PolyVoiceAssembler.h`, `ModCurveShaper.h`, `LinearSmoother.h`, `NrpnCodec.h`, `TuningManager.h`, `HardwareProfileHydrator` y subcarpeta `MidiEffects/` (`MidiFxChain.h`, `MidiHumanizer.h`, `MidiNoteRepeat.h`, `MidiScaleHarmonizer.h`, `MidiStrummer.h`, `MidiVelocityShaper.h`, `MidiChaseDelay.h`) |
| `Code/DspEffects/` | `ABDShared::DspEffects` | `INTERFACE` | `FxEngine.h`, `FxSlot.h`, `FxRegistry.h`, `DspMultiBusFxRack.h`, `PolymorphicFxChassis` (chasis FX polimórfico), BBD choruses, delays (`DspAkaiS2000DelayEngine.h`, `DspAnalogTapeDelay.h`, `DspGranularDelay.h`), reverbs (`DspZitaReverb.h`, `DspFdnReverb.h`, `DspRolandJvReverb.h`), `MasterSafetyLimiter.h` |
| `Code/LutDSP/` | `ABDShared::LutDSP` | `INTERFACE` | Evaluador SIMD de curvas medidas y filtros analógicos basados en LUT |

### 1.2 Motores de Sintetizador (`Code/SynthEngines/`)

Target base `ABDShared::SynthEngines` (`ISoundEngine.h`, `TrackModRouter.h`), más los motores compilables en Standalone, PluginWrapper, WASM y `ABDMCX0X`:

| Subdirectorio | Target CMake (`ABDShared::*`) | Instrumento / Arquitectura |
|---|---|---|
| `StructuredRompler/` | `ABDShared::StructuredRompler` | Rompler estéreo de 4 parciales y kits de batería (base de romplers y samplers) |
| `LinearArithmetic/` | `ABDShared::LinearArithmetic` | Síntesis LA32 (`D-50` / `D-550` / `MT-32` / `CM-32L` / `D-110`) |
| `Mc303/` | `ABDShared::Mc303Synth` | Groovebox Roland `MC-303` |
| `Tb303/` | `ABDShared::Tb303Synth` | Bassline ácido `TB-303` (diode ladder + drive) |
| `TrDrums/` | `ABDShared::TrDrumsSynth` | Cajas de ritmos `TR-808`, `TR-909` y `TR Digital` |
| `Mcs48/` | `ABDShared::Mcs48Synth` | Emulador de microcontrolador `MCS-48` (`ABDMCS48SE`) |
| `AbyssMind/` | `ABDShared::AbyssMindSynth` | Motor polifónico analógico (`ABDEep` puro C++20) |
| `MinMg/` | `ABDShared::MinMgSynth` | Monofónico analógico estilo Model D |
| `MikroVius/` | `ABDShared::MikroViusSynth` | Motor VA polifónico y wavetable (`ABDMikroVius`) |
| `Pro008/` | `ABDShared::Pro008Synth` | Polifónico analógico 8 voces (`ABDPro008` puro C++20) |
| `Emax/` | `ABDShared::EmaxSynth` | Reproductor E-mu `Emax II` (resampling G-Chip + filtro H-Chip) |
| `Eos/` | `ABDShared::EosSynth` | Reproductor E-mu `EOS / E5B0` |
| `Emulator1/` | `ABDShared::Emulator1Synth` | Reproductor E-mu `Emulator I` (DAC-76 + LPF 4 polos) |
| `AkaiS56/` | `ABDShared::AkaiS56Synth` (+ `AkaiS56Curves`) | Sampler Akai `S5000 / S6000` |
| `AkaiS950/` | `ABDShared::AkaiS950Synth` (+ `AkaiS950Curves`) | Sampler Akai `S900 / S950` |
| `AkaiS3K/` | `ABDShared::AkaiS3KSynth` (+ `AkaiS3KCurves`) | Sampler Akai `S2000 / S3000 / S3000XL` |
| `AkaiZ48/` | `ABDShared::AkaiZ48Synth` (+ `AkaiZ48Curves`) | Sampler Akai `Z4 / Z8 / MPC4000` (time-stretch) |
| `RolandS7xx/` | `ABDShared::RolandS7xxSynth` | Sampler Roland `S-7xx / S-5xx` |

### 1.3 Hardware, Formatos, Diagnóstico, IA y QA

| Directorio | Target / Stack | Rol principal |
|---|---|---|
| `Code/HardwareDrivers/` | `ABDShared::HardwareDrivers` (`STATIC`) | `SysExCodec`, `CasioNibbleCodec`, `HardwareMidiTransport.h`, `MidiLearnCore.h`, `RoutingValidator.h` |
| `Code/HardwareMidiDetect/` | `ABDShared::HardwareMidiDetect` (`INTERFACE`) | `LibreMidiHardwareBackend.h`, `HardwareContract.h`, `MidiHardwareBackend.h` (detección MIDI sin JUCE) |
| `Code/BankManager/` | `ABDShared::BankManagerCore` (`INTERFACE`) + TS | `PresetMigration.h`, `PresetRandomizer.h` y contratos `ModelContract` (`Contracts/Models/`) |
| `Code/SamplerFormats/` | TypeScript + `SafeSampleLoader.h` | Parsers/writers de formatos sampler (Akai, E-mu, Roland, Kurzweil, SF2, SFZ, Kontakt, EXS24, etc.) y cargador WAV/AIFF seguro C++ |
| `Code/NeuronFormats/` | TypeScript | Decodificadores de modelos, bancos y audio para síntesis neuronal (`NeuronTypes.ts`, `ZipArchive.ts`) |
| `Code/AudioAnalytics/` | C++20 header-only | `DspMetrologicalProbes.h` (sondas metrológicas THD/alias/ruido) |
| `Code/AiCore/` | TypeScript + Python | `CopilotOrchestrator.ts`, `CloudByokClient.ts`, `LocalLlmClient.ts`, `ModelRegistry.ts`, `ssrf.ts`, `abd_model_store.py` |
| `Code/TapeTools/` | C++20 header-only | `TapeSignalRestorer.h`, `JunoTapeDecoder.h`, `JunoTapeWavReader.h` (restauración y decodificación FSK cassette) |
| `Code/DiagnosticProbe/` | `ABDShared::DiagnosticProbe` (`INTERFACE`) | `DiagnosticSignalProbe.h` (sonda diagnóstica 440 Hz de 5 puntos) |
| `Code/AutoUpdater/` | `ABDShared::AutoUpdater` (`STATIC`) | Comprobación de versiones (`WinHTTP` / POSIX + `CHOC JSON`) |
| `Code/Scope/` | `ABDShared::ScopeCore` | `ScopeTap` lock-free SPSC y telemetría de osciloscopio/espectro |
| `Code/Certification/` | Python + JSON Schema | `CertificationAuditor.py` y `certification_manifest.schema.json` |
| `Code/Testing/` | `ABDShared::Testing` (`INTERFACE`) | `RtAllocationGuard.h`, `ClapComplianceValidator.h`, `GoldenAudioRegression.h`, `SynthTier1GateMain.cpp`, `ProcessBlockBenchmarkRunner.h`, `Vst3DiskContractTest.h` |

---

## 2. Componentes WebUI (`Components/`)

Exportados vía `@abdsynths/shared` (workspace pnpm):

- **Carcasas y Kit Declarativo (`UnitKit v2/v3`):** `UnitKit/`, `StandaloneHost/`, `SynthEngines/` (paneles canónicos por motor), `SynthNavBar/`, `Theme/`, `Icons/`, `NoticeService/`, `WebFrame/`, `OverlayFocus/`, `Drawer/`, `AboutDialog/`, `CoverPopup/`.
- **Controles e Instrumentos:** `Controls/` (`Knob`, `Toggle`, `Select`, `Segmented`, `Slider`, `XYPad`), `Envelopes/`, `GlobalLfo/`, `ModMatrix/`, `PatchCables/`, `Pads/` (`MpcPadModal`/`MpcPadMatrix`), `PianoRoll/`, `Arpeggiator/`, `GrooveShuffle/`, `ControlSequencer/`, `ChordMemory/`, `PerformanceDeck/`, `WavetableBrowser/`, `LcdDisplay/`.
- **FX, MIDI, Diagnóstico y Bancos:** `MultiBusFxRack/`, `FxFaceplates/`, `MidiFaceplates/`, `MidiLearn/`, `MidiMonitor/`, `LiveSysExInspector/`, `MicroTuning/`, `CalibrationLab/`, `Scope/`, `CopilotShell/`, `AudioMidiSettings/` (`GlobalSettingsModal.js`), `BankManager/` (`UnifiedBankModal`, `ensureWorkspaceGate`) y `bank/`, `FitStage/`.

---

## 3. Contratos y Esquemas (`Contracts/`)

- **Parámetros (`*_parameter_spec.json`) y Definición Hardware (`<modelo>.json`):** especificación canónica por instrumento, validada con `parameter_dictionary.schema.json`, `parameterSpecCatalog.js`, `hardwareIdentityCatalog.js` y `hardwareIdentityMatcher.js`.
- **Modulación, Grabación, Calibración y MIDI:** `modulation_matrix.schema.json`, `recording_session.schema.json`, `s950-calibration.schema.json`, `midiRouter.js`, `MidiTranslationEngine.ts`, `semanticRoles.ts`, `UNIVERSAL_SEMANTIC_TAXONOMY.md`.
- **Tests de contrato:** `vitest.config.js` con suites (`Contracts.test.js`, `hardwareIdentityCatalog.test.js`, `midiRouter.test.js`, `quarantine.test.js`, etc.).

---

## 4. Recursos Estáticos, Estilos (`Assets/`) y Scripts (`Scripts/`)

- **`Assets/`:** `banks/`, `brands/`, `calibration/`, `engines/`, `fonts/`, `fx/` (faceplates), `icons/` (`.ico`/`.rc` + 61 SVGs), `interfaces/`, `models/` (WebP + `thumbs/`), `modules/`, `themes/`, `wizard/` y `styles/` (`core/`, `components/`, `rack-kit/` y `20` familias de tema / `40` hojas Claro/Oscuro tokenizadas con `--color-*`, exportadas vía `@abdsynths/shared/styles/*`).
- **`Scripts/`:** `abd-tools.mjs`, `audit/`, `assets/`, `banks/`, `ci/` (`sdk-pins.json`, `bootstrap_ci_workspace.mjs`, `sync_synth_workflows.mjs`), `cli/`, `contracts/`, `docs/`, `dsp/`, `factory/`, `hygiene/`, `i18n/`, `icons/`, `installer/`, `lib/`, `prompts/`, `qa/`, `registry/`, `release/`, `security/`, `styles/`, `web/`, `webui/admin/`.

---

## 5. Utilidades y Automatización (`Utils/` & `Scripts/`)

- **`Utils/`:** `BanksStorage/`, `HardwareSync/` (`hardwareSyncStore.js`), `Midi/` (`WebMidiService`, `WebMidiDiscovery`), `Wasm/`, `ParamStore.js`, `PatchFlow.js`, `HistoryManager.js`, `LiveRecorder.js`, `MidiExporter.js`, `FileDropRouter.js`, `WavCodec.js`, `WebViewBridgeClient.js`, `Shortcuts.js`, `quarantine.js`.
- **`Scripts/`:** `registry/cli.mjs` (codegen CDD v2.0), `webui/` (`build_webui.mjs`, `verify_embedded_bundle.mjs`), `docs/` (`sync_obsidian_docs.py`), `qa/`, `daw-qa/`, `hygiene/`, `assets/`, `release/`, `lib/`.

---

## 6. Inspección del Grafo de Dependencias CMake

Para auditar visualmente las dependencias reales entre targets de `ABDShared` sin mantener diagramas manuales:

```bash
cmake -S Code -B build-graph --graphviz=build-graph/deps.dot
dot -Tsvg build-graph/deps.dot -o build-graph/deps.svg
```
