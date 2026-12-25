# Guía de Modales Compartidos, Ajustes y Widgets de Performance

> **Tipo:** Guía de componente · **Alcance:** `ABDShared/Components/` (módulos compartidos sin guía individual) · **Estado:** ✅ Vigente (`2026-12-25`)

Referencia rápida de los modales y módulos interactivos compartidos en `ABDShared/Components/` que complementan a [UNIT_UI_KIT_AND_SHELL_GUIDE.md](UNIT_UI_KIT_AND_SHELL_GUIDE.md) y [WEB_FRONTEND_FRAMEWORK.md](WEB_FRONTEND_FRAMEWORK.md).

---

## 1. Ajustes, Tema y Notificaciones de Sistema

| Módulo | Ruta en `ABDShared/Components/` | Contrato / Regla clave |
|---|---|---|
| **Ajustes Audio/MIDI** | `AudioMidiSettings/GlobalSettingsModal.js` (`AudioMidiSettingsModal.js`) | Ventana única `WebFrame v2` para dispositivo de audio, canal MIDI, puertos y tema. En `StandaloneSynthShell`, sobrescribir `window.__ABD_BRIDGE__.openAudioMidiSettings` con este modal, eliminar `#abd-standalone-am-btn` y restaurar el callback en `destroy()`. |
| **Gestor de Temas** | `Theme/ThemeManager.js`, `Theme/themeCatalog.js` | Catálogo SSOT de las 20 familias de tema Oscuro/Claro (`<familia>` + `<familia>-light` / `*-dark`). Aplica atributos/clases de tema sin mutar estilos locales y persiste preferencia. |
| **Notificaciones accesibles** | `NoticeService/` | Cola acotada con `aria-live="polite"`, deduplicación `(xN)`, errores persistentes (`sticky`), `reportLoadFailure` y `createNoticeLog`. Sustituye toasts ad-hoc. |

---

## 2. Modales de Performance y Secuenciación (`WebFrame v2`)

Todos se montan sobre `createModalDialog` (`WebFrame v2`), heredan tema Claro/Oscuro en vivo y exponen `destroy()` idempotente:

| Componente | Ruta en `ABDShared/Components/` | API y Reglas Operativas |
|---|---|---|
| **16 Pads (`MpcPadModal`)** | `Pads/MpcPadModal.js` (`Controls/MpcPadMatrix.js`) | Pasar `allowedModes` explícito según motor (`['drum', '16_levels']` para cajas/kits de batería vs `['chromatic', 'chords', '16_levels']` para sintes melódicos). Usa `setPointerCapture` y debe llamar a `stopAllRolls()` en `render()` y `destroy()`. |
| **Arpegiador (`GrooveArpeggiatorModal`)** | `Arpeggiator/GrooveArpeggiatorModal.js`, `StandaloneArpRunner.js` | Editor de 64 pasos, 64 patrones (`VirusArpPatterns`), swing bipolar y gating declarativo clásico vs extendido; `StandaloneArpRunner` permite ejecución en standalone/web sobre `GrooveArpeggiator`. |
| **Control Sequencer** | `ControlSequencer/ControlSequencerModal.js` | Secuenciador de modulación de hasta 32 pasos bipolares (DOM/Canvas) acoplado a `abd::synth::ControlSequencer`. |
| **Memoria de Acordes** | `ChordMemory/ChordModal.js` | Captura y disparo de acordes por tecla / *PolyChord*; reutilizable en modo embebido o modal. |
| **Groove & Shuffle** | `GrooveShuffle/GrooveShuffleModal.js` | Ajuste de plantilla de groove y swing de pista/global. |
| **Microafinación (`.scl`)** | `MicroTuning/MicroTuningModal.js` | Selector e inspector de escalas Scala acoplado a `Code/SynthCore/MicroTuningTable.h` (ver [PIEZAS_ESTANDAR_ABDSHARED.md](../integration/PIEZAS_ESTANDAR_ABDSHARED.md) §3). |
| **Monitor MIDI** | `MidiMonitor/MidiMonitorModal.js` | Monitor en vivo sobre `MidiMonitorRingBuffer.h` (SPSC lock-free C++20) con decodificación semántica aséptica desde `parameter_spec` (`CC`, `NRPN`/`RPN`, `SysEx`, `ev/s`) y exportación `.TXT`/`.JSON`, integrado en `StandaloneHost`. |
| **MIDI Learn** | `MidiLearn/midiLearn.js`, `midiLearnDrawer.js` | Captura y asignación de CC/NRPN con almacenamiento por perfil (`Contracts/profiles/`) y fusión con automatización DAW. |
| **Explorador de Wavetables** | `WavetableBrowser/wavetableBrowserModal.js` | Modal de selección y previsualización de tablas de onda (`DWGS` / PCM single-cycle). |
| **Guardar Preset** | `bank/savePresetModal.js` | Diálogo transaccional (`mode: 'modal'`) para guardar presets de usuario dentro del workspace `Disk-First`. |

---

## 3. Carcasas Modulares, Rack y Asistente

| Componente | Ruta en `ABDShared/Components/` | Propósito |
|---|---|---|
| **Rack Modular y Cables** | `PatchCables/` + `UnitKit/UnitRackShell` (`Styles/rack-kit`) | Zoom, minimapa, selección Liang-Barsky, trazado de cables Bezier y tooltips de señal (`signalProbeTooltip.js`) para instrumentos modulares (`ABDModular`). |
| **CopilotShell** | `CopilotShell/` | Shell de asistencia integrada (ver documentación interna en `Components/CopilotShell/README.md`). |
| **CalibrationLab** | `CalibrationLab/` | Interfaz de laboratorio de calibración y comparación A/B vinculada a `ABDAudioLab`. |
