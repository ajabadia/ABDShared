# 🏆 Guía Maestra de Calidad VST3 y Estándares de Ingeniería `ABDSynths`

> **Propósito:** Este documento sirve como **estándar de referencia y guía de auditoría transversal** para toda la familia de sintetizadores **`ABDSynths`** (`ABDEep`, `ABDMS2000`, `ABDCZ101`, `ABDNeural`, `ABDJUNiO601`, `ABDAxionikVS` y futuros desarrollos).
>
> **⚠️ Nota sobre ejemplos JUCE (`2026-12-08`, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)):** Los ejemplos que citan APIs de JUCE (`APVTS`, `juce::AbstractFifo`, `juce::String`, `juce::WebBrowserComponent`) corresponden a la generación legacy anterior a `PLUGIN_WRAPPER_DRY_STANDARD.md` y quedan **deprecados**. En el estándar vigente sin JUCE se sustituyen por `IPluginEngine` / `FlatParamStore`, `abd::plugin::SpscQueue`, `std::string_view` y `ChocWebViewHost` (`clap-wrapper` para VST3).
>
> **Nota de vigencia y desambiguación (`2026-12-09`):**
> - **Layout raíz:** el estándar por defecto es **Viewport-Locked `100vh` responsive** (`GUIA` §12 / `SYNTH_SUITE_KIT` §5.5); `mountFitStage` queda reservado para réplicas hardware de chasis rígido 1:1.
> - **Tokens y fondo:** la paleta global usa prefijo `--color-*` (`--abd-*` queda interno de componentes, `STYLES_GUIDE.md` §6.1) y la textura embebida vigente es `bg_tile512.webp` (`.abd-theme-bg` + `--abd-bg-lighting`).
> - **Catálogo FX y `vst2sdk`:** la cifra histórica `35+`/`56` refleja los algoritmos base de `ABDEep` (`1..56` ya migrados a `DspEffects`), mientras `multiBusFxRegistry.js` expone `72/73` algoritmos totales (`1..73` + `94`). El SDK VST 2.4 (`SDKs/vst2sdk/vstsdk2.4`) se mantiene vendoreado en el repositorio privado para `Vst2Wrapper.cpp`.
>
> Se estructura en **dos grandes bloques**:
> - **PARTE I — Estándares Profesionales VST3 de Alta Gama:** Criterios exigidos por el SDK de Steinberg VST3, `pluginval` (strictness 10, §10.1) y sintetizadores comerciales de referencia (*Surge XT*, *Vital*, *u-he*), con el desglose detallado de **qué cumple hoy `ABDEep` (100% de los criterios críticos y altos)** y una **matriz comparativa real** entre los sintetizadores de la suite (5 auditados en detalle + el estado verificado de `ABDAxionikVS`, incorporado después).
> - **PARTE II — Estándares Propios de `ABDSynths`, Adopción de `ABDShared` y Prácticas de Ingeniería:** Catálogo de módulos compartidos (`ABDShared` / `ABDBankManager`), matriz de adopción real por proyecto (Zero Allocation Benchmark, `Scope`, `BankManager`, `MidiKeyboard`, `SynthCore`, `DspCore`, `DspEffects`), y clasificación de **Buenas Prácticas (`✅`), Prácticas Mejorables (`⚠️`) y Malas Prácticas / Anti-Patrones (`❌`)** detectadas en los 5 repositorios.

---

# PARTE I — Estándares Profesionales VST3 de Alta Gama

Leyenda de estado:
- `[x]` ✅ **Cumplido** — Implementado, verificado en código y cubierto por pruebas.
- `[~]` ⚠️ **Parcial / Opcional de expansión futura** — Cumple el estándar base pero admite una extensión avanzada (ej. MPE completo por canal o cola dinámica por preset).
- `[ ]` ❌ **No cumplido** — Pendiente de implementar (aplicable en otros sintetizadores de la suite).

---

## 1. Seguridad en Tiempo Real (Real-Time Audio Thread Safety)

El callback `processBlock()` se ejecuta en un hilo de prioridad de tiempo real del sistema operativo con plazos estrictos ($< 1\text{--}5\text{ ms}$). Una sola llamada bloqueante o reserva de memoria puede provocar *dropouts* (clicks/pops) en el DAW.

### 1.1. Cero Asignaciones Dinámicas de Memoria (Zero-Allocation)
- `[x]` ✅ **Pre-reserva total en `prepareToPlay()` / `prepare()`:** Todos los buffers de trabajo (`globalLfo1Buffer`, `globalLfo2Buffer`, `controlSeqBuffer`, `fxLevelMod`, `audioCaptureBuffer`, líneas de retardo de los 35 efectos) se dimensionan en [`SynthEngine::prepare()`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine.cpp#L16-L58) y `FXEngine::prepare()`.
- `[x]` ✅ **Sin `new`, `malloc`, `std::vector::push_back`, `std::map` ni `juce::String` en `processBlock()`:** La lectura de los 32 slots de la matriz de modulación y los 32 pasos del secuenciador utiliza tablas `static constexpr const char*` en [`SynthEngine_Parameters.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine_Parameters.cpp#L409-L607) sin construir ningún `juce::String` en tiempo real.
- `[x]` ✅ **Verificación empírica con reemplazo global de `operator new`:** [`ProcessBlockBenchmark.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Tools/Benchmarks/ProcessBlockBenchmark.cpp#L39-L66) intercepta globalmente `operator new` con un contador atómico `g_allocCount` durante 500 bloques con 12 voces activas + Unison + VCF + 4 slots FX, exigiendo `0 allocs` en CI (`PASS (< 50% budget, 0 allocs)`).
- `[x]` ✅ **Sin valores mágicos en el motor DSP:** Prohibido usar números crudos/índices hardcodeados para parámetros dentro de `processBlock()` o clases DSP. Usar el registro de parámetros (SSOT) o constantes centralizadas locales. Los índices que queden aislados deben trasladarse a un archivo único de constantes (`*ParamIndices.h` / `*ParamIndices.ts`) agrupado por secciones, al estilo del ecosistema.
- `[x]` ✅ **Sin telemetría sintética/falsa:** Los valores expuestos (CPU, uso, etc.) deben reflejar mediciones reales o claramente marcados como estimados con justificación. Nunca devolver valores inventados como si fueran medidos.
- `[x]` ✅ **Sin valores por defecto hardcodeados críticos sin control:** Parámetros globales sensibles (volumen maestro, etc.) deben exponerse vía parámetros controlables cuando sea posible, o quedar debidamente justificados y documentados.
- `[x]` ✅ **Rutas de parámetros únicas:** Evitar rutas duales/conflictivas (ej. `bridge_->getEffectiveSlots()` vs `store_`) que puedan desincronizarse. Si existen por compatibilidad, deben estar documentadas y con lógica de precedencia clara y testeada.
- `[x]` ✅ **Tests autocontenidos:** Los tests deben funcionar sin rutas externas hardcodeadas ni ficheros fuera del repositorio. No se permiten `skip` silenciosos por archivos ausentes; usar fixtures locales o mocks deterministas.
- `[x]` ✅ **Pool pre-instanciado de efectos (`effectPool`) y buffers mínimos:** En motores con selector de efecto en caliente, pre-instanciar `std::array<std::unique_ptr<FXBase>, kNumTypes>` en `prepare()` (con buffers internos mínimos `std::max(samplesPerBlock, 4096)`) para que `setType()` solo intercambie un puntero sin `new`/`delete`. *(Nota legacy JUCE: nunca cachear `.getRawDataPointer()` sobre el resultado temporal por valor de `juce::Array<juce::Array<T>>::operator[]`, porque produce Use-After-Free).*

### 1.2. Comunicación Lock-Free (Sin Mutex Bloqueantes en el Hilo de Audio)
- `[x]` ✅ **`panic()` no bloqueante con `SpinLock::ScopedTryLockType` + flag atómico:** En [`SynthEngine_Snapshot.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine_Snapshot.cpp#L118-L153), si `panic()` es llamado desde la UI mientras `processBlock()` está renderizando, intenta un `ScopedTryLockType`; si el hilo de audio está ocupado, escribe `pendingPanic.store(true, std::memory_order_release)` y el propio `processBlock()` ejecuta el apagado limpio al inicio del siguiente bloque.
- `[x]` ✅ **Cola MIDI UI → Audio 100% Lock-Free (`juce::AbstractFifo` SPSC):** En [`PluginProcessor.h`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PluginProcessor.h#L87-L95) y [`PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PluginProcessor.cpp#L204-L223), la cola MIDI entre la WebUI y el hilo de audio utiliza un ring buffer SPSC sin mutexes (`juce::AbstractFifo midiFifo { 256 }` + `std::array<QueuedMidiPacket, 256>`).
- `[x]` ✅ **Snapshots de diagnóstico, calibración y `abd::synth::AudioThreadSnapshot` con doble buffer SPSC Lock-Free:** Tanto la resolución de calibración en [`SynthEngine.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine.cpp#L171-L180) como `updateVoiceSnapshot()` en [`SynthEngine_Snapshot.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine_Snapshot.cpp#L7-L81) utilizan doble buffer SPSC con índices atómicos `acquire`/`release` (incluyendo `abd::synth::AudioThreadSnapshot`), eliminando cualquier mutex entre el hilo de audio y la UI.
- `[x]` ✅ **Captura de forma de onda lock-free con `ABDShared::ScopeCore::ScopeTap` + `std::atomic<int>`:** Los taps SPSC (`masterScopeTap`, `preFxScopeTap`) y `audioCaptureBuffer` en [`SynthEngine.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine.cpp#L447-L515) escriben muestras en tiempo real sin ningún lock.
- `[x]` ✅ **Cambio de programa / banco diferido de forma atómica (`PatchController`):** [`PatchController::offerMidi()`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PatchController.cpp) detecta mensajes MIDI `Bank Select` (CC#0/CC#32) y `Program Change` en el hilo de audio sin hacer I/O ni tocar la UI: marca `pendingBank`/`pendingProgram` atómicos y un `juce::Timer` a 60 Hz en el hilo de mensaje aplica el patch a la APVTS.

#### 1.2.1. Los Payloads de las Colas SPSC Deben Ser *Trivially Copyable*

`juce::AbstractFifo` solo mueve bytes: el payload se copia con `memcpy`. Si contiene un `juce::MidiMessage`, un `juce::String` o un `std::vector`, lo que se copia es el puntero al heap, no los datos, y el productor puede liberarlos mientras el consumidor aún los lee. Los SysEx grandes son el caso típico, porque `juce::MidiMessage` puede asignar memoria para payloads largos.

```cpp
// BIEN: payload POD con capacidad inline, sin punteros ocultos
struct QueuedMidiPacket {
    uint8_t data[256];   // bytes inline: trivially copyable
    int32_t numBytes;
    double  timestamp;
};
static_assert(std::is_trivially_copyable_v<QueuedMidiPacket>);

// MAL: copiar esto por el FIFO copia un puntero al heap, no el mensaje
struct QueuedMidiPacketBad { juce::MidiMessage message; };
```

Regla: toda estructura que cruce una cola lock-free debe ser `std::is_trivially_copyable` (verificado con `static_assert`) y dimensionar sus buffers inline (`uint8_t data[N]`), nunca con punteros propietarios.

#### 1.2.2. UI → Audio Va en Un Solo Sentido: Flags Atómicos, Nunca Locks

Un `SpinLock` compartido entre la UI y el hilo de audio es una inversión de prioridades en potencia: el hilo de mensajes puede ser desplanificado mientras lo posee y el hilo de audio gira hasta perder el deadline del bloque.

- **UI → Audio:** un único `std::atomic<uint32_t>` de flags (`panicRequested`, `allNotesOff`, `presetLoadBatch`) que el hilo de audio lee una vez por bloque. El hilo de audio nunca toma el lock.
- **Audio → UI:** triple buffer o snapshot atómico; nunca un lock retenido por el audio.
- Si un lock es realmente inevitable en el hilo de audio, debe ser `SpinLock::ScopedTryLockType` y un intento fallido debe omitir el trabajo, no bloquear. `panic()` es el caso canónico.

```cpp
// Hilo de audio: nunca bloquea, nunca cede
void panic() {
    const juce::SpinLock::ScopedTryLockType lock(stateLock);
    if (!lock.isLocked()) return;   // se reintenta en el siguiente bloque
    ...
}
```

#### 1.2.3. Publicar Estructuras Grandes sin Locks: Swap Atómico y Política de Recuperación (RCU)

Un preset completo, una calibración o un banco no caben en un `uint32_t` de flags, y copiarlos desde el hilo de mensaje mientras el de audio los lee es un data race. El patrón de la suite es **publicar un puntero a un estado inmutable** y no liberar nada desde el hilo de audio:

```cpp
// Escritor (hilo de mensaje): construye el estado nuevo completo y lo publica
const auto* fresh = new PresetState{ /* ... */ };
liveState.store(fresh, std::memory_order_release);

// Lector (hilo de audio): nunca bloquea, nunca libera
const PresetState* s = liveState.load(std::memory_order_acquire);
if (s != nullptr) renderWith(*s);
```

Reglas que hacen que esto sea correcto y no una fuga ni un use-after-free:

1. **El hilo de audio no destruye.** Si la última referencia muere dentro de `processBlock()`, el `delete` corre en tiempo real, y `std::atomic<std::shared_ptr<T>>` puede tomar su lock interno en la liberación. Solo es aceptable si `is_lock_free()` es cierto **y** la destrucción se difiere al hilo de mensaje (ver `HEADLESS_CORE_ARCHITECTURE.md`, «Firmware Package y ciclo de vida»).
2. **La memoria vieja se recupera con un periodo de gracia explícito.** Dos opciones admitidas: (a) *pool* fijo de N ranuras más un contador de generación que el hilo de audio publica al cerrar el bloque (`std::atomic<uint32_t> consumedGeneration`), de modo que el escritor libera solo lo anterior a esa generación; (b) el estado antiguo se retiene hasta el siguiente cambio, acumulado en una lista que el hilo de mensaje drena con un `juce::Timer`.
3. **El estado publicado es `const`.** Cualquier modificación crea un estado nuevo; un campo mutable dentro del estado publicado reintroduce el race que este patrón elimina.
4. **Un solo escritor.** Varios hilos publicando exigen serialización en el lado del escritor (`std::mutex` en el hilo de mensaje es correcto y gratis: nadie lo toma desde audio).
5. **Fallo de asignación = se mantiene el estado anterior.** Si no hay memoria, el swap no ocurre y el motor sigue con el preset vigente; nunca se publica un estado a medio construir.

#### 1.2.4. Memory Ordering, Anti-TOCTOU, Propiedad Exclusiva y ODR C++
- **Tabla de ordenamiento atómico:** `std::memory_order_relaxed` solo para contadores/lecturas estadísticas sin payload asociado; `release` en el productor + `acquire` en el consumidor obligatorio siempre que un flag atómico publique datos o punteros compartidos (`spectrumDataReady`, ring buffers, RCU).
- **Anti-TOCTOU en punteros atómicos/compartidos:** capturar el puntero crudo o referencia una única vez por bloque (`auto* ptr = slot.get()`) antes de comprobar nulidad y desreferenciar.
- **`std::unique_ptr` no es thread-safe:** cualquier `reset()` compartido entre hilo de mensaje y otro hilo no-RT requiere mutex o patrón RCU; nunca mutar desde el hilo de audio. *(Nota legacy JUCE: cierre pasivo usa `waitForThreadToExit`; cancelación forzada usa `requestCancel` + `signalThreadShouldExit` + notificación antes de `stopThread`.)*
- **Aislamiento ODR por namespace:** encapsular tipos auxiliares en namespaces por subsistema (`synth::`, `lab::`, `gui::`) para impedir colisiones silenciosas de layout enlazado entre binarios/targets.

### 1.3. Prohibición de Llamadas al Sistema o I/O en el Hilo de Audio
- `[x]` ✅ **Sin lectura/escritura de archivos ni sockets en `processBlock()`:** La lectura de bancos `.syx` y archivos de calibración XML se realiza exclusivamente en el hilo de mensaje.
- `[x]` ✅ **Serialización XML fuera del hilo de audio:** En [`SynthEngine_Snapshot.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine_Snapshot.cpp#L59-L70), `updateVoiceSnapshot()` solo copia structs numéricos planos; la conversión `activeCalibration.toXml()` solo se ejecuta en `getDiagnosticSnapshot()` cuando lo solicita el hilo de control.
- `[x]` ✅ **Infraestructura de Logging Segura y Cero I/O en Audio:** Prohibido invocar macros o funciones de logging síncrono (`AX_LOG`, `DBG`, `std::cout`, flujos de archivos) desde `processBlock()` o métodos que puedan ejecutarse en el hilo de audio. Si se requiere telemetría en tiempo real, usar ring buffers SPSC lock-free. Asimismo, queda prohibido el silenciamiento ciego con `catch (...)` en utilidades de logging o persistencia; todo fallo debe reportarse de forma estructurada a `std::cerr` o mediante código de retorno.

---

## 2. Estabilidad Numérica, Precisión DSP y Anti-Zipper

### 2.1. Protección contra Denormales (Subnormals)
- `[x]` ✅ **`juce::ScopedNoDenormals` activo en todas las entradas de audio:** Instanciado tanto en [`ABDEepAudioProcessor::processBlock()`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PluginProcessor.cpp#L173) como en [`SynthEngine::processBlock()`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine.cpp#L88), activando los flags `FTZ` (*Flush-To-Zero*) y `DAZ` (*Denormals-Are-Zero*) de la FPU/SSE/NEON para evitar picos de CPU de hasta 100x cuando las colas de filtros IIR o reverbs decaen hacia cero.

### 2.2. Independencia de la Frecuencia de Muestreo (`sampleRate`) y Tamaño de Bloque
- `[x]` ✅ **Recálculo completo de coeficientes para cualquier `sampleRate` (44.1 kHz – 192 kHz):** Osciladores `PolyBLEP`, filtros TPT/ZDF (`JunoVCF_ZDF`, `MoogLadderVCF`, `KorgMS20VCF`, `JunoHPFContinuous`), envolventes analógicas, LFOs y los 35 efectos recalculan sus coeficientes e incrementos de fase en `prepare(sampleRate, samplesPerBlock)`.
- `[x]` ✅ **Tolerancia a bloques de tamaño variable (`0` a `4096+` muestras):** Los DAWs (especialmente FL Studio y automatización sample-accurate en VST3) pueden enviar bloques de tamaño arbitrario o variable entre llamadas consecutivas. `ABDEep` incluye guarda para `numSamples == 0` y redimensiona defensivamente si el host supera el `samplesPerBlock` anunciado.

### 2.3. Suavizado de Parámetros (Anti-Zipper Noise) y Rampas de Ganancia
- `[x]` ✅ **Suavizado exponencial por muestra en el VCF (`smoothedCutoffHz` / `smoothedCutoffNorm_`):** En [`SynthVoice_Process.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthVoice_Process.cpp) y [`ABDMS2000/Source/Core/Voice.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Core/Voice.cpp), la frecuencia de corte base del filtro se suaviza muestra a muestra con coeficiente 1-polo `alpha = 1.0 - std::exp(-2.0 * pi * cutoffHz / sampleRate)` (~1.5–2.5 ms) para eliminar escalones audibles (*zipper noise*) al automatizar o barrer el knob desde el DAW.
- `[x]` ✅ **Rampa lineal/suavizada en el volumen maestro (`globalVolume` / `smoothedMasterGain_`):** Los cambios en el volumen maestro se aplican con rampa continua por muestra evitando clics en bordes de bloque.
- `[x]` ✅ **Protección de salida final (`masterSoftClip`):** Etapa `tanh` configurable con headroom de `0..6 dB` y opción de bypass (`master_softclip_bypass`) que protege los monitores del usuario frente a picos de auto-oscilación extrema.

### 2.4. Procesamiento Inteligente en Reposo (Silencio Dinámico / Idle CPU Suspension VST3)
- `[x]` ✅ **Cortocircuito por voz inactiva (`0% CPU` por voz en silencio):** Al inicio de `Voice::renderNextSample()` ([`Voice.cpp:216`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Core/Voice.cpp#L216)), si la envolvente de amplitud está en reposo (`!isActive()`), la función retorna de inmediato sin calcular osciladores, filtros ni matriz de modulación. Cuando todas las voces estén inactivas y la cola de FX drenada, el posprocesado final puede saltar `masterSoftClip` en la ruta rápida de silencio.
- `[x]` ✅ **Suspensión automática de la cadena de efectos tras agotarse la cola (`idleTailSamplesRemaining_`):** Cuando `activeVoiceCount == 0` y no hay entrada externa ni tono de diagnóstico activo, el motor mantiene activos `ModFX`/`DelayFX`/`Reverb` únicamente durante el tiempo de cola (`getTailLengthSeconds() * sampleRate`). Una vez drenada la cola de delay/reverb (`idleTailSamplesRemaining_ == 0`), el motor salta el procesamiento por muestra de la cadena de efectos y escribe silencio limpio (`0.0f`), permitiendo al DAW activar la suspensión dinámica VST3 con consumo de CPU nulo.
- `[x]` ✅ **Evaluación en pasada única (`ModMatrix::evaluateAll`) y funciones rápidas sin `libm`:** Evaluar destinos de matriz agrupados en una sola pasada saltando categorías inactivas (`hasLfoMod`, etc.) y usar `DspMath.h` (`fastLog2`/`fastExp2` vía `std::bit_cast`) en el camino caliente cuando la paridad DSP/WASM lo requiera.

### 2.5. Acotación Defensiva en Modulación Exponencial, SVF y Delay
- `[x]` ✅ **Protección anti-overflow en cálculos exponenciales (`std::pow`, `std::exp`):** En modulaciones de frecuencia (pitch bend, 1V/oct, modulaciones cruzadas), el exponente debe acotarse con `std::clamp` (p. ej. `(pitchBendWheel * pbRange) / 12.0f` acotado a $[-4.0f, +4.0f]$ octavas) y validar que la frecuencia resultante esté estrictamente acotada en $[0.1\text{ Hz}, 0.49 \cdot \text{sampleRate}]$ para impedir `Inf`, `NaN` o desestabilización de filtros IIR recursivos.
- `[x]` ✅ **Clamping de `std::tan()` en SVF/ZDF y leyes de delay no lineales:** En filtros TPT/SVF, acotar la pulsación discretizada `w_d * 0.5` al intervalo seguro `[0.0001, 1.55]` rad antes de invocar `std::tan()`, acompañado de guardas `!std::isfinite` sobre las salidas `high`/`band`/`low`. En modelado SHARC de líneas de retardo no lineales, usar curva cuadrática acotada (`baseMs = offset + k * t * t`).

### 2.6. Rampas de Desvanecimiento Anti-Pop por Muestra (Sample-Accurate Anti-Pop / Voice Stealing Fades)
- `[x]` ✅ **Micro-rampas suaves a nivel sub-bloque con seguridad de canales:** Al silenciar, robar voces o reiniciar notas, aplicar una rampa de desvanecimiento suave continua muestra a muestra decrementando un contador de muestras exacto (`antiPopRemaining_`). Prohibido aplicar desvanecimientos toscos de bloque completo que corten abruptamente. El procesamiento debe iterar canal por canal de forma segura sin asumir que los punteros de canal izquierdo y derecho son distintos (`leftChannel != rightChannel`), garantizando estabilidad en configuraciones mono o buses compartidos.

---

### 2.7. Voice Stealing: Limpiar el Estado del Filtro, No Solo el VCA

Atenuar la ganancia a cero no elimina la energía almacenada en los integradores ZDF/TPT, en las capacidades del ladder o en las líneas BBD. Robar una voz con el filtro caliente produce un *thump* de baja frecuencia aunque el VCA esté a 0.

- Reiniciar las memorias del filtro (`z1`/`z2`, estados del ladder) al reasignar la voz, o interpolar suavemente entre el estado antiguo y el nuevo dentro de la misma rampa de ~5 ms.
- Reiniciar también la modulación de la voz robada: fases de LFO, etapa de los envelopes y valores de los `SmoothedValue`.
- **Orden estricto de prioridad de robo (`VoiceAllocator`):** `Re-trigger (misma nota) > Voces sostenidas por Sustain > Nota más antigua (FIFO)` sobre voces libres.

### 2.8. Integridad de Fase en Osciladores, Clamping Sub-Nyquist y Hard Sync Sub-Muestra
- `[x]` ✅ **Acotación estricta de frecuencia e incremento de fase (`dt` $\in [0.0, 0.49]$):** Tanto en osciladores principales (`OSC1`, `OSC2`), sub-osciladores como en LFOs (`LfoAnalog`), la frecuencia efectiva se acota a $[0.1\text{ Hz}, 0.49 \cdot f_s]$ y el paso de fase normalizado `dt` a $[0.0, 0.49]$ antes de evaluar `PolyBLEP`, evitando divisiones por cero o desbordamientos de fase de múltiples ciclos.
- `[x]` ✅ **Envoltura de fase con `std::floor` y guarda `std::isfinite`:** El acumulador de fase se envuelve mediante `phase -= std::floor(phase)` (con fallback `if (!std::isfinite(phase)) phase = 0.0;`) en lugar de una resta condicional simple, garantizando que la fase permanezca siempre en $[0.0, 1.0)$ incluso ante saltos de modulación abruptos.
- `[x]` ✅ **Orden Maestro → Esclavo y posición fraccional en Hard Sync:** Cuando `oscSync` está activo, `OSC1` (maestro) se evalúa primero; si cruza el ciclo (`osc1.didWrap()`), la fase de `OSC2` (esclavo) se reposiciona con precisión sub-muestra (`(frac - 1.0) * slaveDt`, donde `frac = osc1Phase / masterDt`) antes de generar la muestra de `OSC2`.
- `[x]` ✅ **Sub-Oscilador con corrección `PolyBLEP`:** La onda cuadrada del sub-oscilador aplica `DSP::polyBlep2` en ambas discontinuidades (`0.0` y `0.5`) para eliminar aliasing.

### 2.9. Inicialización Integral en `prepareToPlay()` y Auto-Curación Anti-`NaN`/`Inf`
- `[x]` ✅ **Sincronización inicial en `prepareToPlay()`:** `PluginProcessor::prepareToPlay()` valida `sampleRate` y `samplesPerBlock`, limpia la cola MIDI SPSC (`clearMidiQueue()`), invoca `synthEngine.prepare()` (que reinicia explícitamente todas las fases, LFOs, envolventes, smoothers y el pool pre-instanciado de efectos en `FXSlot`) y ejecuta `synthEngine.updateParameters(apvts)` para evitar que el primer bloque opere con estado no inicializado.
- `[x]` ✅ **Auto-curación en 1 muestra en integradores ZDF/TPT y salidas:** Los estados internos de los filtros (`DspJunoVCF`, `DspVAOnePole`, `DspJunoHPF`) y las salidas de `SynthVoice::process` y `FXSlot::process` incluyen guardas `if (!std::isfinite(x)) x = 0.0;` junto al *flush* de denormales, impidiendo que un `NaN`/`Inf` puntual contamine permanentemente la cadena recursiva.

## 3. Ciclo de Vida del `AudioProcessor`, Buses y Latencia

- `[x]` ✅ **Configuración explícita de buses (`isBusesLayoutSupported`):** Soporta dinámicamente salida Mono y Stereo más bus de entrada Stereo habilitado para el modulador del Vocoder / `AudioIn` y el comparador de hardware ([`ABDMS2000/Source/Plugin/PluginProcessor.cpp:22-24,134-141`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L22-L24)).
- `[x]` ✅ **Limpieza de canales de salida excedentes:** Limpia cualquier canal de salida adicional al inicio de `processBlock` y `processBlockBypassed`.
- `[x]` ✅ **Reporte dinámico/realista de cola de audio (`getTailLengthSeconds`):** Reporta el tiempo de cola real de Delay/Reverb (`5.0 s` en `ABDEep`, `2.5 s` en `ABDMS2000`) para que el DAW no corte las colas al parar la reproducción ni mantenga el plugin activo indefinidamente.
- `[x]` ✅ **Reporte explícito de latencia (`setLatencySamples`):** Invoca `setLatencySamples(0)` en `prepareToPlay()` para garantizar una compensación de retardo de plugin (PDC) determinista en el DAW.
- `[x]` ✅ **Implementación limpia de `processBlockBypassed()`:** Ejecuta `allNotesOff()` / `panic()`, resetea ruedas de Pitch/Mod y limpia canales y buffers MIDI, evitando que queden notas colgadas (*stuck notes*) al activar el bypass del host.

---

### 3.1. Bypass del Host: las Colas de Delay y Reverb Siguen Vivas

Cortar las notas en `processBlockBypassed()` no es suficiente. Las líneas de Delay/Reverb conservan su contenido: si se deja de procesarlas, al desactivar el bypass se reproduce un «eco fantasma» de audio del pasado.

- Mantener las cadenas de FX procesando con entrada de silencio durante el bypass, para que las colas decaigan de forma natural.
- O congelar los buffers y vaciarlos al salir del bypass: nunca dejar energía obsoleta en las líneas.
- `getTailLengthSeconds()` debe describir la cola real para que el host sepa cuánto renderizar tras el bypass (ver §3.3.5 y la implementación de `ABDAxionikVS`).

## 4. Sincronización Total del Reloj del Host (`juce::AudioPlayHead`)

- `[x]` ✅ **Uso de la API moderna de JUCE 8+ (`getPlayHead()->getPosition()`, vigente en JUCE 9):** En `processBlock()`, el procesador consulta `playHead->getPosition()` en tiempo real para obtener:
  - **`pos->getBpm()`:** Sincroniza automáticamente el **Arpegiador**, el **Modulation/Control Sequencer** y los **LFOs con Tempo Sync** (corcheas, semicorcheas, tresillos, puntillos) al tempo exacto del proyecto DAW.
  - **`pos->getIsPlaying()` y `pos->getPpqPosition()`:** Detecta el flanco de arranque del transporte del DAW (`!wasHostPlaying_ && isPlaying`) para alinear y reiniciar limpiamente la fase del secuenciador/arpegiador al compás del proyecto cuando el usuario pulsa *Play* en el DAW ([`ABDMS2000/Source/Core/SynthEngine.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Core/SynthEngine.cpp#L719-L748)).

---

## 5. Automatización de Parámetros, Gestos, Capa de Traducción de 3 Dominios y Arquitecturas de Síntesis

### 5.1. Registro, Gestos de Automatización (`beginChangeGesture` / `endChangeGesture`) y Sincronización Host ↔ UI

> **SSOT:** la semántica de gestos de automatización vive en [`PARAMETER_GESTURES.md`](../integration/PARAMETER_GESTURES.md) §2–§5 y las carpetas DAW / agrupación por `semanticRole` en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.4 (`PluginWrapper` en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) sustituye a APVTS para proyectos nuevos según `ADR-010`).

- Garantizar notificación al host y sincronización bidireccional Host ↔ WebUI sin bucles de retroalimentación al reproducir automatización.

### 5.2. Capa de Abstracción y Traducción de 3 Dominios (`Wire` ↔ `Normalized/UI` ↔ `Physical DSP Domain`)

> **SSOT:** las identidades matemáticas (`Exp`, `Pow`, `SymBipolar`, `Lut`), la regla de continuidad $C^1$ sin codo (§4.3), las 6 funciones `noexcept` y la prohibición de números mágicos (`/127.0f`, `/255.0f`) en DSP viven en [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4 y [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md).

#### 5.2.1. Curvas Bipolares Sin Codo en el Centro
> **SSOT:** migrado a [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.3.

### 5.3. Requisitos de Arquitectura DSP para Síntesis Sustractiva y Síntesis Granular / Basada en Muestras
1. **Síntesis Sustractiva / Virtual Analog (`ABDEep`, `ABDMS2000`, `ABDJUNiO601`):**
   - `[x]` ✅ **Osciladores Limitados en Banda (Anti-Aliasing `PolyBLEP`):** Prohibido generar ondas de sierra o pulso/cuadrada mediante discontinuidades matemáticas ingenuas (`phase < 0.5 ? 1 : -1`), ya que pliegan armónicos por encima de Nyquist hacia la banda audible. Todos los osciladores VA deben utilizar corrección polinómica de escalón limitado en banda (`abd::synth::PolyBLEP` en `ABDShared::SynthCore` / [`VAOscillator.h`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/DSP/Oscillators/VAOscillator.h)) o tablas mip-mapped band-limited (`DWGSOscillator`).
   - `[x]` ✅ **Suavizado de Parámetros por Muestra (`SmoothedValue` / 1-Pole Smoother):** Los parámetros continuos susceptibles de automatización rápida desde el DAW (`filterCutoff`, `masterVolume`) deben suavizarse muestra a muestra dentro de la voz o bus maestro para evitar *zipper noise*.
2. **Síntesis Granular y Motores Basados en Muestras (`ABDNeural`, `DspGranularDelay` en `ABDShared::DspEffects` y futuros sintes granulares):**
   - `[x]` ✅ **Intercambio Lock-Free de Muestras desde Hilo Secundario (`std::atomic<SampleBuffer*>`):** Jamás cargar o decodificar archivos de audio (`.wav`/`.flac` por *drag & drop* o preset) en el hilo de audio (`processBlock`). La lectura y decodificación se ejecutan siempre en un hilo trabajador secundario y el nuevo buffer inmutable se publica al motor de audio mediante un intercambio atómico de punteros libre de bloqueos.
   - `[x]` ✅ **Pool Pre-Asignado de Voces y Granos (*Object Pooling* sin `new`/`delete`):** Pre-reservar en el constructor o en `prepareToPlay()` un array fijo de granos (`std::array<Grain, kMaxGrains>`, p. ej. 256–512 granos simultáneos) y reciclarlos activando/desactivando su flag `active` en lugar de alojar memoria en `processBlock`.
   - `[x]` ✅ **Envolvente de Grano por Tabla de Búsqueda Precalculada (*Window LUT*):** Calcular la ventana de amplitud del grano (`Hann`, `Gaussian`, `Tukey`, `Blackman`) una única vez al inicializar en una LUT estática (`std::array<float, 2048>`) y leerla por indexación/interpolación en cada muestra en lugar de invocar `std::sin()` o `std::exp()` cientos de veces por muestra.

### 5.4. Sincronización Masiva de Parámetros y Supresión de Reentrancia (Bulk Parameter Sync & Callback Reentrancy Guard)
- `[x]` ✅ **Flag Atómico de Transacción en Carga Masiva (`isBatchUpdating` / `isSyncingPreset`):** Al sincronizar el APVTS desde el motor DSP o restaurar bancos (`syncApvtsFromDspEngine`), el bucle que invoca `setValueNotifyingHost()` para cientos de parámetros debe estar blindado por un flag atómico `std::atomic<bool> isSyncingPreset_ { true };`.
- `[x]` ✅ **Supresión de Eco Reactivo Host ↔ UI ↔ DSP:** Durante la sincronización masiva, los listeners de parámetros no deben reenviar eventos redundantes hacia la WebUI ni al motor DSP. Las colas de cambios pendientes de la UI deben drenarse y purgarse atómicamente antes y después de la transacción.

---

## 6. Persistencia de Estado en el DAW (`getStateInformation` / `setStateInformation`), Presets `.vstpreset`, Bancos en RAM y Sanitización

- `[x]` ✅ **Validación previa de buffer y tamaño mínimo antes de deserializar:** `setStateInformation(data, sizeInBytes)` debe comprobar defensivamente `data != nullptr` y `sizeInBytes >= kMinimumStateSizeBytes` antes de invocar `getXmlFromBinary()`. Si el blob está truncado o es inválido, abortar sin crash y cargar el preset por defecto de forma segura.
- `[x]` ✅ **Validación y Clamping Estricto en Selección de Bancos y Programas:** En comandos MIDI de `Program Change` o cálculo de slots (`bank * 100 + prog`), validar rigurosamente que el índice resultante pertenezca al rango válido del catálogo (`slot >= 0 && slot < totalPresets`), evitando accesos fuera de límites a arrays o memorias de presets.
- `[x]` ✅ **Serialización XML binaria con etiqueta de versión (`version = 1`):**
  - En [`ABDEep/Source/Plugin/PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PluginProcessor.cpp#L241-L251) y [`ABDMS2000/Source/Plugin/PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L224-L250), `getStateInformation()` guarda una instantánea atómica de todo el `APVTS` (`apvts.copyState()`) con `version = 1`, el índice y nombre del programa activo (`currentProgramIndex`, `currentProgramName` / `presetName`) y la configuración asociada al proyecto.
- `[x]` ✅ **Restauración exacta del sonido editado en la mezcla (*Dirty Patch Preservation*):**
  - Al reabrir un proyecto del DAW o cargar un `.vstpreset` / `.fxp`, `setStateInformation()` restaura primero los valores exactos de los 292+ parámetros del `APVTS` (`apvts.replaceState(newTree)`) y actualiza solo el índice/nombre del programa activo (`setActiveProgramIndex`), **sin volver a volcar encima el preset de fábrica original**. Así, cualquier ajuste fino de knobs hecho por el usuario en su canción se conserva al 100%.
- `[x]` ✅ **Persistencia del Banco de Memoria RAM Completo dentro del Proyecto DAW (`bankDataBlob`):**
  - En sintetizadores con memoria RAM de programas editable o integrable con SysEx/BankManager (como [`ABDMS2000/Source/Plugin/PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L233-L241)), `getStateInformation()` serializa también los 128 programas del banco activo en Base64 (`bankDataBlob`, ~36 KB). Si el usuario importó un banco `.syx` o escribió parches con `WRITE` durante su sesión, al abrir el proyecto del DAW en otro estudio u ordenador recupera tanto el sonido actual como su banco de 128 programas de trabajo.
- `[x]` ✅ **Persistencia de mapeos MIDI Learn en el proyecto del DAW (`midiLearnJson`):**
  - Además de `localStorage`, [`bridge-midi-learn_storage.js`](file:///d:/desarrollos/ABDSynths/ABDEep/WebUI/js/bridge-midi-learn_storage.js#L38-L70) sincroniza los mapeos MIDI Learn con `setMidiLearnState` / `getMidiLearnState` en C++, conservando las asignaciones CC del proyecto.
- `[x]` ✅ **Sanitización defensiva anti-`NaN`/`Inf` y auto-curación al restaurar estado:**
  - En [`ABDEep`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/Plugin/PluginProcessor.cpp#L284-L294) y [`ABDMS2000`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L266-L285), tras `apvts.replaceState(newTree)`, se recorren todos los `RangedAudioParameter` y cualquier valor no finito (`NaN`/`Inf`) o fuera de $[0, 1]$ se restaura a `getDefaultValue()` antes de tocar los filtros IIR del motor DSP.
- `[x]` ✅ **Sincronización inmediata Host ↔ WebUI al restaurar estado o cambiar programa desde el DAW (`updateHostDisplay` + `onStateRestored`):**
  - Tanto al terminar `setStateInformation()` (cargar proyecto o `.vstpreset` del DAW) como en `setCurrentProgram(index)` (cambiar de preset desde el desplegable nativo de la cabecera del DAW), el procesador invoca `updateHostDisplay()` y `notifyStateRestored()` ([`PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L85-L101)), lo que dispara `bridge_->sendFullParamSync()` y `bridge_->sendPresetCatalog()` en [`PluginEditor.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginEditor.cpp#L123-L131) para que todos los knobs, faders, drawers y el LCD de la WebUI reflejen al instante el nuevo estado.
- `[x]` ✅ **Exposición de programas al navegador nativo del DAW (`getNumPrograms`, `getCurrentProgram`, `setCurrentProgram`, `getProgramName`, `changeProgramName`):**
  - `ABDEep` expone los 1,024 programas (8 bancos × 128) y `ABDMS2000` expone los 128 programas (`A.01..H.16`) del banco activo en [`PluginProcessor.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Plugin/PluginProcessor.cpp#L75-L120).

---

## 7. Expresión MIDI, Timing Sample-Accurate, Aftertouch Polifónico y MPE

- `[x]` ✅ **Renderizado MIDI Sample-Accurate (despacho en `metadata.samplePosition` exacto):** En [`ABDEep/Source/DSP/SynthEngine.cpp`](file:///d:/desarrollos/ABDSynths/ABDEep/Source/DSP/SynthEngine.cpp#L179-L315) y [`ABDMS2000/Source/Core/SynthEngine.cpp`](file:///d:/desarrollos/ABDSynths/ABDMS2000/Source/Core/SynthEngine.cpp#L765-L865), cada evento MIDI (`NoteOn`, `NoteOff`, `PitchWheel`, `CC`, `Aftertouch`) se despacha en el índice de muestra exacto (`metadata.samplePosition`) dentro del bloque de audio, logrando jitter cero e independencia total del tamaño de buffer del DAW.
- `[x]` ✅ **Soporte completo de controladores continuos y velocidades:**
  - `Velocity` (Note-On) y `Release Velocity` (Note-Off) como fuentes en la matriz de modulación.
  - `Pitch Wheel` bipolar ($[-1.0, +1.0]$).
  - `CC#1` (Mod Wheel), `CC#2` (Breath Controller), `CC#4` (Foot Controller), `CC#11` (Expression Pedal).
  - `CC#64` (Sustain Pedal) con retención física real de notas (*sustain latch*), verificado por tests unitarios.
- `[x]` ✅ **Channel Pressure (Aftertouch monofónico) Y Polyphonic Key Pressure (Aftertouch polifónico):** Soportados en `SynthEngine.cpp`.
- `[~]` ⚠️ **Soporte MPE (*MIDI Polyphonic Expression* por canal / VST3 Note Expression):** Opcional para modos expandidos (*Advanced*) con controladores Roli Seaboard / LinnStrument.

### 7.1. Máquina de Estados MIDI para NRPN / RPN y Aislamiento de Controladores Compuestos
- `[x]` ✅ **Ciclo de vida cerrado y reseteo obligatorio en controladores compuestos:** Los decodificadores de NRPN (`CC#99`, `CC#98`, `CC#6`, `CC#38`) deben operar como una máquina de estados determinista. El estado interno debe resetearse formalmente a valores inválidos (`0x7F`) ante:
  1. `CC#121` (*Reset All Controllers*).
  2. `CC#123` (*All Notes Off*).
  3. `Program Change` / `Bank Select`.
  4. Secuencias incompletas o tiempo límite de inactividad (`500 ms` timeout).
- `[x]` ✅ **Aislamiento estricto por canal MIDI:** Prohibido compartir variables globales o persistentes de NRPN entre canales; cada canal MIDI debe mantener su propia máquina de estados independiente para evitar contaminación cruzada de parámetros.
- `[x]` ✅ **NRPN de Alta Resolución (14 bits / 16.384 pasos) y Direccionamiento Estándar (`nrpnMsb` / `nrpnLsb`):**
  - Los sintetizadores deben soportar control continuo de 14 bits mediante pares NRPN MSB/LSB declarados en el catálogo de parámetros (`nrpnMsb = index >> 7`, `nrpnLsb = index & 0x7F`), eliminando el escalonamiento audible (*zipper noise*) en barridos de filtro y modulaciones complejas.

### 7.2. Sistema Canónico de MIDI Learn y Mapeo Semántico Transversal (`semanticRole`)
- `[x]` ✅ **Mapeo Many-to-Many ($N:M$) con `abd::hw::MidiLearnManager`:**
  - Soporte de 1-a-$N$ (macro control físico para múltiples destinos) y $N$-a-1 (múltiples controladores para un destino) sin asignación dinámica de memoria en el hilo de audio.
- `[x]` ✅ **Resolución Semántica Transversal (`semanticRole`):**
  - El sistema de mapeo de controladores físicos (`MidiLearnManager` y `midiLearnStore.js`) debe ser capaz de enlazar asignaciones por su rol semántico estándar (`FilterCutoff`, `AmpEnvAttack`, `MasterVolume`, `MasterPan`, etc.), permitiendo que una plantilla física de controlador hardware funcione inmediatamente al cambiar de instrumento en la suite ABDSynths sin necesidad de reconfigurar mapeos índice por índice.
- `[x]` ✅ **Feedback Visual Canónico e Iconografía de Rol en UI:**
  - Los cajones de MIDI Learn (`midiLearnDrawer`) y menús contextuales deben mostrar los nombres legibles e iconografía asociada al rol semántico en lugar de códigos numéricos crudos o etiquetas abreviadas heredadas del hardware antiguo.

---

## 8. Ciclo de Vida del Editor (`AudioProcessorEditor` / WebView2), Escalado y Foco

- Destrucción headless limpia sin punteros colgantes (`Timer` detenido y callbacks limpiados) y sin secuestrar el foco de teclado del DAW (`setWantsKeyboardFocus(false)` / `NEEDS_KEYBOARD_FOCUS FALSE`).
- **SSOT de layout y caché WebView2:** layout `100vh` / `mountFitStage` en [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5 y aislamiento `UserDataFolder` en [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) (`S11.3`).

### 8.2. Paridad Funcional Hardware, Modos con Impacto DSP Real y Diagnóstico Multi-Punto (440 Hz + Scope)

> **SSOT:** regido por [`PATRON_DUAL_ENGINE_SANCTUARY.md`](PATRON_DUAL_ENGINE_SANCTUARY.md), [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) §5.3 (nunca prefijo `"Skin"` en modos), [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](../integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) y [`SCOPE_INTEGRATION_GUIDE.md`](../integration/SCOPE_INTEGRATION_GUIDE.md).

---

## 9. Metadatos VST3, Identidad Única y Multi-Arquitectura Nativa (64-bit x64 / ARM64 / Apple Silicon)

> **SSOT:** empaquetado, `PluginWrapper` (`CLAP` -> `VST3` / `AUv2` / `VST2` / Standalone), `CMAKE_OSX_ARCHITECTURES "x86_64;arm64"` y categoría `"Instrument" "Synth"` viven en [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md).

---

## 10. Validación Automatizada (`pluginval`, Unit Tests, Benchmarks y Fuzzing)

> **SSOT:** criterio vigente **`pluginval --strictness-level 10`** (nivel 5 histórico), matriz de tests C++/benchmarks (`< 50 %` CPU / `0 allocs`), fuzzing Vitest y flujo CI en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §1–§2.

### 10.1. Criterio vigente: `pluginval` a strictness 10 con timeout de 120 s
Véase [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §1 (`--strictness-level 10 --skip-gui-tests --timeout-ms 120000 --output-dir reports --validate`, compuerta de informe `.txt` y `Start-Process -Wait`).

---

## 📊 Matriz Comparativa VST3 de la Suite `ABDSynths` (5 auditados + `ABDAxionikVS`)

Esta tabla refleja el estado real auditado en el código fuente de los 5 repositorios hermanos en `d:\desarrollos\ABDSynths\` (incluyendo todas las mejoras aplicadas en `ABDMS2000`). `ABDAxionikVS` se añadió a la suite con posterioridad a esta matriz: su estado verificado va aparte, en la sección «Estado auditado de `ABDAxionikVS`», justo debajo:

| Criterio VST3 / Tiempo Real | `ABDEep` (DeepMind 12) | `ABDMS2000` (MS2000) | `ABDCZ101` (CZ-101) | `ABDNeural` (NEURONiK) | `ABDJUNiO601` (Juno-106/60) |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. `ScopedNoDenormals` en `processBlock`** | ✅ Sí (`PluginProcessor` + `SynthEngine`) | ✅ Sí | ✅ Sí | ⚠️ Parcial (en voces, **falta al inicio de `processBlock`**) | ✅ Sí |
| **2. Zero-Allocation en `processBlock` (verificado)** | ✅ Sí (`0 allocs` auditado con `operator new` hook) | ✅ Sí (`ScopeTap` SPSC + `sysExReplies_.reserve(16)`) | ❌ No (`juce::MidiBuffer filteredMidi` local por bloque) | ✅ Sí (`scratchBuffer_` pre-reservado + Pool fijo) | ❌ No (búsquedas por string y llamadas síncronas) |
| **3. Hilo de audio 100% libre de locks bloqueantes** | ✅ Sí (`AbstractFifo` SPSC + doble buffer `TelemetryBuffer` / `AudioThreadSnapshot` + `ScopeTap`) | ✅ Sí (`ScopeTap` SPSC + `AudioThreadSnapshot<T>`) | ❌ No (`juce::ScopedLock sl(midiCollectorLock)` bloqueante 2 veces en `processBlock:693,713`) | ✅ Sí (100% atómicos sin mutexes) | ❌ No (`sendSynchronousChangeMessage()` desde el hilo de audio en `PluginProcessor:614`) |
| **4. Silencio Dinámico / Idle CPU Suspension** | ✅ Sí (voces idle `1.37%` CPU + bypass FX + cola dinámica `0.05s`/`5.0s`) | ✅ Sí (voces idle + suspensión FX tras `idleTailSamplesRemaining_`) | ⚠️ Voces sí, FX siempre activos | ✅ Sí | ⚠️ Voces sí, Chorus siempre activo |
| **5. `getPlayHead()` (`BPM` + `isPlaying` + `ppqPosition`)** | ✅ Sí (`getBpm()` + `getIsPlaying()` + `getPpqPosition()` → Arp, Seq y LFO Arp Sync) | ✅ Sí (`getBpm()` + `getIsPlaying()` + `getPpqPosition()` → Arp, ModSeq y LFOs) | ❌ No consulta `getPlayHead()` | ❌ No consulta `getPlayHead()` | ✅ Sí (BPM + `isPlaying` → Arp) |
| **6. MIDI Sample-Accurate + Suavizado Anti-Zipper en VCF** | ✅ Sí (sub-bloque en `samplePosition` + `smoothedCutoffHz`) | ✅ Sí (despacho en `samplePosition` exacto + `smoothedCutoffNorm_` por muestra) | ⚠️ Nivel de bloque | ✅ Sí (`SmoothedValue`) | ⚠️ Nivel de bloque |
| **7. `getTailLengthSeconds()` y `setLatencySamples(0)`** | ✅ Sí (dinámico `0.05 s`/`5.0 s`, latencia `0`) | ✅ Sí (`2.5 s`, latencia `0`) | ✅ Sí (`8.0 s`, latencia dinámica) | ❌ Devuelve `0.0 s` pese a tener Reverb/Delay | ✅ Sí (`14.0 s`, latencia `0`) |
| **8. `processBlockBypassed()` limpio (corta notas)** | ✅ Sí (`panic()` + `resetMidiControllers()` + limpia cola) | ✅ Sí (`engine_.allNotesOff()` + reset wheels + limpia canales/MIDI) | ❌ No implementado (deja notas colgadas) | ❌ No implementado (deja notas colgadas) | ✅ Sí (`panic()` + limpia buffer) |
| **9. `beginChangeGesture` / `endChangeGesture` en WebUI** | ✅ Sí (conectado en todos los faders/knobs C++ ↔ JS) | ✅ Sí (`bridgeCore.js` + `BridgeActions.cpp` + todos los wrappers `ABD*`) | ❌ No se invoca desde la WebUI | ✅ Sí (`ParameterBridge` + `XYPad`) | ✅ Sí (`BridgeActions`) |
| **10. Capa de Abstracción de 3 Dominios (`Wire ↔ Norm ↔ Natural DSP`)** | ✅ Sí (`ParameterConversion.gen.h` + curvas calibradas Hz/ms/dB) | ✅ Sí (`parameters-spec.json` → `ParameterRegistry.gen` + LUTs ROM `MS2000FirmwareTables.h`) | ✅ Sí (`ParameterRegistry.gen` + tablas tarifas CZ) | ✅ Sí (`ParameterDescriptors` + calibración S950) | ⚠️ Parcial (conversión dispersa sin codegen unificado) |
| **11. `getNumPrograms()` / `.vstpreset` + Sync Host ↔ WebUI** | ✅ Sí (1,024 programas: 8 bancos × 128) | ✅ Sí (128 programas `A.01..H.16` del banco activo + sync WebUI) | ✅ Sí (`presetManager.getNumPresets()`) | ⚠️ Stub (`1` programa vacío) | ✅ Sí (`PresetManager`) |
| **12. Persistencia DAW (`getStateInformation`) + `bankDataBlob` + Anti-NaN** | ✅ Sí (XML `version=1` + `midiLearnJson` + sanitización anti-NaN/Inf + `onStateRestored`) | ✅ Sí (XML `version=1` + `bankDataBlob` 128 progs + sanitización anti-`NaN`/`Inf` + `onStateRestored`) | ⚠️ Binario/JSON propio (`StateSerializer`) | ✅ Sí (XML + sanitización anti-NaN/Inf ejemplar) | ✅ Sí (XML `Juno106State`, sin sanitización anti-NaN) |
| **13. Ventana VST3 Redimensionable (`setResizable` + Aspect Ratio + `fitStage`)** | ✅ Sí (`setResizable` + aspect ratio `1200/768` + `mountFitStage`) | ✅ Sí (`setResizable` + aspect ratio `1080/680` + `mountFitStage`) | ✅ Sí (`setResizable` + `mountFitStage`) | ✅ Sí (`setResizable` + `mountFitStage`) | ❌ En `WebViewEditor.cpp` (activo) es fijo `1200x560` sin `setResizable` |
| **14. `CC#64` (Sustain) + Aftertouch (`ChannelPressure` / `Aftertouch`)** | ✅ Sí (CC#64 + Aftertouch polifónico por voz + Channel Pressure) | ✅ Sí (CC#64 en `VoiceManager` + `ChannelPressure`/`Aftertouch` en `SynthEngine`) | ⚠️ Solo monofónico | ⚠️ Global (no por voz) | ⚠️ Solo Channel Aftertouch global |
| **15. Multi-Arquitectura Nativa (`x64`/`ARM64` + macOS Universal `x86_64;arm64`)** | ✅ Sí (`CMAKE_OSX_ARCHITECTURES "x86_64;arm64"` + `x64`/`ARM64`) | ✅ Sí (`CMAKE_OSX_ARCHITECTURES "x86_64;arm64"` + `x64`/`ARM64`) | ⚠️ Solo host arch | ⚠️ Solo host arch | ⚠️ Solo host arch |
| **16. `pluginval` automatizado en CI** | ✅ Sí (`.github/workflows/pluginval.yml`, strictness 5+) | ✅ Sí (`pluginval.yml`, strictness 5) | ✅ Sí (`pluginval.yml`, strictness 5) | ✅ Sí (`pluginval.yml`, strictness 5) | ❌ Sin workflow CI activo |

### Estado auditado de `ABDAxionikVS` (6.º sintetizador, auditoría 2026-11-07)

`ABDAxionikVS` (Hartmann Neuron / NeuronVS) entró en la suite después de redactarse esta matriz, de ahí que las tablas de las secciones 2 y 3 sigan describiendo 5 proyectos. Su estado se verificó sobre el código del repositorio y no sobre estimaciones:

| Criterio | Estado en `ABDAxionikVS` |
| :--- | :--- |
| `ScopedNoDenormals` en `processBlock` | ✅ `Source/PluginProcessor.cpp:388` |
| Codegen del registro de parámetros | ✅ `Scripts/registry_generator.js --check` → `ParameterRegistry.gen.h` (445 params) |
| `DspSources.cmake` anti-deriva nativo ↔ WASM | ✅ Compartido con `wasm/` |
| Tests WebUI (Vitest) | ✅ En verde (p. ej. 33/33 en `tests/bank_category_parity.test.ts`) |
| `getTailLengthSeconds()` | ✅ Cola calculada del Master FX (`[430..444]`): repeticiones a −60 dB del Delay maestro y RT60 del FDN 8×8 de la Reverb, ponderado por mezcla wet (`Source/PluginProcessor.cpp`) |
| `setLatencySamples()` | ✅ `setLatencySamples(0)` explícito en `prepareToPlay()` |
| `getPlayHead()` (`BPM` / `isPlaying` / `ppqPosition`) | ✅ Capturado en cada bloque; el flanco de arranque del transporte (Play o loop/seek) realinea la fase del LFO global y del Master Mod FX (`DspEngineFacade::resetModulationPhase()`) |
| `pluginval` automatizado en CI | ✅ `.github/workflows/pluginval.yml` (`--strictness-level 10 --skip-gui-tests --timeout-ms 120000`, ver §10.1), además de `.github/workflows/ci.yml` (`tsc + vitest` + guard del puente). En verde en GitHub Actions ([run `42424775480`](https://github.com/ajabadia/ABDAxionikVS/actions/runs/42424775480), `SUCCESS`). El workflow instala el SDK de WebView2 por NuGet (JUCE lo exige para `NEEDS_WEBVIEW2`), lanza `pluginval.exe` con `Start-Process -Wait` porque al ser un ejecutable de subsistema GUI PowerShell no bloquea con `&`, y exige un informe `.txt` no vacío para no dar por buena una ejecución que no llegó a validar |

Criterios auditados: **todos cerrados**. Verificado en local con compilación limpia del VST3, 18/18 tests de `DspEngineFacadeTests` y pluginval 1.0.4 (entonces con strictness 5 — nivel histórico, hoy el criterio es strictness 10 con `--timeout-ms 120000`, ver §10.1; `SUCCESS`, con latencia `0` y cola `0,93 s`, coherentes con `setLatencySamples(0)` y `getTailLengthSeconds()`), y en GitHub Actions con el workflow `pluginval` en verde ([run `42424775480`](https://github.com/ajabadia/ABDAxionikVS/actions/runs/42424775480)).

## 11. Distribución Portable: WebView2 Estático y Recursos Embebidos (`S11.1`–`S11.12`)

> **SSOT:** las reglas normativas `S11.1`–`S11.12` (incluyendo `dumpbin`, `UserDataFolder`, `0 __FILE__`, `juceaide`, lista cerrada MIME, [`webviewAssetsGate.mjs`](../../Code/WebView2Bridge/testing/webviewAssetsGate.mjs), recursos secundarios y flags reproducible de VS 18 BuildTools / SDK `10.0.26100.0`) se consolidaron en [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](../integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) §0, junto con [`PLUGIN_WRAPPER_DRY_STANDARD.md`](PLUGIN_WRAPPER_DRY_STANDARD.md) y [`ADR-003`](../decisions/ADR-003-2026-integration-puente-telemetria.md).

---
---

# PARTE II — Estándares Propios de `ABDSynths`, Adopción de `ABDShared` y Contratos de Módulos Transversales

Además de los estándares VST3 universales, el ecosistema **`ABDSynths`** cuenta con el repositorio transversal **`ABDShared`** ([`D:\desarrollos\ABDSynths\ABDShared`](file:///d:/desarrollos/ABDSynths/ABDShared)) y **`ABDBankManager`**. Ningún sintetizador debe mantener copias locales divergentes ("forks") de componentes que ya existen en `ABDShared`.

---

## 1. Catálogo Completo de `ABDShared` y `ABDBankManager`

> **SSOT:** el inventario de módulos C++/WebUI vive en [`MODULE_CATALOG.md`](MODULE_CATALOG.md), la integración CMake/npm en [`INTEGRATION_GUIDE.md`](../integration/INTEGRATION_GUIDE.md), y los contratos individuales en cada guía SSOT (`LIVE_SYSEX_INSPECTOR.md`, `BANK_MANAGER_INTEGRATION.md`, `ABOUT_DIALOG.md`, `STYLES_GUIDE.md`, `SYNTH_NAVBAR.md`, `WEB_FRONTEND_FRAMEWORK.md`).

### 1.1–1.3 Resumen de Contratos de Integración (Punteros SSOT)
- **Targets C++ (`CMake`) y módulos WebUI:** véanse [`MODULE_CATALOG.md`](MODULE_CATALOG.md) §1 y [`INTEGRATION_GUIDE.md`](../integration/INTEGRATION_GUIDE.md) §2–§3.
- **LiveSysExInspector (`createLiveSysExInspector`):** véase [`LIVE_SYSEX_INSPECTOR.md`](../ui-ux/LIVE_SYSEX_INSPECTOR.md).
- **Bank Manager (`bankwebui://` + `allowedModels` + bridge):** véase [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md).
- **AboutDialog + `ABDShared::AutoUpdater`:** véase [`ABOUT_DIALOG.md`](../ui-ux/ABOUT_DIALOG.md) §3.
- **Estilos, temas, `bg_tile512.webp` y adaptadores CSS:** véase [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md).
- **SynthNavBar y pila `<dialog>`:** véanse [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md) y [`WEB_FRONTEND_FRAMEWORK.md`](../ui-ux/WEB_FRONTEND_FRAMEWORK.md).

---

## 2. Matriz de Adopción de Estándares Propios y `ABDShared` entre los 5 Sintetizadores Auditados

> `ABDAxionikVS` aún no tiene columna propia en esta matriz: los 20 criterios no se han auditado uno a uno. Lo verificado hasta ahora está en la sección «Estado auditado de `ABDAxionikVS`» (calidad VST3) y en el protocolo de verificación (§4).

| Estándar Propio / Módulo `ABDShared` | `ABDEep` | `ABDMS2000` | `ABDCZ101` | `ABDNeural` | `ABDJUNiO601` |
| :--- | :---: | :---: | :---: | :---: | :---: |
| **1. `DspSources.cmake` (Anti-Deriva Nativo ↔ WASM)** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí |
| **2. `ABDShared::SynthCore` (C++: Osc/Env/LFO/VoiceAlloc/ModMatrix)** | ✅ Sí (completo vía headers shim) | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Parcial (`ArpeggiatorJuno`, `EnvelopeCurves`) |
| **3. `ABDShared::DspCore` (C++: Filtros TPT/ZDF y `DspMath`)** | ✅ Sí (Juno/Moog/MS20 VCF + HPF) | ✅ Sí | ✅ Sí (`DspCz101Filter`) | ✅ Sí | ✅ Sí (`DspJunoVCF`, `DspJunoHPF`) |
| **4. `ABDShared::DspEffects` (C++: Algoritmos FX)** | ✅ Sí (35 efectos delegados; `FXEngine`/`FXSlot` contenedor local) | ✅ Sí (`DspMS2000*`) | ✅ Sí | ✅ Sí | ✅ Sí (`JunoBBD`) |
| **5. `ABDShared::WebView2Bridge` (C++: ResourceProvider + `bankwebui://`)** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ❌ Usa `WebViewEditor` local |
| **6. `ABDShared::SynthCore::AudioThreadSnapshot<T>` (Lock-Free)** | ✅ Sí (doble buffer SPSC `TelemetryBuffer` + `AudioThreadSnapshot`) | ✅ Sí (ejemplar) | ❌ No | ⚠️ Usa `std::atomic` directos | ❌ No |
| **7. `ABDShared::ScopeCore` + `@abdsynths/scope` (Osciloscopio en vivo)** | ✅ `ScopeTap` C++ (`Master` + `PreFX`) + ⚠️ `panel_oscilloscope*.js` en UI | ✅ Sí (`ScopeTap` + `@abdsynths/scope` + `pushScopeSamples` a 30 Hz) | ⚠️ Local | ⚠️ Local | ⚠️ Local |
| **8. `ABDBankManager` (`ABDBankManagerCore` + UI + Filtrado por Contrato)** | ⚠️ Usa `BankFileReader.cpp` + `WebUI/js/components/bank-manager.js` local | ✅ Sí (`ABDBankManagerCore` + filtrado `korg-ms2000`/`korg-microkorg` + bridge bidireccional) | ✅ Sí (`ABDBankManagerCore`) | ✅ Sí (`ABDBankManagerCore`) | ❌ Usa `PresetManager` local |
| **9. `ABDShared::AudioComparator` (Comparador A/B C++)** | ✅ Sí (`ABDShared::AudioComparator` enlazado en CMake vía headers shim) | N/A | N/A | N/A | N/A |
| **10. `ABDShared::AutoUpdater` + `createAboutDialog` conectados** | ✅ Sí (`ABDShared::AutoUpdater` en `PluginProcessor` + `createAboutDialog` en WebUI) | ✅ Sí (`ABDShared::AutoUpdater` en `BridgeActions` + `createAboutDialog` en `app.js`) | ✅ Sí | ⚠️ Parcial | ❌ No |
| **11. `@abdsynths/midi-keyb` (UX2.4: HOLD + RETRIG + Glissando + QWERTY)** | ✅ Sí (hereda UX2.4 completo) | ✅ Sí (integrado en `keyboardSection.js` + `kbd-hold-btn` + `kbd-retrig-btn`) | ✅ Sí (`CZ101_PRESET`) | ✅ Sí | ❌ Teclado local antiguo (`ui-keyboard.js`) |
| **12. `@abdsynths/shared/components` (`mountFitStage`)** | ✅ Sí | ✅ Sí | ✅ Sí | ✅ Sí | ❌ No |
| **13. `@abdsynths/shared/components` (`LiveSysExInspector` con dump completo)** | ✅ Sí (compartido + dump hardware completo 291B DeepMind 8-to-7 + diff reactivo) | ✅ Sí (compartido + dump hardware completo 254B/260B `encodeHardwareProgram254`) | ✅ Sí (usa el compartido) | N/A | ❌ No |
| **14. `@abdsynths/shared/components` (`Knob`/`Slider`/`LcdPanel`/`SynthNavBar`)** | ⚠️ Usa controles locales (`knobs.js`, `script_ui_sliders.js`, `script_lcd_core.js`) | ✅ Sí (centralizado con gestos DAW `beginGesture`/`endGesture`) | ✅ Sí | ✅ Sí (referente full-stack) | ❌ Local |
| **15. `@abdsynths/shared/styles` (Cascada 3 niveles + `bg_tile512.webp`)** | ✅ Sí (`tokens.css` + `themes/deepmind.css` + componentes `@abdsynths/shared/styles`) | ✅ Sí (`tokens.css`, `themes/ms2000.css`, adaptadores y `backgrounds.css`) | ✅ Sí | ✅ Sí | ❌ CSS local antiguo |
| **16. `ABDShared::HardwareMidiDetect` + `HardwareMidiPicker` / `StudioTopology`** | ⚠️ Detección MIDI propia | ✅ Sí (`midiConfigModal.js` conectado en cabecera y puente C++) | ✅ Sí | ⚠️ Parcial | ❌ No |
| **17. Inyector de Diagnóstico 440 Hz Multi-Punto + Scope** | ✅ Sí (`DiagnosticTonePoint`: Off / Pre-Filter / Pre-Amp / Pre-FX / Pre-Master / Post-Master + `ScopeTap`) | ✅ Sí (`ToneTapPoint`: Off / Pre-Filter / Pre-Amp / Pre-FX / Post-FX + Scope) | ❌ No | ❌ No | ❌ No |
| **18. Benchmark Zero-Allocation C++ (`operator new` hook)** | ✅ Sí (`ABDEep_Benchmarks`, referente de la suite) | ✅ Sí (`ABDMS2000_Benchmarks` + `ctest --ci`) | ❌ Falta portar | ❌ Falta portar | ❌ Falta portar |
| **19. Codegen `ParameterRegistry` + Capa de 3 Dominios (`Wire ↔ Norm ↔ DSP`)** | ✅ Sí (referente de la suite) | ✅ Sí (`parameters-spec.json` → `ParameterRegistry.gen` + LUTs ROM) | ✅ Sí | ⚠️ Manual en C++ (`ParameterDescriptors.cpp`) | ⚠️ Parcial (lee APVTS por string en `processBlock`) |
| **20. Validador `RoundTrip` SysEx (`encode(decode(bytes)) == bytes`)** | ✅ Sí (`RoundTripValidator.cpp` + `fuzz_roundtrip.js`) | ✅ Sí (`decodeHardwareProgram254` ↔ `encodeHardwareProgram254` 254B/260B) | ✅ `SysExRoundTripTest` | ✅ `PresetRoundTripTest` | ⚠️ Tests básicos sin fuzzer |

---

## 3. Catálogo de Buenas Prácticas, Prácticas Mejorables y Malas Prácticas (Anti-Patrones)

Esta sección resume las lecciones aprendidas de auditar los 5 sintetizadores para saber **qué exportar de `ABDEep` y `ABDMS2000` a los demás** y **qué unificar opcionalmente en `ABDEep`**.

### 3.1. Buenas Prácticas (Resumen con Enlaces SSOT)

- **Zero-Allocation en audio (`0 allocs`), `AudioThreadSnapshot`, `ScopeTap`, `DiagnosticProbe` 440 Hz:** Parte I §1–§2, [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](../integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) y [`SCOPE_INTEGRATION_GUIDE.md`](../integration/SCOPE_INTEGRATION_GUIDE.md).
- **Codegen `ParameterRegistry` y 3 Dominios (`Wire`/`Norm`/`Domain`) + `SymBipolar`:** [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md).
- **SysEx Round-Trip (`encode(decode(bytes)) == bytes`) y sanitización anti-`NaN`:** [`ABDSYNTHS_SYSEX_SPEC.md`](../specs/ABDSYNTHS_SYSEX_SPEC.md) y Parte I §6.
- **Ergonomía `@abdsynths/midi-keyb` (`HOLD`/`RETRIG`/QWERTY):** [`KEYBED_WEBVIEW2_INTEGRATION.md`](../integration/KEYBED_WEBVIEW2_INTEGRATION.md).
- **Higiene RE y código 100 % inglés:** [`GUIA_CREACION_SINTETIZADORES.md`](GUIA_CREACION_SINTETIZADORES.md) §4.8.
- **Modularidad WebUI (`main < 150 L`, `UnitKit` / `WebFrame v2`):** [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) y [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md).

---

### ⚠️ 3.2. Consolidación DRY Completada y Opcional en `ABDEep`

En `ABDEep` ya se han completado las integraciones críticas con `ABDShared`:
- ✅ **`ABDShared::AudioComparator`** enlazado en CMake vía headers shim (`Source/Calibration/AudioABComparator.h`, `AudioABVerdictEngine.h`).
- ✅ **`ABDShared::AutoUpdater` + `createAboutDialog`** conectados de extremo a extremo (`PluginProcessor`, `PluginEditor_NativeFunctions.cpp`, `webview_juce_core.js`, `settings_modal_core.js`).
- ✅ **`createLiveSysExInspector` (`@abdsynths/shared/components`)** con volcado hardware completo de 291 bytes DeepMind 12 (empaquetado 8-a-7 en offset 10), diff reactivo al mover controles e importación bidireccional.
- ✅ **Motor 100% Lock-Free + `abd::synth::AudioThreadSnapshot` + `ABDShared::ScopeCore::ScopeTap` + Inyector 440 Hz Multi-Punto (`DiagnosticTonePoint`) + `getTailLengthSeconds()` dinámico + Multi-Arquitectura `x86_64;arm64`.**
- ✅ **Cascada CSS `@abdsynths/shared/styles`** (`tokens.css`, `themes/deepmind.css`, `components/*`).

Quedan únicamente como migraciones estructurales opcionales de UI:
1. **Migrar el widget visual de osciloscopio (`panel_oscilloscope*.js`) a `@abdsynths/scope`:**
   - El motor C++ de `ABDEep` ya alimenta `masterScopeTap` y `preFxScopeTap` (`ABDShared::ScopeCore::ScopeTap`), conservando `getAudioWaveform()` para `panel_oscilloscope.js`.
2. **Adoptar `ABDBankManager` (`ABDBankManagerCore` + `@abdsynths/bank-manager-ui`):**
   - `ABDEep` utiliza su gestor de 8 bancos × 128 programas (`Source/Core/BankFileReader.cpp` + `WebUI/js/components/bank-manager.js`), que puede migrarse a `ABDBankManagerCore` + `bankwebui://` con filtrado por contrato `behringer-deepmind12`.
3. **Adoptar `ABDShared::HardwareMidiDetect` + `HardwareMidiPicker`:**
   - Opcional para unificar el selector visual de puertos MIDI con `ABDMS2000` y `ABDCZ101`.

---

### ❌ 3.3. Malas Prácticas / Anti-Patrones Críticos (Qué Corregir en los Otros Sintetizadores de la Suite)

Estos anti-patrones **ya han sido eliminados en `ABDEep` y en `ABDMS2000`**, pero siguen presentes en otros repositorios hermanos (`ABDCZ101`, `ABDNeural`, `ABDJUNiO601`) y deben corregirse usando `ABDEep` y `ABDMS2000` como referencia:

1. **❌ Mutex Bloqueante y Redimensionado de Buffer en `processBlock()` (`ABDCZ101`):**
   - En `ABDCZ101/Source/PluginProcessor.cpp:693,713`: adquiere dos veces `const juce::ScopedLock sl(midiCollectorLock)` (bloqueante) y crea un `juce::MidiBuffer filteredMidi` local en la pila que reserva memoria en el heap. *(En `ABDMS2000` ya se migró a `ScopeTap` SPSC lock-free y `sysExReplies_.reserve(16)`).*
2. **❌ Llamadas Síncronas a la UI y Búsquedas por String en `processBlock()` (`ABDJUNiO601`):**
   - En `ABDJUNiO601/Source/Core/PluginProcessor.cpp:458,464`: llama dos veces seguidas a `midiMessageCollector.removeNextBlockOfMessages(...)` en el mismo bloque (perdiendo eventos MIDI en la primera llamada).
   - En `PluginProcessor.cpp:526,614`: al recibir un Program Change en el hilo de audio, llama a `sendSynchronousChangeMessage()`, bloqueando el hilo de audio hasta que el hilo de UI responde.
   - En `PluginProcessor.cpp:365-391`: busca parámetros por literal `String` (`*apvts.getRawParameterValue("...")`) decenas de veces por bloque en lugar de cachear los punteros `std::atomic<float>*`.
3. **❌ Rutas Absolutas de Desarrollador Hardcodeadas en el Binario (`ABDJUNiO601`):**
   - En `ABDJUNiO601/Source/UI/WebView/WebViewEditor.cpp:38-41`: busca `juce::File("d:\\desarrollos\\ABDSynths\\ABDJUNiO601\\Source\\UI\\WebUI")` en producción antes de usar `BinaryData`. Debe migrarse a `ABDShared::WebView2Bridge` + bundle de Vite como en `ABDEep` y `ABDMS2000`.
4. **❌ Falta de `beginChangeGesture` / `endChangeGesture` en Controles WebUI (`ABDCZ101`):**
   - Mover knobs en `ABDCZ101` llama solo a `setValueNotifyingHost` sin abrir ni cerrar el gesto de automatización, impidiendo grabar automatización en modo *Touch* / *Latch* en DAWs profesionales. *(En `ABDMS2000` ya ha sido corregido en `bridgeCore.js`, `BridgeActions.cpp` y todos los componentes `ABD*`).*
5. **❌ Falta de `processBlockBypassed()` (`ABDCZ101`, `ABDNeural`) y `getTailLengthSeconds() == 0` (`ABDNeural`):**
   - Activar el bypass del DAW mientras suenan notas deja voces colgadas indefinidamente en esos sintetizadores. *(En `ABDMS2000` ya se implementó `processBlockBypassed()` y `getTailLengthSeconds() = 2.5s`).*
6. **❌ Fuga de Estado NRPN sin Reset ni Timeout:**
   - Mantener variables persistentes `nrpnMsb_`, `nrpnLsb_` sin reseteo tras `Reset All Controllers` o cambio de programa, provocando que secuencias truncadas corrompan los parámetros siguientes.
7. **❌ Monolitos en WebUI y Acceso por Bracket Notation (`main.ts` > 1000 líneas):**
   - Concentrar todo el bootstrap, estado global mutable (`window.__*`) y manipulación del DOM en un único archivo, y saltarse la encapsulación accediendo a propiedades internas vía `navbar['callbacks'].onAction()`.
8. **❌ Stubs Engañosos en UI y Tests con Skip Silencioso:**
   - Dejar botones con `alert("Not implemented in preview")` o pruebas unitarias que hacen `if (!fileExists) return;` pasando en verde falsamente sin ejecutar ninguna aserción real.

---

## 4. Protocolo de Verificación Estándar (Puntero SSOT)

> **SSOT:** la secuencia local en 6 pasos (`check:registry`, `npm test`, `build.bat`, `UnitTests`, `*_Benchmarks` y `pluginval --strictness-level 10 --timeout-ms 120000`) vive en [`PLUGINVAL_Y_CONVENCIONES_CI.md`](PLUGINVAL_Y_CONVENCIONES_CI.md) §1 y §1.2.
> **Compatibilidad Legacy VST 2.4 / Win32 / V-Machine:** consultar [`COMPATIBILIDAD_LEGACY_VST2_VMACHINE.md`](COMPATIBILIDAD_LEGACY_VST2_VMACHINE.md).
