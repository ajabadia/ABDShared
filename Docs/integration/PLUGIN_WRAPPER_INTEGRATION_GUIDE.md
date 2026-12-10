# Guía de Integración: Migrar un Sintetizador a `PluginWrapper`

> **Tipo:** Procedimiento de integración  
> **Alcance:** Sintetizadores de la suite `ABDSynths`  
> **Estado:** ✅ Vigente (`2026-12-08` — [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md))

---

## 1. Requisitos previos y contrato `IPluginEngine`

> **SSOT:** el contrato completo de métodos `abd::plugin::IPluginEngine`, factorías (`getPluginDescriptor`, `createPluginEngine`), estilos `@abdsynths/shared/styles/core` y reglas de arquitectura viven en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) §3 y [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md) §5.

Crea un único fichero C++ (por ejemplo `Source/Plugin/<MiSinte>PluginAdapter.cpp`) compilable en C++20 puro sin JUCE con tu `WebUI/dist/` compilada (`npm run build`), implementando `IPluginEngine` y exportando las dos factorías de registro en `namespace abd::plugin` (los recursos embebidos los genera CMake automáticamente con `embed_resources.py`).

## 2. Pasos de Integración en el Proyecto

Véanse los pasos prácticos de `CMakeLists.txt` y compilación en §3–§5:

---

## 3. Paso 2 — `CMakeLists.txt` declarativo con `abd_add_synth_plugin`

```cmake
cmake_minimum_required(VERSION 3.22)
project(MiSinte VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)

set(ABDSHARED_BUILD_AUTOUPDATER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_AUDIOCOMPARATOR OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)

add_subdirectory("../../ABDShared/Code" "${CMAKE_BINARY_DIR}/ABDShared_build")

add_library(misinte_engine STATIC
    # ... fuentes DSP puras + MiSintePluginAdapter.cpp ...
)
target_link_libraries(misinte_engine PUBLIC ABDShared::SynthCore ABDShared::PluginWrapper)

abd_add_synth_plugin(
    TARGET MiSinte
    OUTPUT_NAME "MiSinte"
    ENGINE_LIB misinte_engine
    WEBUI_DIST_DIR "${CMAKE_CURRENT_LIST_DIR}/../WebUI/dist"
    WEBUI_SOURCE_DIR "${CMAKE_CURRENT_LIST_DIR}/../WebUI"
    BUNDLE_IDENTIFIER "com.abdsynths.misinte"
    BUNDLE_VERSION "1.0.0"
    AU_MANUFACTURER_NAME "ABD Synths"
    AU_MANUFACTURER_CODE "ABDS"
    AU_SUBTYPE_CODE "MSNT"
)
```

---

## 4. Paso 3 — Compilar los 4 formatos (+ opcional `npm run build`)

```powershell
cmake -S dry -B build-dry -DABD_AUTO_BUILD_WEBUI=ON
cmake --build build-dry --config Release --target MiSinte_CLAP MiSinte_VST3 MiSinte_VST2 MiSinte_Standalone
```

Salidas generadas en `build-dry/Release/`:
* `MiSinte.clap`
* `MiSinte.vst3` (autocontenido vía `clap-wrapper`)
* `MiSinte.dll` (VST 2.4 vía `vst2sdk`, compatible x64 y `-A Win32`)
* `MiSinte.exe` (Standalone con `miniaudio` + `libremidi` + `CHOC WebView`, con selector Audio/MIDI en `Ctrl+,`)

---

## 5. Pilotos de referencia

* `ABDEep/dry/CMakeLists.txt` + `ABDEep/Source/Plugin/ABDEepPluginAdapter.cpp`
* `ABDMS2000/dry/CMakeLists.txt` + `ABDMS2000/Source/Plugin/ABDMS2000PluginAdapter.cpp`
* `ABDJUNiO601/dry/CMakeLists.txt` + `ABDJUNiO601/dry/JunioPluginAdapter.cpp`
* `ABDMCS48SE/dry/CMakeLists.txt` + `ABDMCS48SE/source/plugin/ABDMcs48PluginAdapter.cpp`
