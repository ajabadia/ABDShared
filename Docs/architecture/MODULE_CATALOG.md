# Catálogo de módulos compartidos: ABDShared

> **Tipo:** Referencia  
> **Alcance:** Inventario de módulos C++20 y WebUI en `ABDShared` (`Code/`, `Components/`, `Assets/`, `Contracts/`)  
> **Estado:** 🟡 Vigente (`2026-12-14` — incorpora `§14` con primitivas `P4-01..P4-24` y `ADR-011`, además de `Code/PluginWrapper/` y deprecación de JUCE según [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md); las secciones §1–§9 conservan el corte analítico original con marcas de entrega en línea)

> **⚠️ Nota de actualización (`2026-12-08`):** Para nuevos desarrollos y builds `dry/` sin JUCE, el módulo de entrada oficial es [`Code/PluginWrapper/`](../../Code/PluginWrapper/PluginWrapper.cmake) (`CLAP` + `clap-wrapper` VST3/AUv2 + `CHOC` WebView/JSON + `miniaudio` + `libremidi` + `Vst2Wrapper`). `Code/WebView2Bridge/` queda deprecado para mantenimiento legacy.

Objetivo: tener un mapa de lo que ya hay, qué interfaz usa cada cosa, y qué sigue duplicado o fuera de shared, para poder añadir piezas nuevas (filtros, osciladores, sumadores, carcasas UI, etc.) sin duplicar y con una forma compatible entre familias.

Este fichero es REFERENCIA DE INVENTARIO, no especulación. Donde diga "cliente observable" o "shim", se refiere a lo que existe en esta rama, no a lo que se podría asumir. Donde no haya evidencia de consumo real, el catálogo lo deja como "no confirmado" en lugar de inventarlo.

---

## 1. Módulos actuales de ABDShared

### 1.1 DspCore — base de síntesis libre de JUCE

Ruta: `Code/DspCore`
Namespace: `abd::dsp`

**Archivos y qué aporta:**

- `DspCore.h` — barrera de inclusión canónica, `AudioBuffer<float>` propio libre de JUCE (port literal de `juce::AudioBuffer`, con getters/setters, `getWritePointer`, etc.), `FreeFrame` (interfaz de cuadro libre) y compatibilidad de namespace.
- `DspMath.h` — trascendentes deterministas sin libm: sin, cos, atan, tanh, log2, exp2, pow con polinomios fijos; el objetivo es eliminar la dependencia de libm de la plataforma para mantener paridad nativo <-> WASM.
- `DspDebug.h` — utilidades de depuración.
- `DspLeakedObjectDetector.h` — detector de fugas portable.
- `DspMidiBuffer.h`, `DspMidiMessage.h` — mensajes MIDI puros sin JUCE.
- `DspResonantFilter.h` — filtro resonante TPT de etapa, con AGC de auto-oscilación.
- `DspTb303DiodeLadder.h` — filtro escalera de diodos TB-303 de 4 polos sobremuestreado 2x con diezmador polifásico (`Tb303DiodeLadderFilter`, cumple `IsFilterStage`).
- `DspEmaxHChipFilter.h` — filtro dual cascada biquad `Q2.14` H-Chip compartido por Emax II y EOS, con LUT `512` `cos(theta)` @ `39.0625 kHz`, *slew* `>> 6` en dominio logarítmico propio (radio/ángulo) y ganancia DC unitaria (`EmaxHChipFilter`, cumple `IsFilterStage`).
- `DspCem3320Vcf.h` — filtro paso-bajo OTA-C de 4 polos inspirado en CEM3320 (`abd::dsp::Cem3320Vcf`), sobremuestreo interno 2x, topología TPT/ZDF, compensación de graves `OUT4 - α·OUT2` y saturación Padé 3/3 (consumido por `ABDPro008` vía shim `Pro008Vcf3320.h`).

**Contrato clave (leyendo el header):**

- `ResonantFilterStage`:
  - `void prepare(double sampleRate) noexcept`
  - `void reset() noexcept`
  - `void setCutoff(double hz) noexcept`
  - `void setResonance(double amount) noexcept`
  - `void setCutoffAndResonance(double hz, double amount) noexcept`
  - `double processSample(double input) noexcept`
  - `double getBandPower() const noexcept`
  - `double getDamping() const noexcept`
  - `double getBaseDamping() const noexcept`
  - `double getResonance() const noexcept`
  - `double getCutoff() const noexcept`

**Lo que no incluye aquí:** un biquad clásico genérico por defecto. Ahí están etapas TPT, no un filtro multimodo genérico.

---

### 1.2 SynthCore — bloques de síntesis básicos

Ruta: `Code/SynthCore`
Namespace: `abd::synth`

**Archivos y qué aporta:**

- `ADSREnvelope.h/.cpp` — generador ADSR exponencial, por muestra.
- `EnvelopeCurves.h` — curvas de envolvente.
- `LFO.h/.cpp` — LFO 1 y 2 con sincronización de teclado y tempo.
- `PortamentoGlide.h/.cpp` — generador de deslizamiento de tono.
- `PolyBLEP.h` — antifilterado de fase para osciladores.
- `OscillatorFamily.h` — EL CONTRATO de la familia de osciladores (idioma + rasgo `IsOscillator` + `processBlock`).
- `OscVcoMinMg.h/.cpp` + `OscVcoMinMgProfile.h` — el miembro de CIRCUITO (rampa integrada con reinicio) y su perfil medido, como datos.
- `OscPolyBlep.h` — el miembro de FASE (acumulador de fase sobre el PolyBLEP de arriba).
- `MultiWavePolyBlepOsc.h` — generador PolyBLEP multifunción simultáneo (Saw + Tri + Rect con PWM) y reporte de fracción de *wrap* sub-muestra para *hard-sync* (`abd::synth::multiWavePolyBlepSample`, consumido por `ABDPro008`).
- `DualCurveAdsr.h` — envolvente ADSR analógica dual Lineal/Exponencial con soporte configurable de objetivo negativo (*under-shoot*) en Decay/Release (`abd::synth::DualCurveAdsr`, consumido por `ABDPro008`).
- `OscHalfbandDecimator.h` — la decimación de media banda que usa el VCO al sobremuestrear (herramienta, no miembro).
- `VoiceAllocator.h` — asignación polifónica sin dependencia de UI.
- `ModMatrix.h` — matriz de modulación genérica sin políticas de producto.
- `AudioThreadSnapshot.h` — utilidad de muestreo del hilo de audio.
- `DSPUtils.h` — utilidades DSP.

**Contrato clave (leyendo los headers):**

#### ADSREnvelope

- `void prepare(double sampleRate) noexcept`
- `void reset() noexcept`
- `void setAttack(float attack0to1) noexcept`
- `void setDecay(float decay0to1) noexcept`
- `void setSustain(float sustain0to1) noexcept`
- `void setRelease(float release0to1) noexcept`
- `void setHardwareMS2000Mode(bool enabled) noexcept` — activa la tabla ROM exacta `kMS2000RomEnvelopeIncrementQ23[128]` (`0x27D54`, `1,000 ms .. 3,7992 s` @ 48 kHz) y el umbral de corte de cola del DSP56362 (`P:$0A52` / `P:$0A74`).
- `bool isHardwareMS2000Mode() const noexcept`
- `void noteOn(float velocity = 1.0f) noexcept`
- `void noteOff() noexcept`
- `float getNextSample() noexcept`
- `float getCurrentLevel() const noexcept`
- `bool isIdle() const noexcept`
- `EnvelopeStage getStage() const noexcept`

#### LFO

- `void prepare(double sampleRate) noexcept`
- `void reset(float initialPhase = 0.0f) noexcept`
- `void setFrequencyHz(float freqHz) noexcept`
- `void setTempoSync(bool enabled, int syncNoteIdx = 4) noexcept`
- `void setBpm(double bpm) noexcept`
- `void setWaveformLFO1(LFOWaveform wave) noexcept`
- `void setWaveformLFO2(LFOWaveformLFO2 wave) noexcept`
- `void setKeySyncMode(int mode) noexcept`
- `void setHardwareMS2000Mode(bool enabled) noexcept` — desbloquea el rango audio-rate de `LFO2` (`0x29BE8`, hasta `194,90 Hz` en knob 127 y `500 Hz` con modulación) y la onda `Square+` unipolar `[0.0, +1.0]` del DSP56362 (`P:$053B`).
- `bool isHardwareMS2000Mode() const noexcept`
- `void triggerKeySync(bool isFirstTimbreNote) noexcept`
- `void resetPhase() noexcept`
- `float getNextSample(float frequencyModulationOctaves = 0.0f) noexcept`
- `float getCurrentValue() const noexcept`
- `static float syncNoteToMultiplier(int idx) noexcept`

#### PortamentoGlide

- `void prepare(double sampleRate) noexcept`
- `void reset(float initialMidiNote = 60.0f) noexcept`
- `void setTargetNote(float targetMidiNote, bool glideEnabled) noexcept`
- `void setGlideTime(float timeParam0to1) noexcept`
- `float getNextPitchSemitones() noexcept`
- `float getCurrentPitch() const noexcept`

#### PolyBLEP

- `static float getResidual(float t, float dt) noexcept`
- `static float getResidualIntegrated(float t, float dt) noexcept`

#### VoiceAllocator

Plantilla `VoiceAllocator<MaxVoices = 8>`:

- `void reset() noexcept`
- `void setPolyMode(PolyMode newMode) noexcept`
- `PolyMode getPolyMode() const noexcept`
- `void setStealPolicy(StealPolicy newPolicy) noexcept`
- `StealPolicy getStealPolicy() const noexcept`
- `std::vector<int> allocateNoteOn(int midiNote, float velocity)`
- `std::vector<int> allocateNoteOff(int midiNote)`
- `void allNotesOff() noexcept`
- `size_t getNumActiveVoices() const noexcept`
- `const VoiceState& getVoiceState(size_t index) const noexcept`
- `int findVoiceToSteal() const noexcept`
- `int findVoiceToSteal(const StealHint* hints, size_t hintCount, int incomingNote) const noexcept`
- `void commitAllocation(int slotIndex, int midiNote) noexcept`
- `void markSlotReleased(int slotIndex) noexcept`

Nota: `StealPolicy::Ms2000Ladder` ya existe como vocabulario en shared (política de robo de voz), lo que confirma que parte del vocabulario de tus synths ya vive aquí.

#### ModMatrix

Plantilla `ModMatrixT<kNumSlots, kZeroIdInert = true>`:

- `using ModSourceId = std::uint16_t`
- `using ModDestinationId = std::uint16_t`
- `struct ModRoute { source, destination, amount }`
- `struct ModDestinationDescriptor { id, label, parameterId, min, max, scale, perNote, replaces, engineMask }`
- `void clear() noexcept`
- `void setRoute(slotIndex, source, destination, amount) noexcept`
- `bool hasAnyRoute() const noexcept`
- `const ModRoute& getRoute(slotIndex) const noexcept`
- `void accumulate(sourceValues, sourceCount, destAccum, destCount) const noexcept`
- `float get(destination, sourceValues, sourceCount) const noexcept`

#### GrooveArpeggiator

Ruta: `Code/SynthCore/GrooveArpeggiator.h`
Clase: `abd::synth::GrooveArpeggiator`
Propósito: Arpegiador polirrítmico zero-alloc C++20 con soporte para VST3 y WebAssembly.

- `void prepare(double sampleRate) noexcept`
- `void reset() noexcept`
- `void setBpm(float bpm) noexcept`
- `void setResolution(GrooveArpResolution res) noexcept` (16 divisores de reloj: 1/1 a 1/32T)
- `void setSwing(float swingBipolar) noexcept` (-1.0 a +1.0)
- `void setGateLength(float gate01) noexcept`
- `void setOctaveRange(int octaves) noexcept` (1..4)
- `void setMotif(GrooveArpMotif motif) noexcept` (12 motivos: Up, Down, Alt1, Alt2, Random, AsPlayed, etc.)
- `void setStepMask(std::uint32_t mask, int patternLength = 16) noexcept`
- `void setAccentPattern(std::uint32_t mask, float accentGain = 1.3f) noexcept`
- `void setStrum(float strumMs) noexcept`
- `void setLatchMode(GrooveArpLatch latch) noexcept` (Off, Hold, LatchReArm)
- `void noteOn(int midiNote, float velocity) noexcept`
- `void noteOff(int midiNote) noexcept`
- `bool processBlock(int numSamples, std::vector<GrooveArpEvent>& outEvents) noexcept`

---

### 1.3 DspEffects — motor de efectos compartidos

Ruta: `Code/DspEffects`
Namespace: `abd::dsp`
Modelo: motor sin política + catálogo inyectado + etapas inyectadas.

**Archivos y qué aporta:**

- `FxRegistry.h` — contrato de efecto y catálogo.
- `FxSlot.h` — ranura de efecto con mezcla wet/dry propia.
- `FxEngine.h` — motor de 4 ranuras y 9 topologías.
- `EffectPolicy.h` — política inyectada en efectos (etapas por plantilla, sin vtables en el lazo).
- `BasicAdapters.h` — adaptador de parámetros (normalizado <-> físico).
- Perfiles por dispositivo:
  - `profiles/JunoBbdProfile.h`
  - `profiles/JunoBbdJ106Profile.h`, `profiles/JunoBbdJ60Profile.h`
  - `profiles/MS2000EqProfile.h`
  - `profiles/Re201Profile.h`
  - `profiles/ReverbProfile.h`
  - `profiles/RolandGsMc303FxProfile.h`
- Motores por efecto:
  - `DspMultiBusFxRack.h`
  - `DspChorus.h`, `JunoBBD.h`
  - `DspDelay.h`, `MultiHeadEcho.h`
  - `DspReverb.h`, `DspSchroederReverb.h`, `DspFdnReverb.h`, `DspZitaReverb.h`
  - `DspSaturation.h`
  - `Phaser4.h`
  - `RingMod.h`
  - `ShelfFilter.h`
  - `CascadeShelfEq.h`
  - **Familia Roland LA-50 / MT-32 / JV-880 / GS / MC-303 (`fxId 61..67`):**
    - `DspRolandBossReverb.h` (LA-50 / MT-32 Boss Reverb MB87136, 32 programas)
    - `DspRolandMultiChorus.h` (LA-50 Multi-Chorus / Flanger / Tremolo / Dimension, 8 modos)
    - `DspRolandToneEq.h` (LA-50 Parametric Tone EQ)
    - `DspRolandJvReverb.h` (JV-880 / GS PCM Reverb & Delay, 8 algoritmos)
    - `DspRolandJvChorus.h` (JV-880 / GS Stereo Chorus, 8 modos, LFO 24-bit tri)
    - `DspRolandGsDelay.h` (GS / MC-303 3-Tap System Delay, 10 macros + LUT hardware)
  - **Familia Korg MS2000 DSP56362 (extraídos del microcódigo v1.07 `P:$0834–$10A7`, agnósticos al sample rate e integrados en el rack multibus con `fxId 68..73`):**
    - `DspMS2000ChorusFlanger.h` (`P:$0F50–$0F95`: Stereo Chorus/Flanger con LFO triangular parabólico en contrafase L/R y cuantización DRAM de 16 bits).
    - `DspMS2000Ensemble.h` (`P:$0F96–$0FE8`: Stereo 3-Phase Ensemble con suma mono `0.35`, LFO trifásico $120^\circ$ + shimmer `0.20` y matriz `0.8 / -0.4 / -0.2`).
    - `DspMS2000Phaser.h` (`P:$105D–$10A7`: Stereo 4-Stage Phaser con LFO cuadrático en contrafase L/R).
    - `DspMS2000Delay.h` (`P:$0FE9–$105C`: Stereo / Cross / L-R Delay con suavizado exponencial de 1 polo del tiempo de retardo y filtro HF de 1 polo en el retorno).
    - `DspMS2000VoiceDistortion.h` (`P:$0834–$0890`: Clipper hardware de 24 bits $\times 256$ + biquad de cabina de 2.º orden adaptado por transformada bilineal).
    - `DspMS2000ShelfEq.h` (`P:$08B0–$08E7`: 2-Band 1st-Order Shelving EQ con ganancia post-acumulador $\times 4$ y saturación `Q23`).
- Etapas de carácter:
  - `characters/JunoBbd.h`
  - `characters/DiodeBridge.h`
  - `characters/TapeColour.h`
  - `characters/BbdNoise.h`

**Contrato clave (leyendo los headers):**

#### FxRegistry

- `struct FxParamSpec { name, minValue, maxValue, defaultValue, skew, steps }`
- `struct FxEffectInfo { name, displayName, numParams, params, create, process, setParam, setAllParams, reset, destroy }`
- `FxCreateFn`, `FxProcessFn`, `FxSetParamFn`, `FxSetAllParamsFn`, `FxDestroyFn`, `FxResetFn`
- `float fxNormalise(const FxParamSpec&, float physical) noexcept`
- `float fxDenormalise(const FxParamSpec&, float normalised) noexcept`
- `const FxEffectInfo* fxEffectAt(const FxEffectInfo*, int count, int index) noexcept`
- `const FxEffectInfo* fxFindEffect(const FxEffectInfo*, int count, const char* name) noexcept`
- `kFxMaxParams = 12`
- `kFxNumSlots = 4`

#### FxSlot

- `void prepare(sampleRate, numChannels, maxBlockSize, catalogue, size) noexcept`
- `void setType(int) noexcept`
- `int getType() const noexcept`
- `bool isActive() const noexcept`
- `void setParameter(index, normalised) noexcept`
- `float getParameter(index) const noexcept`
- `bool isParameterTouched(index) const noexcept`
- `void setGain(gain) noexcept`
- `float getGain() const noexcept`
- `void setMix(mix) noexcept`
- `float getMix() const noexcept`
- `void reset() noexcept`
- `void process(AudioBuffer<float>&, numSamples) noexcept`
- `const FxEffectInfo* getEffectInfo() const noexcept`

#### FxEngine

- `void prepare(sampleRate, numChannels, maxBlockSize) noexcept`
- `void setCatalogue(catalogue, size) noexcept`
- `FxSlot& getSlot(int) noexcept`
- `const FxSlot& getSlot(int) const noexcept`
- `void setRouting(FxRouting) noexcept`
- `FxRouting getRouting() const noexcept`
- `void setMode(FxMode) noexcept`
- `FxMode getMode() const noexcept`
- `void setSendLevel(float) noexcept`
- `float getSendLevel() const noexcept`
- `void setFeedbackGain(float) noexcept`
- `float getFeedbackGain() const noexcept`
- `void reset() noexcept`
- `void process(AudioBuffer<float>&, numSamples) noexcept`
- `void processStereoPath(AudioBuffer<float>&, available) noexcept`
- `void processMonoPath(AudioBuffer<float>&, available) noexcept`

Rutas: Series, ParallelFront, ParallelPairs, FullParallel, DualSeriesParallel, SeriesSplitMiddle, ParallelPairsSeries, ParallelFrontSeries, SeriesChainPlusOne, SeriesWithFeedback.
Modos: Insert, Send, Bypass.

#### EffectPolicy

- `CharacterStage { prepareSampleRate, getSampleRate, reset }`
- `NullStage : CharacterStage { processSample(x,=,=) noexcept }`
- Contrato de etapa POR CONVENCIÓN: `prepareSampleRate` + `getSampleRate` + `reset` + `processSample(float, ...) -> float`.
- Inyección por plantilla, SIN vtable en el lazo de audio.

---

### 1.4 LutDSP — motor de evaluación LUT / respuesta medida

Ruta: `Code/LutDSP`
Namespace: `abd::lutdsp`
Dependencia externa: tablas `AbdBatchedPoint` alineadas producidas por ABDAudioLab.

**Archivos y qué aporta:**

- `LutEvaluatorSimd.h` — evaluador SIMD 1D/2D con interpolación bilineal.
- `AnalogLutFilterModule.h` — módulo polifónico de evaluación LUT (8 voces SIMD) con suavizado exponencial balístico.
- `VoiceAllocator.h` — re-exportación compat de SynthCore/VoiceAllocator.
- `VoiceDispersionModel.h` — modelo de dispersión de voz.
- Modelos LUT (`models/`):
  - `lut_mock_va_synth_moog_ladder.h` — **filtro Moog 24 dB/oct (4-pole ladder), tabla LUT 32 puntos** (junto a `.json` de metadatos).
  - `lut_roland_juno106_ir3109_vcf.h` — filtro IR3109 Juno-106 (tabla LUT).
  - `lut_casio_cz101_phase_distortion_resonant.h` — resonante de distorsión de fase CZ-101 (tabla LUT).
  - `lut_roland_aira_bitrazer_filter.h` — filtro Aira Bitrazer (tabla LUT).
  - `lut_manual_eurorack_vcf_diode_ladder.h` — ladder de diodo EuroRack manual (tabla LUT).
  - `lut_behringer_pro800_cem3320_vcf.h` — CEM3320 Pro800 (tabla LUT).
  - `OfficialLutModels.h` — registro canónico de modelos oficiales.

**Contrato clave (leyendo los headers):**

#### LutEvaluatorSimd

- `struct alignas(16) AbdBatchedPoint { p1, p2, mu, sigma, sec_mu, sec_sigma, thd_percent, reserved }`
- `enum class LutMetric { PrimaryMean, PrimaryStdDev, SecondaryMean, SecondaryStdDev, ThdPercent }`
- `class LutEvaluator1DSimd`:
  - `void loadLutData(const std::vector<float>&)`
  - `int getLutSize() const noexcept`
  - `float getScaleFactor() const noexcept`
  - `bool isEmpty() const noexcept`
  - `__m128 evaluateSingleValueSimd(__m128) const noexcept`
  - `float evaluateSingle(float) noexcept`
  - `void processBlockSimd(float*, numSamples) const noexcept`
  - `void processStereoBlockSimd(float* left, float* right, numSamples) const noexcept`
- `LutEvaluatorSimd::evaluateBilinear4Voices(p1_4x, p2_4x, lut, gridSize, metric)` y `evaluateBilinear8Voices`.

#### AnalogLutFilterModule

- `void setSmoothingTime(timeMs, sampleRate) noexcept`
- `void setVoiceParameters(voiceIndex, p1, p2) noexcept`
- `void snapVoiceParameters(voiceIndex, p1, p2) noexcept`
- `float getVoiceParam1Current(voiceIndex) const noexcept`
- `float getVoiceParam2Current(voiceIndex) const noexcept`
- `void processPolyphonicBlock(voiceOutputs[], numSamples, lut, gridSize, metric = LutMetric::PrimaryMean) noexcept`

**Nota importante:** esto no es una interfaz unificada de "filtro". Es un motor de evaluación LUT. Para poder "plugar" un filtro LUT en un synth hace falta una interfaz por encima que exija cutoff/resonance/params unificados. Hoy no la tiene LutDSP en shared; eso es parte de lo que hay que decidir.

---

### 1.5 Otros módulos compartidos transversales consolidados

En `ABDShared/Code/CMakeLists.txt` se publican como targets canónicos con namespace `ABDShared::`:

- **AudioComparator (`ABDShared::AudioComparator`)**:
  - Motor analítico C++ de comparación A/B para benchmarks de síntesis y emulación.
  - Incluye alineamiento temporal cruzado (`AudioABAlignmentEngine`), extracción de métricas espectrales (`SpectralMetricsExtractor`), motor de veredictos con tolerancias multi-métrica (`AudioABVerdictEngine`) y orquestador integral (`AudioABComparator`).
- **HardwareMidiDetect (`ABDShared::HardwareMidiDetect`)**:
  - Detección de interfaces MIDI físicas conectadas al host (`HardwareMidiDetector`), sondeo asíncrono y monitorización reactiva de puertos.
  - Recursos WebUI para el selector incrustados como datos binarios: `ABDShared::HardwareMidiPickerAssets` (producido con `juce_add_binary_data`).
- **StudioTopology (`ABDShared::StudioTopologyAssets`)**:
  - Interfaz interactiva de topología de cableado y ruteo de estudio para visualizadores web incrustados.
- **MidiKeyboardCpp (`ABDShared::MidiKeyboardCpp`)**:
  - Soporte de teclado virtual interactivo e integración con `WebView2Bridge`.
- **HardwareDrivers (`ABDShared::HardwareDrivers`)**:
  - Controladores hardware para sintetizadores (SysEx, NRPN, volcados de memoria y mapeos de controladores para CZ101, MS2000, DeepMind, etc.).
- **BankManager (`ABDShared::BankManager`)**:
  - Gestión de bancos de presets (`ABDBankManagerCore`, `FactoryContentLoader`, `Pro800Midi`, `hardwareMidiPipe`, `BankManagerWebViewAdapter`).
- **Scope (`ABDShared::ScopeCore`)**:
  - Analizador osciloscópico de señal de alta precisión (libre de JUCE en su núcleo de cálculo + adaptadores JUCE).
- **WebView2Bridge (`ABDShared::WebView2Bridge`)**:
  - Puente bidireccional IPC entre el motor C++ y las vistas WebUI basadas en Microsoft WebView2.
- **AutoUpdater (`ABDShared::AutoUpdater`)**:
  - Servicio en segundo plano para comprobación asíncrona de versiones y actualización transparente.

---

### 1.6 Diseño del build

- Cada módulo es un target independiente en `ABDShared/Code/CMakeLists.txt` (DspCore, SynthCore, DspEffects, LutDSP, AudioComparator, HardwareMidiDetect, etc.).
- Los consumidores los consumen con `add_subdirectory(ABDShared/Code)` y enlazan a los alias canónicos (`ABDShared::DspCore`, `ABDShared::SynthCore`, `ABDShared::AudioComparator`, etc.).
- Todos los módulos respetan la modularidad y el aislamiento de dependencias: las capas puras DSP no requieren JUCE, mientras que las capas de infraestructura hardware o WebUI enlazan únicamente los módulos requeridos (`juce_audio_basics`, `juce_audio_devices`, etc.).

---

## 2. Qué se usa hoy en cada synth (referencia por consumo observable)

Esto es un resumen de OBSERVACIÓN, no un inventario completo de cada producto. Donde no haya evidencia, no se afirma consumo.

- **ABDCZ101 (emulador CZ101):**
  Usa su propio DSP local (`Source/DSP/...`) y, en algunos casos, un shim local que hace `using DSP = abd::synth`. No usa DspResonant ni LutDSP directamente según lo observable; su filtro es su propia clase `ResonantFilter` local (no la TPT compartida). Su matriz de mod es una estructura local de 8 slots estilo ABDEep.

- **ABDEep (DeepMind 12):**
  Usa su propio engine JUCE; puede aprovechar el motor compartido FxEngine donde encaje, pero tiene su propia FXEngine con parámetros JUCE y matrices de efectos de 50. Tiene su propio filtro JunoVCF ZDF local y sus propias envolventes/LFO locales. Existe también `MoogLadderVCF.*` local en ABDEep (duplicado frente al Moog LUT de shared). La existencia del Moog LUT en shared no implica que el producto lo consuma hoy.

- **ABDMS2000 (emulador MS-2000):**
  Usa SynthCore (ADSREnvelope, LFO, PolyBLEP, PortamentoGlide, VoiceAllocator) a través de shims, y tiene su propio `MultiModeFilter` local. No usa DspEffects para sus efectos (tiene DelayFX, Equalizer, ModFX locales). Tiene su propio asignador/espaciador de voz local. El filtro Moog no usa el compartido hoy (tiene su propia implementación).

- **ABDOmegaUnified (módulos Omega):**
  Arquitectura modular WASM; cada módulo es un `.cpp` con ABI `omega_*`, sin consumo directo de SynthCore observable. Sus módulos ejemplo (vco/vcf/vca) son ZDF/PolyBLEP generados, no los bloques compartidos. El filtro actual es un **ZDF TPT OTA** (IR3109/80017A) en `modules/vcf/vcf.cpp`, no un Moog de tabla ni de circuito compartido.

- **ABDJUNiO601 (Juno-106):**
  Tiene su propio ADSR/LFO/Envelope local, su propio JunoVCF y coro BBD local. No consume SynthCore/LutDSP hoy (aunque el coro BBD está en DspEffects como `JunoBBD` y perfiles `JunoBbd*`, el synth tiene su propia implementación).

- **ABDNeural (NEURONiK):**
  Usa SynthCore/ModMatrix y SynthCore/VoiceAllocator, pero tiene su propio DSP de envolventes/filtros/osciladores locales (`AdditiveVoice`, `NeurotikEngine`, `FilterBank`, etc.). No usa DspEffects para sus efectos; tiene su propio catálogo.

- **ABDAudioLab:**
  Laboratorio integral de perfilado, calibración y benchmarking de sintetizadores. Retargeteado oficialmente a `ABDShared/Code` mediante CMake (`ABDShared::*`), consume `ABDShared::AudioComparator`, `ABDShared::HardwareMidiDetect`, `ABDShared::HardwareMidiPickerAssets`, `ABDShared::StudioTopologyAssets`, `ABDShared::ScopeCore`, y resuelve contratos centralizados en `ABDShared/Contracts` y assets en `ABDShared/Assets`. Además, es el generador canónico de las tablas LUT que consume `LutDSP`.

**Conclusión rápida:** la mayoría de los synths tienen sus propias copias locales de envolventes, LFOs, filtros y osciladores, con distintos niveles de cercanía a shared. SynthCore ya tiene los bloques básicos; lo que falta es confirmar cuánto se usan esos bloques realmente en cada synth y qué está duplicado en producto que podría venir de shared con un adapter mínimo.

---

## 3. Inventario de métodos firmados (para estandarización)

Esto es lo que sirve de contrato hoy en shared, con firma real. Sirve para saber qué es "compatible" si se quiere sustituir en un producto por shared: si la firma coincide, puede haber adapter sin cambiar el motor; si no, hay que decidir si estandarizar el producto o crear una nueva familia.

### 3.1 Envolventes (ADSR)

Interfaz compartida: `abd::synth::ADSREnvelope` — ver firma en §1.2.

### 3.2 LFO

Interfaz compartida: `abd::synth::LFO` — ver firma en §1.2.

Nota: el LFO compartido tiene dos familias de waveform (LFO1/LFO2) y soporte de sincronización de teclado/tempo. Los productos que esperan únicamente LFO con triángulo/cuadrada/etc. y sin sync pueden adaptarse sin problema.

### 3.3 Portamento / Glide

Interfaz compartida: `abd::synth::PortamentoGlide` — ver firma en §1.2.

### 3.4 Oscilador antifilterado

Interfaz compartida: `abd::synth::PolyBLEP` (estático, sin estado) — ver firma en §1.2.

Y la interfaz de la FAMILIA de osciladores (no el primitivo suelto):
`abd::synth::IsOscillator<T>` como rasgo de compilación sobre el contrato de
`OscillatorFamily.h`, con `OscVcoMinMg` y `OscPolyBlep` como miembros — ver §6.4.

### 3.5 Asignación de voz

Interfaz compartida: `abd::synth::VoiceAllocator<MaxVoices>` — ver firma en §1.2.

### 3.6 Matriz de modulación

Interfaz compartida: `abd::synth::ModMatrixT<N>` — ver firma en §1.2.

### 3.7 Filtro resonante TPT (etapa)

Interfaz compartida: `abd::dsp::ResonantFilterStage` — ver firma en §1.1.

### 3.8 Motor de efectos

- `FxEngine`: prepare, setCatalogue, getSlot, setRouting/getRouting, setMode/getMode, setSendLevel/getSendLevel, setFeedbackGain/getFeedbackGain, reset, process, processStereoPath, processMonoPath.
- `FxSlot`: prepare, setType/getType, isActive, setParameter/getParameter, isParameterTouched, setGain/getGain, setMix/getMix, reset, process, getEffectInfo.
- `FxRegistry`: fxNormalise, fxDenormalise, fxEffectAt, fxFindEffect, kFxMaxParams, kFxNumSlots.

### 3.9 Evaluación LUT / filtros por respuesta medida

- `LutEvaluator1DSimd`: loadLutData, getLutSize, getScaleFactor, isEmpty, evaluateSingleValueSimd, evaluateSingle, processBlockSimd, processStereoBlockSimd.
- `AnalogLutFilterModule`: setSmoothingTime, setVoiceParameters, snapVoiceParameters, getVoiceParam1Current, getVoiceParam2Current, processPolyphonicBlock.

---

## 4. Duplicación y huecos hoy

### 4.1 Cosas que ya están en shared y pueden reutilizarse directamente o casi

- ADSR exponencial (SynthCore).
- LFO con sync (SynthCore).
- Glide/Portamento (SynthCore).
- PolyBLEP (SynthCore).
- Asignación de voz polifónica + políticas de robo (SynthCore).
- Matriz de modulación genérica sin policy (SynthCore).
- Etapa filtro resonante TPT con AGC (DspCore).
- Motor de efectos con ranuras, mezcla, topologías y registro (DspEffects).
- Etapas de carácter y perfiles inyectados (DspEffects).
- Motor LUT SIMD y módulo polifónico LUT (LutDSP).
- Filtros modelo LUT ya precompilados: Moog, Juno IR3109, CZ, Aira Bitrazer, EuroRack diode ladder, Pro800 CEM3320 (LutDSP).

### 4.2 Cosas que siguen duplicadas / locales / sin interfaz unificada

- Cada synth tiende a llevar su propia versión de ADSR/LFO/filtro/oscilador, a veces por compatibilidad hacia atrás, a veces porque su API es distinta.
- **Filtro Moog:** existe en shared como LUT (`lut_mock_va_synth_moog_ladder`), pero la mayoría de los synths no lo usan (usan sus propios filtros o ZDF/TPT; ABDEep tiene además su propio `MoogLadderVCF` local). La referencia externa MinMg trae un modelo de circuito muy diferente que no está traducido a shared.
- **Filtros en general:** no hay interfaz unificada que englobe etapa TPT, tabla LUT y ecuación en tiempo real; cada familia está en su propio sitio con sus propias firmas.
- **Osciladores:** no hay interfaz unificada de VCO/DCO/wavetable/phase-distortion en shared. **(ENTREGADO el 2026-10-06: la familia de osciladores y sus dos miembros, ver §6.4.)**
- **Sumadores/mixers:** no hay interfaz unificada de mezcla de señales; cada voz arma su propia mezcla de osc/ruido.
- **UI de controles:** no hay un componente compartido de "control de panel" reutilizable entre synths. **(ENTREGADO el `2026-11-28`: `Components/UnitKit` + `Assets/styles/components/unit-kit.css`, con `UnitEngineShell`, `UnitFxShell`, `createManifestEnginePanel`, `createKitFxFaceplate`, `mountKitSpecCell` y `UnitBindingScope`; ver §13 y [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md).)**

---

## 5. MinMg (referencia externa) como caso de ejemplo a reescribir/traducir al nuevo sistema

### 5.1 Qué es

La referencia externa MinMg es un plugin en Rust (`D:/desarrollos/ABDSynths/_RESOURCES/ca-72-main`) que modela el circuito del Minimoog Model D (~1972-73) a partir de netlists SPICE y lo simula en tiempo real. Los bloques musicales de MinMg, en términos de familias futuras, son:

- **VCO** (`crates/ca72/src/vco.rs`, `expo.rs`): control exponencial de corriente, formas de onda múltiples (saw, triangle, shark tooth, square, rect, reverse saw), oversampling 1x-8x con decimadores halfband + blep, parámetros calibrados de ngspice (`CoreParams`, `ShaperParams`).
- **VCF** (`crates/ca72/src/vcf.rs`): ladder de Moog con control de corriente (nodo de control: cutoff, keyboard tracking 1/2, amount of contour, emphasis), tres modos de fidelidad (No Compromises / High Fidelity / Potato), prewarping, Newton por paso, integración trapezoidal/nystrom, tablas para el modo de plugin.
- **VCA**: modelo de circuito con control por contorno.
- **Contours**: ataque/decay/sustain para filtro y volumen, con modelo del circuito.
- **Noise**: blanco/pink/rojo, con modelo de circuito.
- **Keyboard circuit** (`keyboard.rs`): afinación, track-and-hold, glide, lowest-note priority, trigger.
- **Preamp** de entrada externa: acoplamiento, ganancia del lazo, lámpara.
- **Modulation mix**: mezcla del oscilador 3 con noise en la línea de modificación.
- **Panel/UI** (`crates/ca72-panel/`): SVG + renderer, knobs, selectors, rockers, wheels (`controls.rs`, `art.rs`).
- **Plugin params** (`crates/ca72-plugin/src/params.rs`): ids estables, unidades, skew, valores por defecto, conversión dial 0..1.

### 5.2 Lo que importa y lo que no para shared

Lo más portátil: el **MODELO DE AUDIO** (matemáticas/física/ecuaciones/transcripción de circuito).
Lo menos portable: la UI del plugin y el framework de host (nih-plug, baseview, resvg).

Las tablas, parámetros y curvas de MinMg son útiles como **REFERENCIA** y como posible base de perfiles, pero hay que decidir si se traducen como implementación de circuito, como tablas LUT/lookup, o como referencia documental.

### 5.3 La duda central del Moog

Shared **YA TIENE** un Moog, pero es LUT (respuesta medida/modelada en tabla). NO es el modelo de circuito de MinMg. MinMg aportaría una versión distinta (circuito resuelto paso a paso).

Entonces el Moog de MinMg no entra en shared "porque ya hay un Moog"; entra (o no) dependiendo de qué quieras que sea el Moog objetivo en shared:

- **Opción A:** como referencia de circuito + posible implementación C++ por circuito (fidelidad alta, más coste).
- **Opción B:** como tabla LUT (si la exactitud del circuito no es el objetivo).
- **Opción C:** no lo llevas, o lo dejas como referencia documental y usas lo que ya hay.

Esto afecta directamente a qué interfaz de filtro defines y qué implementación encaja.

---

## 6. Familias: situación ideal y propuesta de ejemplo nuevo

Criterio general: **estandarizar INTERFAZ POR FAMILIA, con el algoritmo/hardware como políticas/perfiles/tablas inyectadas.** Ese es el patrón que ya usa DspEffects (motor+perfil+etapa) y ModMatrix (genérico, sin vocabulario de producto).

### 6.1 Envolventes (ADSR/multietapa)

- **Ideal:** mismo ciclo de vida que SynthCore (prepare/reset/noteOn/noteOff/getNextSample), con unidades de tiempo/rates normalizadas y claridad de curva.
- **Ejemplo nuevo:** base de envolvente con dos modos (ADSR clásico y multietapa configurable), con perfil de curva por familia, sin imponer la política del producto en el motor.

### 6.2 LFO

- **Ideal:** waveform configurable, frecuencia en Hz (+ sync opcional teclado/tempo), salida por muestra. Distinguir LFO1/LFO2 si el producto los distingue.
- **Ejemplo nuevo:** LFO por instancia con waveform por enum y sync opcional; el motor no sabe quién lo consume; el producto pone la tabla de destinos/unidades/retrigger.

### 6.3 Glide/Portamento

- **Ideal:** target MIDI note + enabled, time normalizado, salida semitonos por muestra.
- **Ejemplo nuevo:** porta/glide genérico por voz, con unidades y modo de "target changed" claros.

### 6.4 Osciladores (VCO/DCO/Wavetable/Phase Distortion)

- **Ideal:** entrada de frecuencia (Hz o pitch escalado), forma de onda/tabla cambiable, (opcional) ancho/pulse-width/modulación, oversampling/anti-aliasing parametrizable, salida por muestra/bloque. Motor común: fase + forma/tabla + anti-aliasing parametrizable.
- **Ejemplo nuevo:** bloque oscilador genérico (fase + forma/tabla + anti-aliasing) + familias concretas que lo instancian con sus parámetros (VCO exponencial estilo MinMg, DCO, wavetable).

- **Estado: ENTREGADO (2026-10-06) — la familia y sus dos miembros.** El contrato
  vive en `Code/SynthCore/OscillatorFamily.h` (`abd::synth`) y fija el
  idioma: frecuencia en **Hz** (y cada pieza devuelve en `getFrequency()` la que
  de verdad da), formas con `OscWaveform { Sawtooth, Triangle, Rectangle, Sine }`,
  ancho de pulso 0..1 con el mismo significado en todos los miembros (0,5 =
  cuadrada), salida **bipolar y nominalmente ±1** (`oscNominalPeak`) y
  sobremuestreo pedido como factor 1/2/4/8. El contrato se comprueba **al
  compilar** con el rasgo `IsOscillator<T>` — igual que `IsFilterStage<T>` en los
  filtros: no hay clase base ni vtable en el lazo — y el `processBlock` (float y
  double) es de la familia, no de cada miembro. Los dos miembros:

  - **`OscVcoMinMg`** (`SynthCore/OscVcoMinMg.h` + `.cpp`): el miembro de
    **circuito**. Rampa integrada con reinicio por comparador (retardo que crece
    cuando la rampa se frena, techo que baja cuando corre, espera del transistor) y
    sus tres conformadores: diente de sierra, triángulo y rectángulo. **No tiene
    seno**, y lo dice (`supportsWaveform(Sine)` es `false` y `setWaveform` lo
    rechaza sin cambiar nada). Su hardware son **datos**:
    `SynthCore/OscVcoMinMgProfile.h` trae los números medidos del aparato
    (capacidad de temporización, umbral del Schmitt, tabla del retardo del
    comparador, pendiente del efecto Early, conformadores), y la transferencia
    **medida** del triángulo se puede inyectar entera con `setTriangleTable` (el
    perfil trae tres puntos: el pliegue y los dos extremos del barrido). Su puerta
    de circuito (`setTimingCurrent`) sigue abierta para modular en corriente.
  - **`OscPolyBlep`** (`SynthCore/OscPolyBlep.h`): el miembro de **fase**, sobre el
    `PolyBLEP` que ya existía. Da las cuatro formas, declara su propio tope (0,45
    de Nyquist) y dice que no sobresamplea porque ya está banda-limitado a 1x.

  Y un tercer fichero que **no es miembro de la familia sino su herramienta**:
  `SynthCore/OscHalfbandDecimator.h`, la decimación de media banda (taps
  dispersos, etapas cortas delante y la larga al final) que usa el VCO al
  sobremuestrear; es ajeno a la familia a propósito (solo sabe de muestras).

  **Por qué la familia vive en SynthCore y no en DspCore.** Las dos familias son
  gemelas en el contrato, no en el módulo: los primitivos de oscilador de este
  repo (`PolyBLEP`, `DSPUtils`) ya viven en SynthCore, y un oscilador no necesita
  el sustrato entero que un filtro sí usa (por eso la familia de filtros sí está
  en DspCore). Arrastrar aquí DspCore sería cambiar las dependencias de SynthCore
  por una curva de nota.

  **Qué de este 6.4 queda cubierto:** frecuencia en Hz (con la pieza diciendo la
  que de verdad da, no la que le pidieron), forma/tabla cambiable con lo que cada
  miembro declara que sabe hacer, ancho de pulso, anti-aliasing parametrizable
  (1/2/4/8 en el VCO con su diezmador) y salida por muestra y por bloque. **Qué
  no:** no hay contenedor de tiempo de ejecución que guarde "uno de los dos"
  (vive en el mismo sitio que en los filtros: el consumidor escribe el `switch` o
  elige con un `using`); al VCO le falta el seno y lo declara; y del convertidor
  exponencial de MinMg **no** se porta la cadena voltios->Hz ni sus derivadas de
  temperatura, porque el idioma de la familia es Hz y quien pide Hz ya ha
  recorrido ese camino: lo que sí se queda, porque es carácter y no calibración,
  es el efecto Early (la corriente cae al caer la rampa, y por eso la rampa es
  cóncava y el diente de sierra no es una recta).

  **Medido, no afirmado** (2097 comprobaciones de `ABDShared_SynthCore_Tests` en
  verde, salida 0): el error de frecuencia peor es **0,0071 %** de 55 Hz a 4 kHz y
  una octava es exactamente el doble de periodo; el idioma del ancho de pulso se
  cumple (0,20 -> 0,200 y 0,50 -> 0,499 del ciclo, y para conseguirlo hubo que
  encontrar que en una rampa cóncava la fase tiene que ser la fracción de
  **tiempo** y no de tensión: la mitad del recorrido en tensión cae en el 49,26 %
  del tiempo); el pliegue del triángulo cae donde la curva medida lo pone
  (≈49 % del ciclo) y se mueve donde diga una tabla inyectada; con una sierra de
  7 kHz el bin no-armónico de 16,1 kHz queda en 2,6e-2 a 1x y en 8,0e-7 a 8x; el
  diezmador deja pasar 1,0000 dentro de su banda y tapa a 1e-6 por encima del
  nuevo Nyquist; y la latencia que declara es 1,0 muestra a 1x y 23,75 a 8x.

  **Licencia:** la idea viene de un VCO de aparato **medido** cuya referencia está
  bajo **GPL**, y de ella no se copió ni una línea: el algoritmo está escrito de
  nuevo y lo único que viaja son los números medidos del instrumento, como perfil
  inyectado (un perfil son datos, igual que lo es la tabla de una respuesta
  medida).

### 6.5 Filtros (LP, multipaso, resonante, LUT, ecuación)

- **Ideal:** interfaz común de familia (`setCutoff`/`setResonance`/`prepare`/`reset`/`processSample` o `processBlock`), con implementaciones distintas dentro de la familia:
  - a) etapa TPT (como `DspResonantFilterStage`) para cascadas o etapa genérica;
  - b) tabla LUT (como LutDSP/`AnalogLutFilterModule`) para respuestas medidas;
  - c) modelo de circuito/ecuación (como MinMg) para fidelidad de circuito.
- **Ejemplo nuevo:** interfaz de filtro por familia con motor común + implementaciones Moog/Juno/resonante/LUT/circuito, de modo que un synth elija sin duplicar ni elegir al azar entre dos filosofías.

### 6.6 VCA

- **Ideal:** entrada señal + control de amplitud (por voz o global), posible curva/no linealidad, salida por muestra. Motor simple; la mezcla/política queda en el consumidor.
- **Ejemplo nuevo:** VCA de familia con interfaz de control unificada.

### 6.7 Noise

- **Ideal:** fuente de ruido configurable (blanco/pink/rojo/etc.), nivel y salida por muestra. Bloque reutilizable para oscilador/mixto/modulación.
- **Ejemplo nuevo:** generador de ruido de familia conmutable (blanco/pink/rojo).

### 6.8 Sumadores/Mezcladores

- **Ideal:** entrada múltiple y salida combinada con pesos, estado mínimo. Bloque pequeño reutilizable para mezclar osciladores/ruido/filtro/VCA; los pesos los pone el producto.
- **Ejemplo nuevo:** sumador de familia (N entradas, pesos, salida por muestra/bloque).

### 6.9 Modulación/Matriz

- **Ideal:** continuar usando ModMatrix como sustrato compartido, con descriptores de destino reutilizables por familia y sin meter el vocabulario del producto en el motor.
- **Ejemplo nuevo:** set de descriptores de destino por familia (cutoff, reso, A/D/S/R, pan...) sobre `ModMatrixT`.

---

## 7. Plan para adaptar los existentes al sistema común (mejores prácticas de mercado)

1. **No estandarizar "todo junto".** Estandarizar por familia con interfaz de entrada común, y dejar las diferencias como perfiles/implementaciones. Eso es lo que ya hace DspEffects con motor/perfil/etapa y lo que hace ModMatrix con identificadores opacos y suma sin policy (patrón "policy injection"/"engine + profile", habitual en librerías DSP modernas).
2. **Primero definir el contrato POR FAMILIA** con ficha de métodos, unidad, sample-threading, y qué se permite cambiar entre implementaciones. Sin eso, la estandarización queda ambigua y cada producto vuelve a tener su propia variante.
3. **Reutilizar primero lo que ya está en shared:**
   - ADSR, LFO, glide, PolyBLEP, VoiceAllocator, ModMatrix como base de nuevas implementaciones.
   - El motor de efectos y sus perfiles/etapas como PLANTILLA de cómo hacer familia con motor común + políticas por dispositivo.
   - El Moog LUT existente como prueba de que una respuesta medida puede vivir en shared.
4. **Para cada familia, destinar un sitio claro en shared y probar primero con un synth nuevo (cliente real)**, no con reescritura masiva de todos los productos de golpe.
5. **Cuando un producto consuma shared, usar adapter mínimo** si la firma actual no coincide, y documentar la equivalencia de resultados o cómo medir la diferencia.
6. **Cuidar el tema de MinMg:** no copiar el plugin ni el framework de host; extraer el modelo de audio, decidir si se lleva como circuito/ecuación o como tablas/LUT, y convertirlo a C++ en el estilo del sistema común (interfaz de familia + implementación concreta).
7. **Para UI:** si no hay componente compartido de panel/knobs/switches, documentar qué parte de MinMg es reutilizable como referencia visual (SVG, paths, medidas) y qué hay que reimplementar en JUCE o en tu propia capa de parámetros.

---

## 8. Decisiones pendientes (antes de tocar código)

- **A)** Qué synth nuevo quieres crear o migrar primero.
- **B)** Para filtros: qué Moog quieres en shared: circuito tipo MinMg, tabla LUT, o solo tener una opción Moog sin más.
- **C)** Qué familias quieres estandarizar primero y cuáles esperas.
- **D)** Nivel de dependencia aceptable en shared (JUCE total / parcial / libre de JUCE en capas puras de síntesis).
- **E)** Qué productos hoy debes mantener intactos y cuáles puedes migrar/adaptar.
- **F)** Cómo quieres tratar la UI: ¿incluir componentes de panel/knobs/switches en shared, o dejarlo como referencia externa?

---

## 9. Verificación y limitaciones de este catálogo

**Lo que está firmado por lectura directa de headers:**

- DspCore: `ResonantFilterStage` (firma completa).
- SynthCore: `ADSREnvelope`, `LFO`, `PortamentoGlide`, `PolyBLEP`, `VoiceAllocator`, `ModMatrix` (firmas completas).
- DspEffects: `FxRegistry`, `FxSlot`, `FxEngine`, `EffectPolicy`, perfiles, motores, etapas.
- LutDSP: `LutEvaluatorSimd`, `AnalogLutFilterModule`, tabla Moog LUT y registro oficial.

**Lo que queda como "no confirmado" en esta rama:**

- El consumo real de shared por producto, salvo donde se leyó un shim o se tuvo evidencia de include/alias.
- La existencia de un shim concreto (`ABXportDsp/Source/DSP/ADSREnvelope.h`) que **NO está en disco en esta rama**, por lo que el catálogo lo deja fuera en lugar de usarlo como evidencia.

**Lo que no está en shared y está fuera de este catálogo:**

- Interfaz unificada de filtro/oscilador/VCA/noise/mixer. **(De esa lista, el oscilador ya la tiene desde el 2026-10-06 — ver §6.4 — y los filtros cuentan con `IsFilterStage<T>` en `DspCore`.)**
- Componente compartido de panel/knobs/switches. **(ENTREGADO el `2026-11-28` en `Components/UnitKit/` — ver §13.)**
- El modelo de circuito de MinMg (solo existe en el recurso externo). **(ENTREGADO en `SynthCore/OscVcoMinMg.h` y `Code/SynthEngines/MinMg/` como `minmg_synth`, clean-room C++20.)**

---

## 10. Catálogo generado desde el código (propuesta, 2026-11-07)

El inventario de §3 se escribió leyendo headers a mano, así que cualquier cambio de firma lo invalida sin que nadie lo note (es la lección 16 de `LECCIONES_APRENDIDAS_DSP_THREAD_SAFETY.md`).

**Alcance realista:** generar solo el **inventario de firmas** (§3). La prosa de §1–§2 y las decisiones de §8 son criterio humano y no se generan.

1. **Script de extracción:** `Scripts/catalog_generator.js` (o Python) recorre `Code/<Familia>/*.h`, extrae `namespace`, clase y métodos públicos, y escribe `MODULE_CATALOG.gen.md` entre marcadores (`<!-- gen:start -->` / `<!-- gen:end -->`) dentro de este documento. La prosa queda fuera de los marcadores y nunca se toca.
2. **Flag `--check`:** compara lo generado con lo versionado y devuelve código distinto de cero si hay deriva. Mismo patrón que `registry_generator.js --check` del registro de parámetros.
3. **Gate en CI:** el job falla si el catálogo no coincide con el código; el PR incluye la regeneración o no pasa.
4. **Introspección completa (más adelante):** `libclang`/Doxygen dan firmas y tipos exactos, pero añaden toolchain a la imagen de CI. Se adopta el día en que el extractor ligero se quede corto con plantillas, sobrecargas o alias de tipos.

---

## 11. DiagnosticProbe — Sonda Diagnóstica 440 Hz y Diapasón Aséptico (2026-11-17)

Ruta: `Code/DiagnosticProbe` (`ABDShared::DiagnosticProbe` en CMake, `@abdsynths/shared/diagnostic-probe` en WebUI)  
Guía de integración: [`Docs/integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](../integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md)

- **C++20 (`DiagnosticSignalProbe.h`):** generador RT-safe sin asignaciones ni JUCE (`abd::synth::DiagnosticSignalProbe`) con precisión `double` para 440.0 Hz a cualquier frecuencia de muestreo (`44100..192000 Hz`), 4 formas de onda (`Sine`, `Saw`, `WhiteNoise`, `Impulse1Hz`) y máscara atómica de 64 bits (`setEnabledMask`, `setPointEnabled`, `isInjectingAt`, `injectStereoBuffer`).
- **WebUI (`WebUI/DiagnosticProbeModal.js`, `DiagnosticProbeWave.js`, `DiagnosticProbeI18n.js`, `DiagnosticProbeModal.css`):** modal `<dialog closedby="any">` invocable desde `NavBar → Utils`, con lienzo animado de onda 440 Hz + sample rate, knob rotatorio de volumen (`Knob` de `ABDShared`), botones ON/OFF dinámicos definidos por el consumidor (con selección inicial o en llamada), temas Light/Dark e internacionalización ES/EN.
- **Consumidor verificado:** `ABDMCX0X` (Nativo C++20, WASM y WebUI).

---

## 12. SynthEngines — Interfaz Polimórfica `ISoundEngine`, `TrackModRouter` y `StructuredRompler` (2026-11-19)

Ruta: `Code/SynthEngines` (`ABDShared::SynthEngines` y `ABDShared::StructuredRompler` en CMake)  
Restricción cumplida: **100 % C++20 JUCE-free**, compatible con Nativo Headless, Standalone, VST3 y Emscripten WASM (`< 300` líneas por archivo).

- **`ISoundEngine.h` (`abd::engines::ISoundEngine`):** contrato abstracto donde cada motor conserva su propia topología completa de síntesis (osciladores, filtros en serie/paralelo, envolventes, LFOs de voz) y publica entradas modulables mediante `EngineControlInputDescriptor` y `SemanticRoleHash` (`getControlInputDescriptors`, `findInputByRole`, `setControlInputs`, `clearControlInputs`), contexto musical (`EngineTransportContext`), descriptor/presets de fábrica y acceso clave-valor / estado JSON opcionales (`EngineDescriptor`, `getFactoryPresetCount`, `getFactoryPresetName`, `loadFactoryPreset`, `getCurrentPresetName`, `setParamByKey`, `getParamByKey`, `serializeStateJson`, `deserializeStateJson`), eventos RT-safe (`noteOn`, `noteOff`, `allNotesOff`) y `renderBlock(...)` booleano para *Zero-CPU idle skip*.
- **`TrackModRouter.h` (`abd::engines::TrackModRouter`):** enrutador RT-safe por pista (`kGlobalLfo1..4`, `kTrackLfo1..2`, `kSeqLane1..4`, `kMacro1..8` y controladores físicos de interpretación) sobre `abd::synth::ModMatrix` con atenuadores `via` y enlace semántico no destructivo (`bindRoleRoute`, `setDirectOffset`, `applyTo`).
- **`StructuredRompler/` (`abd::rompler::*`):** motor completo estéreo de 4 parciales y Drum Kit (`StructuredRomplerEngine`, `StandaloneStructuredRomplerEngine`, `Parallel` / `RingMod12` / `Booster12` / `Vector2D`), doble filtro en serie (VCF1 + VCF2), envolventes `5-Stage` (`Env4T4L` + helper `makeEnv4T4L`), `RomplerVoicePool` compartido con presupuesto de parciales y callback `VoiceStolenFn`, `RomplerWavePool` multi-banco con deduplicación por `(bankId, waveId)` y recolección diferida segura para audio (`collectGarbage`), `RomplerBankIndex` para indexación ligera y carga selectiva *on-demand* por offset ZIP (`indexFromFilePath` / `indexFromMemory`, `loadToneOnDemand`, `loadDrumKitOnDemand`), `RomplerParamCodec` (acceso RT-safe por clave), `RomplerPresetSerializer` (estado JSON completo con `WaveResolveFn`), `RomplerBankPacker` (exportador `.abdbank` con *tree-shaking* de muestras no usadas), `RomplerBankLoader` y `RomplerFactoryPatches` (4 kits + 16 tonos).
- **WebUI Desacoplada (`Contracts/enginePanelBridge.ts`, `Components/SynthEngines/`, `Assets/styles/components/synth-engine-panel.css`):** contrato universal `EnginePanelBridge`, gestor de slot `EnginePanelHost` con fallback automático `GenericEnginePanel`, y panel embebible `StructuredRomplerPanel` (3 pestañas accesibles ARIA `Partials & Tone` / `Filter 2 & LFOs` / `Drum Kit`, CSS `@container` 100 % tokenizado sin colores hardcodeados, i18n EN/ES y test unitario en `tests/synthEnginePanel.test.js`).
- **Verificación y consumidor real:** suites `ABDShared_StructuredRompler_Tests` (**14 passed, 0 failed**), `ABDShared_RomplerWavePool_Tests` (**7 passed, 0 failed**) y `ABDShared_RomplerRefinement_Tests` (**4 passed, 0 failed**), y consumidor real `ABDMCX0X` (Headless C++20, JUCE 9 Standalone + VST3, Emscripten WASM).

### Módulo: `ABDShared::LinearArithmetic` + `DspEffects` Roland (`LA-50`, `JV-880`, `GS`)
- **Ubicación C++:** `ABDShared/Code/SynthEngines/LinearArithmetic/` y `ABDShared/Code/DspEffects/`
- **Target CMake:** `ABDShared::LinearArithmetic` (vincula `ABDShared::SynthCore` y `ABDShared::StructuredRompler` para `RomplerWavePool`)
- **Tipo de motor (`ISoundEngine`):** `La50SoundEngine` (`typeId = "la50_synth"`, `displayName = "ABD Linear LA-50"`, 16 voces) + envoltorio standalone `StandaloneLa50SoundEngine`.
- **Cobertura LA32:** D-50 / D-550 (`LaModelProfile::kD50`, 7 estructuras LA, bloques SysEx de 448 B / DT1 `.syx` + 16 presets de fábrica de `PND50-00.syx`) y MT-32 / CM-32L / D-110 (`LaModelProfile::kMt32D110`, 13 estructuras LA y decodificador de timbres de 246 B).
- **Efectos canónicos compartibles (`fxId 61..67`):** `DspRolandToneEq.h`, `DspRolandMultiChorus.h`, `DspRolandBossReverb.h`, `DspRolandJvReverb.h`, `DspRolandJvChorus.h`, `DspRolandGsDelay.h` y `profiles/RolandGsMc303FxProfile.h`.
- **Contratos / BankManager / UI:** `Contracts/roland_d50.json`, `roland_mt32.json`, `roland_d50_parameter_spec.json`, `roland_jv880_fx_microprogram.json`, `roland_jv880_parameter_spec.json`, `roland_cm32l_parameter_spec.json`, `lut_tables.json`; `BankManager/Contracts/Models/roland-d50.ts` & `Adapters/rolandD50Adapter.ts`; carátula embebible `Components/SynthEngines/LinearArithmetic/La50EnginePanel.js` y carátulas FX en `Components/FxFaceplates/faceplates/RolandLa50FxFaceplates.js` + `RolandJvGsFxFaceplates.js`.
- **Guías dedicadas:** [`LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md`](../integration/LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md) y [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](../integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md).

### Módulo: `ABDShared::Mcs48Synth` (`mcs48_synth` — 8-Bit Microcontroller Synth)
- **Ubicación C++ / CMake:** `Code/SynthEngines/Mcs48/` (`Mcs48SoundEngine.h` / `Mcs48SoundEngine.cpp`, target `ABDShared::Mcs48Synth`). Enlaza directamente las fuentes originales de `ABDMCS48SE` (`GenericMcs48Machine`, `MonoVoice`, `ProgramMemory`, `Mcs48Cpu`) sin duplicación de código.
- **Tipo de motor (`ISoundEngine`):** `abd::engines::Mcs48SoundEngine` (`typeId = "mcs48_synth"`, `8` ranuras `kControlSlotCount` y `3` presets de fábrica), con filtro DC blocker pre-envolvente y apagado inteligente 0 % CPU en reposo.
- **WebUI SSOT:** `Components/SynthEngines/Mcs48/Mcs48EnginePanel.js`, `mcs48ParamSpecs.js` y `mcs48-panel.css` (compartida por el host multi-motor y el standalone `ABDMCS48SE`).
- **Verificación y guía:** suite `ABDShared_Mcs48Engine_Tests` y [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).

### Módulo: `ABDShared::Tb303Synth` (`tb303_synth` — Roland TB-303 Devilfish, `15/15`)
- **Ubicación C++ / CMake:** `Code/SynthEngines/Tb303/` (`Tb303SoundEngine.h` / `.cpp`, `Tb303DspCore.h`, `Tb303DriveStage.h`, target `ABDShared::Tb303Synth`).
- **Filtro promovido a `DspCore`:** `Code/DspCore/DspTb303DiodeLadder.h` (`abd::dsp::Tb303DiodeLadderFilter`, cumple `IsFilterStage`).
- **Tipo de motor (`ISoundEngine`):** `abd::engines::Tb303SoundEngine` (`typeId = "tb303_synth"`, `15` parámetros completos con overdrive `Off`/`Soft`/`RAT`, `coarse`, `fine`, `portaSwitch` y 16 presets de fábrica contrastados).
- **Contratos y capa aséptica JS/TS:** `Contracts/roland_tb303_parameter_spec.json` (`15` parámetros) + `Contracts/roland_tb303.json` (`15` controles); `Components/SynthEngines/Tb303/Tb303EnginePanel.js`, `tb303ParamSpecs.js` (conversores `tb303NormToDomain`, `tb303DomainToNorm`, `tb303WireToDomain`, `tb303DomainToWire`), `tb303Types.d.ts` y `tb303-panel.css`.
- **Verificación y guía:** suites `ABDShared_Tb303Engine_Tests` + Vitest `tests/tb303EnginePanel.test.js` + `Contracts/Contracts.test.js` y [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).

### Módulo: `ABDShared::EmaxSynth` (`emax_synth` — E-mu Emax II Player, `37/37`)
- **Ubicación C++ / CMake:** `Code/SynthEngines/Emax/` (`EmaxSoundEngine.h`, `EmaxWaveSincReader.h`, `EmaxSoundEngine.cpp`, `EmaxSoundEngineParams.cpp`, `EmaxSoundEngineRender.cpp`, todos `< 300` lín., target `ABDShared::EmaxSynth`, vinculado con `ABDShared::StructuredRompler` para compartir `RomplerWavePool`).
- **Filtro promovido a `DspCore`:** `Code/DspCore/DspEmaxHChipFilter.h` (`abd::dsp::EmaxHChipFilter`, cascada dual biquad `Q2.14` con LUT `512` `Q1.15`, interpolación logarítmica propia de radio/ángulo y DC unitaria; compartido con EOS).
- **Tipo de motor (`ISoundEngine`):** `abd::emax::EmaxSoundEngine` (`typeId = "emax_synth"`, hasta `32` voces / `88` zonas, `8` presets internos + bancos `.abdbank`), con publicación semántica completa y alias físicos de host (`cutoffHz`/`p1.cutoffHz`, `p1.amp.t1Ms..t4Ms`, `p1.fine`, `lfo1.*`, `p1.pan`/`p1.level`).
- **Contratos y capa aséptica JS/TS:** `Contracts/emu_emax2_parameter_spec.json` (`37` parámetros) + `Contracts/emu_emax2.json` (`37` controles); `Components/SynthEngines/Emax/EmaxEnginePanel.js`, `emaxSynthStageView.js`, `emaxMenuView.js`, `emaxParamSpecs.js` (conversores `emaxWireToNorm`, `emaxNormToWire`, `emaxNormToPhysicalDomain`), `emaxTypes.d.ts` y `emax-panel.css` (carátula host `/assets/models/emu-emax2.webp`).
- **Verificación y guía:** suites `ABDShared_EmaxEngine_Tests` + Vitest `tests/emaxEnginePanel.test.js` + `Contracts/Contracts.test.js` y procedimiento maestro [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).

---

## 13. UnitKit — Kit UI Declarativo y Carcasas Canónicas (`UnitEngineShell` / `UnitFxShell`) (`2026-11-28`)

Ruta: `Components/UnitKit/` y `Assets/styles/components/unit-kit.css` (`@abdsynths/shared/components/unit-kit` y reexportado en `@abdsynths/shared/components`)  
Guía normativa: [`Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) · Hoja de ruta de adopción: [`Docs/status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](../status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md)

- **Registro y política de temas/overrides (`unitKitRegistry.js`):** skin global por defecto `'ms2000'`, 4 tallas semánticas de knob (`xs: 28`, `sm: 34`, `md: 38`, `lg: 48` con `showKnobValue: true`), `0` overrides activos en hosts multimotor (`ABDMCX0X`) y `registerUnitOverride(unitId, { skin, knobSizes, components })` para preservar la estética icónica en plugins standalone (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`).
- **Matemática de parámetros, alcance y seguridad (`unitKitParamMath.js`, `unitBindingScope.js`):** normalización lineal/logarítmica (`kitSpecToNorm`, `kitNormToRaw`), formateo con unidades (`formatKitValue`), sanitizador `safeSetBridgeParam` (bloquea `NaN`/`Infinity` antes del bridge C++/WASM), `UnitBindingScope` (registro, `sync()` masivo y `destroy()` sin fugas) y frontera de errores `runUnitBoundary`.
- **Tarjetas, controles y carcasas (`unitKitCards.js`, `unitKitControls.js`, `unitEngineShell.js`, `unitFxShell.js`):** `createKitCard`, `createKitSubCard`, `createKitSubTabs`, `createKitStatusPill`, `createKitLcdStrip` (`.abd-kit-lcd` inmune a inversión de texto en temas `-light`), `mountKitSpecCell` (`Knob`, `Toggle`, `Select`, `Segmented`, `Slider`), `UnitEngineShell` + `createManifestEnginePanel` para motores `ISoundEngine`, y `UnitFxShell` + `createKitFxFaceplate` para algoritmos del rack de efectos.
- **Verificación:** suite `tests/unitKitAndShell.test.js` + guardia `Components/q2-guard-test.test.js` (`< 200` líneas en todos los ficheros, `0` `#hex`/`rgb`).

---

## 14. Primitivas Transversales Promovidas en Fase 4 y Bank Manager Zero-Iframe (`2026-12-09..11`)

- **C++20 (`Code/SynthCore/`, `Code/DspCore/`, `Code/PluginWrapper/`, `Code/Testing/`):**
  - `SynthCore`: `FlatParamStore.h`, `NrpnCodec.h`, `MidiChannelFilter.h`, `MidiClockEmitter.h`, `MidiModDecimator.h`, `TuningManager.h`, `CalibrationParam.h`, `ParameterRandomizer.h`, `PatchController.h`.
  - `DspCore`: `LatencyCompensator.h`, `MinimalWavCodec.h`.
  - `PluginWrapper`: `PluginEngineBase.h`, `PluginBridgeJson.h`, `ParamGrouping.h`, `BanksWorkspaceService.h/.cpp`, `WasmPluginBridge.cpp`, `WasmStructLayout.h`, `WasmWrapper.cmake` (`abd_add_wasm_plugin`), `BuildInfo.h.in`.
  - `ABDShared::Testing`: `RtAllocationGuard.h`, `ProcessBlockBenchmarkRunner.h`, `Vst3DiskContractTest.h`.
- **Motores incorporados en `Code/SynthEngines/`:** `RolandS7xx`, `Eos`, `AkaiS950`, `AkaiS3K`, `AkaiS56`, `AkaiZ48`, `TrDrums`, `MinMg`, `AbyssMind` y `MikroVius` (véase la tabla SSOT en [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) §4).
- **WebUI, Transporte y Scripts (`Utils/`, `Components/`, `Scripts/`):**
  - `Utils/Wasm/{BaseWasmAudioBridge,BaseWasmWorkletProcessor}.js`, `Utils/WebViewBridgeClient.js`, `Utils/{HistoryManager,ParamStore,PatchFlow,Shortcuts,FileDropRouter,LiveRecorder,LiveRecordingSession,WavCodec,MidiExporter}.js`, `Utils/HardwareSync/*`, `Utils/Midi/{webMidiService,webMidiDiscovery}.js`, `Utils/BanksStorage/*`.
  - `Components/Theme/ThemeManager.js`, `Components/AudioMidiSettings/GlobalSettingsModal.js`, `Components/NoticeService/`, `Components/BankManager/unifiedBankModal.js` ([`ADR-011`](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md), [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md) §0).
  - `Scripts/registry/{registry_core,cli}.mjs` ([`REGISTRY_CODEGEN.md`](../integration/REGISTRY_CODEGEN.md)), `Scripts/webui/{build_webui,sync_abdbank,verify_embedded_bundle}.mjs`.
