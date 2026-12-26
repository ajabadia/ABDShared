# Protocolo del Puente WebView (`PluginWrapper` / `window.__ABD_BRIDGE__`)

> **Tipo:** Contrato · **Alcance:** Toda la suite `ABDSynths` (`ChocWebViewHost`, `PluginEngineBase`, WebView2, WASM) · **Estado:** ✅ Vigente (`2026-12-21`)

> **SSOT de implementación:** [`Code/PluginWrapper/ChocWebViewHost.cpp`](../../Code/PluginWrapper/ChocWebViewHost.cpp), [`Code/PluginWrapper/PluginEngineBase.h`](../../Code/PluginWrapper/PluginEngineBase.h) y [`Utils/WebViewBridgeClient.js`](../../Utils/WebViewBridgeClient.js).

---

## 1. Arquitectura y Detección de Host

La suite utiliza un único cliente JavaScript en `Utils/WebViewBridgeClient.js` capaz de operar sobre tres transportes sin cambiar la lógica de los controles UI:

```javascript
import { detectHostKind, createWebViewBridgeClient } from '@abdsynths/shared/utils/WebViewBridgeClient.js';

const hostKind = detectHostKind(); // 'choc' | 'webview2' | 'wasm'
const bridge = createWebViewBridgeClient({ wasmBridge });
```

Reglas de detección en `detectHostKind(win)`:
1. `'choc'`: `win.__ABD_BRIDGE__?.isNative === true` (inyectado por `ChocWebViewHost` en plugins CLAP/VST3/AUv2/Standalone).
2. `'webview2'`: `typeof win.chrome?.webview?.postMessage === 'function'` (host WebView2 directo).
3. `'wasm'`: fallback navegador / `AudioWorklet` (`wasmBridge` opcional).

---

## 2. API Nativa `window.__ABD_BRIDGE__`

`ChocWebViewHost` inyecta `window.__ABD_BRIDGE__` antes de cargar el DOM de la WebUI:

| Miembro | Dirección | Descripción |
|---|---|---|
| `isNative` | Constante | `true` en host nativo C++ |
| `setParameter(key, value)` | JS -> C++ | Envía valor normalizado `0..1` o plano según descriptor del parámetro |
| `beginGesture(key)` / `endGesture(key)` | JS -> C++ | Abre/cierra gesto de automatización DAW (`CLAP_EVENT_PARAM_GESTURE_BEGIN/END`) |
| `post(msg)` | JS -> C++ | Despacha `{ type: 'PARAM_SET' \| 'PARAM_GESTURE_BEGIN' \| 'PARAM_GESTURE_END' \| 'NOTE_ON' \| 'NOTE_OFF' \| <customMethod>, ... }` |
| `call(method, args)` | JS <-> C++ | RPC asíncrono (`Promise`); invoca `IPluginEngine::handleCustomBridgeCall(method, argsJson)` o métodos de estado (`setStateJson`, `getStateJson`, `loadFactoryPreset`, `allNotesOff`) |
| `on(eventName, fn)` | C++ -> JS | Suscripción por nombre; devuelve función `unsubscribe()`. Eventos: `'onParamChanged'`, `'onParameterChanged'`, `'onStateRestored'`, `'onTelemetry'` |
| `openAudioMidiSettings()` | JS -> C++ | Abre el modal compartido `AudioMidiSettingsModal` en modo standalone (`Ctrl+,` / botón de barra) |
| `banksFs(method, args)` | JS <-> C++ | RPC de sistema de archivos para `<SuiteWorkspaceRoot>` (`BanksWorkspaceService`) |
| `getTelemetry()` | JS <-> C++ | Lectura bajo demanda de telemetría JSON (`IPluginEngine::getTelemetryJson()`) |

### Hook de extensión por instrumento (`IPluginEngine`)

Cada motor en C++ hereda de `PluginEngineBase` (`Code/PluginWrapper/PluginEngineBase.h`), que resuelve `setParamByKey`, `getParamByKey`, `serializeStateJson`, `deserializeStateJson` y staging MIDI RT-safe (`SpscQueue`). Las acciones específicas del instrumento (p. ej. lectura de cinta FSK, calibración, volcado SysEx) se implementan sobrescribiendo:

```cpp
std::string handleCustomBridgeCall(std::string_view method, std::string_view argsJson) override;
```

> **Compatibilidad WASM:** `WasmPluginBridge.cpp` (`abd_wasm_*`) soporta estado (`_abd_wasm_get_state_json`, `_abd_wasm_set_state_json`), parámetros y bancos en memoria (`_abd_wasm_mount_bank` -> `mountBankMemory`), pero **no** despacha `handleCustomBridgeCall`. Cualquier acción de UI usada en navegador/PWA (como importar o exportar `.PRM`/`.syx`) debe resolverse en JS vía `bridge.setStateJson(...)` / `bridge.getState()` cuando `!bridge.isNative`.

### Contrato RPC canónico (`*Json`)

Nombres obligatorios en todo adapter (alineados en `ABDRD50`, `ABDRD110`, `ABDRMT32`, `ABDRMC303`, `ABDRU220`, `ABDRD70`, `ABDRJV880`, `ABDRS760`):

| Método | Respuesta |
|---|---|
| `getStateJson` / `setStateJson` | Estado completo / `{ "ok": bool }` |
| `getTelemetryJson` | `{ "peakL", "peakR", "activeVoices", ... }` |
| `getFactoryPresets` | `{ "bankMounted": bool, "presets": [{ "index", "name", "categoryId" }] }` |
| `getBankStatus` | `{ "bankMounted", "waveCount", "presetCount" }` |
| `loadFactoryPreset`, `setParamByKey`, `getParamByKey`, `noteOn`, `noteOff`, `allNotesOff`, `handleRawMidi`, `bootstrapWorkspace`, `mountBankFromFile`, `setDiagnosticProbe` | Según firma estándar |
| Método desconocido | `{ "ok": false, "error": "unknown_method" }` (nunca `{ "ok": false }` mudo) |

- Los alias heredados (`getState`, `getTelemetry`, `listFactoryPresets`, `getFactoryPresetMeta`, `auditionNote`, `ensureWaveBankLoaded`) solo se mantienen como compatibilidad en C++; la WebUI **no** los llama.
- La WebUI parsea respuestas con `WebUI/src/bridge/rpcResult.js` (`parseRpcResult` tolerante a `null`, `parsePresetList` acepta la forma canónica y la heredada, `ensureNativeBank` = `getBankStatus` → `bootstrapWorkspace`).
- `<Synth>DrySmoke.cpp` debe afirmar la forma de `getFactoryPresets`, `getBankStatus`, `getTelemetryJson`, `getStateJson` y el error `unknown_method`.
- Si el repo mantiene `WebUI/contracts/bridge-protocol.json`, debe listar exactamente estos métodos más los propios del instrumento.

---

## 3. Reglas del Canal Dual, Anti-Eco y Gestos

### 3.1 Separación Control vs Telemetría (30–60 Hz)
- **Canal de control (JSON / RPC):** `setParameter`, `beginGesture`, `endGesture`, `call` y `onStateRestored` transportan mutaciones discretas de parámetros, presets y configuración.
- **Canal de telemetría (binario / atómico 30–60 Hz):** el audio (osciloscopio, medidores, analizador) **nunca** se serializa como tráfico de parámetros en el bus JSON. `ScopeTap` escribe muestras en ring buffers atómicos sin bloqueos y se sirve por `getTelemetry` / `onTelemetry` (ver [`SCOPE_INTEGRATION_GUIDE.md`](SCOPE_INTEGRATION_GUIDE.md)).

### 3.2 Regla Anti-Eco
- Cuando la WebUI envía `setParameter(key, value)`, el host actualiza el parámetro en el motor y en el DAW sin rebotar `onParamChanged` de vuelta a la misma vista con el valor que acaba de emitir.
- `onParamChanged` / `onParameterChanged` solo se emiten hacia JS cuando el cambio proviene de automatización del DAW, carga de estado (`onStateRestored`) o hardware MIDI externo.

### 3.3 Red de Seguridad de Gestos (`createGestureTracker`)
- `createWebViewBridgeClient` envuelve `beginGesture` y `endGesture` con `createGestureTracker` (`Components/paramGesture.js`, `attachSafetyNet: true` por defecto).
- Ante recarga de página, `pagehide`, `beforeunload`, `blur` o `pointercancel`, el tracker cierra automáticamente todos los gestos abiertos (`endAllGestures()`) para evitar parámetros bloqueados en modo *touch/latch* dentro del DAW.

---

## 4. Nota de Compatibilidad Legacy (`__JUCE__.backend` y Guard de Dirección)

Para WebUIs heredadas aún no migradas a `createWebViewBridgeClient`, `ChocWebViewHost` expone un shim compatible `window.__JUCE__.backend` (`addEventListener`, `removeEventListener`, `emitEvent`) que traduce `onParamChanged`, `onParameterChanged`, `onStateRestored` y `onTelemetry` (`__abdEvents`). En proyectos que mantengan tests de dirección sobre el puente legacy, el guard estático reside en [`Code/WebView2Bridge/testing/webviewBridgeDirection.js`](../../Code/WebView2Bridge/testing/webviewBridgeDirection.js).
