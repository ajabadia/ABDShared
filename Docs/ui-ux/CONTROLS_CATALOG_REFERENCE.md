# Catálogo de Referencia: Familia de Controles Base (`ABDShared/Components/Controls` y `LcdDisplay`)

> **Tipo:** Referencia · **Alcance:** Contratos individuales de la familia de controles UI (`Components/Controls/*`, `LcdDisplay`, `UnitKit v2` como API principal de consumo) · **Estado:** ✅ Vigente (`2026-12-21`)

Controles web reutilizables compartidos por toda la suite **ABDSynths**. Framework-agnostic: DOM + opciones dentro, callbacks fuera. Sin dependencias de JUCE, bridge ni React dentro de los controles.

> **API principal de consumo:** Para montar paneles completos de sintetizadores y efectos, utiliza la capa declarativa superior **`UnitKit v2`** (`mountKitSpecCell`, `createManifestEnginePanel`, `StandaloneSynthShell`) documentada en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md). Los controles de esta referencia son los bloques base que `UnitKit v2` instancia y enlaza.

---

## 1. Contrato de la familia

Todos los controles comparten la misma API base (iniciada por `Wheel`):

```js
import { Knob, Segmented, Select, Slider, Toggle, Wheel, XYPad } from '@abdsynths/shared/components';

const knob = new Knob(container, {
  label: 'Cutoff',
  value: 0.5,             // normalizado 0..1 (o boolean en Toggle)
  bipolar: false,         // true: arco desde el centro con marca de reposo
  onChange: (v) => {},    // SOLO ediciones de usuario (setValue es silencioso)
  onDragStart: () => {},  // gesto abierto (automatización / HistoryManager)
  onDragEnd: () => {},
});

const select = new Select(container, {
  label: 'Destination',
  options: ['Off', 'LFO 1', { label: 'Pitch Quantize', disabled: true, note: 'Requiere motor' }],
  value: 0,               // índice de opción (discreto)
  id: 'control-mod1Dest',
  disabled: [2],
  onChange: (index) => {},
});

const pad = new XYPad(container, {
  x: 0.5, y: 0.5,         // y=1 es ARRIBA
  width: 220, height: 220,
  corners: ['Piano', '', 'Bell', ''],
  onChange: ({ x, y }) => {},
  onDragStart: () => {},
  onDragEnd: () => {},
});
pad.setValue({ x: 0.2, y: 0.8 });
pad.destroy();
```

### Reglas invariantes de la familia

1. **Valor normalizado `0..1`** (o `boolean` en `Toggle`, o **índice de opción** en `Select`/`Segmented`). El mapeo a unidades reales corresponde al llamador / contrato de parámetros.
2. **Interacción centralizada por `DragCore.js` / `drag-core.js`**: drag vertical/horizontal, rueda y flechas de teclado. Excepción: `Select` usa `<select>` nativo y flechas (sin drag accidental).
3. **Theming exclusivo por tokens CSS** (`Assets/styles/tokens/` y `themes/*.css`), sin literales `#hex`/`rgb` en componentes.
4. **Sin WebGL**: brillo y profundidad resueltos mediante CSS y SVG.
5. **`destroy()` limpia todo**: sin listeners ni nodos DOM huérfanos.
6. **Accesibilidad**: rol semántico (`slider`, `radiogroup`, `spinbutton`, `[aria-pressed]`, `role="status"`), `aria-label`, `aria-valuemin/max/now` y `aria-valuetext`.

---

## 2. Estructura de archivos (`Components/Controls/` y estilos)

```text
Components/Controls/
  index.js                    barrel público de controles
  DragCore.js / drag-core.js  núcleo DRY de arrastre y clamping
  optionIndex.js              índice compartido, flechas y notas de veto
  indexControl.js             base común para controles discretos (Select/Segmented)
  TransitionNotices.js        avisos de transición discreta
  ContinuousNotices.js        avisos en gestos continuos (onChange / onSettled)
  Knob.js / knobView.js       knob rotatorio (skins vector, ms2000, junio)
  rotaryLedKnobView.js        vista de knob con anillo de LEDs
  SilverFilmstripKnob.js      knob filmstrip metálico
  Slider.js / sliderView.js   fader horizontal/vertical
  FilmstripFader.js           fader con tira de imagen
  Toggle.js / Switch.js       botón LED y conmutador de palanca/rocker
  Segmented.js / segmentedView.js  selector segmentado (radiogroup)
  Select.js / selectView.js   desplegable nativo con opciones deshabilitables
  NumberBox.js                caja numérica spinbutton (+/-)
  Wheel.js / wheelEvents.js   rueda pitch/mod filmstrip
  XYPad.js / xyPadView.js     pad 2D absoluto (x, y)
  msegCurve.js / msegEditor.js     envolvente/curva multipunto (MSEG)
  stepMatrix.js               matriz de pasos (StepMatrix)
  stepButtonStrip.js          tira de botones de paso (StepButtonStrip)
  MpcPadMatrix.js             matriz de pads MPC (con wave/perform helpers)
  compactStereoVu.js          vúmetro estéreo compacto (toolbar/navbar)
  analogStereoVuMeter.js      vúmetro estéreo analógico de aguja
  compactTransportBar.js      barra de transporte compacta (Play/Stop/BPM/Tap)
  PeakLED.js                  indicador LED de pico/clip
  EffectLEDButton.js          botón LED de efecto
  MidiActivityLed.js          LED de actividad MIDI IN/OUT
  ModulationRings.js          anillos de profundidad de modulación
  HoldRepeat.js               utilidad de auto-repetición al mantener pulsado
  Bitmask.js                  selector bitmask multi-flag
  TapeEchoVisual.js / tapeEchoSvg.js  visualizador de cinta/eco
  metronomeClicker.js         metrónomo visual/sonoro
  Controls.test.js            suite Vitest de contrato y accesibilidad

Assets/styles/components/
  widgets.css                 estilos base de knob, slider, toggle, select
  controls.css                clases legacy de controles (.abd-select, etc.)
  skins-junio.css             estilos de la skin 'junio'
  fx.css                      estilos de módulos de efecto y racks
  envelope.css                estilos de envolventes y curvas
  unit-kit.css                capa @layer abd.kit.* de UnitKit v2
```

---

## 3. Catálogo Completo de Controles (42 controles y utilidades)

### 3.1 Controles base originales (27 piezas)

| Control / Módulo | Rol / Función | Notas de contrato |
|---|---|---|
| `Knob` | Dial rotatorio 270° (`vector`, `ms2000`, `junio`) | Soporta `bipolar: true` (arco desde centro + marca cero) |
| `Slider` | Fader lineal horizontal o vertical | `aria-orientation="vertical"` cuando es vertical |
| `Toggle` | Botón LED latched o momentary | Estado en `[aria-pressed]` |
| `Segmented` | Selector plano en fila (`2..4` opciones) | `radiogroup` con roving tabindex y veto |
| `Select` | Desplegable nativo `<select>` por índice | Soporta `disabled` dinámico e `isDivergent()` |
| `NumberBox` | Caja numérica `spinbutton` con `+/-` | Formato de unidad e incremento por paso |
| `Wheel` | Rueda filmstrip de Pitch/Mod | Retorno al centro opcional (Pitch) |
| `XYPad` | Pad 2D absoluto (`y=1` arriba) | `corners` opcionales; `setValue({ x, y })` silencioso |
| `FilmstripFader` | Fader basado en sprite strip | Para réplicas hardware fotográficas |
| `SilverFilmstripKnob` | Knob filmstrip metálico | Para réplicas hardware clásicas |
| `PeakLED` | LED indicador de saturación/pico | Umbral configurable (`-0.5 dBFS` estándar) |
| `EffectLEDButton` | Botón LED de estado de efecto | Usado en racks FX |
| `TapeEchoVisual` | Visualizador animado de cabezales y cinta | Usado en efectos BBD/Tape |
| `DragCore` | Motor único de arrastre, rueda y teclado | Usado por todos los controles continuos |
| `optionIndex` / `indexControl` | Base común de índices, flechas y divergencia | Compartido por `Select` y `Segmented` |
| `TransitionNotices` / `ContinuousNotices` | Emisión de avisos sin ruido en gestos | Integrado con `NoticeService` |
| `Drawer` (`Components/Drawer/`) | Cajón lateral (`side: 'right'|'left'`) | Cierre LIFO por `Escape` vía `WebFrame v2` |
| `fitStage` (`Components/fitStage.js`) | Escalado proporcional `transform: scale()` | Solo para réplicas 1:1 rígidas (`DESIGN_SYSTEM_GUIDE.md`) |
| `ThemeSwitcher` | Selector de tema y polaridad Dark/Light | Aplica `data-theme` y `bodyClass` única |
| `ModMatrix` (`Components/ModMatrix/`) | Matriz visual de rutas de modulación | Ver [`MOD_MATRIX_GUIDE.md`](MOD_MATRIX_GUIDE.md) |
| `LcdDisplay` (`Components/LcdDisplay/`) | Pantalla LCD virtual + bus `P0..P4` | Ver [`LCD_GUIDE.md`](LCD_GUIDE.md) |
| `SevenSegmentDisplay` | Display de 7 segmentos entrada/salida | Parte de `mountUniversalLcd` (`seven-segment`) |
| `CompactTransportBar` | Barra de transporte Play/Stop/Tap/BPM | Ver [`COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE.md`](COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE.md) |
| `CompactStereoVu` | Vúmetro estéreo compacto (`toolbar`/`panel`) | Ver [`COMPACT_STEREO_VU_INTEGRATION_GUIDE.md`](COMPACT_STEREO_VU_INTEGRATION_GUIDE.md) |
| `StepMatrix` | Secuenciador por matriz de pasos | Ver [`STEP_MATRIX.md`](STEP_MATRIX.md) |
| `Waveforms` (`Components/Icons/Waveforms.js`) | Glifos y nombres de formas de onda | Ver [`ICONS_GUIDE.md`](ICONS_GUIDE.md) |
| `overlayFocus` | Trampa de foco histórica | Referencia histórica; sustituida por `<dialog>` en `WebFrame v2` |

### 3.2 Controles incorporados en la expansión `UnitKit v2` (15 piezas)

| Control / Módulo | Ubicación | Propósito |
|---|---|---|
| `Switch` | `Components/Controls/Switch.js` | Conmutador de palanca / rocker 2 o 3 posiciones |
| `RotaryLedKnob` | `Components/Controls/rotaryLedKnobView.js` | Knob con corona de LEDs discretos alrededor del dial |
| `LedLadder` | `Components/UnitKit/unitKitHardwareControls.js` | Escalera vertical/horizontal de LEDs de estado o nivel |
| `TrajectoryStick2D` | `Components/UnitKit/unitKitExtendedControls.js` | Joystick vector 2D con trayectoria y retorno configurable |
| `MultiStageShaperPad` | `Components/UnitKit/unitKitExtendedControls.js` | Editor interactivo de curva shaper/transferencia multipunto |
| `msegEditor` | `Components/Controls/msegEditor.js` | Editor ADSR / MSEG multipunto con asas arrastrables (`msegCurve.js`) |
| `StepButtonStrip` | `Components/Controls/stepButtonStrip.js` | Tira lineal de botones de paso (16/32 steps) con LED de cursor |
| `MpcPadMatrix` | `Components/Controls/MpcPadMatrix.js` | Matriz de pads 4×4 con velocidad, wave preview y eventos |
| `AnalogStereoVuMeter` | `Components/Controls/analogStereoVuMeter.js` | Vúmetro estéreo analógico de aguja balística |
| `ModulationRings` | `Components/Controls/ModulationRings.js` | Anillos superpuestos de profundidad de modulación sobre knobs |
| `MidiActivityLed` | `Components/Controls/MidiActivityLed.js` | Indicador LED reactivo de tráfico MIDI IN/OUT |
| `HoldRepeat` | `Components/Controls/HoldRepeat.js` | Helper de auto-repetición con retardo inicial e intervalo |
| `Bitmask` | `Components/Controls/Bitmask.js` | Control de máscara de bits con toggles individuales |
| `PillSelector` | `Components/pillSelector.js` | Selector compacto en píldoras para opciones discretas |
| `SpectrumPlotter` | `Components/UnitKit/unitKitExtendedControls.js` | Trazador compacto de respuesta en frecuencia / espectro |

---

## 4. Skins (`vector`, `ms2000`, `junio`) y Knob Bipolar

- **Skin = forma**, **Theme = color** (`Assets/styles/themes/*.css`).
- Skins integradas: `vector` (SVG/CSS puro, por defecto), `ms2000` (rim/cap/dot SVG) y `junio` (sprites PNG en `assets/junio/`, CSS en `skins-junio.css`).
- **`bipolar: true`**: solo cambia el pintado del arco (arranca en el centro 12h con marca de reposo y oculta el arco si el valor es `0.5` exacto); el valor de datos sigue siendo `0..1`.

---

## 5. Consumo sin NTFS junctions

Usar `"@abdsynths/shared": "workspace:*"` y subpaquetes declarados en `package.json` según [`MODULAR_PACKAGES_STANDARD.md`](../architecture/MODULAR_PACKAGES_STANDARD.md).
