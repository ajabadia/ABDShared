# Guía de Integración — Módulo Scope (`ABDShared::ScopeCoreHeaders` + `@abdsynths/scope`)

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`Code/Scope/`, `@abdsynths/scope`, `PluginWrapper` y WASM) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Arquitectura y Propiedad

El subsistema de telemetría y visualización osciloscópica multi-lane (`ABDScope`) consolida un núcleo C++20 header-only puro (`ABDShared::ScopeCoreHeaders` en `Code/Scope/`) y un frontend WebUI (`@abdsynths/scope`), libres de dependencias JUCE (`ADR-010`).

| Capa | Ruta / Paquete | Responsabilidades |
|---|---|---|
| **Core C++20 Header-Only** | `Code/Scope/` (`ABDShared::ScopeCoreHeaders`) | `SpscRingBuffer.h`, `ScopeTap.h`, `ScopeTapType.h`, `ScopeDataCollector.h`, `TapId.h`, `TriggerDetector.h`, `ScopeFrameSerializer.h` |
| **Frontend WebUI** | `@abdsynths/scope` (`Code/Scope/WebUI/src/`) | Layout multi-lane, renderers Canvas/WebGL, `PushInput`, `AnalyserInput`, temas `Assets/styles/themes/` |
| **Transporte Nativo** | `ABDShared::PluginWrapper` (`ChocWebViewHost`) | Entrega tramas de telemetría a 30–60 Hz (`getTelemetry` / `onTelemetry`) sin bloquear el hilo de audio |

> **Regla de exclusión:** prohibido incluir `add_subdirectory(../ABDScope)` o `FetchContent` del repositorio histórico archivado `ABDScope/`.

---

## 2. Integración en CMake

```cmake
target_link_libraries(${PROJECT_NAME} PRIVATE
    ABDShared::ScopeCoreHeaders
)
```

`ABDShared::ScopeCoreHeaders` es un target `INTERFACE` C++20 puro (cero JUCE, cero WebView2, cero assets binarios), compatible tanto con plugins nativos (`PluginWrapper`) como con builds Emscripten WASM y pruebas unitarias puras.

---

## 3. Contrato de API Pública C++20 (RT-Safe)

### 3.1 Captura en Tiempo Real (`ScopeTap`)
- **`writeStereo(const float* l, const float* r, size_t numSamples) noexcept`**: lock-free, zero heap allocation, SPSC. Si `isActive() == false`, no realiza copia ni cómputo.
- **Activación atómica:** `isActive()` y `setActive(bool)` operan sobre `std::atomic<bool>` con semántica acquire/release.

### 3.2 Recolector Central (`ScopeDataCollector`)
- **Registro de taps:** fuera del hilo de audio (`registerTap()`).
- **Acceso y desactivación:**
  - `[[nodiscard]] ScopeTap* getTap(size_t index) noexcept` y `const ScopeTap* getTap(size_t index) const noexcept`.
  - `findTapIndex(const std::string& query)`: búsqueda exacta, slug en minúsculas o insensible a mayúsculas (`DIAG_TONE` -> `"diag_tone"`).
  - `deactivateAll()`: desactiva atómicamente todas las sondas registradas (obligatorio al minimizar u ocultar ventanas o cerrar el editor).

---

## 4. Protocolo de Telemetría y Techo de Trama (`<= 2048`)

La comunicación C++ -> `@abdsynths/scope` transmite tramas a 30–60 Hz mediante el canal de telemetría de `PluginWrapper` (ver [`WEBVIEW_BRIDGE_PROTOCOL.md`](WEBVIEW_BRIDGE_PROTOCOL.md)), nunca por el bus de parámetros:

```json
{
  "signalType": "audio",
  "tapId": "hardware_in",
  "numSamples": 256,
  "sampleRate": 48000.0,
  "timeDataL": [0.012, 0.045, -0.021],
  "timeDataR": [0.010, 0.041, -0.019],
  "rmsL": 0.025,
  "rmsR": 0.024,
  "peakL": 0.089,
  "peakR": 0.085,
  "detectedFreq": 440.0,
  "detectedNoteName": "A4"
}
```

- **`signalType`:** `"audio"` (`StereoAudio`) o `"control"` (`ControlSignal`, omite `timeDataR`).
- **Techo de trama obligatorio:** `numSamples <= 2048` por trama para acotar el ancho de banda y evitar picos de parseo en el hilo UI; para ventanas largas se aplica decimación previa en el recolector.
- **`detectedFreq` / `detectedNoteName`:** estimados por `TriggerDetector` con histéresis adaptativa al pico.

---

## 5. Frontend WebUI (`@abdsynths/scope`)

- **Consumo:** importar `@abdsynths/scope` vía `workspace:*` (ver [`MODULAR_PACKAGES_STANDARD.md`](../architecture/MODULAR_PACKAGES_STANDARD.md)) y conectar `PushInput` a los eventos `onTelemetry` de `createWebViewBridgeClient` (o `AnalyserInput` en modo WebAudio).
- **Empaquetado:** los assets de `@abdsynths/scope` se compilan dentro de `WebUI/dist/` con Vite y se embeben automáticamente mediante `embed_resources.py` (`PluginWrapper`).

---

## 6. Verificación y Checklist de Integración

1. **Test C++ (`ABDScope_CppSmoke`):** verifica `SpscRingBuffer`, `ScopeDataCollector`, `TriggerDetector` y `ScopeFrameSerializer` sin dependencias externas.
2. **Suite WebUI Vitest (`Code/Scope/WebUI/tests/`):** verifica `frame`, `icons`, `input`, `lane`, `renderers`, `scope`, `smoke`, `theme` y `trigger`.

Checklist mínimo por consumidor:
- [ ] Enlazar exclusivamente `ABDShared::ScopeCoreHeaders` (sin `add_subdirectory(../ABDScope)`).
- [ ] Cero asignaciones en el hilo de audio dentro de `ScopeTap::writeStereo()`.
- [ ] Respetar techo `numSamples <= 2048` por trama de telemetría.
- [ ] Invocar `collector.deactivateAll()` al ocultar, minimizar o destruir la vista.
