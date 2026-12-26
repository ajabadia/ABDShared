# Guía Maestra de Calidad VST3/CLAP y Estándares de Ingeniería `ABDSynths`

> **Tipo:** Estándar · **Alcance:** Toda la suite `ABDSynths` (plugins CLAP, VST3, VST2, AUv2 y Standalone) · **Estado:** ✅ Vigente (`2026-12-21`)

Estándar de ingeniería en tiempo real (RT-safety), estabilidad numérica, ciclo de vida de plugin y adopción de `ABDShared` sobre **`ABDShared::PluginWrapper`** (`CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper` + `CHOC WebView`, 0 % JUCE, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)).

---

# PARTE I — Estándares Profesionales de Audio en Tiempo Real

## 1. Seguridad en Tiempo Real (Real-Time Audio Thread Safety)

El callback `renderBlock()` se ejecuta en un hilo de prioridad RT con plazos estrictos ($< 1\text{--}5\text{ ms}$). Una sola llamada bloqueante o reserva de memoria puede causar *dropouts* en el DAW.

### 1.1 Cero Asignaciones Dinámicas (Zero-Allocation)
- **Pre-reserva total en `prepare(sampleRate, maxBlockSize)`:** dimensionar todos los buffers de trabajo, voces, líneas de retardo y el pool pre-instanciado de efectos (`PolymorphicFxChassis` / `FxSlot`) fuera del hilo de audio.
- **Sin heap ni locks en `renderBlock()`:** prohibido `new`, `malloc`, `std::vector::push_back`, `std::map`, `std::string`, `choc::json` o `choc::value::Value` en el hilo RT.
- **Verificación empírica:** validar `0 allocs` en CI con `ABDShared::Testing::RtAllocationGuard` (`Code/Testing/RtAllocationGuard.h`) y `ProcessBlockBenchmarkRunner.h` (`< 50 %` del presupuesto de tiempo, `0 allocs`).
- **Rutas de parámetros únicas y tests autocontenidos:** prohibido duplicar fuentes de verdad de parámetros o usar valores mágicos sin constantes. Todos los tests deben ejecutarse sin rutas externas ni `skip` silenciosos por ficheros ausentes.

### 1.2 Comunicación Lock-Free y RCU
- **Cola UI -> Audio 100 % lock-free (`abd::plugin::SpscQueue`):** eventos MIDI/UI (`noteOn`, `noteOff`, `allNotesOff`, `pitchBend`, `sustainPedal`) viajan por `abd::plugin::SpscQueue<T, Capacity>` (`Code/PluginWrapper/SpscQueue.h`). Todo payload debe ser `std::is_trivially_copyable`:

```cpp
struct QueuedMidiPacket {
    uint8_t data[256];
    uint8_t size { 0 };
    int32_t sampleOffset { 0 };
};
static_assert(std::is_trivially_copyable_v<QueuedMidiPacket>);
```

- **UI -> Audio unidireccional (`std::atomic`):** usar flags atómicos (`release`/`acquire`) para `panicRequested_`, `pendingProgramChange_` o `isSyncingPreset_`.
- **Sincronización Control <-> Audio (`AudioPatchMailbox<SnapshotT>`):** el patrón canónico es `AudioPatchMailbox<SnapshotT>` + `LockFreeBankSlot<PoolT>` (`0` mutex en audio), con cola SPSC `audioToControl` para devolver CC/PC entrantes sin escribir arrays compartidos de `std::atomic<float>` desde `renderBlock()`.
- **Bloqueos inevitables en fachadas legacy (`engineMutex_`):** solo en mantenimiento de adaptadores legacy pre-F4 que aún usen `engineMutex_`, `renderBlock()` y `processBlockBypassed()` deben usar `std::unique_lock<std::mutex> lock(engineMutex_, std::try_to_lock)` y omitir/silenciar el bloque si el lock no está libre.
- **Publicación de estructuras grandes (RCU):** publicar un puntero `const PresetState*` inmutable vía `std::atomic::store(..., std::memory_order_release)` y leer con `load(std::memory_order_acquire)`. El hilo de audio nunca destruye memoria.
- **Anti-TOCTOU y ODR:** capturar punteros atómicos una sola vez por bloque; encapsular tipos en namespaces propios (`abd::plugin`, `abd::synth`, `abd::dsp`).

### 1.3 Prohibición de I/O y Logging Síncrono en RT
- Prohibido leer/escribir disco, sockets o invocar `std::cout`/`std::cerr`/macros de log síncrono en `renderBlock()`. Usar ring buffers SPSC (`ABDShared::ScopeCore`) para telemetría hacia la WebUI (~30 Hz). Prohibido silenciar errores con `catch (...)` vacío en utilidades de persistencia.

---

## 2. Estabilidad Numérica, Precisión DSP y Anti-Zipper

- **Protección contra denormales (FTZ/DAZ + flush explícito):** activar FTZ/DAZ por hardware en la entrada del bloque (`_MM_SET_FLUSH_ZERO_MODE` / `_MM_SET_DENORMALS_ZERO_MODE` en x86 o equivalente ARM64) **y** aplicar limpieza explícita de denormales e `!std::isfinite(x)` en integradores IIR/ZDF/TPT y colas de feedback (obligatorio para paridad WASM y MCU).
- **Independencia de `sampleRate` y `blockSize`:** recalcular coeficientes en `prepare()` para `44.1 kHz – 192 kHz` y tolerar bloques variables (`0` a `4096+` muestras).
- **Suavizado anti-zipper (`LinearSmoother` / 1-polo):** suavizar corte de filtro y volumen maestro por muestra (`alpha = 1.0 - std::exp(-2.0 * pi * cutoffHz / sampleRate)`) y proteger la salida con `MasterSafetyLimiter`.
- **Silencio dinámico (Idle CPU Suspension):** cortocircuitar voces inactivas (`!isActive()`) y suspender la cadena FX al agotarse la cola (`idleTailSamplesRemaining_ == 0`).
- **Acotación defensiva:** acotar exponentes de pitch (`[-4, +4]` octavas), frecuencia de osciladores (`[0.1 Hz, 0.49 * fs]`), `dt` de `PolyBLEP` (`[0.0, 0.49]`) y argumento de `std::tan()` en SVF/TPT (`[0.0001, 1.55]` rad).
- **Voice stealing sin *thumps*:** prioridad `Re-trigger > Sustain held > Nota más antigua (FIFO)` con rampa anti-pop por muestra y limpieza/reseteo de integradores de filtro y fases de envolvente/LFO al reasignar voz.

---

## 3. Ciclo de Vida de `IPluginEngine`, Buses y Bypass

- **Buses y latencia:** declarar `numInputChannels` en `PluginDescriptor` (`0` en sintes puros, `1`/`2` en vocoders/FX), limpiar canales excedentes y reportar latencia/cola exactas (`getTailLengthSeconds()`).
- **Bypass con colas vivas:** en `processBlockBypassed()`, apagar notas activas (`allNotesOff()`), resetear ruedas Pitch/Mod y mantener procesando las colas de Delay/Reverb con entrada en silencio hasta drenarlas (evita ecos fantasma al reactivar).

---

## 4. Sincronización del Reloj del Host (`EngineTransportContext`)

`ClapPluginInstance` rellena `abd::engines::EngineTransportContext` en cada bloque (`bpm`, `isPlaying`, `ppqPosition`, `timeSigNum`, `timeSigDen`) para sincronizar `GrooveArpeggiator`, secuenciadores de control y LFOs con Tempo Sync, realineando fases en el flanco de arranque (`!wasPlaying_ && transport.isPlaying`).

---

## 5. Parámetros, Gestos, Traducción de 3 Dominios y Síntesis

- **Gestos y carpetas DAW:** semántica `beginGesture`/`endGesture` en [`PARAMETER_GESTURES.md`](../integration/PARAMETER_GESTURES.md) y agrupación por `module` / `semanticRole` en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.4.
- **Traducción de 3 dominios (`Wire` <-> `Normalized` <-> `Domain`):** identidades matemáticas (`Exp`, `Pow`, `SymBipolar`, `Lut`) y continuidad $C^1$ sin codo en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4 y [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md).
- **Osciladores VA y Granulares:** usar `PolyBLEP` / `DWGSOscillator` en VA; en motores granulares/romplers usar intercambio atómico de buffers inmutables cargados fuera de RT (`SafeSampleLoader.h`), pools fijos y ventanas precalculadas (LUT).
- **Carga masiva (`isSyncingPreset_`):** proteger actualizaciones batch sobre `FlatParamStore` con `std::atomic<bool> isSyncingPreset_` y drenar colas UI antes y después para evitar bucles de eco Host <-> WebUI.

---

## 6. Persistencia de Estado JSON (`serializeStateJson` / `deserializeStateJson`)

- **Formato canónico (`choc::json`):** `serializeStateJson()` guarda versión de esquema, parámetros por clave canónica en `FlatParamStore`, índice/nombre de programa activo y estado opcional de banco/MIDI Learn. Todo `std::ostringstream` numérico debe usar `os.imbue(std::locale::classic())`.
- **Sanitización defensiva:** `deserializeStateJson()` valida JSON no vacío, aplica alias heredados (`DEPRECATION_POLICY.md` §5), restaura primero los valores editados (*Dirty Patch Preservation* sin sobreescribir con el preset de fábrica) y sanitiza cada parámetro con `std::isfinite(v)` y `std::clamp(v, minValue, maxValue)` antes de actualizar el DSP.
- **Program Change sin I/O en RT:** `handleRawMidi()` / `processMidiEvent()` encola `pendingProgramChange_` atómico; nunca carga bancos ni archivos desde el hilo de audio.

---

## 7. Expresión MIDI, NRPN (500 ms) y MIDI Learn Semántico

- **MIDI sample-accurate:** despachar eventos en `sampleOffset` exacto dentro del bloque (Pitch Bend, Velocity, Release Velocity, Aftertouch de canal/polifónico, `CC#1`, `CC#2`, `CC#4`, `CC#11`, `CC#64` Sustain latch).
- **7.1 Máquina de estados NRPN/RPN:** estado **aislado por canal MIDI**, reseteado a inválido (`0x7F`) ante `CC#121`, `CC#123`, `Program Change`/`Bank Select` o timeout de inactividad de **`500 ms`**. Direccionamiento de 14 bits (`nrpnMsb = index >> 7`, `nrpnLsb = index & 0x7F`).
- **7.2 MIDI Learn (`semanticRole`):** mapeo $N:M$ sin asignaciones en RT (`MidiLearnCore.h` + `midiLearnStore.js`) resolviendo por `semanticRole` transversal (`FilterCutoff`, `MasterVolume`, etc.).

---

## 8–10. Editor WebView, Multi-Arquitectura y Validación (`pluginval`)

- **Editor CHOC WebView:** destrucción limpia sin timers/callbacks colgantes ni secuestro de foco del DAW; layout `100vh` / `mountFitStage` en [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.
- **Multi-arquitectura (`PluginWrapper`):** Windows x64/x86, macOS Universal (`x86_64;arm64`) y Linux en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md).
- **Validación CI:** `pluginval --strictness-level 10 --skip-gui-tests --timeout-ms 120000`, `RtAllocationGuard`, benchmarks `< 50 %` CPU y fuzzing Vitest en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md).

## 11. Distribución Portable: WebView2 Estático y Recursos Embebidos (`S11.1`–`S11.12`)

> **SSOT:** reglas `S11.1`–`S11.12` (`dumpbin`, `UserDataFolder`, `0 __FILE__`, lista cerrada MIME, `verify_embedded_bundle.mjs` y entorno reproducible VS/SDK) en [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) §0 y [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md).

---

# PARTE II — Adopción de `ABDShared` y Contratos Transversales

Ningún sintetizador debe mantener copias locales divergentes de módulos existentes en `ABDShared`.

- **Inventario de módulos C++/WebUI:** [`MODULE_CATALOG.md`](MODULE_CATALOG.md) y [`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md).
- **Integración CMake/npm:** [`INTEGRATION_GUIDE.md`](../integration/INTEGRATION_GUIDE.md) y [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md).
- **Contratos UI y Bank Manager:** [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md), [`LIVE_SYSEX_INSPECTOR.md`](../ui-ux/LIVE_SYSEX_INSPECTOR.md), [`ABOUT_DIALOG.md`](../ui-ux/ABOUT_DIALOG.md), [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md), [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md) y [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md).
