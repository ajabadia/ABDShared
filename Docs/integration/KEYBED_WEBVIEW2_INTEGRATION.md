# Integración del Teclado Compartido (`@abdsynths/midi-keyb`)

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`@abdsynths/midi-keyb`, `PluginEngineBase`, `ChocWebViewHost`, WebView2, WASM) · **Estado:** ✅ Vigente (`2026-12-21`)

El teclado virtual de la suite reside en `ABDShared/Code/MidiKeyboard` (`@abdsynths/midi-keyb`), consumido por todos los sintetizadores (`ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDRD50`, `ABDRMT32`, `ABDRD110`, `ABDMCX0X`, `ABDMCS48SE`, etc.).

---

## 1. Instalación y Resolución (`workspace:*`)

En el monorepo `pnpm` de `ABDSynths`, el paquete se declara como dependencia de workspace:

```json
{
  "dependencies": {
    "@abdsynths/midi-keyb": "workspace:*"
  }
}
```

Importación estándar:

```javascript
import { createKeyboard, mountKeyboardMasterStrip } from '@abdsynths/midi-keyb';
import '@abdsynths/midi-keyb/keyboard.css';
```

> **Nota para repositorios satélite fuera del workspace `pnpm`:** si un repo externo no usa `pnpm` workspace, puede resolver `@abdsynths/midi-keyb`, `@abdsynths/midi-keyb/keyboard.css`, `@abdsynths/shared/components/wheel.js` y `@abdsynths/shared/styles/*` mediante alias de Vite apuntando al checkout hermano `../ABDShared` (o `ABD_SHARED_DIR`).

---

## 2. Montaje en UI y Tira Maestra (`mountKeyboardMasterStrip`)

- **HTML:** `<div id="piano-keyboard"></div>` dentro del pie de página con `flex-shrink: 0` y altura fija (p. ej. `height: 155px`), evitando que los contenedores flex en WebView colapsen las teclas.
- **Montaje estándar:** `createKeyboard({ containerId, numOctaves, startNote, onNoteOn, onNoteOff, onPanic, ... })`.
- **Tira maestra unificada:** `mountKeyboardMasterStrip(...)` añade controles transversales de octava, transposición, *Sustain*, *All Notes Off* (`panic`) y ruedas Pitch/Mod cuando el instrumento las habilita.

### Notas asignadas (`setPlayableNotes`)

Para kits de batería, mapas PCM parciales o zonas de notas limitadas, el host indica qué notas MIDI tienen sonido:

- `keyboard.setPlayableNotes(notes)`: recibe un iterable de números MIDI (`0..127`). Las teclas fuera del conjunto reciben `.kbd-key-disabled` + `aria-disabled="true"` y quedan bloqueadas en puntero, QWERTY y `latchNote`.
- Las teclas asignadas reciben `.kbd-key-assigned` (indicador `--kbd-assigned-color`).
- `setPlayableNotes(null)` / `clearPlayableNotes()` restaura el modo cromático completo.

---

## 3. Autoridad MIDI en C++ (`PluginEngineBase` + `SpscQueue`)

La autoridad musical reside siempre en C++ (`ABDShared::PluginWrapper`), nunca en JavaScript:

1. La WebUI envía `pianoNoteOn(note, vel)` / `pianoNoteOff(note)` / `panic()` a través de `window.__ABD_BRIDGE__` (ver [`WEBVIEW_BRIDGE_PROTOCOL.md`](WEBVIEW_BRIDGE_PROTOCOL.md)).
2. `PluginEngineBase` (`Code/PluginWrapper/PluginEngineBase.h`) encola los eventos en `SpscQueue<abd::synth::MidiEvent, 256>` (`stagedMidiQueue_`) de forma lock-free / RT-safe.
3. El hilo de audio drena `drainStagedMidi(...)` al inicio de cada bloque de proceso junto con el MIDI proveniente del DAW o hardware.
4. En pérdida de foco o cancelación (`pointercancel`, `blur`, `visibilitychange`), el keybed emite `noteOff` de las notas activas y `onPanic` dispara `allNotesOff` para evitar notas colgadas.
