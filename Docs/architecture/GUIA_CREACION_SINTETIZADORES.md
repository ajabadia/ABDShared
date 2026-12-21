# ABD Synthesizer Creation Guide — Skill & Reusable Blueprint

> **Tipo:** Blueprint y estándar de ingeniería  
> **Alcance:** Creación de nuevos sintetizadores, motores embebibles, efectos y aplicaciones de audio en la suite `ABDSynths`  
> **Estado:** 🟡 Vigente con sección legacy deprecada (`2026-12-08` — **JUCE está formalmente deprecado por [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)**)  
> **⚠️ Nota obligatoria sobre wrappers (2026-12-08):** Para todo sintetizador nuevo o migración `dry/`, queda **prohibido usar plantillas de `juce_*` / `APVTS` / `juce_add_plugin`**. El estándar vigente es [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) + [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) (`ABDShared::PluginWrapper`: `CLAP` + `clap-wrapper` VST3/AUv2 + `CHOC WebView`/`choc::json` + `miniaudio` + `libremidi`). Las menciones a JUCE en §§2–11 de este documento permanecen solo como referencia de productos heredados anteriores a `2026-12-08`.
> **Purpose:** A comprehensive, reusable guide for creating new virtual synthesizers and audio applications in the ABD family (`ABDSynths`). Derived from hard-won lessons across **ABDMS2000**, **ABDEep**, **ABDCZ101**, **ABDJUNiO601**, **ABDAxionikVS**, **ABDNeural**, **ABDMCS48SE**, and **ABDMCX0X**, and standardized around the shared C++20 DSP modules and `UnitKit` WebUI architecture in `ABDShared`.

---

## 🔧 How to Install as a Skill

This guide can be loaded as a reusable skill in any ABD project. There are two ways:

### Option 1: Install via Codebuff CLI

```bash
npx skills add ABDMS2000 --skill abd-synth-creation-guide
```

This copies the skill into `.agents/skills/` in your current project. Then load it:

```
skill: abd-synth-creation-guide
```

### Option 2: Manual (copy to any project)

```bash
# From any ABD project root
cp DOCS/ABD_Synthesizer_Creation_Guide.md .agents/skills/abd-synth-creation-guide.md
```

### Option 3: Reference directly in conversation

Simply tell your AI agent:

> "Load and follow the ABD Synthesizer Creation Guide from `DOCS/ABD_Synthesizer_Creation_Guide.md`"

The agent will read the full document and apply its architecture patterns, anti-patterns, and checklists to your new project.

### What the skill provides

| Section | Use When... |
|---|---| 
| §2 Project Structure | Starting a new synth project (copy the template) |
| §3 Parameter Registry | Designing the parameter system (JSON schema → .gen artifacts) |
| §4 DSP Engine | Implementing oscillators, filters, envelopes |
| §4.9 Multi-Platform & Embedded | Decoupling from JUCE, `float32`, Raspberry Pi, MCU / M-VAVE FM-1 |
| §5 Real-Time Safety | Auditing audio thread code |
| §6 MIDI & SysEx | Implementing hardware communication |
| §7 WebUI | Building the interface (registry-driven panels) |
| §8 WASM | Porting the engine to web |
| §10 QA & Testing | Setting up test suites |
| §12 Release Checklist | Pre-release validation |
| §13 Anti-Patterns | Avoiding known bugs from ABDEep/ABDCZ101/ABDMS2000 |
| Appendix D (CZ-101) | [CZ101_PD_SYSEX_REFERENCE.md](../projects/ABDCZ101/CZ101_PD_SYSEX_REFERENCE.md) |
| Appendix D (Audio Fallback) | Audio fallback & fault isolation (reubicado a propietarios §14 / `PLUGIN_WRAPPER` / `DIAGNOSTIC_PROBE`) |

---

## Table of Contents

0. [Mandatory Documentation Files](#0-mandatory-documentation-files)
1. [Architecture Overview](#1-architecture-overview)
2. [Project Structure Template](#2-project-structure-template)
3. [Parameter Registry System](#3-parameter-registry-system)
4. [DSP Engine Design](#4-dsp-engine-design)
5. [Real-Time Audio Safety](#5-real-time-audio-safety)
6. [MIDI & SysEx Implementation](#6-midi--sysex-implementation)
7. [WebUI Architecture](#7-webui-architecture)
8. [WASM / Web Deployment](#8-wasm--web-deployment)
9. [Bank Manager & State Persistence](#9-bank-manager--state-persistence)
10. [Quality Assurance & Testing](#10-quality-assurance--testing)
11. [Build System & CI/CD](#11-build-system--cicd)
12. [Release Checklist](#12-release-checklist)
13. [Lessons Learned (Anti-Patterns)](#13-lessons-learned-anti-patterns)
14. [Template: New Project Kickoff](#14-template-new-project-kickoff)

---

## 0. Mandatory Documentation Files

Every ABD project **MUST** create and maintain these 4 documentation files from Day 1. They are not optional — they are part of the project definition of done.

### 0.1 The Four Required Files

| File | Purpose | When to Update |
|---|---|---|
| **`README.md`** | Project overview, features, build instructions, screenshots, badges | Every phase — add new features as they ship |
| **`CHANGELOG.md`** | Version history with semantic versioning, one entry per release | Every git tag / release — never rewrite history |
| **`HANDOFF.md`** | Context document for the next developer (or AI agent) picking up the project | Every phase — describe what was done, what's pending, known issues |
| **`ROADMAP.md`** | Development phases with Definition of Done, checkboxes, completion status | Every phase — update checkboxes and status |

### 0.2 Template: README.md

```markdown
# ABD<ProjectName>

> <One-line description>

## Features
- [x] Feature 1 (Phase X)
- [x] Feature 2 (Phase X)
- [ ] Feature 3 (Planned Phase Y)

## Build
```bash
# Windows
build.bat

# macOS
mkdir build && cd build && cmake .. && cmake --build .
```

## Platforms
| Format | Status |
|---|---|
| VST3 | ✅ |
| Standalone | ✅ |
| AU | ⏸ |
| WASM | ⏸ |

## Screenshots

> 🟠 **Marcado 2026-11-08 — la captura no existe en el repositorio.** `docs/screenshot.png` no está en ninguna ruta del proyecto (ni en `Docs/architecture/docs/`, ni en la raíz, ni en `Docs/`), así que la imagen se mostraba rota. Se retira el bloque de imagen para no dejar un hueco roto en la plantilla.
> **Alternativa:** guardar la captura en `Docs/architecture/assets/screenshot.png` y volver a enlazarla con `assets/screenshot.png`, o eliminar esta sección de la plantilla si no se van a mantener capturas.

## Credits
- DSP architecture based on <hardware name>
- Built with JUCE 8.0.12 + C++20
```

### 0.3 Template: CHANGELOG.md

```markdown
# Changelog

All notable changes to ABD<ProjectName> will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.1.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

### Added
- Feature X (not yet released)

## [1.0.0] - 2026-XX-XX

### Added
- Initial release
- Phase 0: Infrastructure, build pipeline, parameter registry
- Phase 1: DSP engine (oscillators, filters, envelopes, voice manager)
- Phase 2: MIDI bidirectional telemetry
- Phase 3: SysEx codec and bank manager
- Phase 4: WebUI with registry-driven panels
- Phase 5: WASM compilation and AudioWorklet
- Phase 6: QA, pluginval, CI pipeline

### Fixed
- Bug description (issue #N)

### Changed
- Refactored X to improve Y
```

### 0.4 Template: HANDOFF.md

```markdown
# Handoff Document — ABD<ProjectName>

> Last updated: YYYY-MM-DD by <author>
> Current phase: Phase X (STATUS)

## What Was Done
- [x] Phase 0: Infrastructure
- [x] Phase 1: DSP Core
- [ ] Phase 2: MIDI (IN PROGRESS)

## What's Next
- Complete SysEx roundtrip testing
- Implement bank manager
- Add WebUI panels

## Architecture Decisions
- Using TPT/ZDF filter topology (not SVF)
- 8-stage envelopes (Casio-style) not standard ADSR
- Parameter registry auto-calculates sysex offsets

## Known Issues
- #123: Filter self-oscillation too quiet at high sample rates
- #145: WASM build fails on Safari 17

## Build Instructions
```bash
npm run generate && build.bat
```

## Key Files to Touch Next
- `Source/MIDI/SysExManager.cpp` — needs bulk dump support
- `WebUI/src/panels/panelFilter.js` — add resonance compensation UI

## Testing Status
- C++ tests: 45/45 passing
- WebUI tests: 37/37 passing
- pluginval: NOT YET RUN
```

### 0.5 Template: ROADMAP.md

```markdown
# ABD<ProjectName> — Roadmap

## Status

| Phase | Description | Status |
|:---:|---|:---:|
| 0 | Infrastructure & Build | ✅ DONE |
| 1 | DSP Core | ✅ DONE |
| 2 | MIDI & SysEx | 🔄 IN PROGRESS |
| 3 | WebUI | ⏸ PENDING |
| 4 | WASM | ⏸ PENDING |
| 5 | QA & Polish | ⏸ PENDING |

## Phase 0: Infrastructure
- [x] Create directory structure
- [x] Configure CMake + JUCE 8.0.12
- [x] Parameter registry generator
- [ ] CI pipeline

### Definition of Done
- `build.bat` compiles without errors
- Generated artifacts sync C++ and JS

## Phase 1: DSP Core
- [x] Oscillators with PolyBLEP
- [x] Multi-mode filter TPT/ZDF
- [x] ADSR envelopes
- [ ] Voice manager (in progress)

### Definition of Done
- Audio output works in standalone
- All param sweeps produce valid audio
```

### 0.6 Update Rules

| Rule | Description |
|---|---|
| **README.md** | Update feature list after each phase completion. Add screenshots when UI exists. |
| **CHANGELOG.md** | Add entry for every git tag. Never amend past entries. Use `Added/Changed/Fixed/Removed`. |
| **HANDOFF.md** | Update at the END of every work session or phase. Describe what you just did and what the next step is. |
| **ROADMAP.md** | Update checkboxes and phase status after each phase. Mark Definition of Done items as verified. |

> **Why this matters:** When an AI agent (or human developer) picks up the project after a pause, these 4 files provide complete context in under 2 minutes of reading. Without them, the agent must re-analyze the entire codebase — wasting time and risking incorrect assumptions.

### 0.7 Git Commit Rules

> **SSOT:** las convenciones de commit (`<type>(<scope>): <desc>`), historial lineal, etiquetas de release (`git tag -a`) y checklist previo a commit viven en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §3.

### 0.8 Test Creation Requirements

**Every phase MUST include tests.** Tests are not optional — they are part of the Definition of Done.

#### Test Files Location

```
Source/Tests/                    # C++ tests (JUCE TestRunner)
  ├── <SynthEngine>Tests.cpp     # Core engine tests
  ├── SysExRoundTripTest.cpp     # SysEx encode/decode roundtrip
  ├── FilterTests.cpp            # Filter response validation
  ├── VocoderTests.cpp           # Vocoder band analysis/synthesis
  └── OscillatorTests.cpp        # Oscillator output validation

WebUI/tests/                     # JavaScript tests (Vitest)
  ├── unit/
  │   ├── registry.test.js       # Param registry validation
  │   ├── registry_generator.test.js  # Generator correctness
  │   └── normalizer.test.js     # Value normalization
  ├── integration/
  │   └── bridgeWasm.test.js     # Bridge IPC roundtrip
  └── contract/
      └── registryGen.test.js    # C++ ↔ JS registry sync
```

#### Required Tests Per Phase

| Phase | C++ Tests | WebUI Tests |
|---|---|---|
| **Phase 0** | Build succeeds, empty test suite runs | `registry.test.js` (schema validation) |
| **Phase 1** | Oscillator output (NaN/Inf check), filter response, envelope curves | — |
| **Phase 2** | SysEx roundtrip (encode→decode=identical), CC mapping, NRPN parsing | — |
| **Phase 3** | — | `registry_generator.test.js` (offsets, duplicates, types) |
| **Phase 4** | pluginval (strictness 10), allocation audit | `bridgeWasm.test.js` (param roundtrip) |
| **Phase 5** | Sample rate resilience, buffer size variance | Full test suite regression |

#### Reglas para Tests
Véase [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §1.1 y [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §1.3 (tests autocontenidos, 0 skips silenciosos, sin telemetría falsa y 2 CWDs).

#### Test Patterns

**C++ — NaN/Inf Detection:**
```cpp
TEST_CASE("Oscillator produces valid output", "[osc]") {
    VAOscillator osc;
    osc.setSampleRate(44100.0);
    osc.setFrequency(440.0f);
    osc.setWaveform(VAWaveform::Sawtooth);
    
    for (int i = 0; i < 1024; ++i) {
        float sample = osc.getNextSample();
        REQUIRE_FALSE(std::isnan(sample));
        REQUIRE_FALSE(std::isinf(sample));
        REQUIRE(sample >= -1.0f);
        REQUIRE(sample <= 1.0f);
    }
}
```

**C++ — SysEx Roundtrip:**
```cpp
TEST_CASE("SysEx roundtrip", "[sysex]") {
    MS2000ProgramData original;
    original.extractFromAPVTS(apvts);
    
    uint8_t packed[256];
    SysExCodec::pack8to7(original.rawData, 128, packed);
    
    MS2000ProgramData restored;
    SysExCodec::unpack7to8(packed, 128, restored.rawData);
    
    REQUIRE(memcmp(original.rawData, restored.rawData, 128) == 0);
}
```

**WebUI — Registry Validation:**
```javascript
describe('Parameter Registry', () => {
  it('should have no duplicate IDs', () => {
    const ids = PARAMETERS_SPEC.parameters.map(p => p.id);
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('should have no duplicate CCs', () => {
    const ccs = PARAMETERS_SPEC.parameters
      .map(p => p.cc)
      .filter(cc => cc != null);
    expect(new Set(ccs).size).toBe(ccs.length);
  });

  it('should have auto-calculated sysex offsets', () => {
    const offsets = PARAMETERS_SPEC.parameters
      .filter(p => p.sysex !== false)
      .map((p, i) => ({ id: p.id, offset: i }));
    expect(offsets[0].offset).toBe(0);
    expect(offsets[offsets.length - 1].offset).toBe(offsets.length - 1);
  });
});
```

---

## 1. Architecture Overview

### 1.1 The Four Roles

Every ABD synthesizer plugin fulfills up to four functional roles:

| Role | Description |
|---|---|
| **1. Synth Engine** | Real-time DSP sound generation (the core product) |
| **2. MIDI Controller** | Send CCs/SysEx to control external hardware |
| **3. MIDI Receiver** | Hardware knobs control the software bidirectionally |
| **4. Universal Bank Manager** | Import/export/organize patches from/to hardware and locally |

### 1.2 Layer Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                        WebUI (WebView2 / WKWebView)             │
│  ┌──────────┐ ┌──────────┐ ┌──────────┐ ┌───────────────────┐  │
│  │ UI Layer │ │  Store   │ │  Bridge  │ │  Engine (WASM)    │  │
│  │ (panels, │ │ (state,  │ │ (IPC ↔   │ │  (AudioWorklet    │  │
│  │  knobs,  │ │  params) │ │  C++)    │ │   solo en web)    │  │
│  │  LCD)    │ │          │ │          │ │                   │  │
│  └──────────┘ └──────────┘ └──────────┘ └───────────────────┘  │
├─────────────────────────────────────────────────────────────────┤
│          C++ Plugin Wrapper (JUCE 8.0.12 — Desktop only)        │
│  ┌────────────────────────────────────────────────────────────┐ │
│  │ PluginEditor (WebView host)  │  BridgeActions (IPC ↔ JS)  │ │
│  ├────────────────────────────────────────────────────────────┤ │
│  │       PluginProcessor + SynthEngine (Thin JUCE Wrapper)    │ │
│  │   (AudioProcessor, APVTS, AudioBuffer/MidiBuffer bridge)   │ │
│  └────────────────────────────────────────────────────────────┘ │
├─────────────────────────────────────────────────────────────────┤
│         Pure Core Engine (`SynthEngineCore` — C++20, 0 JUCE)    │
│  ┌─────────┐ ┌──────────┐ ┌───────────┐ ┌──────────────────┐  │
│  │ Engine  │ │ Voice    │ │ Pure MIDI │ │ Flat Param Table │  │
│  │ Core    │ │ Manager  │ │ & SysEx   │ │ & Patch Codec    │  │
│  └─────────┘ └──────────┘ └───────────┘ └──────────────────┘  │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │               Pure DSP Layer (`ABDShared`)               │   │
│  │  Oscillators │ Filters │ Envelopes │ LFOs │ FX │ Extras │   │
│  └─────────────────────────────────────────────────────────┘   │
└─────────────────────────────────────────────────────────────────┘
```

### 1.3 Platform Targets

| Platform | Format | UI Engine |
|---|---|---|
| Windows | Standalone + VST3 | WebView2 |
| macOS | Standalone + VST3 + AU | WKWebView |
| Web | PWA (WASM AudioWorklet) | HTML/CSS/JS |
| Linux ARM64 (Raspberry Pi 5 / Pi 4 / Pi 400 / Pi Zero 2 W) | Native headless binary (ALSA / JACK / PipeWire + RawMIDI) | Optional WebUI over local HTTP/WebSocket or hardware/MIDI control |
| MCU / Bare-Metal (M-VAVE FM-1 `AC7911B`/`pi32v2` + `felucca-bsp`, Daisy Seed / STM32H7) | Native Classic-mode firmware (static memory, `float32`, scaled voices/FX) | Local screen/encoders + WebUI editor over USB-MIDI/SysEx/NRPN |

### 1.4 Technology Stack

- **DSP Core Engine (`SynthEngineCore`):** Pure C++20 without JUCE (Single Source of Truth for Desktop, WASM, Raspberry Pi, and MCU targets)
- **Desktop Plugin Wrapper:** JUCE 8.0.12 (thin wrapper for VST3/AU/Standalone, APVTS, and WebView2/WKWebView)
- **UI:** WebView2/WKWebView/Browser (Vanilla HTML/CSS/JS with CSS Token Theming)
- **Build:** CMake (no Projucer) with a strict JUCE-free `<synth>_core_pure` library target
- **WASM:** Emscripten → AudioWorklet with optimized HEAP
- **Tests:** Vitest (UI & Contracts) + JUCE UnitTest + Pure C++ smoke tests + pluginval

---

## 2. Project Structure Template

```
ABD<SYNTH_NAME>/
├── CMakeLists.txt                      # Main build (o dry/CMakeLists.txt con PluginWrapper)
├── build.bat / build.sh               # Master build pipeline (WebUI, tests, WASM, dry/PluginWrapper)
├── start.bat                          # Local Vite dev server launcher (puerto dedicado + nobrowser)
├── package.json                       # NPM (Vitest, scripts)
├── vitest.config.js
├── README.md
├── .gitignore
│
├── GITS/
│   └── JUCE/                          # JUCE 8.0.12 as submodule
│
├── DOCS/                              # Project documentation
│   ├── <synth>_Research_Notes.md      # Technical analysis
│   ├── <synth>_SysEx_Spec.md          # SysEx protocol spec
│   ├── BUILD_AND_DEPLOYMENT_GUIDE.md  # Multi-platform build guide
│   └── manuals/                       # Hardware reference manuals
│
├── schemas/                           # Versioned JSON contracts
│   ├── parameters-spec.schema.v1.json # THE canonical parameter source
│   ├── program-dump.schema.v1.json
│   ├── bank-file.schema.v1.json
│   └── bridge-messages.schema.v1.json
│
├── Scripts/                           # Generators & tools
│   ├── registry_generator.js          # Generates .gen.h/.cpp and .gen.js
│   ├── registry_core.js               # Core validation logic (importable)
│   ├── build_webui.js                 # Packages WebUI into BinaryData
│   └── build.bat                      # Master build script
│
├── Source/
│   ├── Core/                          # Pure engine, no UI dependency
│   │   ├── SynthEngine.h / .cpp       # Main DSP orchestrator
│   │   ├── Voice.h / .cpp             # Individual voice
│   │   ├── VoiceManager.h / .cpp      # Polyphony, allocation, unison
│   │   ├── AudioThreadSnapshot.h      # Lock-free audio→UI data
│   │   └── BuildVersion.h             # Auto-generated version
│   │
│   ├── DSP/                           # Individual DSP blocks
│   │   ├── Oscillators/
│   │   │   ├── VAOscillator.h/.cpp    # PolyBLEP virtual analog
│   │   │   ├── <CustomOsc>.h/.cpp     # Synth-specific oscillator
│   │   │   ├── NoiseGenerator.h/.cpp
│   │   │   └── OscMixer.h/.cpp
│   │   ├── Filters/
│   │   │   ├── MultiModeFilter.h/.cpp # TPT/ZDF topology
│   │   │   └── FilterResonanceComp.h
│   │   ├── Envelopes/
│   │   │   ├── ADSREnvelope.h/.cpp
│   │   │   └── EnvelopeCurves.h
│   │   ├── Modulation/
│   │   │   ├── LFO.h/.cpp
│   │   │   ├── VirtualPatchMatrix.h/.cpp
│   │   │   └── PortamentoGlide.h/.cpp
│   │   ├── FX/
│   │   │   ├── ModFX.h/.cpp
│   │   │   ├── DelayFX.h/.cpp
│   │   │   └── Equalizer.h/.cpp
│   │   └── <Synth-specific DSP>/
│   │       └── (Vocoder, Wavetable, FM, etc.)
│   │
│   ├── MIDI/                          # MIDI & SysEx
│   │   ├── MIDITelemetryManager.h/.cpp
│   │   ├── MIDIMap.h/.cpp
│   │   ├── SysExCodec.h/.cpp          # Manufacturer-specific codec
│   │   ├── SysExManager.h/.cpp
│   │   └── <ModelProgramData>.h       # 128/256-byte program layout
│   │
│   ├── State/                         # Parameter state & persistence
│   │   ├── ParameterRegistry.gen.h    # [GENERATED] Lookup table
│   │   ├── ParameterRegistry.gen.cpp  # [GENERATED]
│   │   ├── Parameters.h/.cpp          # APVTS setup & ranges
│   │   └── <ModelPatchBuilder>.h      # Init patch + smart randomizer
│   │
│   ├── Plugin/                        # JUCE plugin wrappers
│   │   ├── PluginProcessor.h/.cpp
│   │   ├── PluginEditor.h/.cpp
│   │   ├── PluginEditor_ResourceProvider.h/.cpp
│   │   ├── BridgeActions.h/.cpp
│   │   └── BridgeActions_*.cpp        # Split by domain
│   │
│   ├── Wasm/                          # WASM target
│   │   ├── WasmBridge.h
│   │   └── WasmBridge.cpp
│   │
│   ├── Utils/                         # Shared utilities
│   │   ├── CircularBuffer.h
│   │   ├── DSPHelpers.h
│   │   ├── SmoothedValue.h
│   │   └── LockFreeQueue.h
│   │
│   └── Tests/                         # C++ tests
│       ├── <SynthEngine>Tests.cpp
│       └── Mocks/
│
├── WebUI/                             # Bundled with Vite + pnpm workspace (@abdsynths/shared)
│   ├── index.html
│   ├── package.json                   # "@abdsynths/shared": "workspace:*", "@abdsynths/midi-keyb": "workspace:*"
│   ├── vite.config.ts                 # Emits deterministic WebUI/dist/ bundle for JUCE BinaryData
│   ├── src/
│   │   ├── app.js                     # Minimal bootstrap (< 150 lines) mounting StandaloneSynthShell
│   │   ├── bridge/                    # IPC layer (WebView2 + WASM AudioWorklet)
│   │   │   ├── bridgeCore.js
│   │   │   ├── bridgeWebView.js
│   │   │   └── bridgeWasm.js
│   │   ├── contracts/                 # Generated & constants
│   │   │   ├── registry.gen.js        # [GENERATED]
│   │   │   └── buildVersion.js
│   │   ├── ui/                        # Declarative UnitKit manifest & specialized sub-views (< 200L each)
│   │   │   ├── synthManifest.js       # UnitKit sections/tabs (or re-export from ABDShared/Components/SynthEngines/<Model>/)
│   │   │   └── customVisualSlot.js    # Optional synth-specific canvas/matrix (only if not in ABDShared)
│   │   └── styles/
│   │       └── main.css               # Imports @abdsynths/shared/styles + @abdsynths/shared/themes/<model>.css (0 #hex)
│   │
│   └── tests/
│       ├── unit/
│       ├── integration/
│       └── contract/
│
└── wasm/
    ├── CMakeLists.txt
    └── build_wasm.bat / .sh
```

> ✅ **Actualizado 2026-11-28 (Arquitectura DRY `UnitKit`):** Queda **prohibido** crear copias locales de `panelFactory.js`, `rotaryKnob.js`, `wheelFilmstrip.js`, wrappers `ABD*.js` o `themes.css` dentro de `WebUI/src/`. Todos los controles (`Knob`, `Toggle`, `Select`, `Segmented`, `Slider`), carcasas (`StandaloneSynthShell`, `UnitEngineShell`, `UnitFxShell`), teclado MIDI (`@abdsynths/midi-keyb`) y temas (`@abdsynths/shared/themes/*.css`) se consumen directamente desde `ABDShared` vía workspace pnpm. Si el sintetizador también se expone como motor embebible (`ISoundEngine`), su panel canónico vive en `ABDShared/Components/SynthEngines/<Model>/` y la app standalone lo monta con `showHeaderBar: false`. Véase [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md).

### 2.1 Scripts Directory

| Script | Purpose | When to Run |
|---|---|---|
| `registry_generator.js` | Generates `.gen.h`, `.gen.cpp`, `.gen.js` from JSON schema | After any param schema change |
| `registry_core.js` | Core validation logic (importable by generator & tests) | Never run directly |
| `build_webui.js` | Generates `BuildVersion.h` + `buildVersion.js` with timestamp | Every build |
| `bundle_code.ps1` | Bundles code for distribution | Pre-release |

### 2.2 Binary Data Embedding (CMake)

> **SSOT:** en proyectos `PluginWrapper` (`ADR-010`), los recursos WebUI se incrustan con `embed_resources.py` mediante `abd_add_synth_plugin(...)` ([`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md)). Mantener objetivos separados entre assets WebUI (frecuentes) y tablas ROM DSP estáticas evita re-embebidos innecesarios.

### 2.3 Build Version Generation

`Scripts/build_webui.js` generates version info for both C++ and JS:

```bash
# Generates:
# - Source/Core/BuildVersion.h  (C++ constexpr)
# - WebUI/src/contracts/buildVersion.js  (ES module)
node Scripts/build_webui.js
```

Both files contain: `version`, `buildNumber` (YYYY.MM.DD.HHMM), `buildTimestamp` (ISO 8601).

### 2.4 Host Wrapper Dependency (Sin Submódulo JUCE en Proyectos Nuevos)

> **Legacy (`ADR-010`):** el submódulo JUCE aplica solo a mantenimiento legacy; todo proyecto nuevo enlaza `ABDShared::PluginWrapper` (`SDKs/` vendoreados offline). Véase [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md).

---

## 3. Parameter Registry System

> **SSOT:** la especificación `CDD v2.0`, reglas de `sysexOffset` / normalización de tipos, tabla de artefactos generados (`ParameterRegistry.gen.*`, `Conversion.gen.h`, `registry.gen.js`, `parameter-registry.data.json`), esquema `SymBipolar` / LUTs y el flujo Golden Workflow en 4 pasos viven en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) y [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md); el montaje declarativo en WebUI usa `UnitKit` ([`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) §4).

---

## 4. DSP Engine Design

### 4.0 Compositional Architecture First (`ABDShared` Dual-Kit Rule — `2026-11-28`)

New synthesizers and audio units (in-house or curated third-party contributions) **MUST NOT** re-implement standard DSP blocks from scratch in local `Source/DSP/` folders. Assemble the voice and effects chain from `ABDShared` first:

- **`ABDShared::SynthCore` (`Code/SynthCore/`):** `OscillatorFamily` (`OscPolyBlep`, `OscVcoMinMg`, `OscHalfbandDecimator`), `ADSREnvelope`, `LFO`, `PortamentoGlide`, `VoiceAllocator`, `ModMatrix`, `GrooveArpeggiator`, `SemanticRoleHash`.
- **`ABDShared::DspCore` (`Code/DspCore/`):** `DspMath` (deterministic libm-free math for Native ↔ WASM parity), `ResonantFilterStage`, `Tb303DiodeLadderFilter`, `EmaxHChipFilter`, `IsFilterStage<T>`.
- **`ABDShared::LutDSP` (`Code/LutDSP/`):** `LutEvaluator1DSimd`, `AnalogLutFilterModule` (measured hardware profiles).
- **`ABDShared::DspEffects` (`Code/DspEffects/`):** `FxEngine`, `FxSlot`, BBD choruses, FDN/Zita/Roland/MS2000 reverbs & delays, saturators, `MasterSafetyLimiter`.

**Promotion & Multi-Host Rules:**
1. Keep every `.h`/`.cpp` file strictly `< 300` lines and 100% JUCE-free in the DSP layer.
2. Any new reusable filter or oscillator topology modeled for a synth must be promoted to `ABDShared::DspCore` / `ABDShared::SynthCore` following [`DSP_MODULE_PROMOTION_WORKFLOW.md`](DSP_MODULE_PROMOTION_WORKFLOW.md).
3. When the engine is also intended for multi-engine hosts (`ABDMCX0X`), implement `abd::engines::ISoundEngine` under `ABDShared/Code/SynthEngines/<Model>/` following [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).

### 4.1 Voice Architecture

```
┌─────────┐     ┌─────────┐
│  OSC 1  │────►│         │     ┌────────┐     ┌────────────┐     ┌─────────┐
│(VA/DWGS)│     │  MIXER  │────►│ FILTER │────►│ DISTORTION │────►│   AMP   │──► FX ──► OUT
│  OSC 2  │────►│(+Ring/  │     │(Multi- │     │ (Soft-Clip │     │(EG2+VCA)│
│  (VA)   │     │ Sync)   │     │ mode)  │     │ asymmetric)│     └─────────┘
└─────────┘     └─────────┘     └────────┘     └────────────┘
                                     ▲                ▲                ▲
                                  ┌──┴──┐             │            ┌───┴───┐
                                  │ EG1 │             │            │  EG2  │
                                  │(Flt)│             │            │ (Amp) │
                                  └─────┘             │            └───────┘
                                     ▲                │                ▲
                              ┌──────┴────────────────┴────────────────┴──────┐
                              │    LFO 1    │    LFO 2    │  Mod Sources     │
                              └─────────────┴─────────────┴───────────────────┘
                              ┌───────────────────────────────────────────────┐
                              │            Virtual Patch (N slots)            │
                              └───────────────────────────────────────────────┘
```

### 4.2 Oscillator Anti-Aliasing

| Method | When to Use |
|---|---|
| **PolyBLEP** | VA waveforms (Saw, Pulse, Square) — minimal CPU, excellent quality |
| **Band-Limited Additive** | Custom waveforms, DWGS-style digital waves |
| **Wavetable Interpolation** | PCM samples, single-cycle tables (linear or cubic) |
| **MinBLEP** | When PolyBLEP quality is insufficient (rare) |

### 4.3 Filter Topology

Always use **TPT/ZDF (Topology-Preserving Transform / Zero-Delay Feedback)**:

- **Topology:** Trapezoidal integration for 1-pole base, cascaded for 2/4-pole
- **Non-linear feedback:** `std::tanh()` or polynomial saturator in resonance loop
- **Bass compensation:** Dynamic bass boost in feedback path to offset low-end drop at high resonance
- **Auto-oscillation:** Pure self-oscillation around resonance value ~105/127

### 4.4 Envelope Curves

The MS2000/DeepMind/CZ-101 all use **non-linear** ADSR:

```
Attack:  Exponential rise    → sample += (1 - sample) * attackCoeff
Decay:   Exponential decay   → sample += (0 - sample) * decayCoeff  
Sustain: Held constant
Release: Exponential decay   → sample += (0 - sample) * releaseCoeff
```

- **Time mapping:** `coeff = exp(-1 / (timeSeconds * sampleRate))`
- **Skew for perceptual linearity:** Use `pow(normalized, 2.5)` for attack/decay time mapping

### 4.5 LFO Design

- **Free-running:** Logarithmic curve from 0.01 Hz (100s) to 20 Hz, exponent ~1.25
- **Tempo sync:** Map 0-127 to musical subdivisions (1/1, 3/4, 1/2, 3/8, 1/4, ... 1/128)
- **Key sync modes:** Off, Timbre restart, Voice restart

### 4.6 Modulation Matrix

```cpp
// Virtual Patch: Route any source to any destination with bipolar intensity
struct ModSlot {
    ModSource source;      // EG1, EG2, LFO1, LFO2, Velocity, KBD, PitchBend, ModWheel
    ModDestination dest;   // Pitch, OSC2 Pitch, Cutoff, Amp, Pan, LFO2 Freq, ...
    float intensity;       // -1.0 to +1.0 (bipolar)
};
```

### 4.7 Effects Chain

Standard order (post-filter, pre-master):

```
Voice Sum → Distortion → EQ (2-band) → ModFX (Chorus/Flanger/Ensemble/Phaser) → Delay → Master Out
```

### 4.8 Clean-Room DSP: Fórmulas Propias, Oráculo Offline y Regla de LUTs Generadas

Al modelar o emular instrumentos inspirados en hardware comercial o vintage, rige la directiva estricta de ingeniería inversa aséptica (*clean-room*):

1. **Fórmula analítica propia primero:**
   - Todo parámetro continuo o discreto (curvas de corte VCF/TVF, resonancia, tiempos de envolvente, velocidad de LFO, leyes de volumen/pan) debe implementarse mediante funciones matemáticas propias, continuas o por tramos, derivables analíticamente (polinomios, potencias, exponenciales, interpolaciones Hermite).
   - El código en tiempo real ejecuta nuestra formulación matemática.

2. **La ROM o hardware original como oráculo offline exclusivamente:**
   - El firmware original, la ROM o el hardware físico se utilizan **única y exclusivamente de forma offline** para medir pares empíricos de calibración ($0..127 \to \text{Hz}$, $\text{ms}$, coeficientes de filtro).
   - **Queda terminantemente prohibido:** copiar bytes, transcribir tablas de coeficientes, extraer tablas estáticas de la ROM o volcar desensamblados al repositorio.

3. **Tolerancias de calibración declaradas a priori:**
   - Se definen márgenes de error admisibles antes de comenzar la implementación:
     - **Frecuencia de corte:** error relativo $\le 1/24$ de octava ($\sim 3\,\%$) en el rango audible ($20\text{ Hz} - 20\text{ kHz}$).
     - **Resonancia:** error relativo $\le 5\,\%$.
     - **Envolventes (Attack / Decay / Release):** error relativo $\le 10\,\%$.
     - **LFO Rate:** error relativo $\le 3\,\%$.
     - **Tiempos de delay / modulación:** error relativo $\le 5\,\%$.

4. **LUTs permitidas solo si son generadas por código propio:**
   - Se prioriza siempre la evaluación matemática analítica en tiempo real.
   - Si la evaluación analítica directa es inviable por presupuesto de CPU en el bucle de audio, o si la función no alcanza la tolerancia requerida de forma cerrada, se autoriza una Look-Up Table (LUT).
   - **Condición ineludible:** la LUT debe generarse deterministamente por código propio (en tiempo de compilación con `constexpr`, durante `prepare()` o mediante un generador documentado y versionado a partir de nuestra curva analítica). Jamás se incrustan tablas estáticas copiadas de la ROM.
   - **Excepción legacy acotada (`2026-12-09`):** Se conservan únicamente tablas históricas previas ya auditadas en sus repositorios (como `MS2000FirmwareTables.h` referenciada en [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md)), quedando prohibido repetir este patrón en desarrollos nuevos.

5. **Punto único de calibración y tratamiento de lo desconocido:**
   - Centralizar todas las curvas del motor en un módulo aislado (`*Curves.h/.cpp` o `*ParamCodec.cpp`).
   - Lo no medido con certeza empírica se documenta explícitamente como `// sin medir` o estado nominal por diseño, prohibiendo inventar datos o asumir ceros silenciosos.

6. **Higiene de ingeniería inversa (RE Hygiene) e idioma del código fuente:**
   - Prohibido incrustar referencias de desensamblado (offsets IDA, símbolos Ghidra `FUN_*`) dentro de archivos C++/TS del motor DSP: esas trazas viven exclusivamente en documentación de paridad (`DOCS/reverse-engineering/`).
   - Todo factor de escala empírico (p. ej. divisiones por `64.0f`, `127.0f`, `200.0f`) debe documentar su derivación física o matemática.
   - Todo el código fuente (clases, métodos, variables y comentarios técnicos en C++ y TypeScript) se redacta de forma consistente en **inglés**.

### 4.9 Portabilidad Multi-Plataforma y Desacoplamiento de JUCE (Desktop, WASM, Raspberry Pi y MCU / M-VAVE FM-1)

Todo sintetizador nuevo o en refactorización debe poder compilarse y ejecutarse fuera de JUCE para cubrir cuatro familias de destino desde una única base de código C++20: **Desktop (VST3/AU/Standalone)**, **Web (WASM/AudioWorklet)**, **SBC Linux ARM64 (Raspberry Pi 5 / Pi 4 / Pi 400 / Pi Zero 2 W)** y **MCUs bare-metal (p. ej. M-VAVE FM-1 `AC7911B`/`pi32v2` sobre `felucca-bsp`, Daisy Seed / STM32H7)**.

#### 4.9.1 Regla del Wrapper Fino (`SynthEngineCore` puro vs. Wrapper JUCE)

JUCE es estrictamente una capa de presentación y hosting de plugin en escritorio, nunca una dependencia del motor sonoro.

- **Prohibido en el núcleo puro:** ni `SynthEngineCore`, ni las voces, moduladores, arpegiadores, capa de efectos (`FXBase`/`FXEngine`), `CalibrationSpec` puro ni los códecs binarios de patches pueden incluir `<JuceHeader.h>` ni usar tipos `juce::*` (`AudioBuffer`, `MidiBuffer`, `APVTS`, `Array`, `SpinLock`, `CriticalSection`, `String`, `var`, `LinearSmoothedValue`).
- **Frontera de datos en C++ puro:**
  - **Audio:** vista plana estéreo (`float* left`, `float* right`, `int numSamples`).
  - **MIDI:** estructura POD trivialmente copiable (`struct MidiEvent { uint8_t data[3]; uint8_t size; int sampleOffset; };`).
  - **Parámetros:** array plano `float` indexado en $O(1)$ por `ParameterIndex` (el mismo enum generado en `ParameterRegistry.gen.h`); el códec de patches hardware (`PatchByteCodec`) escribe directamente sobre este array sin requerir `APVTS`.
  - **Sincronización/Smoothing:** primitivas estándar C++ (`std::atomic_flag` para locks si fueran inevitables en control, smoothers propios de 10 líneas sin `juce::LinearSmoothedValue`).
- **Compatibilidad intacta con Desktop y `ABDMCX0X`:** el wrapper `SynthEngine` de JUCE conserva su API pública exacta (`prepare`, `updateParameters(APVTS&)`, `processBlock(AudioBuffer<float>&, MidiBuffer&)`, telemetría `juce::var` y serialización XML) delegando en `SynthEngineCore`. Cero ruptura con VST3/AU/Standalone, Calibration Lab ni hosts multimotor.
- **Compuerta CMake obligatoria:** todo repositorio declara en `DspSources.cmake` una lista pura (`<SYNTH>_PURE_CORE_SOURCES`) y un target librería `<synth>_core_pure` **sin ningún directorio de inclusión de JUCE** en `target_include_directories`, acompañado de un smoke test en C++ estándar. Cualquier `#include <JuceHeader.h>` accidental rompe la compilación inmediatamente.

#### 4.9.2 Precisión numérica (`float32` vs. `double` sin perder resolución en VST)

- **Bus de audio:** siempre en `float32` (~144 dB de rango dinámico, estándar de VST3/AU, ALSA/JACK y AudioWorklet).
- **Prohibido hardcodear `double` en el *hot path* por muestra:** en MCUs con FPU hardware de precisión simple (como el núcleo `pi32v2` del JieLi `AC7911B` en el M-VAVE FM-1 o Cortex-M4F), cualquier operación en `double` se emula por software y multiplica el coste de CPU por muestra.
- **Alias de precisión obligatorio:**

```cpp
#if defined(ABD_EMBEDDED_FLOAT32)
using PhaseReal = float;
#else
using PhaseReal = double;
#endif
```

  - En **PC / Mac / Raspberry Pi ARM64** (FPU `double` hardware): `PhaseReal` es `double`, garantizando **cero pérdida de resolución bit a bit** respecto a los VST actuales.
  - En **MCU / perfil embebido** (`ABD_EMBEDDED_FLOAT32=1`): `PhaseReal` compila como `float`.
  - **Acumuladores de fase de osciladores:** para osciladores nuevos o migrados se prefiere un acumulador entero de **32 bits (`uint32_t`)**, que ofrece 32 bits reales de resolución de fase (superior a los 24 bits de mantisa de `float32`), *wrap-around* gratuito por desbordamiento y rendimiento óptimo en todas las arquitecturas.
- **Trascendentes y denormales:** usar aproximaciones polinómicas o LUTs generadas propias de `ABDShared::DspCore` (`fastTanh`, `fastExp2`, etc.) en lugar de `std::exp`/`std::pow`/`std::tanh` de `libm` por muestra, y aplicar prevención explícita de denormales en el algoritmo (no depender únicamente de `juce::ScopedNoDenormals`, ausente en WASM y bare-metal).

#### 4.9.3 Requisitos para Freestanding y Memoria Acotada (MCU / M-VAVE FM-1)

- **Sin excepciones ni RTTI:** el núcleo puro debe compilar limpiamente con `-fno-exceptions -fno-rtti` (prohibido `dynamic_cast`, `throw`/`try`/`catch`, `std::iostream` y `std::string` en la ruta de audio y parámetros).
- **Cero heap dinámico bajo `ABD_EMBEDDED_STATIC`:** todos los buffers de bloque, LFOs, secuenciador de control, voces y líneas de delay deben residir en `std::array` estáticos acotados en tiempo de compilación (sin `std::vector`, `std::unique_ptr` en tiempo de ejecución ni `malloc`/`new`), permitiendo encajar en presupuestos estrictos como los **~512 KB de SRAM sin SDRAM** del M-VAVE FM-1 (`AC7911B`).
- **Presupuesto de Flash XIP (p. ej. 1 MB en FM-1):** wavetables, tablas DWGS y LUTs deben marcarse `const`/`constexpr` para ejecutarse o leerse directamente desde Flash XIP sin copiarse a SRAM, usando representación compacta (`int16_t` / Q15) cuando el tamaño en Flash sea crítico.
- **Control-rate y escalabilidad de filtros:** envolventes, LFOs, deriva térmica (`DriftEngine`), cálculo de coeficientes y matriz de modulación deben poder ejecutarse a *control-rate* (cada 16–32 muestras) bajo perfil embebido, y los filtros avanzados / oversampling (2×/4× en VCF) deben poder desactivarse en compilación (p. ej. modo Clásico `DEEP_TARGET_MODEL=0`).
- **Ergonomía en hardware compacto:** en dispositivos de bolsillo con pocos controles físicos (como el FM-1), el firmware expone macros y páginas esenciales en pantalla/encoders locales y delega la edición profunda en nuestra WebUI externa vía **USB-MIDI / SysEx / NRPN**.

#### 4.9.4 Matriz de Perfiles de Compilación Estándar

| Perfil / Destino | Wrapper / Runtime | Modo | Voces (`ABD_NUM_VOICES`) | Precisión (`PhaseReal`) | Memoria (`ABD_EMBEDDED_STATIC`) | Perfil FX (`ABD_FX_PROFILE`) |
| :--- | :--- | :--- | :--- | :--- | :--- | :--- |
| **Desktop (Windows / macOS x64/ARM64)** | Wrapper JUCE (VST3/AU/Standalone) | Completo | 12+ | `double` (`float32` audio) | Dinámica en `prepare()` | `FULL` (4 slots / catálogo completo) |
| **Web (WASM / AudioWorklet)** | `<synth>_core_pure` (sin shims JUCE) | Completo | 12+ | `double` o `uint32_t` | Pre-alocada en `prepare()` | `FULL` |
| **SBC Linux ARM64 (Raspberry Pi 5, Pi 4 / Pi 400, Pi Zero 2 W)** *(1)* | `<synth>_core_pure` nativo (ALSA / JACK / PipeWire + RawMIDI) | Completo | 12+ | `double` (ARM64 NEON + FPU) | Pre-alocada en `prepare()` | `FULL` |
| **MCU / Bare-Metal (M-VAVE FM-1 `AC7911B` + `felucca-bsp` / `pi32v2-llvm`; Daisy Seed / STM32H7)** | `<synth>_core_pure` sobre BSP (`-fno-exceptions -fno-rtti`) | **Clásico** (`DEEP_TARGET_MODEL=0`) | **4–6** | `float` (`ABD_EMBEDDED_FLOAT32=1`) + fase `uint32_t` | **Estática (`1`)**, 0 heap | `CLASSIC_LITE` (1–2 FX ligeros en `int16`/Q15, p. ej. BBD Chorus + Delay/Reverb compacto) o `NONE` |

> *(1) Nota sobre Raspberry Pi:* **Pi 5, Pi 4 / Pi 400 y Pi Zero 2 W** (quad-core ARM64 Cortex-A53/A72/A76) ejecutan el perfil completo con solvencia. Una **Pi Zero 1** (single-core ARMv6 de 32 bits) debe tratarse con perfil recortado en voces y FX.

#### 4.9.5 Checklist de Cumplimiento Multi-Plataforma

- [ ] Target `<synth>_core_pure` en CMake compilando **sin** rutas de inclusión de JUCE y con smoke test en C++ estándar pasando.
- [ ] Compilación verificada con `-fno-exceptions -fno-rtti` y perfil embebido (`ABD_EMBEDDED_FLOAT32=1`, `ABD_EMBEDDED_STATIC=1`, `ABD_FX_PROFILE=CLASSIC_LITE`).
- [ ] Cero pérdida de resolución en Desktop: `PhaseReal` resuelto a `double` por defecto en PC/Mac/Pi y tests de paridad/regresión VST en verde.
- [ ] Cero dependencias de `juce::ScopedNoDenormals` como único mecanismo anti-denormales; limpieza explícita en filtros/feedbacks.
- [ ] Buffers FX y tablas en Flash acotados por perfil (`FULL` / `CLASSIC_LITE` / `NONE`) para no desbordar SRAM ni Flash XIP en MCU.

---

## 5. Real-Time Audio Safety

> **SSOT:** las reglas normativas completas de seguridad en tiempo real (zero-alloc, SPSC lock-free `std::is_trivially_copyable`, atomics/RCU, bypass con colas vivas, smoother 1-polo `alpha = 1 - exp(-2*pi*cutoffHz/sr)` y prioridad de voice stealing `Re-trigger > Sustain held > Last note > FIFO`) viven en [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §1–§3; la continuidad $C^1$ sin codo en curvas bipolares vive en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.3.

---

## 6. MIDI & SysEx Implementation

### 6.1 SysEx Protocol Template

Every hardware synth uses manufacturer-specific SysEx. The pattern:

```
F0 [ManufacturerID] [DeviceID] [ModelID] [Command] [Data...] F7
```

| Component | Example (Korg) | Your Synth |
|---|---|---|
| Manufacturer ID | `0x42` (Korg) | Look up in MIDI spec |
| Model ID | `0x58` (MS2000) | Unique per model |
| 7-to-8 bit packing | Korg-style MSB collector | Varies by manufacturer |
| Checksum | None (Korg) or Roland XOR | Per manufacturer spec |

### 6.2 SysEx Commands Needed

| Command | Direction | Description |
|---|---|---|
| Parameter Change | Bidirectional | Single param update (CC over SysEx) |
| Program Dump Request | SW → HW | "Send me the current patch" |
| Program Dump | HW → SW | Single patch data (128-256 bytes) |
| All Data Dump Request | SW → HW | "Send me all 128 patches" |
| All Data Dump | HW → SW | Complete bank transfer |
| Write Completed/Error | HW → SW | ACK/NACK for write operations |

### 6.3 Program Data Layout

```cpp
class ProgramData {
    static constexpr size_t DATA_SIZE = 128; // or 256, varies by hardware
    uint8_t rawData[DATA_SIZE];
    
    // Auto-driven by ParameterRegistry sysexOffset:
    void applyToAPVTS(AudioProcessorValueTreeState& apvts);
    void extractFromAPVTS(const AudioProcessorValueTreeState& apvts);
};
```

### 6.4 Bidirectional MIDI Telemetry

- **Echo suppression:** When UI changes param → send CC to HW → HW echoes back → suppress the echo
- **TTL-based deduplication:** PendingTransaction with 300ms expiry prevents infinite loops
- **NRPN support:** For params > 127 range (14-bit: CC#99/98 MSB/LSB + CC#6/38 Data)

### 6.5 NRPN / RPN State Machine & Lifecycle Rules
> **SSOT:** reglas de estado por canal MIDI, reset (`CC#121`, `CC#123`, Program Change) y timeout de secuencia (`500 ms`) en [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §7.1.
- **Channel Isolation:** Never store NRPN state in shared global variables across channels. Each MIDI channel must maintain isolated state.

### 6.6 Estándar DRY de Detección y Transporte MIDI Hardware (Sin Bridges MIDI Ad-Hoc)
- **WebUI / Navegador (obligatorio):** Prohibido implementar puentes Web MIDI propios (`navigator.requestMIDIAccess`, listas de puertos ad-hoc o escáneres locales por instrumento). Todo sintetizador debe reutilizar el sistema unificado de `ABDShared`:
  - Transporte y enumeración de puertos: `WebMidiService` (`@abdsynths/shared/utils/Midi/webMidiService.js`).
  - Detección automática e identificación por Universal Identity Inquiry + heurística de puertos: `WebMidiDiscovery` (`@abdsynths/shared/utils/Midi/webMidiDiscovery.js`) respaldado por el matcher puro `@abdsynths/shared/contracts/hardwareIdentityMatcher.js`.
  - **Inyección por sintetizador (obligatorio):** Cada sintetizador debe importar e inyectar **únicamente** los contratos de los equipos que emula (`contracts: [...]` en `WebMidiDiscovery` / `hardwareContracts: [...]` en `UnifiedBankModal`, y `std::vector<HardwareContract>` en C++ `HardwareMidiDetect`) para no compilar ni empaquetar los 39 contratos del catálogo en cada plugin. **Solo herramientas multi-equipo como `ABDBankManager` standalone y `ABDAudioLab`** cargan el catálogo completo (`hardwareIdentityCatalog.js` / directorio `Contracts/`).
  - Estado hardware y supresión de eco RX (TTL `300 ms`): `createHardwareSyncStore` (`@abdsynths/shared/utils/HardwareSync/hardwareSyncStore.js`).
  - Resolución de capacidades de banco en el Bank Manager: `detectHardwareStatus()` y `resolveContractMeta()` (`@abdsynths/shared/components/BankManager/contractBankHelper.js`).
- **Nativo C++ (VST3 / CLAP / Standalone):** Usar `ABDShared::HardwareMidiDetect` (`LibreMidiHardwareBackend.h`, `HardwareContract.h`, `MidiHardwareBackend.h` — **100% libre de JUCE**) y `ABDShared::HardwareDrivers` (`HardwareMidiTransport.h`, `SysExCodec.h`), exponiendo el estado de conexión al WebUI mediante el bridge estándar (`ADR-010`).
- **Regla aséptica de contratos:** Las posiciones de memoria destino (`banksCount`, `programsPerBank`, `getProgramAddress()`, `transport.hardware.memoryTargets`), capacidades (`bulk`, `dumpRequest`) y modos (`sysex`/`native`) se declaran únicamente en `ModelContract` (`ABDShared/Code/BankManager/Contracts/Models/`). Prohibido hardcodear en la UI bancos hardware (`A..H`), categorías fijas de presets ni carpetas fijas de origen del workspace.

### 6.7 Estándar de Directorio de Trabajo Único (`<SuiteWorkspaceRoot>`) y CAS `_originals/`
- **Obligatorio en todo sintetizador y utilidad:** Cada sintetizador debe definir y gestionar su almacenamiento en disco sobre la raíz compartida `<SuiteWorkspaceRoot>` mediante `GlobalSettingsModal` (`Edición → Ajustes Globales`) en WebUI y `BanksWorkspaceService` (`banksRootDir` en `suite_config.json`) en host nativo (ver [ADR-011 §2.2](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md#L43-L48)).
- **Única fuente de la verdad sin colisiones:** Cada sinte escribe sus bancos completos bajo `<SuiteWorkspaceRoot>/<Marca>/<Modelo>/Banks/<Origen>/` (y sus sintes propios bajo `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/{Banks,Presets,Modules,Exports,MidiLearn}/`).
- **Almacén CAS `_originals/` y `_covers/` e identidad por contenido parseado:** Los archivos crudos ingresados (`.syx`, `.mid`, `.wav`, o `source/*` extraídos de un `.abdbank` portable) se almacenan una sola vez por `sourceHash` (SHA-256) en `<SuiteWorkspaceRoot>/_originals/<sourceHash><ext>`, y las portadas `cover.webp` una sola vez por `coverHash` en `_covers/<coverHash>.webp` (sin exponerse como descargables). Los `.abdbank` del workspace guardan `packaging: "workspace"`, `contentHash`, `baseContentHash`, `revision`, `coverHash`, `sources[]` y `patchHash` por slot; al pulsar *Exportar `.abdbank`*, `hydrateAbdbankPortable()` reinyecta los binarios de `_originals/` y la portada de `_covers/` dentro del ZIP con `packaging: "portable"`.
- **Ingesta de presets sueltos, fusión y especificaciones asépticas:** Los dumps de `1` solo preset se enrutan a `Presets/<Origen>/singles.abdbank` (sin crear bancos aislados de 1 patch) y las fusiones respetan `contract.bankCapacity` deduplicando por `patchHash`. Las especificaciones técnicas (`hardwareSpecs`) residen en cada contrato individual (`ABDShared/Contracts/*.json` / `ModelContract`), nunca en ficheros globales externos.
- **Prohibida la dependencia silenciosa de IndexedDB:** Si no hay directorio real en disco configurado, las vistas de gestión deben avisar y bloquear las operaciones de archivo ofreciendo acceso directo a *Ajustes Globales* para seleccionar la carpeta de trabajo.

---

## 7. WebUI Architecture

### 7.0–7.7 Arquitectura `UnitKit`, Shells, Tokens, Bridge IPC y Controles
> **SSOT:** las reglas de arquitectura WebUI, shells (`UnitEngineShell`, `UnitFxShell`, `StandaloneSynthShell`), límites `< 200` líneas / `main < 150` líneas, `user-select: none/text`, arquetipos y overrides viven en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md); tokens y cascada de temas en [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md); gestos e interacciones de controles en [`CONTROLS_CATALOG_REFERENCE.md`](../ui-ux/CONTROLS_CATALOG_REFERENCE.md); puente nativo (`window.__ABD_BRIDGE__` / telemetría ~30 Hz) en [`WEBVIEW_BRIDGE_PROTOCOL.md`](../integration/WEBVIEW_BRIDGE_PROTOCOL.md) y [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md).

### 7.8 Wavetable Browser (Advanced Mode)

For synths with wavetable expansion (512+ slots), implement a modal browser:

```
┌─────────────────────────────────────────────────────┐
│  🔍 Search: [_____________]                          │
│  [All] [Synth] [Bell] [Organ] [Piano] [Guitar] ... │
├─────────────────────────────────────────────────────┤
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐     │
│  │ SVG  │ │ SVG  │ │ SVG  │ │ SVG  │ │ SVG  │     │
│  │ #0   │ │ #1   │ │ #2   │ │ #3   │ │ #4   │     │
│  │ Saw  │ │ Sq   │ │ Tri  │ │ Sin  │ │ PW   │     │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘     │
│  ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐ ┌──────┐     │
│  │ SVG  │ │ SVG  │ │ SVG  │ │ SVG  │ │ SVG  │     │
│  └──────┘ └──────┘ └──────┘ └──────┘ └──────┘     │
├─────────────────────────────────────────────────────┤
│  Drop .wav files here to load into User bank        │
└─────────────────────────────────────────────────────┘
```

**Features:**
- Category chips with wave counts (17 categories from `WaveCategory.h`)
- Real-time substring search by name or slot number
- Mini waveform SVG preview per card
- Click to select → sets oscillator wave param
- Drag & drop `.wav` files → loads into User bank slots
- Keyboard navigation (↑/↓/Enter/Esc)
- Syncs catalog from C++ engine via bridge on open

### 7.9–7.13 Telemetry, Resources & Frontend Standards

> **SSOT:** el puente de telemetría (~30 Hz), `PluginWrapper` y recursos embebidos en Release (`0 __FILE__`, `S11.5`) viven en [`WEBVIEW_BRIDGE_PROTOCOL.md`](../integration/WEBVIEW_BRIDGE_PROTOCOL.md), [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md); la modularidad de frontend (`main < 150` líneas, tipos de bridge y ciclo de vida `destroy()`) en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) §1 y [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) Parte II §3.1.

---

## 8. WASM / Web Deployment

> **SSOT:** `DspSources.cmake`, flags de Emscripten (`emmalloc`, `INITIAL_MEMORY=32MB`, `SINGLE_FILE=1`), C-API de `WasmBridge`, `AudioWorkletProcessor` y diagnóstico de fallos viven en [`WASM_DSP_BUILD_GUIDE.md`](../integration/WASM_DSP_BUILD_GUIDE.md).

---

## 9. Bank Manager & State Persistence

> **SSOT:** gestión de bancos compartida (`BankManager`) en [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md); persistencia DAW (`serializeStateJson` / `deserializeStateJson` / `getStateInformation`), sanitización y `AudioThreadSnapshot` lock-free en [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §1.2, §6 y [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md).

---

## 10. Quality Assurance & Testing

### 10.1–10.3 Pirámide de QA, Tests y `pluginval` (Strictness 10)
> **SSOT:** criterios `pluginval --strictness-level 10`, matriz de tests (`0/0.5/1.0`, `32..4096`, `8+` instancias) y benchmarks en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §1 y [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §10.

### 10.4 Modo de Diagnóstico y Aislamiento DSP
> **SSOT:** sonda 440 Hz de 5 puntos, toggles de bypass por etapa, disparo directo `C3..C5` y bandera `SHOW_DEV_TEST_MODE` en [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](../integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md).

---

## 11. Build System & CI/CD

> **SSOT:** wrappers nativos `PluginWrapper` + `abd_add_synth_plugin` en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md); enlace estático WebView2 y empaquetado Release en [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) §0; taxonomía de 8 jobs CI en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md).

---

## 12. Release Checklist

> **SSOT:** todas las compuertas pre-release viven en sus propietarios: C++/DSP RT-safety ([`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md)), `pluginval` y CI ([`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md)), equipo limpio (`S11.1`–`S11.12`) ([`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md)), Dual-Host / `SynthNavBar` / Undo-Redo / WASM ([`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5), `i18n` ([`I18N_MULTI_LANGUAGE_STANDARD.md`](I18N_MULTI_LANGUAGE_STANDARD.md)), seguridad ([`SECURITY_STANDARDS.md`](SECURITY_STANDARDS.md)), firma/notarización ([`BUILD_AND_PACKAGING_GUIDE.md`](../integration/BUILD_AND_PACKAGING_GUIDE.md)) y `PluginWrapper` ([`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md)).
> - [ ] **Web específico (`H-06`):** Lock de dominio para evitar hosting no autorizado cuando aplique distribución web restringida.

---

## 13. Lessons Learned (Anti-Patterns)

### From ABDCZ101

| Anti-Pattern | Consequence | Fix |
|---|---|---|
| `PluginEditor.cpp` in root of `Source/` | Mixes plugin wrapper with core DSP | Move to `Source/Plugin/` |
| Fragmented WasmBridge (`WasmBank.cpp`, `WasmParams.cpp`...) | Hard to maintain, no clear pattern | Single `WasmBridge.h/.cpp` split by domain if needed |
| Factory presets as compiled C++ code | Slow builds, hard to update | Load as JSON/binary at runtime with embedded fallback |
| `ParameterRegistry.gen.h` without clear schema | WebUI ↔ C++ desynchronization | One `parameters_spec.json` as canonical source |
| Missing `.h` header for `BankManager.cpp` | Fragile compilation | Always pair `.h` + `.cpp` per component |

### From ABDEep

| Anti-Pattern | Consequence | Fix |
|---|---|---|
| Monolithic `WasmBridge.cpp` (single giant file) | Unmaintainable | Split into `WasmBridge_DSP.cpp`, `_MIDI.cpp`, `_State.cpp` |
| WebUI `src/` without clear separation | Messy imports | `src/store/`, `src/bridge/`, `src/contracts/` |
| Synchronous file writes in audio thread | 2-15ms blocking per event | Replace all with `DBG()` (Debug only) |
| `juce::Random()` without seed in WASM | AudioWorklet crash | Always `Random(12345)` or inline LCG |
| No pluginval validation | Undetected DAW incompatibilities | Mandate pluginval before every release |
| Hardcoded dev paths in ResourceProvider | Crash or blank screen on clean machine in Release (`S11.5`) | Serve `100%` from embedded `WebUI/dist/` in Release (`embed_resources.py`); guard dev HMR/disk fallback behind debug/dev flags (`0 __FILE__` in Release) |
| `getTailLengthSeconds()` returning 0.0 | Reverb/delay cut off prematurely | Return realistic value (2-10s) |
| No `ScopedNoDenormals` | CPU spikes on signal decay | Add at start of every processBlock |
| No `beginChangeGesture()` | Ableton doesn't register automation | Wrap all UI param changes |

### From ABDMS2000

| Anti-Pattern | Consequence | Fix |
|---|---|---|
| Enabled audio input bus by default (`.withInput("Input", stereo(), true)`) | Standalone EXE fails to start audio output without active microphone | Set input bus default to `false`: `.withInput("Input", stereo(), false)` |
| `setValueNotifyingHost(rawValue)` with unnormalized float (0..127) | APVTS clamps/corrupts parameters to 1.0 or 0.0 | ALWAYS use `param->setValueNotifyingHost(param->convertTo0to1(rawValue))` |
| Missing `TIMBRE_START = 0x0E` in SysEx unpacking | `selectProgram(0)` overwrites Cutoff, Amp, Sustain to 0, completely muting synth | Always add `TIMBRE_START` offset when accessing timbre parameters in raw SysEx buffers |
| Zero-filling raw program buffer in `reset()` | Newly initialized presets have Cutoff=0, Amp=0, EG2=0 | Iterate `ParameterRegistry` in `reset()` to populate non-zero default values |
| Factory presets using magic byte offsets | Presets desynchronize from registry layout | Use typed `d.setParam(ParamIDs::..., value)` helper in factory bank initialization |
| Bipolar UI knobs configured with 0..127 range (center 64) | Center knob sends 64, APVTS interprets as +64 (max modulation) | Match registry range exactly (e.g. `min: -63, max: 63, defaultValue: 0`) |
| UI parameter ID typos (`ampPanpot` instead of `ampPan`) | Parameter changes fail silently | Enforce automated cross-validation tests between UI and `registry.gen.js` |
| Missing bridge handlers for Performance MIDI (`pitchBend`, `modWheel`) | Wheels/pedals from UI or MIDI fail to modulate voices | Add atomic thread-safe variables in `SynthEngine` and IPC handlers in `BridgeActions` |
| Manual `sysexOffset` in JSON schema | Duplicates & desync (37-40 collided) | Auto-calculate from array position in registry generator |
| `bool` type in schema → `Continuous` in C++ | Wrong widget mapping | Normalize `bool` → `boolean` at generation time |
| `bridge.emitEvent()` (non-existent API) | 5 functions crash with TypeError | Use `bridge.send()` (correct JUCE API) |
| Hardcoded DWGS wave names in UI | Names don't match engine | Pull names from `DWGSTables` via bridge |
| Duplicate `setupAudioInitButton()` | Second definition overwrites first | Single definition, clear branching |

### From ABDAxionikVS

| Anti-Pattern | Consequence | Fix |
|---|---|---|
| Monolithic `main.ts` (>1000 lines) with global mutable state | Hard to test, memory leaks, high regression risk | Split into `AppBootstrap`, `AppStore`, `BridgeCoordinator`, and modular drawers |
| Bracket-notation access to private components (`navbar['callbacks']`) | Breaks encapsulation, breaks silently on refactor | Use public event emitter or strongly-typed callback interfaces |
| Scraping DOM text (`element.innerText`) for preset/model identity | Fragile, breaks on UI localization or styling changes | Track canonical preset/model metadata in the central store |
| Hardcoded numeric parameter indices in WebUI & DSP | Fragile to registry changes, impossible to audit | Import typed `ParamIDs` from generated contracts |
| Synthetic/fake telemetry (`cpuUsage = 0.015f * activeVoices`) | Deceives user and host diagnostics | Compute real timing benchmarks or explicitly label as synthetic |
| Unbounded modulations in `std::pow` / `std::exp` | NaN/Inf and IIR filter blowups | Clamp exponent (`std::clamp`) and bound resulting frequency |
| Coarse anti-pop fades across full blocks | Abrupt audio clicks when few samples remain | Sample-accurate fade with per-sample decremented counter |
| Stubs with `alert("Not implemented")` in UI | Unprofessional UX in production builds | Disable or hide unsupported controls |
| Tests with hardcoded developer paths (`C:/Users/.../Downloads`) | Tests silently skip with false green in CI | Use local checked-in test fixtures or deterministic mocks |

---

### 13.4 Critical Rules for Audio Startup, WebUI & SysEx (The "Never Again" Rules)

> **SSOT:**
> - **Bus de entrada deshabilitado por defecto en Standalone y matriz fallback `(0,2)->(2,2)`:** [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) §3.8.
> - **Normalización `Wire`/`Normalized`/`Domain`, SysEx offset y `ParamIDs`:** [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) y [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md).
> - **NRPN reset (`500 ms`), Bulk Sync (`isSyncingPreset_`) y deserialización defensiva:** [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §5.4, §6 y §7.1.

---

## Referencia Relocalizada: Casio CZ-101

La referencia de producto Casio CZ-101 (síntesis Phase Distortion DCO/DCW/DCA, envolvente de 8 etapas y protocolo SysEx nibble) se trasladó a su carpeta de producto en [`Docs/projects/ABDCZ101/CZ101_PD_SYSEX_REFERENCE.md`](../projects/ABDCZ101/CZ101_PD_SYSEX_REFERENCE.md).

---

## 14. Template: New Project Kickoff

### Step-by-Step: Creating a New ABD Synthesizer

#### Phase 0: Infrastructure (Day 1)

```bash
# 1. Clone the template structure from ABDMS2000
cp -r ABDMS2000/ ABD<NewSynth>/
cd ABD<NewSynth>/

# 2. Rename all references
# - CMakeLists.txt: project name, plugin code, product name
# - package.json: name, description
# - DOCS/: rename research docs

# 3. Create the parameter schema
# Edit schemas/parameters-spec.schema.v1.json
# Start with the hardware's complete parameter list

# 4. Generate all artifacts
npm run generate

# 5. Create root automation scripts
# - build.bat: WebUI bundle + Vitest + WASM (si aplica) + dry/ build-dry (CLAP/VST3/Standalone) + C++ tests + verify_embedded_bundle.mjs (soporta nopause, SKIP_WEBUI=1, SKIP_WASM=1)
# - start.bat: libera puerto dedicado (5320 ABDAxionikVS, 5330 ABDMCX0X, 5340 ABDMikroVius, 5350 ABDRMC303, 5360 ABDEMLTR-I), lanza Vite (--strictPort) y abre navegador salvo 'start.bat nobrowser'

# 6. Verify build
build.bat nopause
```

**📄 Documentation required at Phase 0:**
- [ ] Create `README.md` with project name, description, build instructions
- [ ] Create `ROADMAP.md` with phase plan and empty checkboxes
- [ ] Create `CHANGELOG.md` with initial `[Unreleased]` section
- [ ] Create `HANDOFF.md` with project context and first decisions

**🧪 Tests required at Phase 0:**
- [ ] C++ test suite compiles and runs (even if empty)
- [ ] `registry.test.js` — validate JSON schema (no duplicate IDs, valid types)
- [ ] Build succeeds without errors

**🔒 Git commit at Phase 0:**
```bash
git add -A
git commit -m "feat(infra): initial project structure with parameter registry generator"
git push origin main
```

---

#### Phase 1: DSP Core (Week 1-2)

1. Implement oscillators specific to the hardware
2. Implement filter (TPT/ZDF with appropriate topology)
3. Implement envelopes (match hardware curves precisely)
4. Implement voice manager (match hardware polyphony)
5. Verify audio output in standalone

**📄 Documentation required at Phase 1:**
- [ ] `ROADMAP.md` — mark Phase 0 as ✅, update Phase 1 checkboxes
- [ ] `HANDOFF.md` — describe DSP architecture decisions, which waveforms were implemented, known issues
- [ ] `README.md` — update Features section with DSP capabilities

**🧪 Tests required at Phase 1:**
- [ ] Oscillator output: no NaN/Inf for all waveforms at all frequencies
- [ ] Filter response: cutoff sweep produces valid output, resonance compensation works
- [ ] Envelope curves: attack/decay/release match hardware measurements
- [ ] Voice manager: polyphony, voice stealing with fade-out, unison detune
- [ ] Boundary values: params at 0, 0.5, 1.0 produce expected results

**🔒 Git commit at Phase 1:**
```bash
git add -A
git commit -m "feat(dsp): implement oscillators, filter, envelopes, and voice manager"
git push origin main
```

---

#### Phase 2: MIDI & SysEx (Week 2-3)

1. Implement SysEx codec (manufacturer-specific packing)
2. Implement bidirectional telemetry
3. Implement program dump send/receive
4. Verify roundtrip with real hardware (if available)

**📄 Documentation required at Phase 2:**
- [ ] `ROADMAP.md` — mark Phase 1 as ✅, update Phase 2 checkboxes
- [ ] `HANDOFF.md` — document SysEx protocol used, byte layout, known hardware quirks
- [ ] `CHANGELOG.md` — add entry for MIDI/SysEx features

**🧪 Tests required at Phase 2:**
- [ ] SysEx roundtrip: `encode(decode(bytes)) == bytes` (byte-identical)
- [ ] CC mapping: all 74+ CCs map to correct parameters
- [ ] NRPN parsing: CC#99/98/6/38 state machine works correctly
- [ ] Echo suppression: no infinite MIDI loops
- [ ] Program dump: 128 patches encode/decode correctly

**🔒 Git commit at Phase 2:**
```bash
git add -A
git commit -m "feat(midi): implement bidirectional MIDI telemetry and SysEx codec"
git push origin main
```

---

#### Phase 3: WebUI (Week 3-4)

1. Define `PANEL_DEFS[]` for each panel
2. Add custom widgets if needed (specific to this synth)
3. Implement bank manager with ModelAdapter
4. Implement LCD emulation (if hardware has display)

**📄 Documentation required at Phase 3:**
- [ ] `ROADMAP.md` — mark Phase 2 as ✅, update Phase 3 checkboxes
- [ ] `HANDOFF.md` — describe UI architecture, theme system, panel layout decisions
- [ ] `README.md` — add screenshots of the UI

**🧪 Tests required at Phase 3:**
- [ ] `registry_generator.test.js` & `cli.mjs --check` — capa de abstracción SSOT (`parameters_schema.json` → `ParameterRegistry.gen.h` + `registry.gen.js` + `MidiRouter` CC/NRPN/SysEx)
- [ ] **Paridad bidireccional DSP ↔ UI (`0` controles muertos / `0` parámetros DSP huérfanos):** (1) todo control visible en el frontal/drawer/FX existe en el registro y afecta realmente al DSP (`0` controles que sobren), y (2) todo parámetro editable del DSP tiene acomodo en el frontal o en el drawer avanzado (`cross-check` bidireccional).
- [ ] Standalone UI checklist: `showTabBar: false`, `mountKeyboardMasterStrip` (Tune+Pan arriba, Volume LED abajo), ruedas `bender.png`, LCD bidireccional (`displayBus` conectado a controles y Bank Manager sincronizando sliders), menú `Tools` (`Scope` + `GrooveArpeggiator` + `PianoRollModal` + `MidiMonitorModal` `Ctrl+Shift+L`), redimensionado HiDPI (`GetClientRect`)
- [ ] Disk-First (`[[WORKSPACE_DISK_FIRST_STANDARD]]`): `embed_resources.py` excluye `*.abdbank` del binario nativo (bancos PCM solo en `FactoryBanks/<MODEL>/` + seeding automático)
- [ ] **Splash de carga inicial (`boot-splash.css` / `.abd-boot-splash`):** pantalla de arranque en `index.html` (con `meta color-scheme`, nombre del synth, `"Loading..."` e imagen oficial decorativa si existe como en About) con fade-out al activar `document.body.classList.add('is-ready')` tras montar el shell.
- [ ] Filtros, osciladores y envolventes genéricos promovidos a `ABDShared::{DspCore, SynthCore}` con shim local
- [ ] Bridge IPC: `setParam` → C++ → `paramChanged` → UI roundtrip
- [ ] ParamStore: batch sync from C++ state works correctly

**🔒 Git commit at Phase 3:**
```bash
git add -A
git commit -m "feat(webui): add registry-driven panel factory with all controls"
git push origin main
```

---

#### Phase 4: Polish & QA (Week 4-5)

1. Run full test suite
2. Run pluginval
3. Allocation audit
4. Sample rate & buffer size stress testing
5. Multi-DAW testing (Ableton, Cubase, Reaper, Logic)

**📄 Documentation required at Phase 4:**
- [ ] `ROADMAP.md` — mark Phase 3 as ✅, update Phase 4 checkboxes, add Definition of Done verification
- [ ] `HANDOFF.md` — document test results, DAW compatibility, performance numbers
- [ ] `README.md` — update Platforms table with test results

**🧪 Tests required at Phase 4:**
- [ ] `pluginval --strictness-level 10` passes ALL TESTS PASSED
- [ ] Allocation audit: 0 heap allocations in processBlock (idle, poly12, max voices)
- [ ] Sample rate resilience: 44.1k, 48k, 88.2k, 96k, 192k all produce valid audio
- [ ] Buffer size variance: 32, 64, 128, 256, 512, 1024, 2048, 4096 all work
- [ ] Multi-instance: 8+ simultaneous instances don't share static state
- [ ] State save/restore: getStateInformation → setStateInformation roundtrip

**🔒 Git commit at Phase 4:**
```bash
git add -A
git commit -m "test(qa): add pluginval validation, allocation audit, and stress tests"
git push origin main
```

---

#### Phase 5: Release (Week 5+)

1. Code signing (Windows + macOS)
2. Build release binaries
3. Create installers
4. Write changelog
5. Tag release

**📄 Documentation required at Phase 5:**
- [ ] `ROADMAP.md` — mark all phases as ✅
- [ ] `CHANGELOG.md` — add `[1.0.0]` release entry with all features
- [ ] `HANDOFF.md` — final state: what's done, what's deferred, how to maintain
- [ ] `README.md` — final polish: badges, download links, full feature list

**🧪 Tests required at Phase 5:**
- [ ] Full regression: all C++ and WebUI tests pass
- [ ] pluginval passes on final build
- [ ] SysEx roundtrip on final binary
- [ ] Clean install test: plugin loads in DAW without errors

**🔒 Git commit & tag at Phase 5:**
```bash
git add -A
git commit -m "chore(release): v1.0.0 — initial release with full feature set"
git tag -a v1.0.0 -m "Initial release: <Synth Name> v1.0.0"
git push origin main --tags
```

---

> **⚠️ Rules:**
> 1. No phase is considered complete until all 4 documentation files are updated AND tests pass.
> 2. Never commit broken code — fix tests before committing.
> 3. Every commit must include the tests that validate the changes.
> 4. The HANDOFF.md is the most critical document — it's the first thing the next developer (or AI agent) reads.

---

## Appendix A: Quick Reference — Parameter Type -> Widget Mapping
> **SSOT:** taxonomía semántica (`continuous`, `boolean`, `choice`, `select`, `slider`, `fader`) y mapeo `mountKitSpecCell` en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) §3.2 y §3.4.

## Appendix B: SysEx Validation Checklist

- [ ] Manufacturer ID byte correct
- [ ] Model ID byte correct  
- [ ] Channel byte correct
- [ ] 7-to-8 bit packing verified (no data loss)
- [ ] Checksum algorithm matches hardware spec
- [ ] Roundtrip: encode → decode = identical bytes
- [ ] Roundtrip: plugin → .syx file → plugin = identical patch
- [ ] All Data Dump contains exactly `bankCapacity` programs

## Appendix C: AudioWorklet Debugging Cheat Sheet
> **SSOT:** véase [`WASM_DSP_BUILD_GUIDE.md`](../integration/WASM_DSP_BUILD_GUIDE.md) §3 y §7.

## Appendix D: Audio Output Diagnostic & Device Fallback Standards
> **SSOT:** fallback de audio en 3 pasos `(0,2) -> (2,2)` en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) §3.8; sonda 440 Hz y tabla de aislamiento en [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](../integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) §3.1; ciclo de vida Web Audio y botón de desbloqueo en [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.8.

---

## Appendix E: Lecciones de Integración y Reglas Críticas (2026-12)

> **SSOT de workspace:** véase [`WORKSPACE_DISK_FIRST_STANDARD.md`](../WORKSPACE_DISK_FIRST_STANDARD.md).

1. **Workspace Disk-First obligatorio y semilla híbrida:**
   - Todo sinte debe bloquear el arranque con `ensureWorkspaceGate` (`ABDShared/Components/BankManager`) si `suite_config.json` no apunta a una carpeta válida.
   - Usar `ensureModelWorkspace(modelFolder, seeds)` en nativo (`#ifdef <TARGET>_HAS_WORKSPACE_SEEDER` para no enlazar `PluginWrapper` en `build_headless` ni WASM): los bancos ligeros (`< 2 MB`) van embebidos en memoria; los pesados (`>= 2 MB`) van como adjunto en `FactoryBanks/<Modelo>/`. Si existen ambos para el mismo archivo, prevalece memoria.
   - Usar `createWorkspacePropertiesSaver` en `UnifiedBankModal` para persistir portadas WebP (`_covers/`) y metadatos (`.meta.json`).
2. **Thread-safety RT y RPC (`PluginAdapter` + `PluginRpc`):**
   - **Prohibido** hacer heap o I/O de disco en `processMidiEvent()` (p. ej. `Program Change` con romplers): encolar con `std::atomic<int>` (`pendingProgramChange_`) y consumir fuera del hilo de audio, o usar preset VA sin asignaciones.
   - Encolar `noteOn`, `noteOff`, `allNotesOff`, `pitchBend`, `modWheel` y `sustainPedal` desde WebUI vía `SpscQueue` (`uiCmdQueue_`) y drenarlos al inicio de `renderBlock()`.
   - Proteger RPCs que mutan/leen estado complejo (`mountBankFromFile`, `loadFactoryPreset`, `setStateJson`) con `engineMutex_`, usando `std::try_to_lock` en `renderBlock()` y `processBlockBypassed()` para no bloquear jamás el hilo de audio.
   - Usar `os.imbue(std::locale::classic())` en todo `std::ostringstream` que serialice JSON numérico (evita comas decimales en locales europeos).
3. **UI/UX transversal y Dual-Host (`Standalone` vs `ABDMCX0X`):**
   - **16 Pads (`MpcPadModal` / `MpcPadMatrix`):** pasar `allowedModes` según `drum_map` vs `chromatic`, usar `setPointerCapture` en pads y llamar `stopAllRolls()` en `render()`/`destroy()`.
   - **Pestañas contextuales (`UnitEngineShell`):** ocultar pestañas no aplicables (`Tone` vs `Drum Kit`/`Kit Overview`) y filtrar pestañas ocultas en la navegación por flechas (`!b.hidden && b.offsetParent !== null`).
   - **Ajustes Audio/MIDI:** si el sinte monta `createGlobalSettingsModal`, sobrescribir `window.__ABD_BRIDGE__.openAudioMidiSettings` y eliminar `#abd-standalone-am-btn` para evitar modales duplicados, restaurando el hook en `destroy()`.
   - **CSS 100 % tokenizado:** cero literales `#hex` o `rgba(...)`; usar `var(--color-...)` y `color-mix(in srgb, ...)`.
4. **Aislamiento de bancos y presets por motor dedicado (Zero-Leakage en `ABDMCX0X`):**
   - Si un sintetizador dispone de su propio motor dedicado en `ABDMCX0X` (p. ej. `la50_synth`, `cm32_synth`, `d110_synth`, `u220_synth`, `jv880_synth`, `mc303_synth`, `emulator1_synth`), sus bancos `.abdbank` y `.syx` deben declarar exclusivamente su `engineTypeId` en `compatibleEngines` (nunca `structured_rompler` ni otros motores como `emax_synth`).
   - Cuando una clase DSP compartida sirve más de un motor (p. ej. `La50SoundEngine` en modo D-50 vs `configureAsCm32()`/`configureAsD110()`, o `StructuredRomplerEngine` en modo `configureAsU220()`), `getFactoryPresetCount()`, `getFactoryPresetName()`, `getFactoryPresetCategory()` y `loadFactoryPreset()` deben bifurcar por perfil/motor para nunca cargar presets ni perfiles de hardware de otra máquina.
5. **Contratos asépticos obligatorios en `ABDShared/Contracts` (CDD v2.0 + Identidad Hardware):**
   - Todo sintetizador nuevo debe registrar `<modelo>.json` en `hardwareIdentityCatalog.js` y `<modelo>_parameter_spec.json` en `parameterSpecCatalog.js` (incluyendo los aliases `<motor>_synth`), validados por `Contracts.test.js` y `hardwareIdentityCatalog.test.js`.
   - **Paridad 1:1 Contrato ↔ DSP ↔ UI:** todos los CC, NRPN y SysEx declarados en `<modelo>_parameter_spec.json` deben estar cableados en `handleRawMidi()`/`setParamByKey()`, todos los parámetros del DSP deben tener control en el frontal y no debe quedar ningún control muerto sin respaldo DSP.
6. **Boot Splash, Icono Standalone y Autocarga Web/WASM:**
   - `WebUI/index.html` debe incluir `.abd-boot-splash` con la imagen WebP del modelo (`Assets/models/<modelo>.webp`, optimizada + miniatura en `Assets/models/thumbs/`) y `<link rel="icon" type="image/png" href="./favicon.png" />`.
   - `dry/CMakeLists.txt` debe enlazar `Assets/icons/<modelo>.rc` (`<modelo>.ico` multi-resolución 16–256 px) en `*_Standalone`.
   - En Web/WASM puro, el bridge debe usar `detectHostKind()` + `window.__ABD_BRIDGE__.call(...)` en nativo y montar automáticamente su `.abdbank` desde `WebUI/public/banks/` (gitignored) / `WebUI/dist/banks/` al recibir `WASM_READY`.
7. **Heap-Safety en `McxEngineRegistry` (`ABDMCX0X`):**
   - Al registrar nuevos motores en `McxEngineRegistry`, alojar sus arrays por parte en `std::vector<Engine>` (dimensionados a `kNumParts` en el constructor) y nunca como `std::array<Engine, 64>` inline para evitar desbordar el stack de 1 MB en Windows (`McxPhase1Tests`).

---

## Piezas estándar de `ABDShared` — Catálogo de integración

> **SSOT:** catálogo de módulos compartidos reutilizables por cualquier sintetizador de la suite (DSP, micro-tuning, reloj MIDI, FX Rack, utilidades, controles UI e historial de parches) vive en [`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md). Antes de crear un módulo nuevo, compruebe allí si ya existe uno equivalente para actualizarlo/extenderlo en lugar de duplicarlo.

> **Last updated:** 2026-08-28
> **Source projects:** ABDMS2000 v1.0.0, ABDEep v9.5, ABDCZ101 v1.0
> **Maintainer:** ABD Synths (ajabadia)

## Estándar de Menú `Herramientas > Hardware` (`SynthNavBar`)

En todos los sintetizadores de la suite con soporte de hardware físico, la primera entrada del menú **Herramientas / Tools** debe ser el submenú **Hardware**, agrupando:

1. **Detectar Hardware `<Modelo>`** (`scanHardware`)
2. **MIDI Bulks** (submenú con **Enviar Bulk Dump (.syx)...** y **Recibir Bulk Dump (.syx)...**, habilitado únicamente cuando haya puerto MIDI configurado y el hardware esté detectado como conectado)
3. **Modo Dispositivo / Device Modes** (submenú con los modos de hardware aplicables, p. ej. *Modo Módulo Sonido* / *Modo Groovebox*)
