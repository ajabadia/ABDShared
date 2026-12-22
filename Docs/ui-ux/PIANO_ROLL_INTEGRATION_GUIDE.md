# `PianoRollModal` — Guía de Integración

> **Tipo:** Guía de componente · **Alcance:** Editor musical modeless Piano Roll / Drum Grid (`ABDShared/Components/PianoRoll/`, `@abdsynths/shared/components`) · **Estado:** ✅ Vigente (`2026-12-21`)
>
> **Motor C++:** `ABDShared/Code/SynthCore/PatternSequencerEngine.h` · **Contrato:** `ABDShared/Contracts/abd_pattern.schema.json` · **Estilos:** `ABDShared/Assets/styles/components/piano-roll.css` · **Ventana:** [`WebFrame v2`](WEB_FRONTEND_FRAMEWORK.md) (`createModalDialog`, `mode: 'modeless'`).

---

## 1. Visión y Propósito Arquitectónico

`PianoRollModal` es la utilidad modeless universal de edición musical profunda en cuadrícula para la suite de sintetizadores y grooveboxes de ABDSynths. Complementa a la botonera macro de 16 pasos físicos (`StepButtonStrip`) proporcionando edición micro a nivel de ticks musicales (resolución PPQ 96 / 480).

### Principios Fundamentales:
1. **Doble Modo Visual Unificado:**
   - **Chromatic (Teclado Melódico):** Visualización vertical de teclas de piano (`C1..C6` con teclas negras sombreadas y etiquetas de notas).
   - **Drum Grid (Matriz de Batería):** Visualización asignada por nombres de pads e instrumentos (`Kick 1`, `Snare 1`, `Closed HH`, `Open HH`, etc.).
2. **Cuantización y Rejilla con Modo Libre:**
   - Opciones: `OFF (Libre / Sin cuantizar)` (colocación exacta tick por tick según el puntero), `1/4`, `1/8`, `1/16`, `1/32`, `1/16 T` (tresillos).
   - Botón `QUANTIZE`: Fuerza la cuantización al vuelo de todas las notas existentes.
3. **Control de Shuffle / Swing Dinámico:**
   - Presets directos de swing musical: `50% Straight`, `54% Light`, `58% MPC Swing`, `62% Heavy`, `66% Triplet/Shuffle`, `75% Hard Shuffle`.
4. **Carril Inferior de Velocidad y Acento Roland (`VEL > 100`):**
   - Línea horizontal discontinua roja/naranja en **valor 100** etiquetada como `ACCENT THRESHOLD (VEL > 100)`.
   - Las notas con velocidad superior a 100 se renderizan en color de advertencia con la insignia `[ACC]`.
5. **Grabación y Reproducción de Movimiento (*Motion Recording & Playback*):**
   - Carriles de automatización para *Cutoff*, *Resonance*, *Pan*, *Send A*, *Send B*, etc.
   - En reproducción, despacha actualizaciones reactivas (`onMotionPlayback`) que animan visualmente los mandos y perillas del sintetizador en tiempo real.

---

## 2. Estructura de Ficheros del Componente

Todos los ficheros respetan el límite de tamaño de [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md) §1 (`< 200` líneas):

- `pianoRollContract.js`: Constantes, divisiones de rejilla, presets de swing, nombres MIDI y funciones auxiliares.
- `pianoRollCanvas.js`: Renderizado del canvas de notas, zoom horizontal/vertical, herramientas (lápiz/borrador/selección), líneas de compás y cabezal de lectura (*playhead*).
- `pianoRollVelocityLane.js`: Renderizado del carril inferior, línea de umbral de acento, edición de velocidad y grabación/reproducción de curvas de automatización.
- `pianoRollViews.js`: Generación de la plantilla HTML y controles de cabecera / barra de herramientas (transporte, grabación, zoom, herramientas e importación/exportación MIDI).
- `pianoRollMidiImport.js`: Importación y exportación de ficheros `.mid` estándar hacia/desde el patrón del editor.
- `pianoRollResize.js`: Gestión de redimensionado fluido del lienzo y sincronización de dimensiones del canvas.
- `pianoRollWaveHelper.js`: Cálculo y normalización de picos de forma de onda (`wavePeaks`) para mostrar audio de fondo en filas de batería o pista.
- `pianoRollModal.js`: Controlador `modeless` sobre [`WebFrame v2`](WEB_FRONTEND_FRAMEWORK.md) (`createModalDialog`, `mode: 'modeless'`), gestión de estado y sincronización de datos (`pianoRollWave.test.js` cubre los tests de waveform).

---

## 3. API y Contrato de Uso

```javascript
import { PianoRollModal } from '@abdsynths/shared/components';

const modal = new PianoRollModal({
  mode: 'chromatic', // 'chromatic' | 'drum'
  bars: 1, // 1, 2, 4, 8 compases
  ppq: 96,
  swing: 0.50,
  locale: 'es',
  initialNotes: [],
  bridge: {
    togglePlay: () => { /* Control de transporte */ },
    stop: () => { /* Detener reproducción */ },
    setBars: (bars) => { /* Actualizar longitud de compases */ },
    setSwing: (swing) => { /* Ajustar swing en DSP */ },
    recordMotion: (paramId, tick, value) => { /* Grabar automatización */ },
  },
  onPatternChange: (pattern) => { /* Notificar cambios en el patrón */ },
  onMotionPlayback: (paramId, value) => { /* Reflejar movimiento en los mandos de la UI */ },
  onClose: () => { /* Limpieza al cerrar */ },
});

// Apertura, waveform overlay y ciclo de vida
modal.open();
modal.setPlayhead(tick);
modal.setWavePeaks(wavePeaks); // Muestra/oculta toggle de forma de onda de fondo
modal.setLocale('en');
modal.close();
modal.destroy();
```
