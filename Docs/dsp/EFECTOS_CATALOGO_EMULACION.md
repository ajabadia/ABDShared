# Catálogo de efectos DSP y emulación de referencia (56 tipos + motores extendidos)

> **Tipo:** Referencia · **Alcance:** `ABDShared/Code/DspEffects/` (`ABDShared::DspEffects`, namespace `abd::dsp`) · **Estado:** ✅ Vigente (`2026-12-21`)
>
> **Procedencia:** transcrito de `HOJA_RUTA_MIGRACION_EFECTOS_FX.md` (archivado en [`_Deprecados/Docs/HOJA_RUTA_MIGRACION_EFECTOS_FX.md`](../../_Deprecados/Docs/HOJA_RUTA_MIGRACION_EFECTOS_FX.md)).
> **Vigencia de los datos:** tabla base `1..56` reverificada contra `ABDEep/Source/DSP/FX/FXSlot_Factory.cpp` y `ABDShared/Code/DspEffects/` (**56/56 migrados**, **0 locales**, 44 envoltorios validados por `effectsWrapperDelegation.mjs`). Motores adicionales `58..95` documentados en §2.H y §4.
> **Norma relacionada:** [`ADR-002`](../decisions/ADR-002-2026-dsp-filtros-oversampling.md) §2.6, [`DSP_MODULE_PROMOTION_WORKFLOW.md`](../architecture/DSP_MODULE_PROMOTION_WORKFLOW.md) y [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md).

---

## 1. Leyenda de la columna «Estado Actual»

| Marca | Significado |
|---|---|
| ✅ Migrado | Existe un motor equivalente en `Code/DspEffects` (`abd::dsp`) y el envoltorio del sintetizador delega en él. |
| 🔒 Local en ABDEep | La implementación vive todavía en `ABDEep/Source/DSP/FX` y no se ha extraído. **Medido el 2026-12-01: 0 filas.** |
| 🎯 Candidato / Listo | El motor compartido ya existe o está a punto, y falta solo conectar el envoltorio. |

---

## 2. Catálogo por familia


### A. Reverbs Algorítmicas (Klark Teknik / Lexicon / TC Electronic)
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **1** | `HallRev` | **Klark Teknik DN780 / Lexicon 480L Hall** | ✅ Migrado (`DspSchroederReverb`) | Schroeder-Moorer con perfil. *Investigar:* Modulación de retardo en lazo para mayor difusión estéreo. |
| **2** | `PlateRev` | **EMT 140 / Klark Teknik Plate** | ✅ Migrado (`DspSchroederReverb`) | Densidad y dispersión metálica modelada por perfil. |
| **3** | `RichPltRev` | **Lexicon 480L Rich Plate** | ✅ Migrado (`DspSchroederReverb`) | Red Schroeder de alta densidad. |
| **4** | `AmbVerb` | **Klark Teknik DN780 Ambience** | ✅ Migrado (`DspSchroederReverb`) | Reflexiones tempranas dominantes sin cola densa. |
| **5** | `GatedRev` | **AMS RMX16 / Klark Teknik Gated Reverb** | ✅ Migrado (`DspSchroederReverb`) | Corte no lineal de cola con pendiente abrupta. |
| **6** | `Reverse` | **AMS RMX16 NonLin / Reverse Reverb** | ✅ Migrado (`DspSchroederReverb`) | Crecimiento de energía invertido antes del corte. |
| **22** | `TC-DeepVRB` | **TC Electronic M3000 / System 6000 VSS3** | ✅ Migrado (`DspSchroederReverb`) | Reverb algorítmica estéreo suave y espaciosa. |
| **26** | `ChamberRev` | **Klark Teknik DN780 Chamber** | ✅ Migrado (`DspSchroederReverb`) | Modelo de sala de absorción media. |
| **27** | `RoomRev` | **Klark Teknik DN780 Acoustic Room** | ✅ Migrado (`DspSchroederReverb`) | Respuesta acústica de sala seca. |
| **28** | `VintageRev` | **EMT 250 / Lexicon 224 Vintage Verb** | ✅ Migrado (`DspSchroederReverb`) | Ancho de banda limitado (10-12 kHz) y ruido digital suave. |
| **52** | `FDNReverb` | **8×8 Householder Feedback Delay Network** | ✅ Migrado (`DspFdnReverb`) | Matriz unitaria 8x8 sin coloreo espectral. *Investigar:* Modulación de absorción por bandas. |
| **53** | `ZitaReverb` | **Fons Adriaensen Zita-Rev1** | ✅ Migrado (`DspZitaReverb`) | Red de 8 peines cruzados con EQ de absorción de aire. Muy alta calidad. |

---

### B. Efectos Híbridos y Procesamiento de Modulación Reverb
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **12** | `ModDlyRev` | **Lexicon PCM70 Concert Wave / Delay-Reverb** | ✅ Migrado (`DspModDelayRev`) | Delay con realimentación inyectada a la cola de reverb. |
| **23** | `FlangVerb` | **TC Electronic M-One Flanger + Reverb** | ✅ Migrado (`Híbrido: DspSchroederReverb + DspFlanger`) | Flanger en serie con reverb compartida. |
| **24** | `ChorusVerb` | **TC Electronic M-One Chorus + Reverb** | ✅ Migrado (`Híbrido: DspSchroederReverb + DspStereoChorus`) | Chorus suave modulando las reflexiones de la reverb. |
| **25** | `DelayVerb` | **TC Electronic M-One Delay + Reverb** | ✅ Migrado (`Híbrido: DspSchroederReverb + DspStereoDelay`) | Ping-pong delay acoplado al lazo de entrada de reverb. |

---

### C. Dinámica, Ecualización y Conformación de Tono
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **18** | `Enhancer` | **SPL Vitalizer / BBE Sonic Maximizer** | ✅ Migrado (`DspEnhancer`) | Desfase espectral + generación armónica de graves/agudos. *Mejora:* Medir curvas de ecualización psicométrica. |
| **19** | `EdisonEX1` | **Behringer Edison EX1 Stereo Imager (1990s)** | ✅ Migrado (`DspEdison`) | Procesador Mid/Side con ensanchamiento de fase psicoacústica. |
| **20** | `AutoPan` | **Tremolo / Auto-Pan Analógico estéreo** | ✅ Migrado (`DspAutoPan`) | Modulación sinusoidal cruzada L/R con control de fase. |
| **33** | `NoiseGate` | **Drawmer DS201 Dual Noise Gate** | ✅ Migrado (`DspNoiseGate`) | Detector de pico con umbral, ataque, caída y retención. *Mejora:* Añadir histéresis analógica. |
| **30** | `MidasEQ` | **Midas Heritage / Klark Teknik DN370 4-Band EQ** | ✅ Migrado (`DspMidasEQ`) | 4 bandas paramétricas (Low, Lo-Mid, Hi-Mid, High) con curvas analógicas de campana constante. |
| **31** | `FairComp` | **Fairchild 670 Tube Limiter / Compressor** | ✅ Migrado (`DspFairComp`) | Compresor de válvulas vari-mu con pendiente suave y constante de tiempo programada dependiente del nivel. |

> `SimpleComp` **no es un tipo propio**: `FXSimpleComp` es un envoltorio heredado sobre `abd::dsp::DspFairComp`, el mismo motor del tipo **31**, y no tiene `case` en `FXSlot::createEffect`. La fila duplicada se retiró el 2026-12-01; por eso la tabla tiene 56 filas y no 57.

---

### D. Distorsión, Saturación y Modelado de Amplificador
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **7** | `RackAmp` | **Tech 21 SansAmp / Mesa TriAxis Rack Preamp** | ✅ Migrado (`DspRackAmp`) | Emulación de previos de guitarra con curva de saturación triodo y filtro de altavoz. |
| **32** | `MultiBandDist` | **TC Electronic Triple-C Multi-band Saturation** | ✅ Migrado (`DspMultiBandDist`) | 3 bandas con crossover Linkwitz-Riley y distorsión asimétrica independiente. |
| **50** | `OversamplingDist` | **Klon Centaur / TS-9 con 4x Oversampling** | ✅ Migrado (`DspOversamplingDistortion`) | Saturador con sobremuestreo polifásico para evitar aliasing. |
| **51** | `WaveShaper` | **Buchla 259 Timbre Wavefolder** | ✅ Migrado (`DspWaveShaper`) | Plegado de onda sinusoidal/tangente para creación de armónicos pares e impares. |

---

### E. Modulación y Filtros Creativos
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **8** | `MoodFilter` | **Minimoog Ladder / Moog MF-101 Low Pass Filter** | ✅ Migrado (`DspMoodFilter`) | Filtro 4 polos con saturación resonante y envolvente/LFO acoplado. |
| **9** | `Phaser` | **Electro-Harmonix Small Stone / MXR Phase 90** | ✅ Migrado (`DspPhaser`) | En ABDEep corre por muestra; en `DspEffects/Phaser4.h` ya existe el port optimizado a 27 ns/muestra. |
| **10** | `Chorus` | **Boss CE-1 / TC Electronic SCF Chorus** | ✅ Migrado (`DspStereoChorus`) | LFO dual con retardo modulado e interpolación lineal. |
| **11** | `Flanger` | **Electro-Harmonix Electric Mistress / MXR 117** | ✅ Migrado (`DspFlanger`) | Delay BBD corto (0.5–10 ms) con realimentación resonante en fase y contrafase. |
| **16** | `RotarySpeaker` | **Leslie 122 Rotary Cabinet** | ✅ Migrado (`DspRotarySpeaker`) | Simulación de trompeta de agudos (horn) y tambor de graves (rotor) con efecto Doppler y filtrado direccional. |
| **17** | `ChorusD` | **Roland SDD-320 Dimension D (4 Botones)** | ✅ Migrado (`DspChorusD`) | Modulación multi-fase fija sin barrido cíclico evidente. |
| **36** | `RolandBBDChorus` | **Roland Juno-60 / Juno-106 BBD Chorus** | ✅ Migrado (`JunoBBD`) | MN3009 BBD físico con filtrado de reconstrucción, ruido de reloj y fuga estéreo modelada. |
| **37** | `SolinaEnsemble` | **ARP / Eminent Solina String Ensemble / Korg MS2000** | ✅ Migrado (`DspSolinaEnsemble`) | Coro de 3 líneas a 120° con modo Dual LFO (0.5Hz + 6.0Hz) y matriz contrafase estéreo. Cero heap e interpolación cúbica Hermite. |
| **38** | `RingModulator` | **IRCAM Diode Bridge / Maestro Ring Modulator** | ✅ Migrado (`RingMod`) | Oscilador tri-onda modulado por LFO y recorte de puente de diodos. |
| **46** | `FrequencyShifter` | **Bode 1630 Frequency Shifter** | ✅ Migrado (`DspFrequencyShifter`) | Red de Hilbert y cuadratura para desplazamiento armónico lineal (inarmónico). |

---

### F. Delays y Ecos Analógicos / Digitales
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **13** | `Delay` | **TC Electronic 2290 Dynamic Delay** | ✅ Migrado (`DspStereoDelay`) | Delay estéreo limpio con feedback y filtros hi/lo cut. |
| **14** | `3TapDelay` | **TC 2290 3-Tap Delay** | ✅ Migrado (`DspMultiTapDelay`) | 3 lecturas temporales con paneo y ganancia independientes. |
| **15** | `4TapDelay` | **TC 2290 4-Tap Delay** | ✅ Migrado (`DspMultiTapDelay`) | 4 lecturas temporales en patrón rítmico. |
| **21** | `TapeDelay` / `T-RayDelay` | **Tel-Ray Adineko Oil Can Delay / Binson Echorec** | ✅ Migrado (`DspTapeDelay`) | Sonido oscuro de tambor/lata con modulación de wow/flutter. |
| **34** | `DecimDelay` | **12-bit Vintage Digital Delay (Korg SDD-3000)** | ✅ Migrado (`DspDecimDelay`) | Reducción de tasa de muestreo y cuantización de bits en la realimentación. |
| **39** | `SpaceEchoRE201` | **Roland RE-201 Space Echo (Cinta + Muelle)** | ✅ Migrado (`MultiHeadEcho`) | 3 cabezales sobre línea de cinta, saturación magnética y reverb de muelles integrada. |
| **40** | `AnalogTapeDelay` | **Maestro Echoplex EP-3 Tape Echo** | ✅ Migrado (`DspAnalogTapeDelay`) | Cinta cálida con compresión de saturación asimétrica en la grabación. |
| **41** | `ShimmerDelay` | **Brian Eno / Eventide Pitch Feedback Delay** | ✅ Migrado (`DspShimmerDelay`) | Realimentación que atraviesa un cambiador de octava superior continua. |
| **44** | `DuckingDelay` | **TC Electronic 2290 Ducking Delay** | ✅ Migrado (`DspDuckingDelay`) | Atenuación del nivel del delay mientras el instrumento está tocando. |

---

### G. Pitch, Resonadores y Procesadores Vocales / Espectrales
| Tipo | Nombre Interno | Emulación Hardware Real | Estado Actual | Fidelidad y Tareas de Investigación / Mejora |
| :---: | :--- | :--- | :---: | :--- |
| **29** | `DualPitch` | **Eventide H3000 Pitch Shifter** | ✅ Migrado (`DspPitchShifter`) | Transposición por grano con ventana cruzada y modulación de desafinación estéreo. |
| **35** | `VintagePitch` | **Eventide H910 Harmonizer (1975)** | ✅ Migrado (`DspPitchShifter`) | Glitches característicos, respuesta no adaptativa y cuantización lo-fi temprana. |
| **42** | `GranularDelay` | **Granular Texture Cloud Delay** | ✅ Migrado (`DspGranularDelay`) | División en micro-granos dispersos en tiempo y panorama. |
| **43** | `PatternFreeze` | **Electro-Harmonix Freeze Sound Retainer** | ✅ Migrado (`DspPatternFreeze`) | Captura de búfer circular congelado con crossfade suave. |
| **45** | `SpectralDelay` | **Spectral / FFT Multiband Delay** | ✅ Migrado (`DspSpectralDelay`) | Retardo individual por bandas de frecuencia FFT. |
| **47** | `Resonator` | **Polymoog 3-Band Resonator Section** | ✅ Migrado (`DspResonator`) | Banco de 3 resonadores sintonizados en frecuencias fijas/modulables. |
| **48** | `Combulator` | **Dual Comb Filter Resonator** | ✅ Migrado (`DspCombulator`) | Filtros de peine cruzados con retroalimentación para modelado físico de cuerdas. |
| **49** | `Vocoder` | **EMS Vocoder 2000 / Roland SVC-350 / VP-330** | ✅ Migrado (`DspVocoderBank` en `DspVocoder.h` / `DspVocoder16Band.h`) | `DspVocoder.h` (`template <int kMaxBands = 32> class DspVocoderBank`) para 16–32 bandas y `DspVocoder16Band.h` (`class DspVocoder16Band`) para vocoder estéreo fijo de 16 bandas con *formant hold* y *pan* por banda. |
| **54** | `Nimbus` | **Mutable Instruments Clouds (Granular Processor)** | ✅ Migrado (`DspNimbus`) | 16 granos simultáneos con dispersión de posición, tamaño, pitch y textura. |
| **55** | `Bonsai` | **Lo-Fi Cassette Tape & Wow/Flutter Degradation** | ✅ Migrado (`DspBonsai`) | Simulación de pletina de cassette barata, envejecimiento de cinta, saturación y desvío de velocidad. |
| **56** | `Treemonster` | **Pitch-tracking Ring Mod / Synthesizer** | ✅ Migrado (`DspTreemonster`) | Seguidor de cruces por cero para oscilador esclavo de modulación. |

### H. Motores Extendidos en `Code/DspEffects/` (`58..95`, `PolymorphicFxSlot`)

Además de los 56 tipos históricos de `ABDEep`, `ABDShared/Code/DspEffects/` aloja motores específicos de hardware y chasis polimórficos (`PolymorphicFxSlot.h` / `FxDefaultCatalogue.h`):

| ID | Familia / Motor | Header(s) en `Code/DspEffects/` | Alcance / Hardware de Referencia |
| :---: | :--- | :--- | :--- |
| **58** | `Saturation` | `DspSaturation.h` | Saturación analógica ligera header-only para catálogo por defecto y chasis. |
| **60** | `ShelfFilter` | `ShelfFilter.h`, `CascadeShelfEq.h` | Filtro de repisa modular (`Low`/`High` shelf) y cascada parametrizada. |
| **61..67** | **Roland LA / MT-32 / JV / GS** | `DspRolandBossReverb.h`, `DspRolandMultiChorus.h`, `DspRolandToneEq.h`, `DspRolandJvReverb.h`, `DspRolandJvChorus.h`, `DspRolandGsDelay.h` | Reverbs Boss/MT-32/JV, multi-chorus, tone EQ y delay GS. |
| **68..73** | **Korg MS2000** | `DspMS2000ChorusFlanger.h`, `DspMS2000Ensemble.h`, `DspMS2000Phaser.h`, `DspMS2000Delay.h`, `DspMS2000VoiceDistortion.h`, `DspMS2000ShelfEq.h` | Cadena de modulación, delay, distorsión de voz y EQ de repisa MS2000. |
| **74..77** | **Hartmann Neuron** | `DspNeuronSilverFilter.h`, `DspNeuronSilverRack.h`, `DspNeuronMasterFX.h` | Silver Filter, Silver Freq/Time, Slicer y Master FX. |
| **78..81** | **Golana / Iterum / RE-201 WDF / KR-106** | `DspGolanaReverb.h`, `DspIterumDelay.h`, `DspRe201Wdf.h`, `DspKr106Chorus.h` | Reverb Golana, delay Iterum, tanque WDF RE-201 y chorus KR-106. |
| **82..91** | **Akai S56 / EB16 / Z4-Z8 / S2000** | `DspAkaiDerivedReverb.h`, `DspAkaiDerivedChorus.h`, `DspAkaiDerivedDelay.h`, `DspAkaiS2000DelayEngine.h` | Motores derivados EB16 (`82..83`, `90..92`), mapeos matriz Z4/Z8 (`84..89`) y dominio L7A1045 S2000 (`93`). |
| **94** | `VirusSaturation` | `DspVirusSaturation.h` | Saturación digital/analógica estilo Access Virus. |
| **95** | `RolandDac32k` | `DspCore/Dac32kStage.h` (vía `PolymorphicFxChassis`) | Emulación de etapa DAC de 32 kHz estilo Roland clásico. |

---

## 3. Reconciliación medida (`1..56`): la tabla y el código coinciden

Medición en solo lectura sobre el árbol actual:

- `ABDEep/Source/DSP/FX/FXSlot_Factory.cpp` (`FXSlot::createEffect`) tiene **56 `case`**, uno por cada tipo `1..56`, sin huecos ni `case` repetidos; `default:` devuelve `nullptr` (bypass). `FXSlot.h:116` fija `kMaxEffectType = 56`.
- Cada uno de esos `case` construye un envoltorio de `ABDEep/Source/DSP/FX/` que declara el motor de `ABDShared/Code/DspEffects/` como miembro `abd::dsp::…` y lo procesa desde `process()` (las cabeceras lo anotan como «MOTOR DSP SUBYACENTE»). Resultado: **56/56 tipos delegan en `abd::dsp`** y **0/56** conservan implementación exclusiva en `ABDEep`.
- `FXSimpleComp` no es un tipo: es un envoltorio heredado sobre `abd::dsp::DspFairComp`, el mismo motor del tipo 31, sin `case` propio en el factory.

**Identificadores que estaban contradictorios** (así están en el código de `ABDEep`, sin modificarlo):

| Tipo | `case` en `FXSlot::createEffect` | Envoltorio | Motor |
|---:|---|---|---|
| 21 | `case 21:` — comentario «T-Ray Delay (tape)» | `FXTapeDelay` | `abd::dsp::DspTapeDelay` |
| 33 | `case 33:` — comentario «Noise Gate» | `FXNoiseGate` | `abd::dsp::DspNoiseGate` |
| 34 | `case 34:` — comentario «Decimator Delay» | `FXDecimDelay` | `abd::dsp::DspDecimDelay` |
| 49 | `case 49:` — comentario «Vocoder» | `FXVocoder` | `abd::dsp::DspVocoderBank<32>` |

**La duplicidad del 21 era un error de transcripción del markdown, no del código.** El catálogo asignaba el 21 a `NoiseGate` y a `TapeDelay`/`T-RayDelay`, e inventaba un tipo `SimpleComp` en el 33; el `switch` de `ABDEep` no tiene ningún `case` repetido: el **21** es el delay de cinta (T-Ray) y el **33** la puerta de ruido (`NoiseGate`), con el **34** para `DecimDelay` y el **49** para `Vocoder`. Corregido aquí el 2026-12-01 y declarado fuente única el 2026-12-02 —la fila `NoiseGate` pasa al **33** y la fila `SimpleComp` se retira con nota en la familia C—, de modo que quedan **56 filas para 56 tipos**.

**Regla para que no vuelva a divergir:** la columna se regenera desde `FXSlot::createEffect` y debe cumplir `migrados + locales == 56` (hoy `56 + 0`). Si se añade un tipo nuevo, `kMaxEffectType`, el `case` y esta tabla suben juntos.

**Esta sección es el único sitio donde se afirman la cifra de migración y la explicación de los identificadores corregidos.** [`_Deprecados/Docs/HOJA_RUTA_MIGRACION_EFECTOS_FX.md`](../../_Deprecados/Docs/HOJA_RUTA_MIGRACION_EFECTOS_FX.md) y los índices de `Docs/` enlazan aquí en vez de repetirlos, para que una nueva medición solo tenga que corregirse en un punto.

---

## 4. Catálogo Polimórfico y Adaptadores (`FxDefaultCatalogue` / `PolymorphicFxChassis`)

Para productos basados en `PluginWrapper` o WASM sin dependencias JUCE, `FxDefaultCatalogue.h` (`fxDefaultCatalogue()`) expone un catálogo base de 12 filas (`chorus`, `delay`, `reverb`, `saturation`, `schroeder`, `bbd`, `shelf`, `phaser` y los 4 motores Akai derivados), mientras que `PolymorphicFxChassis` / `PolymorphicFxSlot` unifica el despacho de los motores `1..56` y los extendidos `58..95` mediante `normalizePolymorphicEngineType(int)` y `polymorphicEngineFromAlgoId(std::string_view)`.