# Guía del LCD Universal — `DisplayStateBus`, `mountUniversalLcd` y Máquina de Menú

> **Tipo:** Estándar · **Alcance:** Pantallas LCD/OLED/7-segmentos, arbitraje de estado (`DisplayStateBus` `P0..P4`) y `mountUniversalLcd` en toda la suite `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-21`)

Un solo mecanismo para toda la suite: todos los instrumentos comparten el bus de arbitraje y la mecánica de pantalla; cada sintetizador aporta únicamente sus datos (árbol de menú, líneas de reposo, formato de valores) y sus callbacks de edición.

---

## 1. Estándar Universal de Entrada de Datos (`DisplayStateBus` y `mountUniversalLcd`)

Todo display nuevo o migrado consume **`createDisplayStateBus()`** (`Components/LcdDisplay/displayStateBus.js`) acoplado a **`mountUniversalLcd()`** (`Components/LcdDisplay/universalLcd.js`).

### 1.1 Los 7 estados y jerarquía de arbitraje `P0..P4`

| Nivel | Prioridad | Tipo(s) `state.kind` | Método(s) de entrada en `bus` | Regla de permanencia / arbitraje |
|---|---|---|---|---|
| **P4** | Máxima (bloqueante) | `midi_learn`, `sysex` (`sticky: true`), `chord` (`learning: true`), `menu` | `setMidiLearn()`, `showSysEx(..., { sticky: true })`, `showChord(..., { learning: true })`, `syncMenuState()` | Permanece fijado (`sticky`) hasta desactivarse explícitamente (`false` / salida de menú). |
| **P3** | Aviso confirmado | `clipboard` / `notice` | `flashNotice(action, detail, opts)`, `showClipboard(...)` | Bloquea **P1** y **P2** mientras dura `timeoutMs`; devuelve al reposo al expirar. |
| **P2** | Performance / evento | `note`, `chord` (no learning), `sysex` (transitorio) | `showNote()`, `showChord()`, `showSysEx()` | Se descarta si hay bloqueo **P3** o `enablePerformance === false`; auto-revierte a `P0`. |
| **P1** | Edición de control | `param` | `showParam(section, label, valueText, opts)` | Se descarta si existe bloqueo **P3** o si llega marcado como eco (`origin: 'engine_echo'` o `echo: true`). |
| **P0** | Reposo | `idle` | `setIdle(title, meta)`, `setIdleLines(lines)` | Base permanente: nombre de patch, banco, badge de modo y flag `dirty`. |

**Regla anti-eco obligatoria:** Cuando el puente C++/WASM reenvía valores de sincronización o carga de preset (`sync()` / `stateUpdate`), los consumidores deben omitir `showParam` o pasar `{ origin: 'engine_echo' }`. `DisplayStateBus` descarta silenciosamente cualquier `engine_echo` para que jamás pise un aviso `P3` ni simule una edición manual en reposo.

### 1.2 Las 4 variantes de `mountUniversalLcd`

`formatDisplayLines(state)` transforma cualquier estado en formatos canónicos (`top`, `mid`, `bot`, `line1`, `line2`, `compact`, `seg`) sin HTML inline. `mountUniversalLcd(container, options)` selecciona el renderizado:

| Variante (`variant`) | Renderizado DOM | Uso recomendado |
|---|---|---|
| `'strip'` (defecto) | 1 o 2 líneas compactas `.abd-kit-lcd` (`lines: 1 \| 2`, o `inPlace: true`). | Tira superior compacta en motores `UnitEngineShell`. |
| `'character'` | Pantalla matricial (`createLcdScreen` o `createLcdPanel` si se aporta `menu`). | Sintetizadores hardware con LCD de 2×16 / 2×20 y D-pad. |
| `'oled'` | Consola estructurada en 3 bandas (`span.lcd-label` + `strong` + `span.lcd-val`). | Plugins standalone de alta densidad con panel de estado OLED. |
| `'seven-segment'` | Envoltorio sobre `SevenSegmentDisplay` (`digits`, `idleCode` / `getIdleCode`). | Pantallas numéricas de programa/banco (2–4 dígitos). |

```js
import { createDisplayStateBus, mountUniversalLcd } from '@abdsynths/shared/components';
import '@abdsynths/shared/styles/components/lcd.css';

const bus = createDisplayStateBus({
  idleTitle: 'Init Patch',
  timeoutMs: 1800,
  onHostForward: (snap) => bridge.forwardDisplay?.(snap),
});

const lcd = mountUniversalLcd(hostEl, { variant: 'oled', bus });
bus.showParam('VCF', 'Cutoff', '4200 Hz', { origin: 'user' });
bus.flashNotice('PATCH SAVED', 'Bank A-01', { timeoutMs: 2000 });
bus.showParam('VCF', 'Cutoff', '4200 Hz', { origin: 'engine_echo' }); // ignorado
```

---

## 2. Piezas JS (`Components/LcdDisplay/`) y Tipografía

Los módulos canónicos viven en `Components/LcdDisplay/`:
- `LcdMachine.js`: máquina de estados pura (Idle / Navigation / Edit), árbol inyectado (`type: 'parameter' | 'cc' | 'action'`), `setMenu()` y `formatValue()`.
- `LcdScreen.js`: pantalla DOM de N líneas con autoscroll ping-pong, `preview()` con timeout y `message()` con cola de prioridad.
- `LcdPanel.js`: composición de pantalla + máquina + D-pad (`MENU` / `OK` / flechas con hold-repeat 400 ms / 120 ms).
- `SevenSegmentDisplay.js`: display numérico de 7 segmentos (`tabular-nums`, fuente `SevenSegment.ttf` declarada en `Assets/styles/components/widgets.css`).
- `displayStateBus.js` y `universalLcd.js`: bus `P0..P4` y factoría `mountUniversalLcd`.

**Política tipográfica cerrada:**
1. El LCD pinta **texto real** (nunca bitmaps por carácter) usando `--font-lcd` monoespaciada.
2. **`font-variant-numeric: tabular-nums` obligatorio** en `.lcd-container` y `.abd-seven-seg` para evitar baile horizontal de cifras.
3. Si se usa `seven-segment`, cargar `widgets.css` (o `@abdsynths/shared/styles/core`) para resolver `@font-face` de `SevenSegment`.

---

## 3. Contraparte C++20 (`Code/SynthCore/`)

Sin dependencias JUCE (`ADR-010`), el formateo de texto y menús LCD en C++20 puro reside en:
- `ABDShared/Code/SynthCore/LcdMenuFormatter.h` — formateo de ítems, rutas y valores de menú en el motor/host.
- `ABDShared/Code/SynthCore/LcdTextFormatter.h` — formateo determinista de líneas LCD, truncado y alineación tabular para envío hacia el frontend `CHOC` o telemetría.

---

## 4. Tematización

La pantalla es **autoiluminada** y conserva contraste fijo independiente del tema claro/oscuro (`--color-lcd-bg`, `--color-lcd-text`, `--color-lcd-border`). Un tema de sintetizador puede redefinir el color del fósforo (ámbar, azul, verde) en su hoja `themes/*.css`, mientras los botones físicos del D-pad siguen los tokens estándar de superficie.

---

## 5. Mensajes del LCD Centralizados (SSOT de Textos)

Todo texto compartido entre menú, LCD, drawer o bridge se compone **una vez** en un builder puro (`build<Evento>Notice({ ... })` -> `{ line1, line2 }`) sin DOM ni estado global, con clampeo de entradas:
- **Contratos locales del synth:** `WebUI/src/contracts/lcdNotices.js` (catálogos y modos propios del modelo).
- **Contratos compartidos (`ABDShared/Components/lcdNotices.js`):** cuando un segundo sintetizador necesita el mismo aviso (caso aplicado: `buildWriteCompletedNotice`), el builder puro se promueve a `Components/lcdNotices.js`, se exporta en `Components/index.js` (`@abdsynths/shared/components`), cada synth borra su copia local manteniendo su guarda estructural de literales, y la prueba unitaria vive en `ABDShared/tests/lcdNotices.test.js`. Los catálogos con nombre propio de un motor nunca se promueven.
- **Prioridad en standalone:** acción explícita del usuario (`P3`) > eco del motor (`engine_echo`); verificar siempre los avisos en standalone nativo.

---

## Documentos Relacionados

- [Estándar Dual-Host y Synth Suite Kit](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md)
- [Guía de UnitKit y Shells](UNIT_UI_KIT_AND_SHELL_GUIDE.md)
- [Interfaces Visuales UnitKit v3](../factory/05_INTERFACES_VISUALES_UNITKIT_V3.md)
