# Estándar Arquitectónico `PluginWrapper` 100 % DRY (Sin JUCE)

> **Tipo:** Estándar arquitectónico  
> **Alcance:** Toda la suite `ABDSynths` (plugins CLAP, VST3, VST2, AUv2 y Standalone)  
> **Estado:** ✅ Vigente (`2026-12-21` — formalizado en [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md))

---

## 1. Propósito

Unificar todos los sintetizadores e instrumentos de **ABD Synths** bajo un **único wrapper compartido (`ABDShared::PluginWrapper`)** completamente agnóstico al instrumento y **100 % libre de JUCE** en tiempo de compilación y ejecución.

Cada sintetizador contiene únicamente:
1. Su **motor DSP** en C++20 puro (implementando `abd::plugin::IPluginEngine : public abd::engines::ISoundEngine`).
2. Su **tabla de parámetros** (`ParamDescriptor[]`) y metadatos (`PluginDescriptor`).
3. Su **WebUI compilada (`WebUI/dist/`)**, servida en memoria desde el binario sin servidor HTTP externo.

---

## 2. Stack Tecnológico Vendoreado (`ABDShared/SDKs/`)

Todas las dependencias están vendoreadas en [`ABDShared/SDKs/`](../../SDKs/VERSIONS.json) para garantizar compilaciones **100 % offline y reproducibles**:

| SDK | Versión | Licencia | Rol en `PluginWrapper` |
|---|---|---|---|
| `clap` | `1.2.9` | MIT | Núcleo nativo del plugin (`clap_plugin`, `params`, `state`, `gui`, `audio-ports`, `note-ports`) |
| `clap-wrapper` | `v0.9.1` | MIT | Envoltorio automático CLAP → **VST3** (single-file o bundle) y **AUv2** (macOS) |
| `vst3sdk` | `v3.7.6_build_18` | Dual (GPLv3 / Steinberg) | Requerido por `clap-wrapper` para compilar los targets VST3 |
| `vst2sdk` | `2.4` | Legacy | Envoltorio ligero CLAP → **VST 2.4** (`Vst2Wrapper.cpp`, x64 y Win32) |
| `choc` | `main` | ISC | `choc::ui::WebView` (WebView2/WKWebView/WebKitGTK, con `WebView2Loader.dll` embebida), `choc::ui::DesktopWindow` y **`<choc/text/choc_JSON.h>` (`choc::json` / `choc::value`)** |
| `miniaudio` | `0.11.26` | MIT-0 / Unlicense | Motor de audio del ejecutable **Standalone** (WASAPI / CoreAudio / ALSA) |
| `libremidi` | `v5.4.3` | BSD-2-Clause | Entrada/salida **MIDI físico y SysEx** en Standalone (WinMM / CoreMIDI / ALSA) |

---

## 3. Reglas de Ingeniería Obligatorias

1. **COM STA antes de `miniaudio` en Windows:** WebView2 exige `COINIT_APARTMENTTHREADED` en el hilo de UI; `miniaudio` inicializa COM en MTA por defecto. `StandaloneHost.cpp` llama a `CoInitializeEx(nullptr, COINIT_APARTMENTTHREADED)` antes de `ma_device_init`.
2. **Bindings de CHOC dentro de `webviewIsReady`:** en Windows WebView2 la creación de `coreWebView` es asíncrona. `addInitScript()` y `bind()` solo tienen efecto una vez creado `coreWebView`, por lo que `ChocWebViewHost` ejecuta `setupBindings(view)` dentro de `opts.webviewIsReady` antes de navegar a `opts.customSchemeURI` (`https://abd.local/`).
3. **Targets `OBJECT` para `clap_entry`:** `ABDShared_PluginWrapper` y `${TARGET}_EmbeddedWebUI` se compilan como librerías `OBJECT` para que el enlazador de MSVC no descarte `clap_entry` en targets `MODULE` (`.clap`, `.vst3` autocontenido).
4. **Puente agnóstico `window.__ABD_BRIDGE__` + shim `__JUCE__`:** `ChocWebViewHost` inyecta `window.__ABD_BRIDGE__` para WebUIs nuevas y un shim `window.__JUCE__.backend` completo (`initialisationData`, `addEventListener` con token `[ev, fn]`, `removeEventListener`, `__juce__invoke`, y despacho de eventos con nombre vía `__abdEvents`) para compatibilidad sin cambios con WebUIs heredadas.
5. **Selector Audio/MIDI compartido en Standalone:** `StandaloneHost.cpp` expone los dispositivos de `miniaudio` y puertos de `libremidi` mediante `StandaloneAudioMidiBridge.h`; las WebUIs nuevas montan `Components/AudioMidiSettings/GlobalSettingsModal.js` (`WebFrame v2`, `Ctrl+,`), quedando `AudioMidiSettingsModal.js` únicamente como fallback embebido en `ChocWebViewHost.cpp` para `openAudioMidiSettings()`, persistiendo la configuración en `%APPDATA%/ABDSynths/<plugin_id>_standalone.json`.
6. **SSOT de estilos y skins CSS:** las WebUIs que usen componentes de `ABDShared` deben importar `@abdsynths/shared/styles/core` junto con su pareja de temas (`<modelo>.css` + `<modelo>-light.css`), o `@abdsynths/shared/styles` si cargan toda la familia de temas, sin copias locales (véase [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md) §5).
7. **Contrato `IPluginEngine` y factorías obligatorias:** todo adaptador implementa `abd::plugin::IPluginEngine` (`prepare`, `reset`, `renderBlock`, `noteOn`, `noteOff`, `allNotesOff`, `setSustainPedal`, `getParamCount`/`getParamDescriptors`/`getParamByIndex`/`setParamByIndex` con acceso O(1) *zero-alloc*, `serializeStateJson`/`deserializeStateJson`, más los opcionales `handleRawMidi`, `getTelemetryJson` y `handleCustomBridgeCall`) y exporta en `namespace abd::plugin` las factorías `getPluginDescriptor()` y `createPluginEngine()` (y `getEmbeddedWebResources()` autogenerado vía `embed_resources.py`).
8. **Fallback de audio en 3 pasos y bus de entrada en Standalone:** `StandaloneHost.cpp` deshabilita el bus de entrada por defecto cuando no es vocoder (evitando fallos de salida en WASAPI/CoreAudio) y aplica la matriz de fallback en 3 pasos: configuración guardada `(0,2)` -> dispositivos por defecto `(0,2)` -> par simétrico `(2,2)` para drivers WASAPI/DirectSound que exigen I/O pareado.
9. **Empaquetado multi-arquitectura:** macOS compila universal binary con `-DCMAKE_OSX_ARCHITECTURES="x86_64;arm64"` y categoría VST3 `"Instrument" "Synth"`; Windows compila x64 (y Win32 legacy para VST2 si aplica).
10. **Compatibilidad MSVC Win32 (32 bits / V-Machine) con CHOC:** en arquitectura x86, `choc_DynamicLibrary.h` declara `/alternatename:choc_LoadLibraryA=LoadLibraryA`, que el enlazador MSVC Win32 no resuelve por la decoración `__stdcall` (`_choc_LoadLibraryA@4`). [`PluginWrapper.cmake`](../../Code/PluginWrapper/PluginWrapper.cmake) inyecta automáticamente `/FIwindows.h /DNOMINMAX` en `ABDShared_PluginWrapper` cuando `MSVC AND CMAKE_SIZEOF_VOID_P EQUAL 4`, haciendo que CHOC use `::LoadLibraryA` directamente sin modificar el SDK vendoreado ni requerir parches por sintetizador.

---

## 4. Arquitectura de `clap-wrapper` (VST3 / AUv2) frente al Standalone Propio

`ABDShared` utiliza **Free Audio `clap-wrapper`** como traductor oficial desde nuestra implementación única CLAP ([`ClapPluginInstance.cpp`](../../Code/PluginWrapper/ClapPluginInstance.cpp)) hacia formatos de DAW:

* **VST3 (`target_add_vst3_wrapper`):**
  * Traduce automáticamente `clap_plugin_params` (automatización *sample-accurate*), `clap_plugin_state`, transporte, MIDI y `clap_plugin_gui` a interfaces Steinberg VST3.
  * En Windows genera un binario único `.vst3` (`CLAP_WRAPPER_WINDOWS_SINGLE_FILE=ON` por defecto); puede cambiarse a estructura bundle VST 3.7 desactivando esa variable CMake.
  * En `SDKs/clap-wrapper/src/wrapasvst3.cpp` (`ClapAsVst3::initialize`), `context` se valida con `if (context)` para garantizar compatibilidad con hosts CLI o bancos de pruebas mínimos (`ABDAudioLab_Cli`).
* **AUv2 (`target_add_auv2_wrapper`, macOS):**
  * Declarado automáticamente bajo `if(APPLE)` en [`PluginWrapper.cmake`](../../Code/PluginWrapper/PluginWrapper.cmake) usando `AU_MANUFACTURER_NAME`, `AU_MANUFACTURER_CODE`, `AU_SUBTYPE_CODE` e `INSTRUMENT_TYPE "aumu"`.
  * Solo es compilable desde macOS (requiere Xcode y `AudioUnitSDK`).
* **VST 2.4 legacy:** `clap-wrapper` no cubre VST2 por restricciones de licencia de Steinberg; `abd_add_synth_plugin` añade el target `_VST2` sobre [`Vst2Wrapper.cpp`](../../Code/PluginWrapper/Vst2Wrapper.cpp).
* **Por qué no usamos el Standalone genérico de `clap-wrapper`:**
  * `clap-wrapper` ofrece `target_add_standalone_wrapper` (`RtAudio`/`RtMidi` + ventana básica), pero en `ABDShared` elegimos [`StandaloneHost.cpp`](../../Code/PluginWrapper/StandaloneHost.cpp) (`miniaudio` + `libremidi` + `CHOC DesktopWindow`) porque integra el diálogo `Audio / MIDI` dentro de la WebUI (`Ctrl+,`), sincroniza la barra de título nativa DWM con el tema del sinte y unifica dependencias con `ABDAudioLab`.

---

## 5. Uso de `CHOC` (`choc::json` / `choc::value`) para JSON

`CHOC` (*Clean Header-Only Classes*, Julian Storer, licencia ISC) provee tanto la capa nativa de WebView/ventana como utilidades JSON header-only en `<choc/text/choc_JSON.h>`:

* **Ventaja principal en plugins:** `choc::json::parse(text)` devuelve directamente un `choc::value::Value`, el mismo modelo de datos que consume `choc::ui::WebView::bind(...)` en los callbacks JS ↔ C++. Evita añadir librerías JSON adicionales en cada plugin y mantiene bajos los tiempos de compilación.
* **Usos recomendados en `PluginWrapper`:**
  * Parseo de estado en `deserializeStateJson(...)`.
  * Parseo de argumentos RPC en `handleCustomBridgeCall(method, argsJson)` (p. ej. `ABDMS2000PluginAdapter.cpp`, `JunioPluginAdapter.cpp`).
* **Cuándo usar alternativas:**
  * **Serialización grande o frecuente** (p. ej. listas de cientos de presets en `getBrowserData` o volcados de todos los parámetros): construir el JSON directamente sobre `std::ostringstream` / `std::string::reserve(...)` para evitar asignaciones de nodos `choc::value`.
  * **Herramientas de datos complejos y esquemas extensos** (p. ej. `ABDAudioLab`): usar `nlohmann::json`.
* **Regla de tiempo real (RT):** queda terminantemente prohibido invocar `choc::json` o construir `choc::value::Value` dentro de `processBlock` / `renderBlock`. Todo intercambio con el hilo de audio debe pasar por `FlatParamStore` atómico o colas lock-free (`SpscQueue`).
