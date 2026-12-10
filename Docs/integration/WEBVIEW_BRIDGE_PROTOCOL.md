# NEURONiK Bridge Protocol — contrato versionado

> **⚠️ Aviso de arquitectura (`2026-12-08`, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)):** El transporte nativo basado en `JUCE 8/9` (`juce::WebBrowserComponent` / `WebView2Bridge`) está **deprecado**. El transporte oficial en builds `dry/` sin JUCE es [`Code/PluginWrapper/ChocWebViewHost.cpp`](../../Code/PluginWrapper/ChocWebViewHost.cpp), que expone la API nativa `window.__ABD_BRIDGE__` y mantiene un shim compatible `window.__JUCE__.backend` (`addEventListener` con token, `removeEventListener`, `__juce__invoke`, despacho `__abdEvents`) para que este contrato siga funcionando sin cambios en WebUIs heredadas.

## Qué es

El protocolo del puente de parámetros entre el host JUCE y la WebUI (WebView2) es un
**contrato versionado**, igual que el contrato de descriptores de parámetros
(`WebUI/generated/`). Esto significa:

- el fichero **`WebUI/contracts/bridge-protocol.json` está versionado en git a propósito**;
- dos tests anti-drift lo comparan contra lo que cada lado compila/ejecuta realmente;
- cambiar el protocolo sin actualizar el contrato, o al revés, **rompe la suite**;
- cada divergencia es un diff revisable, no un fallo silencioso en runtime.

```text
WebUI/contracts/bridge-protocol.json        EL contrato (fuente versionada)
Source/WebUI/ParameterBridge.h              literales del lado nativo (BridgeProtocolVersion, EventIds, Actions, Gestures)
Source/WebPilotHost.cpp                     transporte nativo de la bancada WebView2
Source/WebUI/NeuronikWebView.h              transporte nativo del editor del plugin
WebUI/src/bridge/bridgeCore.js              literales del lado JS
DOCS/BRIDGE_PROTOCOL.md                     este documento

NEURONiK_BridgeProtocolContractTest         C++: JSON vs constantes compiladas
NEURONiK_BridgeProtocolJs (node)            JS: JSON vs bridgeCore.js + formas de mensaje reales
NEURONiK_WebViewBridgeDirection             guard de dirección del canal (ABDShared)
```

Este documento vivía en `WebPilot/BRIDGE_PROTOCOL.md` y se mudó a `DOCS/` con el contrato en el
commit de retirada del piloto (ticket 8.4, 2026-09-19): describe un componente **vivo**, y su
dueño pasó a ser la WebUI.

## Canal y direcciones (JUCE 8/9)

Hay dos canales con direcciones opuestas. Confundirlos es el fallo silencioso que ya
costó una depuración larga en ABDMS2000 (el guard `NEURONiK_WebViewBridgeDirection`
existe para impedirlo):

```text
nativo -> JS   emitEventIfBrowserIsVisible("event", obj)
               Es el ÚNICO que dispara los addEventListener de la página.

JS -> nativo   window.__JUCE__.backend.emitEvent("nativeEvent", obj)
               Lo recoge el host con Options::withEventListener.

pageLoaded     window.__JUCE__.backend.emitEvent("pageLoaded", obj)
               Event id dedicado: el host cierra gestos abiertos y responde con un snapshot.
```

`evaluateJavascript("window.__JUCE__.backend.emitEvent(...)")` desde C++ NO funciona:
usa el canal JS->nativo, el mensaje se descarta en silencio y no hay error ni log.

## Formato del cable

Ambas direcciones transportan objetos JSON. `value` es SIEMPRE el valor normalizado
0..1 (la escala de `AudioProcessorParameter::getValue()`); `real` y `text` son
informativos y solo viajan nativo -> JS.

### nativo -> JS (event id `event`)

```jsonc
// Snapshot completo (carga de página, requestState, resincronización)
{ "action": "syncAllParams", "version": 3, "parameterCount": 70,
  "parameters": [ { "id": "masterLevel", "value": 0.8, "real": 0.8, "text": "0.80" } ] }

// Delta: un parámetro movido en el lado nativo (sondeo diferido por valor)
{ "action": "parameterChanged", "id": "filterCutoff", "value": 0.5, "real": 2400.0, "text": "2400 Hz" }
```

### JS -> nativo (event id `nativeEvent`)

```jsonc
// Cambio del usuario, con fase de gesto. gesture ausente significa "change".
{ "action": "parameterChanged", "id": "masterLevel", "value": 0.42, "gesture": "begin" }

// Petición de estado completo
{ "action": "requestState" }
```

### pageLoaded (event id `pageLoaded`)

```jsonc
{ "action": "pageLoaded" }   // el payload es ilustrativo: solo importa el event id
```

## Comportamiento fijado por el contrato

- **Sin eco**: lo que la página envía se marca como conocido; el sondeo nativo no se lo
  devuelve a la página que acaba de enviarlo.
- **Salida por sondeo**: `publishPendingChanges()` difiere por valor (timer de 30 ms);
  un parámetro puesto al valor que ya tenía no genera tráfico. Nunca se empuja desde
  listeners de parámetros: es la protección deliberada contra el modo de fallo
  "listener duplicado / evento perdido" del ROADMAP.
- **Gestos siempre cerrados**: `begin` abre como mucho un gesto por parámetro; `end`
  lo cierra; si la página se recarga en mitad de un arrastre, el host cierra lo que
  quedara abierto (`closeOpenGestures`). Un `end` sin `begin` se tolera y escribe el valor.
- **Entrada tolerante**: mensajes malformados, acciones desconocidas e ids fuera del
  layout se cuentan en `Stats`, nunca lanzan. Los ids desconocidos se cuentan aparte.
- **Clamping**: los valores JS fuera de 0..1 se acotan antes de entrar al APVTS.
- **Modo local**: sin `window.__JUCE__.backend`, todos los envíos son no-ops y la
  página funciona con estado propio (navegador normal, `next dev` aislado).

> **🟡 Marca de revisión (2026-11-07) — tipado del contrato y acuse de recibo.**
> El contrato versionado con tests anti-drift ya resuelve lo que la crítica externa echa en falta (mensajes planos sin
> contrato): hay JSON versionado, literales a ambos lados y dos tests que fallan si divergen. Lo que **sí** falta:
> (1) **tipos TypeScript derivados del contrato** — hoy los literales viven tres veces (JSON, `ParameterBridge.h`,
> `bridgeCore.js`) y una unión discriminada escrita a mano sería una cuarta copia; lo correcto es **generar**
> `bridge-protocol.d.ts` desde el JSON y que el test anti-drift lo cubra; (2) **acuse explícito en mutaciones**
> (un `parameterApplied { id, value }` nativo→JS), porque hoy el eco se resuelve marcando el valor como conocido y
> un `setValueNotifyingHost` rechazado por el host no se distingue de uno aceptado.
> **Lo que no se adopta:** un *handshake* de petición/respuesta por mensaje. A 60 Hz de arrastre añade latencia sin
> arreglar nada: el orden ya lo garantiza el canal y el problema real es la pérdida, que se cubre con el snapshot
> de `requestState` y el `pageLoaded` que cierra gestos.
> **La telemetría no va por aquí:** el osciloscopio tiene su propio canal SPSC (`SCOPE_INTEGRATION_GUIDE.md`);
> meter muestras de audio en este bus sería el antipatrón que la crítica describe, y no ocurre.
> **Prioridad:** media. Ver `ADR-003-2026-integration-puente-telemetria.md` §2.1.

## Política de versiones

`version` (en el JSON) y `BridgeProtocolVersion::current` (en `ParameterBridge.h`)
deben coincidir; el test C++ lo comprueba.

| Cambio                                    | ¿Bump? | Qué hay que hacer                                   |
|-------------------------------------------|--------|-----------------------------------------------------|
| Añadir un campo OPCIONAL a un mensaje      | No     | Actualizar el JSON y este documento                  |
| Añadir una acción nueva                    | Sí*    | JSON + constantes C++ + bridge.js + tests + doc      |
| Renombrar un literal (id de evento, action)| Sí     | Igual que arriba; valorar tolerancia al anterior     |
| Cambiar la escala de `value`               | Sí     | **Ruptura total**: ambos lados en el mismo commit    |
| Cambiar solo la documentación              | No     | Commit normal                                        |

\* Un bump con código que sigue aceptando el formato anterior es compatible hacia atrás:
el receptor viejo ignora (y cuenta) las acciones que no conoce, que es justo el
comportamiento tolerante fijado arriba.

## Cómo regenerar / verificar

El contrato NO se genera: se edita a mano y los tests comprueban que ambos lados lo
respetan. Verificación:

```bash
cd ABDNeural
ctest --test-dir build-reference -C Release -R "BridgeProtocol|WebViewBridgeDirection" --output-on-failure
node Tests/bridgeProtocolContractTest.mjs          # también corre dentro de ctest
node Tests/webviewBridgeDirectionTest.mjs          # guard de dirección
```

Si falla el test C++: o el JSON no refleja lo que compila `ParameterBridge.h`, o el
fichero no existe (se restaurar desde git, nunca se genera).
