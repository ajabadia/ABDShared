# Guía Maestra de Integración — ABDShared

> **Tipo:** Índice · **Alcance:** Toda la suite `ABDSynths` (`ABDMCX0X`, `ABDCZ101`, `ABDMS2000`, `ABDEep`, `ABDJUNiO601`, `ABDNeural`, `ABDMCS48SE`, `ABDAxionikVS`, `ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager`) · **Estado:** ✅ Vigente (`2026-12-21`)

> **Propósito:** Procedimiento oficial para conectar cualquier sintetizador, motor embebible, efecto o aplicación de audio de la suite a la biblioteca transversal **`ABDShared`** (libre de JUCE según [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)).

---

## Índice

1. [Arquitectura de Dependencia Única](#1-arquitectura-de-dependencia-única)
2. [Integración en C++ (CMake)](#2-integración-en-c-cmake)
3. [Integración en la WebUI (Zero-Copy)](#3-integración-en-la-webui-zero-copy)
4. [Adopción de Componentes Transversales](#4-adopción-de-componentes-transversales)
5. [Contratos de Datos y Esquemas JSON](#5-contratos-de-datos-y-esquemas-json)
6. [Checklist de Calidad para Nuevos Sintetizadores](#6-checklist-de-calidad-para-nuevos-sintetizadores)
7. [Perfiles Analógicos y LFOs en `SynthCore/`](#7-perfiles-analógicos-y-lfos-en-synthcore)
8. [Integración de Arpegiadores y Efectos MIDI](#8-integración-de-arpegiadores-y-efectos-midi)
9. [Integración del Motor LA-32 y Motores `ISoundEngine`](#9-integración-del-motor-la-32-y-motores-isoundengine)
10. [Guías Especializadas Relacionadas](#10-guías-especializadas-relacionadas)

---

## 1. Arquitectura de Dependencia Única

Cada sintetizador en el monorepo referencia **únicamente al directorio `ABDShared`**:

```text
ABDSynths/
├── ABDShared/              <-- FUENTE ÚNICA DE VERDAD
│   ├── Code/               <-- Consumido por CMakeLists.txt
│   ├── Contracts/          <-- Consumido por C++ y WebUI
│   ├── Components/         <-- Consumido por WebUI
│   ├── Assets/             <-- Consumido por WebUI
│   └── Docs/               <-- Guías y referencias
│
├── ABDCZ101/               <-- Sintetizador consumidor
├── ABDMS2000/              <-- Sintetizador consumidor
└── ABDEep/                 <-- Sintetizador consumidor
```

---

## 2. Integración en C++ (CMake)

En el `CMakeLists.txt` del sintetizador o herramienta:

```cmake
# 1. Incluir el módulo C++ consolidado de ABDShared
add_subdirectory(
    "${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared/Code"
    "${CMAKE_CURRENT_BINARY_DIR}/ABDShared_build"
)

# 2. Enlazar los módulos necesarios usando los alias canónicos ABDShared::
target_link_libraries(${PROJECT_NAME} PRIVATE
    ABDShared::PluginWrapper       # Wrapper CLAP + clap-wrapper VST3/AUv2 + CHOC + Standalone (sin JUCE)
    ABDShared::SynthEngines        # Motores ISoundEngine compartidos
    ABDShared::DspCore             # Matemáticas deterministas, buffers y filtros TPT
    ABDShared::SynthCore           # Envolventes ADSR, LFOs, osciladores PolyBLEP
    ABDShared::DspEffects          # Motores de saturación, retardo y coros BBD
    ABDShared::LutDSP              # Evaluador SIMD de perfiles LUT medidos
    ABDShared::HardwareMidiDetect  # Detección reactiva de hardware MIDI
    ABDShared::AutoUpdater         # Hilo background de actualizaciones
    ABDShared::DiagnosticProbe     # Sonda de diagnóstico en runtime
    ABDShared::ScopeCoreHeaders    # Taps atómicos SPSC para osciloscopio
)
# Para plugins nuevos, usar directamente abd_add_synth_plugin(...) descrito en PLUGIN_WRAPPER_INTEGRATION_GUIDE.md.

# 3. Incluir directorios de cabecera si es necesario
target_include_directories(${PROJECT_NAME} PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared/Code"
)
```

---

## 3. Integración en la WebUI (Zero-Copy)

Toda la suite consume los componentes compartidos a través del **workspace pnpm**, eliminando scripts de sincronización manual (`sync_shared.js`) y copias locales.

### 3.1 Declaración en `package.json`

```json
{
  "dependencies": {
    "@abdsynths/shared": "workspace:*"
  }
}
```

### 3.2 Consumo Directo en JavaScript

```javascript
import {
  createSynthNavBar,
  createAboutDialog,
  createLiveSysExInspector,
  mountFitStage,
} from '@abdsynths/shared/components';

import {
  UnitEngineShell,
  UnitFxShell,
  createManifestEnginePanel,
  createKitFxFaceplate,
  createKitCard,
  createKitLcdStrip,
  mountKitSpecCell,
  registerUnitOverride,
} from '@abdsynths/shared/components/unit-kit';

import '@abdsynths/shared/styles/core';
import '@abdsynths/shared/themes/ms2000.css';
import '@abdsynths/shared/themes/ms2000-light.css';
```

### 3.3 Ciclo de Vida del Desarrollo y Empaquetado

1. **En Desarrollo (`pnpm dev` / Vite):** Vite resuelve `@abdsynths/shared` mediante el symlink nativo de `pnpm` con HMR inmediato.
2. **En Tests (`vitest`):** Vitest resuelve los paquetes del workspace sin shims locales.
3. **En Empaquetado Nativo (`npm run build` + `embed_resources.py`):** Vite genera `WebUI/dist/`, y `abd_add_synth_plugin(...)` lo incrusta en memoria mediante `embed_resources.py` (`ABDShared::PluginWrapper`). Ver [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](PLUGIN_WRAPPER_INTEGRATION_GUIDE.md).

### 3.4 Subpaquetes Modulares

> **SSOT:** reglas de `workspace:*`, sintaxis `"github:ajabadia/ABDShared#main&path:<subpkg>"` para repositorios satélite y política Zero-Copy en [`MODULAR_PACKAGES_STANDARD.md`](../architecture/MODULAR_PACKAGES_STANDARD.md).

---

## 4. Adopción de Componentes Transversales

- **Workspace Disk-First y Bank Manager:** [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md) y [`BANK_MANAGER_INTEGRATION.md`](BANK_MANAGER_INTEGRATION.md).
- **Armario Rack 19'' y Faceplates (`95` algoritmos):** [`FX_RACK_CHASSIS_STANDARD.md`](../architecture/FX_RACK_CHASSIS_STANDARD.md) y [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md).
- **Piezas estándar C++/JS sin guía propia:** [`PIEZAS_ESTANDAR_ABDSHARED.md`](PIEZAS_ESTANDAR_ABDSHARED.md).
- **FitStage (`mountFitStage`):** [`DESIGN_SYSTEM_GUIDE.md`](../ui-ux/DESIGN_SYSTEM_GUIDE.md) §4.0 y [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.2.
- **SynthNavBar, AboutDialog, LiveSysExInspector:** [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md), [`ABOUT_DIALOG.md`](../ui-ux/ABOUT_DIALOG.md) §3 y [`LIVE_SYSEX_INSPECTOR.md`](../ui-ux/LIVE_SYSEX_INSPECTOR.md).
- **CoverPopup, UnitKit, Shells y WebFrame v2:** [`COVER_POPUP_INTEGRATION.md`](COVER_POPUP_INTEGRATION.md), [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) y [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md).
- **Arquitectura Multimotor (`Components/SynthEngines/`):** `StructuredRomplerPanel`, `GenericEnginePanel`, `EngineHeaderBar`, `EnginePresetBrowser` y taxonomía Hartmann `0..9` (`CATEGORY_0_9`, `playMode: 'chromatic' | 'drum_map'`).

---

## 5. Contratos de Datos y Esquemas JSON

> **SSOT:** el diccionario `CDD v2.0`, codegen de parámetros y esquemas `Contracts/schemas/*.schema*.json` se detallan en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) y [`REGISTRY_CODEGEN.md`](REGISTRY_CODEGEN.md).

---

## 6. Checklist de Calidad para Nuevos Sintetizadores y Aplicaciones de Audio

> **SSOT:** enlaza CMake a `ABDShared/Code` según §2 y cumple las compuertas normativas: empaquetado [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md), workspace [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md), UI [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), estilos [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md), modales [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md) y CI/validación [`PLUGINVAL_Y_CONVENCIONES_CI.md`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) + [`ABDAUDIOLAB_CLI_GUIDE.md`](ABDAUDIOLAB_CLI_GUIDE.md).

---

## 7. Perfiles Analógicos y LFOs en `SynthCore/`

> **SSOT:** los perfiles medidos de LFO analógico y profundidad LFO->DCO (`JunoLfoProfile.h`, `JunoDcoLfoDepth.h`, `LfoAnalog.h`) están documentados en [`LFO_ANALOG_INTEGRATION_GUIDE.md`](../dsp/LFO_ANALOG_INTEGRATION_GUIDE.md).

---

## 8. Integración de Arpegiadores y Efectos MIDI

`ABDShared::SynthCore` provee tres arpegiadores C++20 zero-alloc compatibles tanto con builds nativos (`PluginWrapper`) como con WebAssembly (`AudioWorklet`):
- `SynthCore/Arpeggiator.h` (`ABDEep`, 11 modos lineales).
- `SynthCore/ArpeggiatorJuno.h` (`ABDJUNiO601`).
- `SynthCore/GrooveArpeggiator.h` (`ABDMS2000`, `ABDMCX0X` y grooveboxes).

> **SSOT:** documentación matemática, integración JS (`StandaloneArpRunner`) y matriz de decisión en [`ARPEGGIATORS_GUIDE.md`](../dsp/ARPEGGIATORS_GUIDE.md) y [`MIDI_EFFECTS_CREATION_AND_INTEGRATION.md`](MIDI_EFFECTS_CREATION_AND_INTEGRATION.md).

---

## 9. Integración del Motor LA-32 y Motores `ISoundEngine`

- **Motor LA-32 (`ABDShared::LinearArithmetic`):** [`LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md`](LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md).
- **Motores `ISoundEngine` y filtros `DspCore`:** [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](SYNTH_ENGINE_INTEGRATION_GUIDE.md) §2–§3.

---

## 10. Guías Especializadas Relacionadas

- [`WEBVIEW_BRIDGE_PROTOCOL.md`](WEBVIEW_BRIDGE_PROTOCOL.md) — Puente `window.__ABD_BRIDGE__` y `ChocWebViewHost`.
- [`PARAMETER_GESTURES.md`](PARAMETER_GESTURES.md) — Cadena de gestos de automatización DAW.
- [`SCOPE_INTEGRATION_GUIDE.md`](SCOPE_INTEGRATION_GUIDE.md) — Osciloscopio `@abdsynths/scope` y `ScopeCoreHeaders`.
- [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) — Sonda de diagnóstico en runtime.
- [`BUILD_AND_PACKAGING_GUIDE.md`](BUILD_AND_PACKAGING_GUIDE.md) — Compilación, instaladores y firma.
