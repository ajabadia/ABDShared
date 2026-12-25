# Gestos de Automatización — Contrato de la Suite

> **Tipo:** Contrato · **Alcance:** Toda la suite `ABDSynths` (`UnitKit`, `Components/paramGesture.js`, `Utils/WebViewBridgeClient.js`, `PluginWrapper` CLAP/VST3/AUv2) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Por qué (el fallo que este contrato evita)

Un arrastre de 400 px emite cientos de `onChange` y cientos de actualizaciones de parámetro. Sin gesto explícito, el DAW no sabe que todo el arrastre constituye **una** acción del usuario:

| | Sin gesto (cableado roto) | Con gesto |
|---|---|---|
| Envolvente en *Write* | Un punto por actualización: escalera | Dos puntos: inicio y fin, unidos por rampa |
| `Ctrl+Z` | Deshace un fragmento; hacen falta varios | Deshace el arrastre completo |
| *Touch* al soltar | Vuelve a un valor intermedio | Vuelve al valor previo al arrastre |
| Modo lectura del host | El parámetro parece «tocado» sin gesto | El host muestra el parámetro en gesto solo mientras dura |

En la arquitectura vigente (`ABDShared::PluginWrapper`, `ADR-010`), el wrapper emite `CLAP_EVENT_PARAM_GESTURE_BEGIN` / `CLAP_EVENT_PARAM_GESTURE_END` (`ClapPluginInstance.cpp`), que `clap-wrapper` traduce automáticamente a `beginEdit` / `endEdit` en VST3, AUv2 y VST2.

---

## 2. La cadena en cuatro saltos (0 % JUCE)

```text
[UnitKit / control JS]     onDragStart()                        onDragEnd()
         │                                                           │
         ▼                                                           ▼
[paramGesture.js]          createGestureTracker.beginGesture(key)    endGesture(key)
         │                                                           │
         ▼                                                           ▼
[WebViewBridgeClient.js]   window.__ABD_BRIDGE__.beginGesture(key)   endGesture(key)
         │                                                           │
         ▼                                                           ▼
[ClapPluginInstance.cpp]   CLAP_EVENT_PARAM_GESTURE_BEGIN            CLAP_EVENT_PARAM_GESTURE_END
```

| Salto roto | Síntoma visible |
|---|---|
| Control no emite `onDragStart` | No hay gesto en ningún host, pero la UI y el sonido funcionan |
| Wrapper JS no cablea `createGestureTracker` | El control se mueve y el host graba escalera |
| Puente sin idempotencia | Dos arrastres solapados emiten doble `begin` o pierden el `end` |
| Cierre huérfano sin red de seguridad | El parámetro queda bloqueado en modo *Touch* al recargar o perder foco |

---

## 3. Contrato del control (JS — `UnitKit` y `Components/`)

Todos los controles arrastrables exponen `onDragStart()` y `onDragEnd()` sin argumentos:

| Componente | Cómo abre el gesto | Nota |
|---|---|---|
| `Knob`, `Slider`, `FilmstripFader`, `SilverFilmstripKnob`, `RotaryLedKnob` | `attachDrag` (`Components/drag-core.js`) | Un par por gesto de puntero |
| `XYPad` | Propio (`pointerdown`) | Mueve dos parámetros: **dos** gestos, uno por eje |
| `TrajectoryStick2D` | Propio | Un par por arrastre; el consumidor decide si abre uno o dos |
| `EnvelopePad`, `MultiStageShaperPad` | Al agarrar un asa | El asa manda sobre uno o varios parámetros |
| `Wheel` | Propio | Un par por arrastre, no por muesca (§3.1) |

Reglas garantizadas por `UnitKit`:
1. **Un `onDragStart` por gesto de puntero**, nunca uno por `pointermove`.
2. **`onDragEnd` en `pointerup` y `pointercancel`:** un arrastre que termina fuera de la ventana cierra el gesto.
3. **Lo programático no abre gesto:** `setValue()` ni `onStateRestored` / `onParamChanged` del host disparan `onDragStart`/`onDragEnd`.

### 3.1 Rueda de ratón y flechas
`attachDrag` modifica el valor con `wheel` y flechas sin abrir gesto continuo. Cada instrumento elige entre **(a) muesca = gesto completo** (`begin` -> cambio -> `end` en el mismo tick) o **(b) cambio sin gesto**, pero nunca abrir sin cerrar.

---

## 4. Contrato del puente (`Components/paramGesture.js` + `WebViewBridgeClient.js`)

`createWebViewBridgeClient` (`Utils/WebViewBridgeClient.js`) envuelve automáticamente los gestos mediante `createGestureTracker` (`Components/paramGesture.js`):

```javascript
import { createWebViewBridgeClient } from '@abdsynths/shared/utils/WebViewBridgeClient.js';

const bridge = createWebViewBridgeClient({ guardOrphanGestures: true });

// Para controles individuales o grupos de parámetros:
const knobBindings = {
  onDragStart: () => bridge.beginGesture('filterCutoff'),
  onDragEnd: () => bridge.endGesture('filterCutoff'),
  onChange: (val) => bridge.setParameter('filterCutoff', val),
};
```

Reglas de `createGestureTracker`:
1. **Idempotencia:** mantiene un `Set` de claves abiertas; un `beginGesture` repetido o un `endGesture` sobre una clave cerrada no se reenvían.
2. **Red de seguridad (`attachSafetyNet: true`):** ante `pointerup`/`pointercancel` en captura global, `blur`, `visibilitychange`, `pagehide` o `beforeunload`, ejecuta `endAllGestures()` para cerrar cualquier gesto huérfano.
3. **Un par por gesto:** los valores intermedios viajan por `setParameter(key, value)` mientras el gesto permanece abierto.

---

## 5. Contrato del procesador nativo (`ClapPluginInstance.cpp`)

En `ABDShared::PluginWrapper`:
- `ChocWebViewHost` expone `window.__ABD_BRIDGE__.beginGesture(key)` y `endGesture(key)` (además de aceptar `PARAM_GESTURE_BEGIN`/`PARAM_GESTURE_END` vía `post()`).
- `ClapPluginInstance.cpp` traduce cada apertura/cierre de gesto por parámetro a `CLAP_EVENT_PARAM_GESTURE_BEGIN` / `CLAP_EVENT_PARAM_GESTURE_END` en la cola de eventos hacia el host DAW.
- **Regla RT:** el hilo de audio nunca abre ni cierra gestos; los gestos nacen exclusivamente en la interacción de UI.

---

## 6. Qué NO abre gesto

| Caso | Motivo |
|---|---|
| Vistas de solo lectura (`editable: false`, curvas ADSR de display) | No hay edición del usuario que agrupar |
| Eco del host (`onParamChanged`, `onStateRestored`) | Abriría un gesto que el host no inició y ensuciaría su undo |
| Carga de preset / `.abdbank` / cambio de estado completo | Es una sustitución de estado, no un gesto puntual |

---

## 7. Verificación en tres niveles

1. **Control + Tracker (Vitest / jsdom):** comprobar que cada control arrastrable y `createGestureTracker` emiten exactamente un `begin` y un `end` por arrastre, y que `blur`/`pagehide`/`pointercancel` ejecutan `endAllGestures()`.
2. **Puente nativo (`PluginWrapper`):** verificar en `ChocWebViewHost` + `ClapPluginInstance` que `beginGesture`/`endGesture` generan `CLAP_EVENT_PARAM_GESTURE_BEGIN`/`END` emparejados.
3. **Host real (DAW):** en modo *Write* y *Touch*, un arrastre continuo debe producir exactamente una rampa entre dos puntos y volver al valor original en *Touch* al soltar.

> **Nota de mantenimiento legacy (JUCE / `APVTS`):** En plugins heredados aún no migrados a `PluginWrapper`, el procesador debe mantener un vector `openGestureFlags_` dimensionado en el constructor (`kNumTotalParameters`) para emparejar `RangedAudioParameter::beginChangeGesture()` / `endChangeGesture()` sin asertos en Debug.

---

## Documentos Relacionados

- [Protocolo WebView Bridge](WEBVIEW_BRIDGE_PROTOCOL.md)
- [Diccionario de Datos Común CDD v2.0](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md)
- [Checklist Maestro de Cumplimiento](../architecture/SUITE_COMPLIANCE_CHECKLIST.md)
