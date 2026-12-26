# Protocolos de Captura, Operador Manual y Excitación de Hardware (`ABDAudioLab`)

> **Tipo:** Proyecto (protocolos de laboratorio) · **Alcance:** `ABDAudioLab` (`0 %` JUCE, `miniaudio` / `libremidi` / `ABDShared/Code/TapeTools/`) · **Estado:** ✅ Vigente (`2026-12-21`)  
> **Documento hermano:** [ABDAUDIOLAB_CLI_GUIDE.md](../../integration/ABDAUDIOLAB_CLI_GUIDE.md) · **SysEx AIRA Modular:** [ROLAND_AIRA_MODULAR_SYSEX_SPEC.md](../../specs/hardware/ROLAND_AIRA_MODULAR_SYSEX_SPEC.md).

---

## 1. Protocolo de Control Genérico MIDI CC

Para sintetizadores y procesadores externos con control MIDI sin SysEx propietario:
- **Transporte:** `ABDShared/Code/HardwareMidiDetect/LibreMidiHardwareBackend.h` + `ABDShared/Code/HardwareDrivers/HardwareMidiTransport.h` (sin dependencia JUCE).
- **Canal:** 1 a 16 (configurable en el perfil de contrato).
- **Rango:** valores normalizados `[0.0, 1.0]` traducidos mediante el `ParameterSpec` (`CDD v2.0`) a `[0, 127]`.

---

## 2. Protocolo de Operador Manual (Eurorack Analógico)

Para módulos sin interfaz digital (Doepfer, Moog, pedales vintage):
1. El secuenciador de medición posiciona el caso de prueba y llama a `ManualAnalogueController::setParameter`.
2. Se publica un aviso de alta visibilidad en UI/CLI (`Adjust [CUTOFF] to 0.75 (Raw: 95) and confirm`).
3. **Regla RT-Safety (`ADR-004`):** la espera al operador **nunca** puede hacerse con *busy-wait* en el hilo de audio. Se utiliza espera bloqueante con *timeout* sobre una variable de condición en el hilo de control/worker, mientras la telemetría publica el estado `"waiting_operator"` y el hilo de audio sigue drenando silencio sin bloqueo.
4. Tras la confirmación del operador, el secuenciador espera el tiempo de estabilización mecánica/eléctrica (`50 ms` por defecto) y reanuda la inyección de estímulo.

---

## 3. Protocolo de Respaldo por Audio FSK (`REMOTE IN` 3.5 mm)

Para transferencia de parches por audio analógico (p. ej. Roland Juno-60, AIRA Modular, casete):
- **Portadoras:** conmutación continua de fase entre $f_0$ (bit `0`) y $f_1$ (bit `1`).
- **Regla RT-Safety (`ADR-004`):** está **prohibido** sintetizar bits FSK dentro de `renderBlock()` / callback de audio. Toda trama FSK se **pre-renderiza fuera del hilo de audio** (mediante `ABDShared/Code/TapeTools/` / worker offline) en un búfer de capacidad fija que el callback reproduce de forma puramente secuencial sin asignaciones ni cálculos de estado complejos.

---

## 4. Secuencias de Excitación Digital (`MidiExcitationSequence`)

Para caracterización automatizada de hardware digital y plugins (`CLAP`/`VST3`):
- **Notas:** `NoteOn` (`0..127`, `velocity 1..127`, `canal 1..16`, `sampleOffset` *sample-accurate*) y `NoteOff` tras la compuerta configurada (`50 ms`, `250 ms`, `2.0 s`).
- **Reseteo determinista entre ensayos:** `CC 123` (`AllNotesOff`) -> `CC 121` (`ResetAllControllers`) -> `CC 120` (`AllSoundOff`) -> espera de desvanecimiento (`postSilenceSec`).
- **Bindings soportados:** CC 7-bit, NRPN 14-bit (`CC 99/98/6/38`), o SysEx directo al *Edit Buffer* con checksum del fabricante.
- **Pacing UART DIN-5:** en puertos hardware clásicos (`31.25 kbaud`, ~`320 µs/byte`), espaciar mensajes continuos y respetar `settlingTimeMs` del contrato antes de capturar la respuesta acústica.

---

## 5. Almacenamiento de Corpus de Captura y Modularidad de Scripts

- **Corpus WAV y JSON masivos fuera de Git:** las grabaciones de campaña hardware (p. ej. WAV 96 kHz) y volcados JSON extensos de análisis se almacenan fuera del repositorio del sintetizador, bajo `<SuiteWorkspaceRoot>/_captures/<Modelo>/`. Dentro del repositorio del instrumento solo se conservan informes resumidos en `DOCS/` y el fixture determinista mínimo `Tests/fixtures/golden_audio.json` (`< 50 KB`).
- **Modularidad e higiene de scripts (`Scripts/hw_capture/*.py`):** todo script Python de captura o análisis debe respetar el límite modular (`< 300` líneas por archivo) y excluir `__pycache__/` y `*.pyc` en `.gitignore`.
