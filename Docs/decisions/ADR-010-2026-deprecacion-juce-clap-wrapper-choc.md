# ADR-010: Deprecación Oficial de JUCE y Adopción de `CLAP` + `clap-wrapper` + `CHOC`

> **Estado:** ✅ Adoptado  
> **Fecha:** `2026-12-08`  
> **Ámbito:** Arquitectura de plugins, wrappers, WebUI y utilidades JSON en toda la suite `ABDSynths`  
> **Documento normativo asociado:** [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md)

---

## 1. Contexto

Históricamente la suite `ABDSynths` utilizó **JUCE** (`juce_audio_processors`, `APVTS`, `juce::WebBrowserComponent`, `juce_add_plugin`, `juce_add_binary_data`) como marco de empaquetado de plugins VST3/Standalone. Esa dependencia generaba cuatro problemas recurrentes:

1. **Coste de licencia y fricción de compilación:** dependencias pesadas por plugin, tiempos de compilación elevados y acoplamiento de los motores DSP a tipos de JUCE (`juce::AudioBuffer`, `juce::String`, `juce::AbstractFifo`).
2. **Duplicación de wrappers y puentes WebView:** cada proyecto mantenía su propio `PluginProcessor.cpp`, `WebViewEditor.cpp` y scripts de copia o empaquetado binario.
3. **Divergencia entre destinos:** builds separados para Desktop (JUCE), WASM y futuras plataformas embebidas (ARM64/Linux).
4. **Necesidad de un formato estándar moderno sin royalties:** unificar formato plugin, WebView nativo, JSON, audio/MIDI standalone y empaquetado de recursos sin salir de `ABDShared`.

Durante la fase de migración a compilaciones `dry/` (`ABDNeural`, `ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDMCS48SE`, `ABDAxionikVS`, `ABDModular`, `ABDJUNiO601`, `ABDAudioLab`, `ABDBankManager`), se consolidó y validó `ABDShared::PluginWrapper` (`Code/PluginWrapper/`) como sustituto completo 100 % libre de JUCE.

---

## 2. Decisión

Se adopta oficialmente la siguiente arquitectura para toda la suite `ABDSynths`:

### 2.1. Deprecación formal de JUCE en toda la suite
- **JUCE queda oficialmente deprecado a fecha `2026-12-08`** en favor de `ABDShared::PluginWrapper` y las librerías C++20 puras (`DspCore`, `SynthCore`, `SynthEngines`).
- **Prohibido en nuevos proyectos:** ningún sintetizador, efecto o herramienta nueva puede enlazar módulos `juce_*` ni definir nuevos `APVTS` o `juce::WebBrowserComponent`.
- **Mantenimiento legacy:** los `CMakeLists.txt` raíz anteriores se conservan temporalmente congelados por compatibilidad de builds históricos en transición, sin recibir nuevas arquitecturas compartidas.

### 2.2. Núcleo CLAP + `clap-wrapper` (Free Audio, licencia MIT) para VST3 y AUv2
- Cada instrumento implementa **una sola vez** `abd::plugin::IPluginEngine` (`ClapPluginInstance.cpp`) sobre el SDK **CLAP `1.2.9`**.
- Mediante `clap-wrapper` (`v0.9.1`, vendoreado offline en `SDKs/clap-wrapper`) y la macro `abd_add_synth_plugin(...)` (`Code/PluginWrapper/PluginWrapper.cmake`):
  - Target `.clap` nativo.
  - Target `.vst3` vía `target_add_vst3_wrapper` (enlazado contra `SDKs/vst3sdk`, en Windows con `CLAP_WRAPPER_WINDOWS_SINGLE_FILE=ON` por defecto o bundle 3.7 desactivando esa opción).
  - Target `.component` **AUv2 en macOS** vía `target_add_auv2_wrapper` (compilable en macOS con Xcode y `AudioUnitSDK` bajo `if(APPLE)`).
  - Target **VST 2.4 legacy** vía `Vst2Wrapper.cpp` (`SDKs/vst2sdk`).
- **Nota de robustez en hosts headless:** `ClapAsVst3::initialize(FUnknown* context)` en `SDKs/clap-wrapper/src/wrapasvst3.cpp` protege `if (context)` antes de consultar `IHostApplication`, evitando fallos en hosts de validación mínima que puedan pasar contexto nulo.

### 2.3. Standalone propio sobre `miniaudio` + `libremidi` + `CHOC DesktopWindow`
- Se mantiene `StandaloneHost.cpp` basado en **`miniaudio` (`0.11.26`) + `libremidi` (`v5.4.3`) + `CHOC DesktopWindow`** en lugar del standalone genérico de `clap-wrapper` (`target_add_standalone_wrapper` con `RtAudio`/`RtMidi`).
- Motivos técnicos:
  1. Integración nativa con la WebUI mediante `StandaloneAudioMidiBridge.h` y `Components/AudioMidiSettings/AudioMidiSettingsModal.js` (`Ctrl+,`), con persistencia en `%APPDATA%/ABDSynths/<plugin_id>_standalone.json`.
  2. Sincronización de tema claro/oscuro de la ventana nativa DWM en Windows con los tokens CSS del instrumento.
  3. Reutilización del mismo stack `miniaudio` + `libremidi` usado en `ABDAudioLab` y `ABDBankManager`.

### 2.4. `CHOC` (Julian Storer, licencia ISC) para WebView nativo y JSON ligero
- **`choc::ui::WebView` + `choc::ui::DesktopWindow` (`ChocWebViewHost.cpp`):** alojan WebView2 (Windows), WKWebView (macOS) y WebKitGTK (Linux), sirviendo `WebUI/dist/` embebido en binario mediante `embed_resources.py` (`https://abd.local/`) e inyectando `window.__ABD_BRIDGE__` más el shim compatible `window.__JUCE__.backend` (`addEventListener` con token, `removeEventListener`, despacho `__abdEvents`).
- **`<choc/text/choc_JSON.h>` (`choc::json` / `choc::value`):** librería estándar dentro de los adaptadores de plugins para deserialización de estado (`deserializeStateJson`) y parseo de argumentos RPC WebUI (`handleCustomBridgeCall`), compartiendo directamente el tipo `choc::value::Value` con los bindings de `choc::ui::WebView::bind`.
  - **Cuándo NO usar `choc::json`:**
    - Para **serialización masiva o de alta frecuencia** (p. ej. catálogo completo de presets al Browser), usar escritura directa con `std::ostringstream` / buffer pre-reservado para evitar asignaciones de árboles `choc::value`.
    - Para **herramientas metrológicas o analizadores pesados** con estructuras JSON complejas y tipado rico (como `ABDAudioLab`), se conserva `nlohmann::json`.
    - **Prohibido en el hilo de audio (RT):** ningún parser o serializador JSON puede ejecutarse en `processBlock` / `renderBlock`.

---

## 3. Alternativas Rechazadas

| Alternativa | Motivo del rechazo |
|---|---|
| Mantener JUCE 8 como wrapper único | Compilación más lenta, dependencia obligatoria del framework completo y costes/restricciones de licencia para distribución comercial o SDKs puros. |
| Usar `target_add_standalone_wrapper` de `clap-wrapper` | Usa `RtAudio`/`RtMidi` con ventana genérica sin diálogo WebUI integrado ni sincronización de tema ni homogeneidad con `ABDAudioLab`. |
| Usar `nlohmann::json` en todos los adaptadores de plugin | Incrementa el tiempo de compilación cuando `CHOC` ya está en el grafo de dependencias y se integra nativamente con los bindings JS. |

---

## 4. Consecuencias

1. **Módulos y patrones marcados como deprecados (`Docs/architecture/DEPRECATION_POLICY.md`):**
   - `Code/WebView2Bridge/` (sustituido por `Code/PluginWrapper/ChocWebViewHost.cpp`).
   - `juce::AudioProcessorValueTreeState` / `APVTS`, `juce_add_plugin`, `juce_add_binary_data` y `juce::WebBrowserComponent`.
   - Patrones de cola/string acoplados a JUCE en guías (`juce::AbstractFifo` → `abd::plugin::SpscQueue`, `juce::String` → `std::string_view`/`std::string`, `juce::AudioBuffer` → `abd::synth::AudioBlockView` / `abd::dsp::AudioBuffer`).
2. **Adopción verificada en builds `dry/` (JUCE-free):**
   - Sintetizadores y utilidades compilados con el nuevo stack: `ABDNeural`, `ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDMCS48SE`, `ABDAxionikVS`, `ABDModular`, `ABDJUNiO601`, `ABDAudioLab`, `ABDBankManager`.
   - Pendiente de validación en hardware Apple: compilación y firma del target `AUv2` (`target_add_auv2_wrapper`) declarado bajo `if(APPLE)` en `Code/PluginWrapper/PluginWrapper.cmake`.
