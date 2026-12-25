# Guía de Integración: Migrar un Sintetizador a `PluginWrapper`

> **Tipo:** Procedimiento · **Alcance:** Sintetizadores de la suite `ABDSynths` (`ABDShared::PluginWrapper`) · **Estado:** ✅ Vigente (`2026-12-25`)

---

## 1. Requisitos previos y contrato `IPluginEngine`

> **SSOT:** el contrato completo de métodos `abd::plugin::IPluginEngine`, factorías (`getPluginDescriptor`, `createPluginEngine`), estilos `@abdsynths/shared/styles/core` y reglas de arquitectura viven en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) §3 y [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md) §5.

Crea un único fichero C++ (por ejemplo `Source/Plugin/<MiSinte>PluginAdapter.cpp`) compilable en C++20 puro sin JUCE con tu `WebUI/dist/` compilada (`npm run build`), heredando de `abd::plugin::PluginEngineBase` (`Code/PluginWrapper/PluginEngineBase.h`) combinado con `abd::synth::FlatParamStore<N>` (`Code/SynthCore/FlatParamStore.h`) y `PluginBridgeJson.h` (acceso O(1) *zero-alloc*, cola MIDI SPSC y serialización JSON `<choc/text/choc_JSON.h>` sin boilerplate), y exportando las dos factorías de registro en `namespace abd::plugin` (los recursos embebidos los genera CMake automáticamente con `embed_resources.py`).

En WebUI, `main.js` (`< 150` líneas) debe conectar `createWebViewBridgeClient` (`Utils/WebViewBridgeClient.js`) para enrutar parámetros normalizados `[0..1]`, notas, estado y gestos de 4 saltos tanto en `window.__ABD_BRIDGE__` nativo como en modo WASM.

### Arranque Disk-First obligatorio (`BanksWorkspaceSeeder` + `ensureWorkspaceGate`)
1. **C++:** `PluginWrapper` conecta `BanksWorkspaceService` (`banksFs.*` RPC) y, si el sinte incluye bancos de fábrica (`#ifdef <TARGET>_HAS_WORKSPACE_SEEDER`), llama a `BanksWorkspaceSeeder::ensureModelWorkspace(modelFolder, seeds)` para sembrar `FactoryBanks/<Modelo>/` en `<SuiteWorkspaceRoot>`.
2. **WebUI:** antes de cargar bancos o habilitar la librería, `main.js` invoca `ensureWorkspaceGate({ storageDriver, locale, synthName, onReady })` (`Components/BankManager/workspaceGateModal.js`). Véase [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md).

## 2. Pasos de Integración en el Proyecto

Véanse los pasos prácticos de `CMakeLists.txt` y compilación en §3–§5:

---

## 3. Paso 2 — `dry/CMakeLists.txt` declarativo con `SynthFactory.cmake`

```cmake
cmake_minimum_required(VERSION 3.22)

if(APPLE AND NOT DEFINED CMAKE_OSX_ARCHITECTURES)
    set(CMAKE_OSX_ARCHITECTURES "x86_64;arm64" CACHE STRING "Build Universal Binary for macOS" FORCE)
endif()

project(MiSinte VERSION 1.0.0 LANGUAGES C CXX)

set(CMAKE_CXX_STANDARD 20)
set(CMAKE_CXX_STANDARD_REQUIRED ON)
set(CMAKE_CXX_EXTENSIONS OFF)

if(MSVC)
    set(CMAKE_MSVC_RUNTIME_LIBRARY "MultiThreaded$<$<CONFIG:Debug>:Debug>")
endif()

set(ABDSHARED_BUILD_AUTOUPDATER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_HARDWAREDRIVERS OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_BANKMANAGER OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_AUDIOCOMPARATOR OFF CACHE BOOL "" FORCE)
set(ABDSHARED_BUILD_PLUGINWRAPPER ON CACHE BOOL "" FORCE)

add_subdirectory("../../ABDShared/Code" "${CMAKE_BINARY_DIR}/ABDShared_build")
# Nota: no incluir PluginWrapper.cmake antes de project(...); si usas abd_init_dry_project(), invócalo solo tras cargar PluginWrapper.cmake.

include("../DspSources.cmake")

add_library(misinte_engine STATIC
    ${MISINTE_PURE_DSP_SOURCES}
    "../Source/Plugin/MiSintePluginAdapter.cpp"
)
if(MSVC)
    target_compile_options(misinte_engine PRIVATE /W4 /wd4324 /permissive- /Zc:__cplusplus /Zc:inline)
else()
    target_compile_options(misinte_engine PRIVATE -Wall -Wextra -Wpedantic)
endif()
target_link_libraries(misinte_engine PUBLIC ABDShared::SynthEngines ABDShared::SynthCore ABDShared::PluginWrapper)

# Vía recomendada en sintes con synth.manifest.json: usar abd_declare_synth_engine() +
# abd_declare_synth_plugin_from_manifest() + abd_add_synth_tier1_gate() desde SynthFactory.cmake.
# Macro subyacente directa (usada en hosts especiales como ABDMCX0X/ABDModular):
abd_add_synth_plugin(
    TARGET MiSinte
    OUTPUT_NAME "MiSinte"
    ENGINE_LIB misinte_engine
    WEBUI_DIST_DIR "${CMAKE_CURRENT_LIST_DIR}/../WebUI/dist"
    WEBUI_SOURCE_DIR "${CMAKE_CURRENT_LIST_DIR}/../WebUI"
    BUNDLE_IDENTIFIER "com.abdsynths.misinte"
    BUNDLE_VERSION "1.0.0"
    VST3_TUID "414244534D534E5453594E5448303031"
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

> **Plantilla Windows:** usa [`build.bat.template`](../templates/build.bat.template) como base estándar de compilación local y empaquetado.

Salidas generadas en `build-dry/Release/`:
* `MiSinte.clap`
* `MiSinte.vst3` (autocontenido vía `clap-wrapper`)
* `MiSinte.dll` (VST 2.4 vía `vst2sdk`, compatible x64 y `-A Win32`)
* `MiSinte.exe` (Standalone con `miniaudio` + `libremidi` + `CHOC WebView`, con `GlobalSettingsModal.js` + `ThemeManager.js` en `Ctrl+,`)

Verificación post-build obligatoria:
```powershell
node ..\ABDShared\Scripts\webui\verify_embedded_bundle.mjs --binary build-dry\Release\MiSinte.exe --dist WebUI\dist
dumpbin /DEPENDENTS build-dry\Release\MiSinte.vst3
pluginval.exe --strictness-level 10 --skip-gui-tests --timeout-ms 120000 --validate build-dry\Release\MiSinte.vst3
```

---

## 5. Pilotos de referencia

* **Pilotos Nivel Oro (`SynthFactory.cmake` + `AudioPatchMailbox` + `Tier1Gate`):** `ABDRD50` (`dry/CMakeLists.txt`, `Source/Plugin/D50PluginAdapter.*`) y `ABDRMC303` (`dry/CMakeLists.txt`, `Source/Plugin/Mc303PluginAdapter.*`).
* **Clásicos certificados (`dry/CMakeLists.txt` sobre `SynthFactory.cmake`):** `ABDEep`, `ABDMS2000`, `ABDJUNiO601`, `ABDNeural`, `ABDAxionikVS`, `ABDCZ101`.
