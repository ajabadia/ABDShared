# 🔌 Guía Maestra de Integración — ABDShared

> **Tipo:** Índice maestro y procedimiento de integración  
> **Alcance:** Toda la suite `ABDSynths` (`ABDMCX0X`, `ABDCZ101`, `ABDMS2000`, `ABDEep`, `ABDJUNiO601`, `ABDNeural`, `ABDMCS48SE`, `ABDAxionikVS`, `ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager`)  
> **Estado:** ✅ Vigente (`2026-12-08` — incorpora `ABDShared::PluginWrapper` libre de JUCE según [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) y carcasas `UnitEngineShell` / `UnitFxShell` / `StandaloneSynthShell`)  
> **Propósito:** Esta guía documenta el procedimiento oficial paso a paso para conectar o migrar cualquier sintetizador, motor embebible, efecto o aplicación de audio de la suite a la biblioteca transversal **`ABDShared`**.
>
> **Notas de revisión previas (`2026-11-07`):** las observaciones históricas de bloques hermanos permanecen registradas en
> [`ADR-003-2026-integration-puente-telemetria.md`](../decisions/ADR-003-2026-integration-puente-telemetria.md),
> [`ADR-001-2026-arquitectura-modernizacion.md`](../decisions/ADR-001-2026-arquitectura-modernizacion.md) y
> [`ADR-002-2026-dsp-filtros-oversampling.md`](../decisions/ADR-002-2026-dsp-filtros-oversampling.md).

---

## 📑 Índice

1. [Arquitectura de Dependencia Única](#1-arquitectura-de-dependencia-única)
2. [Integración en C++ (CMake)](#2-integración-en-c-cmake)
3. [Integración en la WebUI](#3-integración-en-la-webui)
   - [Opción A: Sintetizadores con `PluginWrapper` (`embed_resources.py` + Vite / pnpm) — Estándar vigente](#33-ciclo-de-vida-del-desarrollo-y-compilación)
   - [Opción B: Empaquetado Legacy con JUCE (`juce_add_binary_data`) — ⚠️ Deprecado (`ADR-010`)](#33-ciclo-de-vida-del-desarrollo-y-compilación)
4. [Adopción de Componentes Transversales](#4-adopción-de-componentes-transversales)
   - [4.1 Escalado de DAW: FitStage](#41-escalado-de-daw-fitstage)
   - [4.2 Barra de Menús: SynthNavBar](#42-barra-de-menús-synthnavbar)
   - [4.3 Diálogo About y Actualizador: AboutDialog](#43-diálogo-about-y-actualizador-aboutdialog)
   - [4.4 Monitor de Tramas en Vivo: LiveSysExInspector](#44-monitor-de-tramas-en-vivo-livesysexinspector)
   - [4.5 Armario Rack 19'' y Modal de Faceplates Fotorrealistas: FxFaceplateModal](#45-armario-rack-19-y-modal-de-faceplates-fotorrealistas-fxfaceplatemodal)
   - [4.6 Arquitectura Multimotor de Cabecera, Browser Unificado y Taxonomía Hartmann 0..9](#46-arquitectura-multimotor-de-cabecera-browser-unificado-y-taxonomía-hartmann-09)
   - [4.7 Previsualización Hover y Visor Ampliado de Carátulas: CoverPopup](#47-previsualización-hover-y-visor-ampliado-de-carátulas-coverpopup)
   - [4.8 Kit Declarativo de Controles y Carcasas Canónicas: UnitKit y Shells](#48-kit-declarativo-de-controles-y-carcasas-canónicas-unitkit-y-shells)
5. [Contratos de Datos y Esquemas JSON](#5-contratos-de-datos-y-esquemas-json)
6. [Checklist de Calidad para Nuevos Sintetizadores](#6-checklist-de-calidad-para-nuevos-sintetizadores)
7. [Módulos header-only de `SynthCore/`](#7-módulos-header-only-de-synthcore)
8. [Integración de Arpegiadores de `SynthCore/`](#8-integración-de-arpegiadores-de-synthcore)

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

# 2. Enlazar los módulos necesarios usando los alias canónicos con namespace ABDShared::
target_link_libraries(${PROJECT_NAME} PRIVATE
    ABDShared::PluginWrapper    # Wrapper CLAP + clap-wrapper VST3/AUv2 + CHOC + Standalone (sin JUCE)
    ABDShared::DspCore          # Matemáticas deterministas, buffers y filtros TPT
    ABDShared::SynthCore        # Envolventes ADSR, LFOs, osciladores PolyBLEP
    ABDShared::DspEffects       # Motores de saturación, retardo y coros BBD
    ABDShared::LutDSP           # Evaluador SIMD de perfiles LUT medidos
    ABDShared::AudioComparator  # Motor de comparación y veredictos A/B 5D
    ABDShared::HardwareMidiDetect # Detección reactiva de hardware MIDI
    ABDShared::AutoUpdater      # Hilo background de actualizaciones
)
# Para plugins nuevos, usar directamente abd_add_synth_plugin(...) descrito en PLUGIN_WRAPPER_INTEGRATION_GUIDE.md.

# 3. Incluir directorios de cabecera si es necesario
target_include_directories(${PROJECT_NAME} PRIVATE
    "${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared/Code"
)
```

---

## 3. Integración en la WebUI (Arquitectura Universal Zero-Copy)

Toda la suite ABDSynths (`ABDMS2000`, `ABDCZ101`, `ABDEep`, `ABDAudioLab`) consume los componentes compartidos a través del **workspace pnpm**, eliminando de forma definitiva cualquier script de sincronización manual (`sync_shared.js`) y evitando la duplicación de código en carpetas locales.

### 3.1 Declaración en `package.json`

En el `package.json` de cada host/sintetizador:
```json
{
  "dependencies": {
    "@abdsynths/shared": "workspace:*"
  }
}
```

### 3.2 Consumo Directo en JavaScript

Importa los componentes, utilidades o contratos directamente desde el namespace `@abdsynths/shared`:
```javascript
// Importar componentes de marco y navegación
import { 
  createSynthNavBar, 
  createAboutDialog, 
  createLiveSysExInspector, 
  mountFitStage,
} from '@abdsynths/shared/components';

// Importar carcasas y controles declarativos unificados (UnitKit — estándar obligatorio desde 2026-11-28)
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

// Importar estilos de diseño (bundle completo o entrada ligera './styles/core' + par de temas)
import '@abdsynths/shared/styles/core';
import '@abdsynths/shared/themes/ms2000.css';
import '@abdsynths/shared/themes/ms2000-light.css';
// Alternativa retrocompatible con todos los estilos/temas de la suite: import '@abdsynths/shared/styles';
```

### 3.3 Ciclo de Vida del Desarrollo y Compilación

1. **En Desarrollo (`pnpm dev` / Vite):**
   Vite resuelve `@abdsynths/shared` al vuelo a través del symlink nativo generado por `pnpm`. La edición en `ABDShared` se refleja en caliente (HMR) en todos los sintetizadores consumidores sin necesidad de scripts de copia.
2. **En Tests (`vitest`):**
   Vitest resuelve los paquetes del workspace sin requerir shims locales ni validaciones byte a byte.
3. **En Empaquetado Nativo sin JUCE (`npm run build` + `embed_resources.py`):**
   Vite empaqueta el grafo de JavaScript y resuelve todos los bare imports generando la carpeta `WebUI/dist/`, la cual `abd_add_synth_plugin(...)` incrusta automáticamente en memoria mediante `embed_resources.py` (`ABDShared::PluginWrapper`).
4. **[⚠️ Deprecado — `ADR-010`] En Empaquetado Legacy JUCE (`juce_add_binary_data`):**
   Los builds legacy incrustaban `WebUI/dist/` vía `juce_add_binary_data`; queda **deprecado** para nuevos proyectos en favor de `abd_add_synth_plugin` ([`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](PLUGIN_WRAPPER_INTEGRATION_GUIDE.md)).

### 3.4 Consumo de Subpaquetes Modulares (@abdsynths/i18n, @abdsynths/contracts, @abdsynths/midi-keyb, @abdsynths/scope)

> **SSOT:** reglas de empaquetado, `workspace:*`, sintaxis `"github:ajabadia/ABDShared#main&path:<subpkg>"` para repositorios satélite y política Zero-Copy/Zero-Fork en [`MODULAR_PACKAGES_STANDARD.md`](../architecture/MODULAR_PACKAGES_STANDARD.md) (quedan obsoletos los scripts `sync_shared.js` y copias `WebUI/src/shared/`).

---

## 4. Adopción de Componentes Transversales

### 4.1–4.5 Componentes Compartidos (Punteros SSOT)
- **`FitStage` (`mountFitStage`, solo réplicas hardware 1:1):** véase [`DESIGN_SYSTEM_GUIDE.md`](../ui-ux/DESIGN_SYSTEM_GUIDE.md) §4.0 y [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.2.
- **`SynthNavBar` (`createSynthNavBar`):** véase [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md).
- **`AboutDialog` (`createAboutDialog` + `AutoUpdater`):** véase [`ABOUT_DIALOG.md`](../ui-ux/ABOUT_DIALOG.md) §3.
- **`LiveSysExInspector` (`createLiveSysExInspector`):** véase [`LIVE_SYSEX_INSPECTOR.md`](../ui-ux/LIVE_SYSEX_INSPECTOR.md).
- **`FxFaceplateModal` (`72` algoritmos):** véase [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md).

### 4.6 Arquitectura Multimotor de Cabecera, Browser Unificado y Taxonomía Hartmann 0..9

Todo panel embebido de sintetizador en `Components/SynthEngines/` (`StructuredRomplerPanel`, `GenericEnginePanel` y próximos motores dedicados) consume la infraestructura común de `Components/SynthEngines/Common/` y el contrato `Contracts/enginePanelBridge.ts`:

1. **Cabecera común (`EngineHeaderBar`) y Browser unificado (`EnginePresetBrowser`):**
   - Muestra carátula en cascada, badge de modo (`CHROMATIC` / `DRUM KIT` cuando `supportsDrumMode: true`), selector `[ Fuente › Preset ]`, botones `◀`/`▶`, `Init` contextual (con submenú `Chromatic` / `Drum Kit` si aplica) y popover `Guardar` (`userPresetsStore` + `bridge.savePreset(name, { categoryId, author, playMode })`).
   - Cuando `supportsBankArchives: true`, `EnginePresetBrowser` añade automáticamente la carga perezosa e importación drag-and-drop de archivos `.abdbank` mediante `listBrowserSources()`, `listBrowserItems(sourceId)`, `selectBrowserItem(item)`, `auditionBrowserItem(item)` e `importBankArchive(fileName, buffer)`.
2. **Asignación de muestras por parcial o pad (`RomplerWavePicker`):**
   - Los parciales PCM cromáticos (`partial_wave`) y los pads del kit rítmico (`drum_wave`) consultan `listWaveBanks()`, `listWavesInBank(bankId)` y `assignWaveToTarget(bankId, waveIndex, targetKind, targetIndex)` manteniendo el recuento de referencias sin fugas en `RomplerWavePool`.
3. **Taxonomía canónica Hartmann Neuron `0..9` + `playMode` ortogonal:**
   - Los índices `0..9` definidos en `Components/bank/bankCategories.js` (`CATEGORY_0_9`, invariables respecto a Hartmann Neuron) soportan literales `'musical' | 'neuron' | 'short'` (`getCategoryLiteral`, `listBankCategories`).
   - El eje `playMode` (`'chromatic' | 'drum_map'`) es ortogonal a la categoría y determina las pestañas mostradas en `StructuredRomplerPanel`:
     - **Cromático:** `Browse` · `Partials P1–P4` (con envolventes `[ Amp | Filter | Pitch ]` y visibilidad contextual `PW`/`Morph`) · `Vector & Mod` (`XYPad` 2D, `Glide`, `VCF 2`, `LFO 1/2`).
     - **Drum Kit:** `Browse` · `Kit Pads` (cuadrícula poblada desde `extractRomplerPatchMeta()`, `MIDI Auto-Select` y `Audition`) · `Kit Filter & Drive`.

### 4.7–4.8 `CoverPopup`, `UnitKit` y Shells Canónicas (`WebFrame v2`)
> **SSOT:**
> - **Previsualización `CoverPopup`:** [`COVER_POPUP_INTEGRATION.md`](COVER_POPUP_INTEGRATION.md).
> - **Carcasas `UnitKit`, 4 arquetipos y overrides:** [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) y [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md).
> - **Modales `<dialog>` (`WebFrame v2`), `SynthNavBar` y `Drawer`:** [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md).

---

## 5. Contratos de Datos y Esquemas JSON

> **SSOT:** el diccionario `CDD v2.0` y los esquemas `Contracts/schemas/{audio-ab-manifest,calibration-run,patch-sysex}.schema*.json` (`ajv`) se detallan en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md).

---

## 6. Checklist de Calidad para Nuevos Sintetizadores y Aplicaciones de Audio

> **SSOT:** enlaza CMake a `ABDShared/Code` según §2 y cumple las compuertas normativas de sus propietarios: empaquetado [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md), layout y componentes [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), estilos [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md), modales [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md), `LiveSysExInspector`/`AboutDialog` y pruebas [`PLUGINVAL_Y_CONVENCIONES_CI.md`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md).

---

## 7. Módulos header-only de `SynthCore/`

Dos excepciones a la regla "un módulo, un target": `Code/SynthCore` ya está en
`target_include_directories(...)` de los proyectos que la consumen, así que estos headers no
declaran target propio (a propósito) y se usan con un `#include` normal. Las dos están registradas
como cabeceras de `ABDShared_SynthCore` con `target_sources(...)`: no compilan nada, pero aparecen
en el proyecto y en el IDE como parte del módulo al que pertenecen.

### Módulo: SynthCore — `JunoLfoProfile`

```cpp
#include "SynthCore/JunoLfoProfile.h"

const auto& perfil = abd::synth::kJunoLfoProfileJ6;      // o kJunoLfoProfileJ60
const float hz     = perfil.rateHz(rate01);               // 0,14 … 21,1 Hz
const float tau    = perfil.delayTauSeconds(delay01);     // delay RC del circuito
const float secs   = perfil.delaySeconds(delay01);        // misma espera como tiempo
```

Perfil del LFO analógico del Juno-6/60 (TA75558S + Schmitt): frecuencia, delay **RC** y trigger
AUTO/MAN. **No sustituye** a `LfoAnalog.h`: le da los números del aparato. El Juno-106 no lo usa
(sigue con su tabla de firmware `0x0C60`).

### Módulo: SynthCore — `JunoDcoLfoDepth`

```cpp
#include "SynthCore/JunoDcoLfoDepth.h"

// model: 0 = Juno-6, 1 = Juno-60, 2 = Juno-106
const float st = abd::synth::junoDcoLfoDepthSemitones(1, slider01);
// 6: interpolacion de kJunoDcoLfoDepth6Table (max 2,526 st); el 60 comparte la tabla
// 106:  taper del pot con shunt (kJunoDcoLfoMaxSemitones106 = 4 st)
```

Profundidad LFO→DCO de 11 puntos medida sobre hardware en el Juno-6 (máximo **2,526 st**; el 60
comparte la tabla, pendiente de medida propia) y el *taper* del Juno-106. La tabla y su procedencia
viven en el propio header; no hay guía aparte porque el dato es la tabla.

---

## 8. Integración de Arpegiadores de `SynthCore/`

`ABDShared::SynthCore` provee tres arpegiadores C++20 zero-alloc compatibles tanto con builds nativos JUCE como con WebAssembly (`AudioWorklet`):
- `SynthCore/Arpeggiator.h` (`ABDEep`, 11 modos lineales).
- `SynthCore/ArpeggiatorJuno.h` (`ABDJUNiO601`).
- `SynthCore/GrooveArpeggiator.h` (`ABDMS2000`, `ABDMCX0X` y nuevos grooveboxes: 12 motivos, 16 divisores de reloj, swing bipolar invariante, `LatchReArm`, strum, acento y máscara/patrón de 32 pasos).

La documentación matemática, ejemplos C++/WASM/Shim JUCE y matriz de decisión completos viven en [`Docs/dsp/ARPEGGIATORS_GUIDE.md`](../dsp/ARPEGGIATORS_GUIDE.md).

---

## 9. Integración del Motor LA-32 (`ABDShared::LinearArithmetic`) y Efectos Canónicos Roland

`ABDShared::LinearArithmetic` expone el motor `La50SoundEngine` (`typeId = "la50_synth"`) compatible con la interfaz `ISoundEngine` (hosts multitímbricos como `ABDMCX0X` con `setDeferKernelUntilActive(true)`) y el envoltorio standalone `StandaloneLa50SoundEngine` (para construir un plugin independiente `ABDLA50`), reutilizando:
- Los efectos header-only en `Code/DspEffects/`: `DspRolandToneEq.h`, `DspRolandMultiChorus.h`, `DspRolandBossReverb.h` (LA-50/MT-32) y `DspRolandJvReverb.h`, `DspRolandJvChorus.h`, `DspRolandGsDelay.h` + `profiles/RolandGsMc303FxProfile.h` (JV-880/GS/MC-303, también integrados en el rack multibus con `fxId 61..67`).
- Los contratos declarativos `Contracts/roland_d50.json`, `roland_mt32.json`, `roland_d50_parameter_spec.json`, `roland_jv880_fx_microprogram.json`, `roland_jv880_parameter_spec.json`, `roland_cm32l_parameter_spec.json`, `abdmcs48_parameter_spec.json` y los adaptadores DT1 en `Code/BankManager/Contracts/`.
- La carátula embebible `La50EnginePanel` registrada automáticamente bajo `"la50_synth"` en `Components/SynthEngines/`.

La arquitectura completa, cobertura de modelos (**D-50/D-550/MT-32/CM-32L/D-110** vs **D-220/U-110/U-220/D-70/JD-800** en `StructuredRompler`) y la receta de extracción a plugin standalone se detallan en [`Docs/integration/LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md`](./LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md).

---

## 10. Checklist de Motores `ISoundEngine` y Filtros `DspCore` (`2026-11-25`)

> **SSOT:** sigue íntegramente el procedimiento en 4 capas y DoD de 10 pasos en [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](SYNTH_ENGINE_INTEGRATION_GUIDE.md) §2–§3 (incluidos `DspTb303DiodeLadder`, `DspEmaxHChipFilter` y `DspFilterFamily`).

---
