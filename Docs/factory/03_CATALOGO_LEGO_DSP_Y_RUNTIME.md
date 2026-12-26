# Piezas LEGO DSP (`Voice Blueprint`) y *Standalone Host Runtime*

> **Tipo:** Estándar arquitectónico · **Alcance:** Ensamblaje C++20 de voces DSP, Runtime Standalone (`PluginWrapper`/WebUI/WASM) y certificación automática · **Estado:** ✅ Vigente (`2026-12-25`)

Define cómo se ensamblan las piezas DSP reutilizables sin perder rendimiento en tiempo real y cómo el *Runtime* de `ABDShared` absorbe todo el código de host, WebUI, WASM y pruebas. Complementa [CALIDAD_Y_ESTANDARES_VST3.md](../architecture/CALIDAD_Y_ESTANDARES_VST3.md) y [PLUGIN_WRAPPER_DRY_STANDARD.md](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md).

---

## 1. Contrato de Piezas LEGO DSP (`DspCore`, `SynthCore`, `LutDSP`)

Todo módulo promocionado a `ABDShared` sigue una convención uniforme (sin llamadas virtuales en el lazo por muestra) para que encaje directamente en cualquier voz:

- **`prepare(PhaseReal sampleRate, int maxBlockSize) noexcept`:** pre-calcula coeficientes y resetea estado; `0` asignaciones en `render`.
- **`reset() noexcept`:** limpia integradores, líneas de retardo y fase (obligatorio al robar voz).
- **`setParams(...) noexcept`:** recibe valores ya convertidos al dominio físico (`Hz`, `ms`, `dB`, `0..1`) desde el contrato/`LutDSP`.
- **`processSample(...)` / `processBlock(...)`:** determinista, protegido frente a denormales (`DspMath.h`) y compatible con `ABD_EMBEDDED_FLOAT32=1` (`PhaseReal = float`).

> **Regla de crecimiento:** antes de escribir un filtro, oscilador o envolvente nuevos, consultar [PIEZAS_ESTANDAR_ABDSHARED.md](../integration/PIEZAS_ESTANDAR_ABDSHARED.md). Si falta una pieza o variante física, se implementa en `ABDShared` con sus tests unitarios y queda disponible para toda la suite y para `ABDModular`.

### 1.1 Enchufes Formales C++20 (`LegoConcepts.h`) y `PolyVoiceAssembler.h`

- **`Code/DspCore/LegoConcepts.h`:** define en tiempo de compilación (`0` llamadas virtuales, compatible con `-fno-exceptions -fno-rtti` y `ABD_EMBEDDED_FLOAT32=1`) los conceptos `DspLifecycleNode`, `OscillatorNode`, `SampleFilterNode`, `BlockProcessorNode`, `EnvelopeNode`, `ModulatorNode` y `PolyVoiceBlueprint`, más el adaptador `prepareLegoNode(...)`.
- **`Code/SynthCore/PolyVoiceAssembler.h`:** ensamblador polifónico `0` heap y `0` `<vector>` sobre escalera MS2000 de 6 niveles, pedal sustain, rampa anti-clic al robar voz (`~1.5 ms`), dispersión analógica determinista (`exp2` de `DspMath.h`), suavizado anti-zipper (`LinearSmoother`) y auto-sleep `0 % CPU`.

### 1.2 Tabla Maestra Viva de Piezas LEGO Disponibles (`ABDShared`)

| Categoría | Piezas Canónicas en `ABDShared` | Verificación / Estado |
|---|---|---|
| **Osciladores** | `OscPolyBlep`, `OscReference`, `OscVcoMinMg`, `MultiWavePolyBlepOsc`, `DwgsOscillator`, `VoxWaveOscillator` | ✅ `OscillatorNode` + `SynthCoreTests` |
| **Filtros** | `DspCem3320Vcf`, `DspJunoVCF`, `JunoVCF_ZDF`, `KorgMS20VCF`, `MoogLadderVCF`, `DspTb303DiodeLadder`, `DspRolandTvf` | ✅ `SampleFilterNode` + `DspCoreTests` |
| **Envolventes y LFO** | `EnvelopeAnalog`, `DualCurveAdsr`, `Envelope5Stage`, `MultiStageEnvelope`, `LfoAnalog`, `DriftEngine` | ✅ `EnvelopeNode` / `ModulatorNode` |
| **Ensamblaje y Voces** | `PolyVoiceAssembler<VoiceT, N>`, `VoiceAllocator`, `VoiceDispersionModel`, `ModMatrix`, `CddParamTranslator` | ✅ `LegoVoiceAssemblerTests` + `LegoEmbeddedSmoke` |
| **Motores `SynthEngines`** | `StructuredRompler`, `LinearArithmetic`, `Mcs48` *(100 % autónomo en `ABDShared`)*, `Tb303`, `Mc303`, `MikroVius`, `MinMg`, `TrDrums`, `Emax`, `Eos`, `Emulator1`, `AkaiS56/S950/S3K/Z48`, `RolandS7xx` | ✅ `SynthEngines` CMake + CTest |

---

## 2. Ejemplo de *Voice Blueprint* C++20 (~40 líneas reales)

La topología de audio (cómo oscilan, filtran y modulan las muestras) se expresa en C++20 limpio, no en JSON:

```cpp
struct MyVaVoice {
    abd::synth::OscPolyBlep osc1, osc2;
    abd::dsp::DspCem3320Vcf filter;
    abd::synth::EnvelopeAnalog ampEnv, filterEnv;
    abd::dsp::VoiceDispersionModel dispersion;

    void prepare(PhaseReal sr, int maxBlock) noexcept {
        osc1.prepare(sr); osc2.prepare(sr);
        filter.prepare(sr, maxBlock);
        ampEnv.prepare(sr); filterEnv.prepare(sr);
    }
    void reset() noexcept {
        osc1.reset(); osc2.reset(); filter.reset(); ampEnv.reset(); filterEnv.reset();
    }
    float processSample(const MyPatchParams& p, PhaseReal noteHz) noexcept {
        const float envF = filterEnv.processSample();
        const float envA = ampEnv.processSample();
        const float raw = osc1.processSample(noteHz * dispersion.pitchMul())
                        + p.subMix * osc2.processSample(noteHz * 0.5);
        filter.setCutoffHz(p.cutoffHz * std::exp2(p.envAmount * envF));
        return filter.processSample(raw) * envA;
    }
};
```

---

## 3. *Standalone Host Runtime* en `ABDShared`

### 3.1 Capa C++20 (`ABDShared/Code/PluginWrapper/`)
- **Piezas C++20 reales en `Code/PluginWrapper/` (`PluginEngineBase` + `AudioPatchMailbox`):** el adaptador `<Synth>PluginAdapter` hereda de `abd::plugin::PluginEngineBase` (y su `ISoundEngine` / *Voice Blueprint*) combinando:
  - `AudioPatchMailbox<SnapshotT>` + `LockFreeBankSlot<PoolT>`: triple-buffer lock-free (`0` mutex en el hilo de audio). El hilo de control escribe el snapshot bajo `controlMutex_` y publica con `publishFromControl()`; el hilo de audio consume con `tryConsumeForAudio()` y devuelve cambios CC/PC entrantes mediante cola SPSC `audioToControl` (prohibido usar `std::array<std::atomic<float>, N>` escrito simultáneamente desde control y desde `renderBlock()`).
  - `StandaloneSynthCommands.h` (`SynthUiCommand` sobre `SpscQueue`) para notas, pitch bend, mod wheel, sustain y aftertouch desde UI.
  - Automatización y suavizado: `ClapPluginInstance.cpp` realiza *sub-block splitting* por evento de parámetro, y el DSP aplica `LinearSmoother` por muestra sobre parámetros críticos (`cutoff`, `volume`, `pan`) para evitar *zipper noise*.
  - `FlatParamStore` atómico + puente `ParameterRegistry.gen.h` + `CddParamTranslator.h`.
  - `DiagnosticSignalProbe` (sonda 440 Hz), `MidiFxChain` y router CC/NRPN/SysEx guiado por contrato.
  - `StandaloneSynthTelemetry<128>` (`std::to_chars`), `BanksWorkspaceSeeder` y `StandaloneSynthRpc.h` (`handleCanonicalSynthRpc` con 19 métodos canónicos).
  - Hooks opcionales sobreescribiendo `handleCustomBridgeCall` / `handleRawMidi` para especialidades de un sinte concreto.
- **CMake declarativo (`Code/PluginWrapper/SynthFactory.cmake`):** `abd_declare_synth_engine(...)` + `abd_declare_synth_plugin_from_manifest(...)` leen `synth.manifest.json` y `Contracts/suite_products.json` para registrar `CLAP`, `VST3`, `AUv2` (macOS) y `Standalone` (`/MT`), mientras `wasm/CMakeLists.txt` usa `abd_add_wasm_plugin(...)` (`WasmWrapper.cmake`).

### 3.2 Capa WebUI & WASM (`@abdsynths/shared/standalone-host`)
- **`mountStandaloneSynthApp(rootEl, { manifest, createBridge, createPanel, ... })`:** monta el ciclo de vida completo (`WorkspaceGateModal`, `ThemeManager`, `StandaloneSynthShell`, `SynthNavBar`, `TopLcdBar`, `NoticeService`, `FileDropRouter`, `HistoryManager` Undo/Redo, `Compare A/B`, `GlobalSettingsModal`, `UnifiedBankModal`, `createBlockDrawer`, `MultiBusFxRack`, `MidiLearn`, `HardwareDiscovery`, `ToolsModals` y `@abdsynths/midi-keyb`), garantizando limpieza determinista en `destroy()`.
- **`Utils/wasm/universalSynthWorklet.js` + `createUniversalSynthBridge`:** consumen la ABI única `abd_wasm_*` de `WasmPluginBridge.cpp`, eliminando los worklets duplicados por sintetizador.
- **`createSynthViteConfig` / `createSynthVitestConfig`:** configuración compartida de empaquetado, copias de `dist/assets` y alias del monorepo.

---

## 4. Certificación Automática como Librería

Todo sinte que declara `synth.manifest.json` ejecuta sin copiar archivos de test:
- **C++ (`abd_add_synth_headless_test` + `abd_add_synth_tier1_gate`):** `AdapterTests`, `AudioThreadSafetyTests` (`RtAllocationGuard`, `0` allocs en 500 bloques), `DrySmoke` (audio finito, alias, RPC `*Json`, `unknown_method`) y `Tier1Gate` (`CLAP Strictness-10` + `State Envelope v2` + `GoldenAudioRegression` + CPU `< 65 %`).
- **JS (`runStandaloneSynthCertification(manifest)`):** `suiteCompliance`, `i18n` (ES/EN), `a11y`, `bridgeProtocol`, `history`, `midiLearn`, `bankModal`, `wasmParity` y `0` colores literales.
- **CI (`reusable-synth-ci.yml`):** `registry/cli.mjs --check`, `audit_line_limits --strict` (incluyendo `Scripts/`), `security_scan`, `ctest`, `vitest`, `verify_embedded_bundle.mjs` y `pluginval --strictness-level 10`.
