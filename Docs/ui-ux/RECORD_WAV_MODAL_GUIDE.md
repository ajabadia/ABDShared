# `RecordWavModal` y `createLiveRecordingSession` — Grabación WAV en vivo

> **Tipo:** Guía de componente · **Alcance:** Grabación WAV en vivo (`RecordWavModal` y `createLiveRecordingSession`) en modo Web/WASM · **Estado:** ✅ Vigente (`2026-12-21`)
>
> Montado sobre [`WebFrame v2`](WEB_FRONTEND_FRAMEWORK.md) (`createModalDialog`, `mode: 'modal'`, arrastrable).

## 1. Piezas incluidas

- **`@abdsynths/shared/utils` (`Utils/LiveRecorder.js`, `Utils/LiveRecordingSession.js`)**:
  - `createLiveRecorder({ sampleRate, bitDepth, channels, maxSeconds })`: buffer en memoria para `16-bit PCM` / `32-bit float`, **mono (`1`) o estéreo (`2`)**, con codificación RIFF/WAVE vía `WavCodec.js`.
  - `createLiveRecordingSession({ getAudioSource, onBeforeStart, onStateChange, onComplete, onError, defaultPrefix, maxSeconds })`: captura la salida de cualquier nodo WebAudio (`{ ctx, node }`) y descarga el `.wav` al detener.
- **`@abdsynths/shared/components` (`Components/RecordWavModal.js`)**:
  - `openRecordWavModal({ defaultName, defaultBitDepth, defaultChannels, defaultMaxSeconds, locale, labels, onStart })`: diálogo modal movible (`createModalDialog`) para elegir **nombre**, **formato** (`16-bit PCM` / `32-bit float`), **canales** (`Estéreo` / `Mono`) y **duración máxima** (`10..3600 s`).
  - Los estilos viven en `Assets/styles/components/modal-dialog.css` (`.abd-record-wav-*` y `.abd-kit-btn`), usando únicamente tokens `--color-*` y `--font-mono`.

## 2. Regla por modo de host (WASM vs CLAP/VST)

1. **Modo Plugin / Nativo (`CLAP` / `VST3`)**: deshabilitar el botón de grabación en la barra (el DAW anfitrión graba la salida del plugin).
2. **Modo Web / WASM**: mantener el botón deshabilitado mientras el `AudioContext` no esté activo; al activarse el audio (manual o al tocar el teclado), habilitar el botón y mostrar el contador `mm:ss` durante la captura.

## 3. Ejemplo mínimo de integración

```js
import { createLiveRecordingSession } from '@abdsynths/shared/utils';
import { openRecordWavModal } from '@abdsynths/shared/components';

const session = createLiveRecordingSession({
  getAudioSource: () => ({ ctx: audio.ctx, node: audio.node }),
  onStateChange: ({ recording, recordingSeconds }) => navbar.updateState({ recording, recordingSeconds }),
  defaultPrefix: 'mi-sinte',
});

function onRecordClick() {
  if (session.isRecording()) return session.stop();
  return openRecordWavModal({
    defaultName: 'mi-sinte-take',
    locale: 'es',
    onStart: (opts) => session.start(opts),
  });
}
```
