# Guía de Compilación WebAssembly y AudioWorklet — Suite ABDSynths

> **Tipo:** Guía · **Alcance:** Compilación Emscripten WASM y puente AudioWorklet en toda la suite `ABDSynths` (`WasmWrapper.cmake`, `WasmPluginBridge.cpp`, `BaseWasmAudioBridge`) · **Estado:** ✅ Vigente (`2026-12-21`)

> **Decisiones relacionadas:** [`ADR-001`](../decisions/ADR-001-2026-arquitectura-modernizacion.md) y [`ADR-003`](../decisions/ADR-003-2026-integration-puente-telemetria.md).

---

## 1. Visión General y Principio Anti-Drift (`DspSources.cmake`)

El pipeline WebAssembly (WASM) compila los motores DSP C++20 de **ABDSynths** a un binario `.wasm` ejecutable dentro de un `AudioWorkletProcessor` del navegador, compartiendo exactamente las mismas fuentes DSP que la compilación nativa (`PluginWrapper`):

- **Única fuente de verdad (`DspSources.cmake`):** la lista de archivos C++ del motor DSP vive exclusivamente en `DspSources.cmake` en la raíz del sintetizador. Tanto `dry/CMakeLists.txt` como `wasm/CMakeLists.txt` consumen esa misma lista.
- **Cero dependencias de escritorio/GUI:** los módulos `ABDShared::SynthCore`, `ABDShared::DspCore`, `ABDShared::DspEffects` y `ABDShared::SynthEngines` se compilan bajo Emscripten sin código nativo de ventana ni sistema de archivos de escritorio.

---

## 2. Receta Canónica (`Code/PluginWrapper/WasmWrapper.cmake` + `abd_add_wasm_plugin`)

Todo sintetizador basado en `IPluginEngine` / `PluginEngineBase` reutiliza `Code/PluginWrapper/WasmWrapper.cmake` sin escribir un `WasmBridge.cpp` ni un `AudioWorkletProcessor` manual:

### 2.1 `wasm/CMakeLists.txt`
```cmake
cmake_minimum_required(VERSION 3.22)
project(MiSinteWasm LANGUAGES C CXX)
set(CMAKE_CXX_STANDARD 20)

add_subdirectory("../../ABDShared/Code" "${CMAKE_BINARY_DIR}/ABDShared_build")
include("../../ABDShared/Code/PluginWrapper/WasmWrapper.cmake")
include("../DspSources.cmake")

add_library(misinte_wasm_engine STATIC
    ${MISINTE_PURE_DSP_SOURCES}
    "../Source/Plugin/MiSintePluginAdapter.cpp"
)
target_link_libraries(misinte_wasm_engine PUBLIC ABDShared::SynthEngines ABDShared::SynthCore ABDShared::DspCore)

abd_add_wasm_plugin(
    TARGET misinte_dsp
    ENGINE_LIB misinte_wasm_engine
    INITIAL_MEMORY 33554432
)
```

`abd_add_wasm_plugin` enlaza automáticamente `Code/PluginWrapper/WasmPluginBridge.cpp` (exportando `_abd_wasm_create`, `_abd_wasm_process`, `_abd_wasm_set_param`, `_abd_wasm_get_state_json`, `_abd_wasm_mount_bank` -> `IPluginEngine::mountBankMemory`, etc.) con `-s MALLOC=emmalloc`, `-s ALLOW_MEMORY_GROWTH=1`, `-s INITIAL_MEMORY` (32 MB por defecto; `33554432`), `-s FILESYSTEM=0`, `HEAPF32` y `HEAPU8`. La receta no usa `SINGLE_FILE=1`: el `.js` y el `.wasm` se sirven por separado desde el mismo origen.

> **Frontera ABI WASM (`handleCustomBridgeCall`):** `WasmPluginBridge.cpp` **no** expone `IPluginEngine::handleCustomBridgeCall`. Todo importador/exportador de formatos propios invocado desde la WebUI (p. ej. `.PRM`, `.syx`) debe implementar su codec en JS/TS sobre `bridge.setStateJson(...)` / `bridge.getState()`, o incluir un fallback JS cuando `!bridge.isNative`. Asimismo, todo sinte nuevo con WASM debe registrar su `wasm\build_wasm.bat` en `<SuiteRoot>/rebuild-all-wasm.ps1`.

### 2.2 Integración WebUI (`BaseWasmAudioBridge` + `BaseWasmWorkletProcessor`)
- **`Utils/Wasm/BaseWasmWorkletProcessor.js`:** ejecuta `_abd_wasm_process` en `AudioWorklet` cacheando vistas `HEAPF32.subarray()` en la inicialización (cero GC en `process()`).
- **`Utils/Wasm/BaseWasmAudioBridge.js`:** gestiona carga del módulo `.wasm`, auto-unlock en el primer gesto del usuario y detección de host nativo (`detectHostKind()`) para no arrancar WebAudio cuando corre dentro de `ChocWebViewHost`.
- **`Utils/WebViewBridgeClient.js`:** `createWebViewBridgeClient({ wasmBridge })` expone la misma API (`setParameter`, `beginGesture`, `endGesture`, `call`, `post`, `onMessage`) que el host nativo.

---

## 3. Prerrequisitos y Compilación (`build_wasm.bat`)

| Herramienta | Versión Requerida | Notas |
|---|---|---|
| **Emscripten SDK** | 3.1.50+ | Variable `EMSDK` configurada o ruta estándar (`%EMSDK%\emsdk_env.bat`) |
| **CMake** | 3.22+ | En `PATH` del sistema |
| **Ninja** | Reciente | Generador recomendado (`-G Ninja`) |
| **Node.js** | 20+ | Incluido con `emsdk` |

```batch
@echo off
if defined EMSDK if exist "%EMSDK%\emsdk_env.bat" call "%EMSDK%\emsdk_env.bat"

cd /d "%~dp0"
if not exist build_wasm mkdir build_wasm

call emcmake cmake -G Ninja -S . -B build_wasm -DCMAKE_BUILD_TYPE=Release
cmake --build build_wasm --target <synth>_dsp

if not exist ..\WebUI\src\wasm mkdir ..\WebUI\src\wasm
copy /Y build_wasm\<synth>_dsp.* ..\WebUI\src\wasm\ >nul
```

---

## 4. Interfaz Manual (`WasmBridge.cpp`) para Hosts Multi-Motor Especializados

Solo hosts multi-motor personalizados (como `ABDMCX0X`) mantienen una interfaz C-extern manual (`extern "C" EMSCRIPTEN_KEEPALIVE`) con funciones de bajo nivel (`_initEngine`, `_processAudio`, `_noteOn`, `_noteOff`, `_allNotesOff`, `_setTempoBPM`, `_setPartParam`, `_setMasterVolume`, `_loadBankFromMemory`, `_getAudioSnapshot`, `_resetToFactory`, `_malloc`, `_free`). Sus reglas RT son idénticas: cero asignaciones en `_processAudio`, `-s MALLOC=emmalloc` y `std::lround()` en desnormalización discreta.

---

## 5. Diagnóstico de Problemas Comunes

| Síntoma | Causa Probable | Solución |
|---|---|---|
| `_abd_wasm_create` / `_initEngine` undefined | Símbolo no exportado en `EXPORTED_FUNCTIONS` o falta `EMSCRIPTEN_KEEPALIVE` | Usar `abd_add_wasm_plugin` (`WasmWrapper.cmake`) o verificar el prefijo `_` |
| Error de CORS al cargar `.wasm` en `AudioWorklet` | El `.wasm` no se sirve en el mismo origen que el script del worklet | Servir el `.wasm` desde el mismo origen (`WebUI/src/wasm` → `dist/wasm`); la receta `abd_add_wasm_plugin` no usa `SINGLE_FILE=1` |
| `RuntimeError: unreachable` / `std::random_device` | Fuente de entropía del SO no disponible en `AudioWorklet` sin entorno | Usar un PRNG C++20 determinista puro (LCG o Xorshift32 con semilla explícita) |
| Caídas de audio periódicas (clicks/pops) | Creación de `new Float32Array(...)` dentro de `process()` en JS | Usar `BaseWasmWorkletProcessor` con vistas `HEAPF32.subarray()` cacheadas |
