# 🏛️ ABDShared — Arquitectura de Infraestructura Transversal

> **Propósito:** Núcleo compartido universal de la suite de sintetizadores e instrumentos de **ABD Synths**.
> Define la única fuente de verdad para DSP nativo, contratos de datos, componentes WebUI y activos visuales.
> **Router LLM e índice:** [`Docs/00_LLM_ROUTER.md`](Docs/00_LLM_ROUTER.md) · [`Docs/README.md`](Docs/README.md) · [`SUITE_COMPLIANCE_CHECKLIST.md`](Docs/architecture/SUITE_COMPLIANCE_CHECKLIST.md).

---

## 🧭 Los Cuatro Cuadrantes de ABDShared

Para mantener un orden absoluto y evitar la dispersión de modelos en el código, todo recurso compartido pertenece de manera estricta a uno de los cuatro cuadrantes siguientes:

```
                              ABDShared/
                                  │
    ┌───────────────┬─────────────┴─────────────┬───────────────┐
    ▼               ▼                           ▼               ▼
 📁 Code/      📁 Contracts/               📁 Components/   📁 Assets/
[C++ / DSP]   [Schemas / Types]           [WebUI Reactiva] [Diseño Estático]
```

---

### 1. ⚙️ `Code/` — Motores Nativos C++20 / CMake (JUCE-free)
* **Tecnología:** C++20 puro, CMake, bibliotecas de inclusión directa y wrapper unificado (`IPluginEngine` + `PluginWrapper`, ver [`ADR-010`](Docs/decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) y [`ADR-011`](Docs/decisions/ADR-011-2026-deprecacion-definitiva-juce-y-arquitectura-dry-unified.md)).
* **Regla de oro:** **Exclusivamente código C++ nativo y su CMakeLists.txt.** Cero archivos HTML, CSS o scripts JS sueltos.
* **Módulos:**
  * `PluginWrapper/`: Wrapper unificado JUCE-free (`ClapPluginInstance`, `ChocWebViewHost`, `StandaloneHost`, `Vst2Wrapper`, `embed_resources.py`) que compila CLAP, VST3 (`clap-wrapper`), AUv2 (`clap-wrapper`), VST2 y Standalone (`miniaudio` + `libremidi` + `CHOC`).
  * `DspCore/`: Matemáticas deterministas, buffers portables, interpoladores y filtros resonantes TPT.
  * `SynthCore/`: Bloques de síntesis universales (ADSR, LFO con sync, osciladores PolyBLEP, matrices de modulación y VoiceAllocator).
  * `SynthEngines/`: Interfaz polimórfica JUCE-free `ISoundEngine`, enrutador de modulación RT-safe por pista `TrackModRouter` y motores completos reutilizables de la suite (`StructuredRompler` con `RomplerVoicePool` compartido).
  * `DspEffects/`: Motor FX modular de 4 ranuras (chorus BBD analógico, modelado tape, delays, diode bridges).
  * `LutDSP/`: Evaluador SIMD de respuesta de filtros medidos por tablas.
  * `HardwareDrivers/`: Protocolos y codecs MIDI/SysEx de hardware de bajo nivel.
  * `AutoUpdater/`: Hilo en segundo plano de verificación de versiones en GitHub Releases.
  * `Scope/`: Backend C++ de telemetría de audio lock-free en tiempo real (`SpscRingBuffer`).
  * `BankManager/`: Motor C++ de gestión de bancos, volcados y persistencia.
  * `WebView2Bridge/`: *(⚠️ Deprecado desde `2026-12-08`, ver [`ADR-010`](Docs/decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md))* Adaptador legacy entre JUCE y WebView2; sustituido por `PluginWrapper/ChocWebViewHost.cpp`.

---

### 2. 📜 `Contracts/` — La Frontera de Datos C++ <-> WebUI
* **Tecnología:** JSON Schema, TypeScript definitions, serializadores XML/JSON.
* **Regla de oro:** **Define la verdad matemática y estructural de la información.** Todo formato que cruce el puente entre el motor C++ y la interfaz web debe estar formalizado aquí.
* **Subdirectorios:**
  * `schemas/`: Esquemas formales JSON (`*.schema.json`) para presets, volcados de banco, calibraciones y telemetría.
  * `types/`: Definiciones TypeScript y tipos de datos normalizados.
  * `profiles/`: Perfiles de formato de trama por sintetizador (CZ-101, MS2000, DeepMind, Juno-106).
  * `generators/`: Herramientas de generación automática de cabeceras C++ a partir de esquemas JSON.

---

### 3. 🎛️ `Components/` — Componentes de UI Web Interactivos
* **Tecnología:** HTML5 semántico, Vanilla CSS modular, ES Modules nativos.
* **Regla de oro:** **Todo componente que se dibuja y reacciona en el DOM de la WebUI.** Cada componente es autocontenido y proporciona una API formal (`show()`, `hide()`, `toggle()`, `isOpen()`, etc.).
* **Componentes:**
  * `UnitKit/` y `WebFrame/`: Kit compositivo `UnitKit v2` (`UnitEngineShell`, `UnitFxShell`, `StandaloneSynthShell`, `createBlockDrawer`) y ventanas `WebFrame v2` (`Drawer`, `Dialog`, `Toast`).
  * `BankManager/`: Modal unificado `UnifiedBankModal` y persistencia CAS/FS para bancos, presets y volcados.
  * `LiveSysExInspector/`: Monitor y comparador reactivo en vivo de tramas SysEx con pulso de mutación byte a byte.
  * `SynthNavBar/`: Barra superior universal de navegación con menús nativos, submenús en cascada y atajos.
  * `AboutDialog/`: Ventana modal de información del sintetizador, créditos y actualización online.
  * `Scope/`: Visualizador multicanal reactivo (Osciloscopio, Analizador FFT, Lissajous, Correlación de fase).
  * `LcdDisplay/`: Simuladores de pantallas LCD vintage (alfanuméricas, gráficas y matrices de puntos).
  * `Controls/`: Controles hápticos reutilizables (knobs bipolares, sliders, pads de envolvente, selectores).
  * `FitStage/`: Adaptador de escalado inmersivo proporcional para entornos DAW con redimensionado libre.
  * `Theme/`: Catálogo SSOT `themeCatalog.js` (`11/11` familias Claro/Oscuro).

---

### 4. 🎨 `Assets/` & `Styles/` — Recursos Gráficos, Tokens y Sistema de Diseño
* **Tecnología:** CSS variables / design tokens, SVG vectoriales, archivos binarios de fuentes.
* **Regla de oro:** **Recursos visuales pasivos de estilismo e identidad de marca.** No contienen lógica interactiva.
* **Subdirectorios:**
  * `Assets/styles/` y `Styles/`: Sistema de diseño universal base (`tokens.css`, `base.css`, `core.css`, `unit-kit.css`).
  * `Assets/themes/`: Hojas de estilo temáticas específicas para cada sintetizador (`cz101.css`, `ms2000.css`, `eep.css`...).
  * `Assets/icons/`, `Assets/brands/`, `Assets/fonts/`: Iconografía SVG, logotipos y tipografías técnicas (`Outfit`, `Share Tech Mono`).
* **Infraestructura complementaria:** `Presets/` (bancos compartidos), `Scripts/` (validación Obsidian, guardas y utilidades de build), `Utils/` (helpers puros y `quarantine.js`) y `tests/` (suite Vitest).

---

### 5. 📚 `Docs/` — Centro de Documentación Técnica Transversal
* **Tecnología:** Markdown estructurado con diagramas y esquemas.
* **Regla de oro:** **Toda la documentación técnica y guías transversales viven aquí**, divididas en subcarpetas temáticas. El índice y las convenciones están en [`Docs/README.md`](Docs/README.md):
  * `architecture/`: Normas de ingeniería, patrones y catálogo de módulos.
  * `integration/`: Guías de integración paso a paso (CMake, WebUI, puente, empaquetado).
  * `dsp/`: Fundamentos matemáticos, modelado analógico, filtros y catálogo de efectos.
  * `ui-ux/`: Guías de componentes interactivos, tokens de diseño y ergonomía.
  * `specs/`: Especificaciones formales de protocolos, contratos de datos y hardware.
  * `decisions/`: Architecture Decision Records (ADRs) y actas de auditoría, inmutables.
  * `projects/`: Documentación de un producto concreto (arquitectura, investigación, planes).
  * `status/`: Seguimiento de trabajo (hojas de ruta y matrices de adopción), no normativo.
* **No confundir:** una regla vive en `architecture/`, `integration/`, `specs/` o `ui-ux/`; un plan vive en `status/` o `projects/`. Un documento superado se conserva en `_Deprecados/Docs/`.

---

## 🚀 Integración en los Sintetizadores

Cada proyecto consumidor (`ABDCZ101`, `ABDMS2000`, `ABDEep`, etc.) referencia **únicamente a `ABDShared`**:

### En CMake (C++):
```cmake
add_subdirectory("${CMAKE_CURRENT_SOURCE_DIR}/../ABDShared/Code" "${CMAKE_CURRENT_BINARY_DIR}/ABDShared_build")
target_link_libraries(${PROJECT_NAME} PRIVATE abd_dsp_core abd_synth_core abd_autoupdater)
```

### En WebUI (`package.json`):
```json
{
  "dependencies": {
    "@abdsynths/shared": "workspace:*"
  }
}
```
Todos los sintetizadores resuelven componentes en tiempo real vía `pnpm-workspace.yaml` y Vite (`pnpm dev`, `pnpm run bundle`), con **cero copias de archivos por script**.

