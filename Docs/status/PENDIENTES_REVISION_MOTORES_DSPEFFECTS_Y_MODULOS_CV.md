# Pendientes de revisión — Motores `DspEffects` y módulos CV

> **Tipo:** Lista de revisión · **Alcance:** Motores de `ABDShared/Code/DspEffects` sin módulo en `ABDModular` y revisión de módulos CV de `ABDModular` · **Estado:** Abierto (`2026-12-21`)  
> **Actualización (`2026-12-25`):** La sección 8 (`fx_rack_io` — chasis horizontal 8 bahías + `processMultiBus` + guardado `fxRack`) **ya está implementada, probada y medida en `ABDModular`**. Permanecen abiertas las secciones 2 (Grupo A) y 7 (revisión CV).
> **Referencias canónicas:** [`EFECTOS_CATALOGO_EMULACION.md`](../dsp/EFECTOS_CATALOGO_EMULACION.md) · [`FX_RACK_CHASSIS_STANDARD.md`](../architecture/FX_RACK_CHASSIS_STANDARD.md) · [`MODULE_CATALOG.md`](../architecture/MODULE_CATALOG.md)

---

## 1. Para qué sirve este documento

Aquí se anota lo que todavía no está integrado y se puede aprovechar de alguna forma. No es una norma. Sirve para decidir **cuándo** y **cómo** se hace cada cosa.

El control se hizo el `2026-12-21` cruzando los `#include "DspEffects/..."` de `ABDModular` (y sus includes transitivos) con todos los headers de `ABDShared/Code/DspEffects`.

Resultado: **52 headers sin uso directo**. No todos son motores que faltan. Se separan en cuatro grupos.

Todos estos motores son `desktop_only`: no se exportan a Ksoloti/Axoloti.

### Contador por grupo

| Grupo | Qué agrupa | Cantidad |
|---|---|---:|
| A | Motores sin módulo y sin equivalente | 32 |
| B | Sin include directo, pero ya cubiertos por módulos | 15 |
| C | Bloques base, no módulos sueltos | 5 |
| D | Infraestructura y racks | 9 headers + 13 racks |
| **Total sin uso directo** | A + B + C | **52** |

Los TODO de este documento no llevan fecha. Cada uno tiene un dueño después de `TODO`. Formato: `TODO @dueño: acción`.

---

## 2. Grupo A — Motores sin módulo y sin equivalente (32)

Estos son los que valen la pena revisar. La columna CV dice si tiene sentido exponerlos con entradas de CV.

| Motor | Parámetros | CV y prioridad | TODO |
|---|---|---|---|
| `DspMoodFilter.h` | speed, depth, resonance, baseFreq, filterType (LP/HP/BP/Notch), waveShape (7), envMod, attack, release, drive, fourPole | Alta · Sí (cutoff, reso, envMod, drive) | TODO @ajaba: módulo CV |
| `DspNeuronSilverFilter.h` | mode (LP24/LP12/LP6/HP6/BP), cutoff, resonance, drive | Alta · Sí (cutoff, reso, drive) | TODO @ajaba: módulo CV |
| `DspVirusPhaser.h` | stages (1–6), rateHz, baseHz, depthOct, q, feedback, mix, stereoPhaseOffset | Alta · Sí (baseHz, rate, feedback) | TODO @ajaba: módulo CV |
| `DspPhaser.h` | rate, depth, feedback, baseFreq, stages (2–12), waveSymmetry, stereoPhase, envMod, attack, release | Media · Sí (rate, depth, feedback, baseFreq) | TODO @ajaba: módulo CV |
| `DspMS2000Phaser.h` | rate (0.02–100 Hz), depth, feedback (−1..1), sweep min/max (200/5500 Hz) | Media · Sí (rate, depth, feedback) | TODO @ajaba: módulo CV |
| `DspStereoDelay.h` | time, mode (ST/X/M/P-P), factorL, factorR, offset, feedbackL, feedbackR, hiCut, loCut, feedLC | Alta · Sí (time, feedback por canal) | TODO @ajaba: módulo CV |
| `DspMS2000Delay.h` | mode (Stereo/Cross/LeftRight), time (1 ms–1.4 s), depth, feedback (0–0.95) | Media · Sí (time, feedback) | TODO @ajaba: módulo CV |
| `DspIterumDelay.h` | mode (11: Digital, Bit12, BBD, Tape, PingPong, MultiTap, Reverse, Shimmer, Granular, Spectral, Freeze), time, feedback, character | Media · Sí (time, feedback) | TODO @ajaba: módulo CV |
| `DspAkaiDerivedDelay.h` | timeSeconds, feedback, damping, mode (stereo/ping-pong/mono), mix | Media · Sí (time, feedback) | TODO @ajaba: ver si lo cubre el de StereoDelay |
| `DspAkaiS2000DelayEngine.h` | timeSeconds, timeScale, feedback, damping, lfoRateHz (0.02–8), lfoDepthSamples, mode, mix | Baja · Sí (time, feedback, lfoRate) | TODO @ajaba: revisar rack; CV solo con LFO |
| `DspRolandGsDelay.h` | macro (0–9), time, feedback, preLpf, level | Baja · Parcial (time, feedback) | TODO @ajaba: ver si aporta a multi_tap_delay |
| `DspMS2000ChorusFlanger.h` | speed (0.02–20 Hz), depth (0–1), feedback (−0.9..0.9) | Alta · Sí (speed, depth, feedback) | TODO @ajaba: módulo CV |
| `DspMS2000Ensemble.h` | speed, depth | Media · Sí (speed, depth) | TODO @ajaba: comparar con ms2000_ensemble |
| `DspKr106Chorus.h` | mode (Chorus I/II/I+II), bbdDrive, clockNoise, rateScale | Media · Sí (rateScale, bbdDrive) | TODO @ajaba: módulo CV |
| `DspRolandJvChorus.h` | algorithm (8), rate, depth, feedback, level, separateOutput | Media · Sí (rate, depth, feedback) | TODO @ajaba: revisar rack |
| `DspRolandMultiChorus.h` | type (8), rate, depth, balance (o modo continuo: rateHz, depth, mix) | Media · Sí (rate, depth) | TODO @ajaba: ver si duplica chorus_d |
| `DspAkaiDerivedChorus.h` | rateHz, depthMs, spread, mix | Baja · Parcial (rate, depth) | TODO @ajaba: ver si duplica chorus_d |
| `DspMultiBandDist.h` | inGain, distType (0–5), lowLevel, lowDrive, xoverLowMid, midLevel, midDrive, xoverMidHi, hiLevel, hiDrive, cabinetType (0–11), outGain | Alta · Sí (drives, niveles) | TODO @ajaba: módulo CV |
| `DspVirusSaturation.h` | Curve (Soft/Hard/Light/Warm), Mode (12: Off, Light, Soft, Middle, Hard, Digital, Shaper, Rectifier, BitReduce, RateReduce, LowPass, HighPass), drive, shaperGain, mix | Media · Sí (drive, mix, modo) | TODO @ajaba: módulo CV |
| `DspOversamplingDistortion.h` | drive, tone, mix, level, stereo | Media · Sí (drive, mix) | TODO @ajaba: ver si duplica stomp_drive |
| `DspMS2000ShelfEq.h` | low freq index, high freq index, low gain dB (±12), high gain dB (±12) | Media · Sí (ganancias) | TODO @ajaba: módulo CV |
| `DspRolandToneEq.h` | lowFreqIndex (16), lowGainDb, highFreqIndex (22), highQIndex (9), highGainDb, headroomComp | Media · Sí (ganancias) | TODO @ajaba: módulo CV |
| `DspVocoder16Band.h` | 16 niveles de banda, 16 paneos, formantShift (−2..+2), formantHold, attack, release | Media · Parcial (formantShift) | TODO @ajaba: módulo CV de formantShift |
| `DspBonsai.h` | pitch, lofi, drive, wow, mix | Baja · Parcial (drive, mix) | TODO @ajaba: revisar rack |
| `DspTreemonster.h` | speed, depth, feedback, tracking, mix | Baja · No (ya sigue el tono solo) | TODO @ajaba: revisar rack sin CV |
| `DspModDelayRev.h` | time, factor, feedback, feedHC, depth, speed (0.05–10 Hz), routing (paralelo/serie), room type (3), decay, damping, balance delay/reverb, mix | Baja · Parcial (time, feedback, decay) | TODO @ajaba: revisar rack |
| `DspGolanaReverb.h` | mode (Room/Spring/Hall/Metal), size, damp, tone | Baja · No (va al bus) | TODO @ajaba: revisar rack |
| `DspRolandBossReverb.h` | type (32 programas), level, balance | Baja · No | TODO @ajaba: revisar rack |
| `DspRolandJvReverb.h` | algorithm (8), time, level, damp, feedback | Baja · No | TODO @ajaba: revisar rack |
| `DspAkaiDerivedReverb.h` | decaySeconds, damping, preDelayMs, diffusion, mix | Baja · Parcial (decay, damping) | TODO @ajaba: revisar rack |
| `DspEdison.h` | on, inMode (stereo/MS), outMode, stSpread, lmfSpread, balance, cntrDist, gain | Baja · Poco (matriz M-S) | TODO @ajaba: ver si aporta a M-S |
| `DspRe201Wdf.h` | drive, sat, bass, treble, springMix | Baja · Poco (etapa) | TODO @ajaba: ver etapa o rack |

### Lectura rápida de CV

- **Mejores candidatos con CV:** `DspMoodFilter`, `DspNeuronSilverFilter`, `DspVirusPhaser`, `DspStereoDelay`, `DspMS2000ChorusFlanger`, `DspMultiBandDist`, y las EQ (`DspMS2000ShelfEq`, `DspRolandToneEq`).
- **Buenos con CV parcial:** delays con time/feedback, coros con rate/depth, saturaciones con drive/mix, `DspVocoder16Band` con formantShift.
- **Mejor sin CV, en el bus/rack con presets:** las reverb, `DspRe201Wdf`, `DspModDelayRev`, `DspEdison`, `DspTreemonster`.

---

## 3. Grupo B — Sin include directo, pero ya cubiertos por módulos ABDModular (15)

No repetir. ABDModular ya tiene módulos con función equivalente.

`DspChorus.h`, `DspDelay.h`, `DspReverb.h`, `DspZitaReverb.h`, `DspFdnReverb.h`, `DspSchroederReverb.h`, `DspStereoChorus.h`, `DspTapeDelay.h`, `DspNimbus.h`, `DspGranularDelay.h`, `DspMultiTapDelay.h`, `DspSaturation.h`, `DspWaveShaper.h`, `Phaser4.h`, `RingMod.h`.

Módulos ABDModular que los cubren: `chorus`, `chorus_d`, `ping_pong_delay`, `tape_delay`, `multi_tap_delay`, `reverb_fdn`, `nimbus_granular`, `wave_shaper`, `ring_mod`, `phaser4`, `flanger`, `stomp_drive`, `analog_overdrive`, `cabinet_dist`.

Nota: `DspStereoChorus`, `DspTapeDelay` y `DspZitaReverb` tienen más parámetros que sus equivalentes locales. Revisar solo si hace falta más control, no como módulo nuevo.

---

## 4. Grupo C — Bloques base, no módulos sueltos (5)

Se usan dentro de otros motores. No tienen sentido como módulo propio.

| Bloque | Qué aporta |
|---|---|
| `ShelfFilter.h` | mode (Low/High), frequency Hz, gain dB |
| `CascadeShelfEq.h` | low/high index, low/high freq Hz, low/high gain dB |
| `DspOnePoleShelf.h` | filtro shelf de un polo (process con a y ganancia) |
| `JunoBBD.h` | mode (Off/I/II/I+II), rate, depth, mix, hiss (nivel/color), ganancias de mezcla, delays base, modulación, saturación, corte de reconstrucción |
| `MultiHeadEcho.h` | plantilla con perfil/carácter; mode, delay, feedback, bass, treble, tankMix por muestra |

---

## 5. Grupo D — Infraestructura y racks (9 headers + 13 racks)

No son efectos nuevos. Se usan para el bus/rack.

- Headers (9): `EffectPolicy.h`, `FxDefaultCatalogue.h`, `FxEngine.h`, `FxRegistry.h`, `FxSlot.h`, `PolymorphicFxChassis.h`, `PolymorphicFxSlot.h`, `DspMultiBusFxRack.h`, `AkaiDerivedFxProvenance.h`.
- Racks por sinte (13): `DspAxionikExpandedRack`, `DspAxionikPlusRack`, `DspAxionikPlusVoiceFilter`, `DspExpandedFreqFX`, `DspExpandedMasterFX`, `DspExpandedTimeFX`, `DspNeuronMasterFX`, `DspNeuronSilverRack`, `DspPlusFreqFX`, `DspPlusMasterFX`, `DspPlusRack`, `DspPlusTimeFX`, `DspPlusVoiceFilter`.

---

## 6. Cómo decidir cuándo y cómo se hace

1. **Primero el bus/rack.** Las reverb y los motores de cadena larga van como envío/retorno (rack), no como módulo Eurorack.
2. **Módulo propio solo si el CV aporta.** Para el Grupo A, mirar primero la columna CV. Si ningún parámetro gana con CV, dejarlo en el rack.
3. **Un módulo = un motor, no un rack.** No copiar los racks por sinte como módulos.
4. **Verificar antes de envolver:** `0` asignaciones en `process()`, parámetros en rango, y estado guardable en JSON.
5. **Estado por fila:** `Pendiente`, `En rack`, `Módulo CV`, `Descartado`. Marcar aquí al cerrar cada revisión.

---

## 7. Revisión de módulos CV (`ABDModular`)

Control hecho el `2026-12-21` sobre los 234 manifiestos de `specs/modules`. Muestra qué módulos tocan CV, qué falta y qué piezas de `ABDShared` se pueden aprovechar. No se tocó código.

### 7.1 Qué existe

| Grupo | Módulos | Cantidad |
|---|---|---:|
| Envolventes (`env`) | adsr, ahd_delayed, cz_env8, env_4l4t, env_ad, env_ahd, env_analog, env_follower, env_line2, hd_env, loop_env, mi_stages, mseg | 13 |
| LFO (`lfo`) | chaos_lfo, drj_multi_lfo, drj_sin_ph_b, dual_multi_wave, lfo, lfo_analog, lfo_sine, mi_tides | 8 |
| Reloj y secuencias (`sequencer`) | burst_gate, clock_divider, clock_multiplier, clock_sync, euclidean_seq, lfsr_seq, mi_grids, mi_marbles, mod_seq_16, pattern_gen, pulse_stretch, step_counter, step_seq_16, toggle_ff, turing_seq | 15 |
| Utilidades CV puras (`utility`, sin puertos de audio) | ver 7.2 | 43 |
| Utilidades con audio y CV (`utility`) | bonk, demux_8, impulse, lfsr_burst, mi_frames, noise_sh, pan_cv, quad_vca, seq_switch_1_4, seq_switch_4_1, stereo_vol | 11 |
| MIDI y CV (`io`) | midi_cv, midi_out | 2 |
| Medidor de CV (`telemetry`) | cv_meter | 1 |
| VCA (`vca`) | vca | 1 |
| **Total que toca CV** | | **94** |

Las utilidades CV puras cubren casi todo lo básico. Lo que más pesa son las fuentes (36 entre env, LFO y secuenciadores) y 43 utilidades de proceso.

### 7.2 Utilidades CV puras (43)

- **Escalado, offset y suma (8):** `attenuverter`, `const_cv`, `signal_conv`, `polarizer`, `precision_adder`, `octave_switch`, `math_ops`, `cv_wrap`.
- **Enrutado y selección (8):** `crossfader`, `mux_4`, `mux8`, `gate_decoder`, `poly_merge`, `poly_split`, `poly_spread`, `cv_scenes`.
- **Tiempo y memoria (9):** `slew_glide`, `drj_glide_fast`, `sample_and_hold`, `leaky_integrator`, `peak_hold`, `cv_accumulator`, `gate_delay`, `pulse_timer`, `ppq2resolution`.
- **Lógica, disparo y comparación (6):** `comparator_logic`, `schmitt_trigger`, `gate_and`, `gate_or`, `gate_xor`, `bernoulli_gate`.
- **Notas, escala y otros (12):** `keyb_split`, `note_detect`, `note_to_hz`, `chord_gen`, `quantizer`, `rand_cv`, `window_shape`, `partial_gen`, `buttercoef3`, `drift_hub`, `mi_peaks`, `xy_pad`.

### 7.3 Qué falta

No hay error en estos huecos. Son ausencias frente a las funciones CV más usadas. Cada uno lleva su TODO sin fecha.

| Hueco | Lo que hay hoy | TODO |
|---|---|---|
| Varias copias (mult) chico y portable | `poly_split` da 1 a 16, pero es de 10 HP y `desktop_only` | TODO @ajaba: revisar un mult 1 a 3 portable |
| Mínimo, máximo y limitador de CV (clamp) | No hay; `cv_wrap` da la vuelta y no limita | TODO @ajaba: revisar módulo min/max/limit |
| Rectificador y valor absoluto de CV | `rectifier` es de la familia `fx` y trabaja sobre audio | TODO @ajaba: revisar rectificador de CV |
| Track & Hold | Solo hay Sample & Hold (`sample_and_hold`, `noise_sh`) | TODO @ajaba: revisar si hace falta Track & Hold |
| Mezclador de CV puro de varios canales | `mixer`, `mixer_8` y `matrix_mixer_4x4` son de audio; `math_ops` suma solo dos | TODO @ajaba: revisar mezclador de CV |
| Inversor de compuerta (NOT) | Hay AND, OR y XOR; no hay NOT | TODO @ajaba: revisar NOT de compuerta |
| Comparador de ventana y umbral por CV | `comparator_logic` compara A y B, pero el umbral es un parámetro fijo | TODO @ajaba: revisar comparador de ventana |
| Retardo de CV | `gate_delay` solo retrasa compuertas; en CV solo hay slew | TODO @ajaba: revisar retardo de CV |
| Escalas y acordes avanzados | `quantizer` y `chord_gen` son básicos | TODO @ajaba: revisar piezas compartidas de escalas y acordes |

### 7.4 Qué se puede aprovechar

**Piezas de `ABDShared` que ABDModular no usa hoy (0 referencias en `Source/`):**

| Pieza | Para qué sirve en CV |
|---|---|
| `SynthCore/MidiClockFollower.h`, `MidiClockEmitter.h` | Reloj MIDI a pulso/BPM CV y de vuelta. Base para un reloj estable y sincronizado |
| `SynthCore/MusicalScaleTransposer.h` | Transporte entre escalas. Taparía el hueco de escalas y `quantizer` |
| `SynthCore/ChordEngine.h`, `Arpeggiator.h` | Acordes y arpegios. Mejora para `chord_gen` y secuenciadores |
| `SynthCore/ModMatrix.h` | Matriz de modulación para módulos con varias fuentes CV |
| `SynthCore/PortamentoGlide.h` | Glide y portamento. Base para `slew_glide` |
| `SynthCore/EnvelopeCurves.h` | Curvas de envolvente para `env_*` |
| `DspCore/DspEnvelope.h`, `DspEnvelopeFollower.h` | Envolventes y seguidor de envolvente ya resueltos |
| `DspCore/DspProphetLFO.h`, `DspProphetEnvelope.h`, `DspAnalog.h` | Fuentes de CV listas para usar |
| `DspPrimitives/abd_sample_and_hold.hpp` | Primitiva de Sample & Hold |

`SynthCore/LinearSmoother.h` ya se usa en `Wave1Modules`. El resto de `SynthCore` que usa ABDModular son osciladores, LFO y envolventes concretos (`ADSREnvelope`, `LFO`, `LfoAnalog`, `EnvelopeAnalog`, `ModSequencer`, `MultiStageEnvelope`).

Motores del Grupo A que pueden salir como módulo CV: los de la columna CV de la sección 2. Los de prioridad alta son `DspMoodFilter`, `DspNeuronSilverFilter`, `DspVirusPhaser`, `DspStereoDelay`, `DspMS2000ChorusFlanger`, `DspMultiBandDist` y las EQ (`DspMS2000ShelfEq`, `DspRolandToneEq`).

Los módulos actuales que sirven de base son cv_meter (es visual_thru), poly_split, precision_adder, cv_scenes, math_ops, sample_and_hold y slew_glide. Varios son portable. Los módulos desktop_only (precision_adder, const_cv, chord_gen, partial_gen, peak_hold, octave_switch, keyb_split, note_detect, xy_pad, drift_hub, poly_merge, poly_split, poly_spread, mi_peaks, quad_vca y bernoulli_gate) no se exportan a Ksoloti/Axoloti.

### 7.5 Resumen de exportación

De los 234 módulos: 115 `portable`, 113 `desktop_only` y 6 `visual_thru`. Los módulos CV nuevos que salgan del Grupo A serían `desktop_only`, igual que los motores de origen.

---

## 8. Diseño — Módulo de interconexión FX rack (`fx_rack_io`)

Idea: usar los motores de efectos como un rack externo. El rack es un panel colapsado, como en ABDRMC303, y el módulo solo conecta el patch con ese rack. No procesa audio por su cuenta. No se toca código en esta fase: esto es el diseño.

### 8.1 Resumen

| Punto | Decisión |
|---|---|
| Nombre de trabajo | `fx_rack_io` — FX Rack I/O |
| Familia | `fx` |
| Tamaño | 16 HP, 16 jacks de audio |
| CV | Ninguno. Es un rack externo, el CV no viaja |
| Exportación | `desktop_only`. No va a Axoloti ni Ksoloti |
| Instancias | Una sola por patch. Si hay dos, solo la primera se conecta |
| Panel del rack | Horizontal, 8 bahías, colapsado encima del teclado, como ABDRMC303 |
| Motor | `PolymorphicFxChassis` (8 bahías, 5 topologías, JSON, limitador) |

Nota: el estándar del rack 19" pone 8 bahías en vertical a la derecha para ABDMCX0X. ABDModular usa 8 bahías en horizontal encima del teclado. Esa excepción ya está anotada en [`FX_RACK_CHASSIS_STANDARD.md`](../architecture/FX_RACK_CHASSIS_STANDARD.md).

### 8.2 Puertos

| Puerto | Dirección | Tipo | Uso |
|---|---|---|---|
| `in_l`, `in_r` | in | audio | Loop: entrada estéreo al rack. Multibus: mezcla dry |
| `out_l`, `out_r` | out | audio | Salida final estéreo. Va a `audio_out` |
| `send_1`..`send_4` | in | audio | Multibus: 4 envíos mono, uno por bus A..D |
| `ret_1l`, `ret_1r`..`ret_4l`, `ret_4r` | out | audio | Multibus: retorno estéreo procesado de cada bus A..D |

En modo Loop (`in/out`) los jacks de envío y retorno no se usan.

### 8.3 Parámetros

| Parámetro | Rango | Uso |
|---|---|---|
| `mode` | 0 Loop / 1 Multibus | Elige el modo de trabajo |
| `dry` | 0..1 | Multibus: nivel de la entrada dry que va a la salida |
| `send_1`..`send_4` | 0..1 | Multibus: nivel de cada envío antes del bus |
| `return_1`..`return_4` | 0..1 | Multibus: nivel de cada retorno |
| `bypass` | 0/1 | Loop: `in` pasa directo a `out`. Multibus: solo pasa el dry |

El limitador del chasis queda siempre al final de la salida.

**Manifiesto (borrador)**

El manifiesto ya existe en `ABDModular/specs/modules/fx_rack_io.module.json`, creado desde este borrador y con el bloque `ui` añadido en la rejilla de 5 px. `validateModuleSpec` lo da por bueno sin errores. Abajo se conserva el borrador sin `ui` para lectura. Sigue el contrato (`schemaVersion` `1.0`, familia `fx`, `rack.hp` entero, perfil `desktop_only`).

```json
{
  "schemaVersion": "1.0",
  "id": "fx_rack_io",
  "metadata": {
    "name": "ABD FX Rack I/O",
    "family": "fx",
    "version": "1.0.0",
    "description": "Interconexión con el rack FX externo de 8 bahías. Modo Loop (estéreo) o Multibus (4 envíos y retornos). No procesa efectos por su cuenta, sin CV y solo en escritorio.",
    "tags": [
      "fx",
      "rack",
      "io",
      "loop",
      "multibus",
      "audio",
      "effects",
      "desktop"
    ],
    "defaultSkin": "industrial",
    "rack": {
      "hp": 16
    }
  },
  "params": {
    "mode": {
      "label": "Mode",
      "min": 0,
      "max": 1,
      "default": 0,
      "step": 1,
      "choices": [
        { "label": "Loop", "value": 0 },
        { "label": "Multibus", "value": 1 }
      ]
    },
    "dry": {
      "label": "Dry",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "send_1": {
      "label": "Send 1",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "send_2": {
      "label": "Send 2",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "send_3": {
      "label": "Send 3",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "send_4": {
      "label": "Send 4",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "return_1": {
      "label": "Return 1",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "return_2": {
      "label": "Return 2",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "return_3": {
      "label": "Return 3",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "return_4": {
      "label": "Return 4",
      "min": 0,
      "max": 1,
      "default": 1,
      "step": 0.01,
      "units": ""
    },
    "bypass": {
      "label": "Bypass",
      "min": 0,
      "max": 1,
      "default": 0,
      "step": 1,
      "choices": [
        { "label": "Off", "value": 0 },
        { "label": "On", "value": 1 }
      ]
    }
  },
  "ports": [
    { "id": "in_l", "label": "IN L", "direction": "in", "type": "audio" },
    { "id": "in_r", "label": "IN R", "direction": "in", "type": "audio" },
    { "id": "out_l", "label": "OUT L", "direction": "out", "type": "audio" },
    { "id": "out_r", "label": "OUT R", "direction": "out", "type": "audio" },
    { "id": "send_1", "label": "SEND 1", "direction": "in", "type": "audio" },
    { "id": "send_2", "label": "SEND 2", "direction": "in", "type": "audio" },
    { "id": "send_3", "label": "SEND 3", "direction": "in", "type": "audio" },
    { "id": "send_4", "label": "SEND 4", "direction": "in", "type": "audio" },
    { "id": "ret_1l", "label": "RET 1L", "direction": "out", "type": "audio" },
    { "id": "ret_1r", "label": "RET 1R", "direction": "out", "type": "audio" },
    { "id": "ret_2l", "label": "RET 2L", "direction": "out", "type": "audio" },
    { "id": "ret_2r", "label": "RET 2R", "direction": "out", "type": "audio" },
    { "id": "ret_3l", "label": "RET 3L", "direction": "out", "type": "audio" },
    { "id": "ret_3r", "label": "RET 3R", "direction": "out", "type": "audio" },
    { "id": "ret_4l", "label": "RET 4L", "direction": "out", "type": "audio" },
    { "id": "ret_4r", "label": "RET 4R", "direction": "out", "type": "audio" }
  ],
  "telemetry": [],
  "export": {
    "profile": "desktop_only"
  }
}
```

Notas del borrador:

- 16 HP y 16 jacks: 4 del loop (`in_l`, `in_r`, `out_l`, `out_r`), 4 envíos mono (`send_1`..`send_4`) y 8 retornos estéreo (`ret_1l`, `ret_1r`..`ret_4l`, `ret_4r`).
- 11 parámetros: `mode`, `dry`, `send_1`..`send_4`, `return_1`..`return_4` y `bypass`.
- `export.profile` es `desktop_only`, sin bloque `axoloti` ni `puredata`. El módulo no sale a hardware.
- Sin puertos CV. Todos los puertos son de audio.
- `ui` ya está en el manifiesto real: 28 controles (12 de parámetros y 16 jacks), dos secciones (`ctrl_sec` y `jacks_sec`) y rejilla de 5 px. En el borrador de arriba se omite.
- Falta el campo que marca el rack como único en el patch; hoy no existe en el contrato.

### 8.4 Modos de trabajo

**Modo Loop (principal)**

1. El patch entra por `in_l/in_r`.
2. `PolymorphicFxChassis::processStereo()` recorre las 8 bahías con la topología elegida (Serial, Cascade, Hybrid, Parallel, ParallelPairs).
3. La salida pasa por el limitador y sale por `out_l/out_r`.

Si todas las bahías están vacías o en bypass, no se procesa ninguna bahía: la señal pasa directa. Si el limitador está activo, se aplica igual que en Multibus; con el limitador apagado el passthrough es bit-exacto. Decidido (`2026-12-23`): el limitador se aplica siempre al final de la salida, también sin bahías vivas.

**Modo Multibus (opcional, 4 buses)**

1. El patch manda copias de señal a `send_1`..`send_4`. El módulo las escala con `send_1`..`send_4`.
2. Cada envío mono va a una bahía del chasis: bus A a bahía 1, bus B a bahía 2, bus C a bahía 3, bus D a bahía 4. El envío mono se centra en L y R.
3. Cada bahía se procesa con `processSlot(i)`, con su motor y sus parámetros del rack (detalle en 8.4.1).
4. Cada retorno estéreo se escala con `return_1`..`return_4` y se suma con el dry (`in_l/in_r` por `dry`).
5. La suma pasa por el limitador y sale por `out_l/out_r`.

En este modo las bahías 5 a 8 quedan dormidas. La topología no se aplica: se ignora y se muestra apagada en el panel del rack.

**Por qué no se usa `DspMultiBusFxRack`**

Ese rack viejo tiene 4 buses con motores fijos y su propio catálogo. Duplicaría el panel, el catálogo y el guardado. El chasis ya tiene `processSlot()` público y el limitador. Con eso alcanza para los 4 buses y se mantiene un solo rack.

### 8.4.1 Ampliar el chasis: método de 4 buses

Hoy el chasis solo recorre todas las bahías con una topología (`processStereo`). Para el modo Multibus se añade un método público en `PolymorphicFxChassis` que use las bahías 1 a 4 como 4 buses. No se toca `processStereo`, ni la topología, ni el JSON, ni `prepare()`/`reset()`.

**Firma propuesta (borrador):**

```cpp
struct MultiBusParams
{
    float dry { 1.0f };
    float send[4] { 1.0f, 1.0f, 1.0f, 1.0f };
    float ret[4]  { 1.0f, 1.0f, 1.0f, 1.0f };
};

void processMultiBus(const float* inL, const float* inR,
                     const float* const sendIn[4],
                     float* const retL[4], float* const retR[4],
                     float* outL, float* outR,
                     const MultiBusParams& p, int numSamples) noexcept;
```

- `sendIn[0..3]`: 4 envíos mono del patch (`send_1`..`send_4`). Si uno es `nullptr`, ese bus recibe silencio.
- `retL[0..3]`, `retR[0..3]`: salida estéreo de cada bus (`ret_1l/1r`..`ret_4l/4r`), ya escalada por `ret[b]`. El módulo las conecta a sus jacks.
- `outL`, `outR`: mezcla final (dry más retornos escalados). Pueden ser los mismos buffers que `inL`, `inR`.
- `p`: niveles `dry`, `send[4]` y `ret[4]`, copiados de los parámetros del módulo.

**Orden de llamadas por bloque:**

1. Recorrer el bloque en trozos de como mucho `kMaxChunk` (256 muestras), igual que `processStereo`. `processSlot` solo procesa 256 muestras por llamada. Si se pasa un bloque más grande sin trocear, se pierde el resto.
2. Guardar el trozo de `inL/inR` en buffers temporales antes de escribir `outL/outR`. Esto evita pisar la entrada si `outL` es `inL`.
3. Llenar `outL/outR` con `dry * in`. Si `dry` es 0, se llena con ceros.
4. Para cada bus `b` de 0 a 3:
   1. Si la bahía `b` está vacía (`!isSlotActive(b)`) o en bypass, llenar `retL[b]/retR[b]` con ceros y pasar al siguiente bus. No se usa `processSlot` en ese caso: devolvería la señal de envío y el bus haría de dry. `processSlot` ya marca la bahía como dormida.
   2. Mezclar el envío con su nivel en un buffer temporal mono: `sendIn[b][i] * p.send[b]`. Copiarlo igual a L y a R (envío centrado). Si `sendIn[b]` es `nullptr`, el temporal queda en ceros.
   3. Llamar a `processSlot(b, tmpL, tmpR, tmpL, tmpR, n, false)`. Se puede usar el mismo buffer de entrada y salida: `processSlot` trabaja con su propio temporal. La bahía `b` usa su motor, sus parámetros, su `dryWetMix` y su `duck` guardados en el chasis.
   4. Copiar el resultado a `retL[b]/retR[b]` multiplicado por `p.ret[b]`. Sumarlo también a `outL/outR`.
5. No llamar a `processStereo` en este modo. Las bahías 4 a 7 no se tocan.
6. Al terminar el bloque, si el limitador está activo (`limiter_.isEnabled()`), llamar a `limiter_.process(outL, outR, numSamples)` una sola vez sobre la mezcla final.

El limitador se llama una vez por bloque, no una vez por bus. Así su reducción de ganancia es coherente entre los 4 retornos y no bombea un bus cuando otro llega fuerte. El módulo solo debe usar `processMultiBus` cuando `mode` es 1. En Loop usa `processStereo`.

**Latencia:**

- El limitador (`MasterSafetyLimiter`) tiene latencia cero: no añade muestras de retardo. Por eso no hace falta compensación de latencia en Loop ni en Multibus.
- Los motores de las bahías no declaran latencia fija. Los delays y las reverberaciones añaden retardo de forma intencionada (es su efecto), no como latencia del rack. El chasis no tiene `getLatencySamples()` ni buffer de compensación, y no hay que añadirlo ahora.
- En Multibus el dry va directo a `out` mientras los retornos pueden llegar más tarde si el bus tiene un delay. Es el comportamiento esperado. No es un fallo de alineación.
- El troceado en 256 muestras no añade latencia: `processSlot` guarda su estado entre trozos.
- Cambiar de modo o de topología no añade latencia. `prepare(sampleRate)` y `reset()` ya limpian bahías y limitador; no hay que cambiarlos.
- Si en el futuro una bahía usa un motor con latencia fija (por ejemplo, sobremuestreo con filtro half-band), hay que anotar su retardo por bahía y sumar el máximo de la cadena. En Loop se compensa la ruta directa; en Multibus se compensa el `out` dry. Hasta entonces, la latencia del plugin sigue siendo 0 (`ModularPluginEngine::getLatencySamples()`).

### 8.5 Estado y guardado

El rack vive dentro del propio patch `.abdmod`. No tiene archivo aparte y no usa SysEx. Aquí va el resumen; la propuesta completa, con la nota de precisión, está en la sección 9.

#### 8.5.1 Dónde va en el patch

- Se mantiene `schemaVersion: 1` y `format: 'abdmod'`. Se añade una clave opcional de primer nivel llamada `fxRack`, al lado de `rack`, `cables` y `macros`.
- `fxRack` es un objeto con `version`, `ownerInstanceId` y `chassis`.
- `ownerInstanceId` es el `instanceId` del módulo `fx_rack_io` dueño del rack.
- `chassis` es un objeto JSON, no una cadena. Se obtiene de `PolymorphicFxChassis::toJsonString()` y se guarda tal cual. Al cargar se pasa a texto con `JSON.stringify(patch.fxRack.chassis)` y se entrega a `fromJsonString()`. `serializeJson()` ya devuelve el mismo formato con los mismos nombres de clave.
- Los parámetros del módulo (`mode`, `dry`, `send_1..4`, `return_1..4`, `bypass`) van en `rack.modules[i].params`, como en cualquier módulo. No se copian dentro de `fxRack`.
- Un patch sin `fx_rack_io` no lleva `fxRack`.

Ejemplo (una bahía con reverb Zita y el resto vacías):

```json
{
  "format": "abdmod",
  "schemaVersion": 1,
  "metadata": { "name": "Patch con rack" },
  "engine": { "polyphonyVoices": 1, "rackSkin": "moog" },
  "rack": {
    "rowWidthHp": 84,
    "modules": [
      {
        "instanceId": "fx_rk_1",
        "moduleId": "fx_rack_io",
        "row": 1,
        "hpPos": 68,
        "skin": "inherit",
        "lockCustomSkin": false,
        "pinned": false,
        "params": {
          "mode": 0, "dry": 1,
          "send_1": 1, "send_2": 1, "send_3": 1, "send_4": 1,
          "return_1": 1, "return_2": 1, "return_3": 1, "return_4": 1,
          "bypass": 0
        }
      }
    ]
  },
  "cables": [],
  "fxRack": {
    "version": 1,
    "ownerInstanceId": "fx_rk_1",
    "chassis": {
      "topology": 3,
      "slotCount": 8,
      "limiterEnabled": true,
      "limiterCeilingDb": -0.20000,
      "slots": [
        { "idx": 0, "engine": 1, "algoId": "zita", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 1, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 2, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 3, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 4, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 5, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 6, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
        { "idx": 7, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 }
      ]
    }
  }
}
```

#### 8.5.2 Qué se guarda

Propuesta: el rack va en la clave `fxRack` del JSON del patch (8.5.1), con la validación de 8.5.3 y la nota de precisión de esta sección.

En `fxRack`:

| Clave | Qué es | Rango o valores |
|---|---|---|
| `version` | Versión del formato del envoltorio | `1` |
| `ownerInstanceId` | Dueño del rack | `instanceId` del `fx_rack_io` |
| `chassis.topology` | Topología del chasis | `0` Parallel, `1` Cascade, `2` Hybrid, `3` Serial, `4` ParallelPairs |
| `chassis.slotCount` | Bahías del chasis | `8` |
| `chassis.limiterEnabled` | Limitador encendido | `true` / `false` |
| `chassis.limiterCeilingDb` | Techo del limitador | `-12.0` a `0.0` dB |
| `chassis.slots` | Lista de 8 bahías | Un objeto por bahía, `idx` de `0` a `7` |
| `slots[].idx` | Número de bahía | `0` a `7` |
| `slots[].engine` | Motor | Entero de `PolymorphicFxEngine` (0..30, 90..95) |
| `slots[].algoId` | Algoritmo del catálogo | Texto, por ejemplo `zita` o `stereo_delay`; `bypass` si está vacía |
| `slots[].name` | Nombre propio de la bahía | Texto, vacío si no hay |
| `slots[].bypass` | Bahía en bypass | `0` / `1` |
| `slots[].duck` | Ducking por sidechain | `0` / `1` |
| `slots[].duckAmt` | Cantidad de ducking | `0..1` |
| `slots[].chain` | Bahía destino de la cadena | `-1` si no hay |
| `slots[].mix` | Mezcla dry/wet | `0..1` |
| `slots[].p1`..`p12` | Parámetros del motor | `0..1` normalizados |
| `slots[].mode` | Modo interno del motor | `0..15` |
| `slots[].preset` | Preset del motor | Entero `>= 0` |

En `rack.modules[].params` del módulo `fx_rack_io`: `mode`, `dry`, `send_1..4`, `return_1..4` y `bypass`.

No se guarda: la topología no se aplica en Multibus, pero se conserva para cuando vuelva a Loop; las bahías 5 a 8 se conservan en Multibus; los picos y la telemetría de las bahías no se guardan.

Notas para la implementación:

- El lector del chasis busca las claves por texto (`"idx":N`, `"engine":`, `"p1":`, etc.). Hay que mantener los nombres cortos y un objeto por bahía, en orden de `idx` de 0 a 7. No repetir esas claves fuera de `slots`.
- Los parámetros del motor se guardan normalizados (`0..1`), no en Hz o ms. El motor y el preset los convierten al cargar.

**Nota de precisión de `p1`..`p12`:**

- Decidido: `p1`..`p12`, `mix`, `duckAmt` y `limiterCeilingDb` se guardan con **5 decimales** (`%.5f` en `PolymorphicFxChassisJson.cpp`). Al guardar, el paso real de esos valores es `0.00001`.
- Se guarda con más detalle que el paso de los controles (`0.01`). Así un valor fino, como `1/3` o un parámetro con paso `0.001`, no se redondea al guardar.
- Los patches viejos con 3 decimales se leen igual: la lectura usa `atof` y `atof` acepta cualquier número de decimales. No cambian las claves.
- Añade unos 230 bytes al JSON del rack de 8 bahías. Cabe en los buffers de 4096 bytes que usan los llamadores del chasis.

#### 8.5.3 Validación al cargar

- Si no hay `fxRack`, el patch carga normal y el rack queda vacío y oculto.
- Si no hay `fx_rack_io` en el patch, `fxRack` se ignora y se borra al guardar.
- Si `fxRack.version` no es `1`, se ignora el bloque entero y se avisa.
- Si `ownerInstanceId` no existe en `rack.modules`, el rack se ignora y se avisa.
- Si hay dos `fx_rack_io`, el dueño es el primero de `rack.modules`. El segundo no se conecta y se avisa. Si `ownerInstanceId` apunta al segundo, se carga en el primero y se corrige al guardar.
- Si un `idx` no está entre 0 y 7, se ignora esa bahía.
- Si una bahía tiene un `algoId` o un `engine` desconocido, esa bahía queda vacía y en bypass; las demás cargan normal.
- Si `chassis` no se puede leer, el rack queda vacío y se avisa. El patch se abre igual.
- `schemaVersion` sigue siendo `1`. Un lector viejo que no conoce `fxRack` lo puede conservar o descartar sin romper el patch.

#### 8.5.4 Al quitar `fx_rack_io`

- Si el rack está vacío (todas las bahías sin efecto), el módulo se borra sin preguntar. También se borra su `fxRack` (si existía).
- Si el rack tiene al menos una bahía con efecto, el editor pide confirmación: «Quitar el módulo borra el rack de efectos. ¿Seguir?».
- Si el usuario cancela, no cambia nada.
- Si confirma, en un solo paso: se borra el módulo, se borran sus cables (`in_l`, `in_r`, `out_l`, `out_r`, `send_1..4`, `ret_1l/1r..ret_4l/4r`), se borra `fxRack` del patch y se cierra el panel del rack.
- El botón de deshacer devuelve el módulo, sus cables y el rack completo, porque es una sola acción.
- Si se borra `fxRack` a mano de un patch y queda el módulo, al cargar el rack sale vacío.
- Un `fxRack` huérfano (sin `ownerInstanceId` válido) se ignora al cargar y se borra al guardar.

**TODO de 8.5:**

- Hecho (`2026-12-22`): guardar y cargar `fxRack` en `patchSerializer.mjs` (`serializeAbdmod` y `parseAndValidateAbdmod`) con el formato de 8.5.1 y las reglas de 8.5.3. La limpieza y los avisos viven en `WebUI/src/io/fxRackPatch.mjs`. Al guardar sin `fx_rack_io` no se escribe `fxRack`.
- Hecho (`2026-12-22`): borrado de `fxRack` al quitar `fx_rack_io` en una sola acción. El estado `fxRack` vive en `app.mjs` y en el historial (`cloneState`). `WebUI/src/preview/fxRackRemoval.mjs` usa `isFxRackEmpty` y `fxRackAfterModuleRemoval` para decidir si hay que confirmar; `moduleEditWiring.mjs` borra en un solo `commit` el módulo, sus cables, sus macros y el rack, con modal de confirmación (`abdmInfoModals.mjs`) cuando el rack no está vacío. Deshacer restaura módulo, cables y rack completo.
- Hecho (`2026-12-22`): `p1`..`p12`, `mix`, `duckAmt` y `limiterCeilingDb` se guardan con 5 decimales (`%.5f` en `PolymorphicFxChassisJson.cpp`).

### 8.6 Interfaz

- Panel horizontal colapsado encima del teclado, etiqueta `EFFECTS RACK`, 8 bahías, botón de topología.
- Faceplate del módulo: `mode`, `dry`, `send_1..4`, `return_1..4`, `bypass` y un botón para mostrar u ocultar el rack.
- En multibus, el selector de topología se ve bloqueado.
- Las bahías 5 a 8 se ven dormidas en multibus.
- El panel reutiliza `FxRackChassisPanel` y `FxPickerModal` de ABDShared. No crear uno nuevo.

### 8.7 Límites y riesgos

- **CPU:** 8 bahías activas en Loop pueden pesar. Las bahías vacías o en bypass no deben procesar. En Multibus solo procesan las bahías 1 a 4.
- **Retorno y realimentación:** no realimentar un `ret_n` al `send_n` sin control. Puede subir el nivel. El limitador protege, pero conviene documentarlo.
- **Latencia:** cero latencia añadida. El limitador es de latencia cero y las bahías no declaran retardo fijo. Ver 8.4.1.
- **Conflicto con módulos FX sueltos:** los módulos de la sección 2 siguen existiendo como piezas con CV. El rack es otro uso: cadena global sin CV.
- **Un solo rack:** bloquear un segundo `fx_rack_io` en el patch o avisar.

### 8.8 Plan de trabajo (TODO)

- TODO @ajaba: decidir si el límite de una instancia se impone en el editor o solo se avisa.
- Hecho (`2026-12-22`): anotar la excepción de 8 bahías horizontales y el módulo `fx_rack_io` en `FX_RACK_CHASSIS_STANDARD.md`.
- Hecho (`2026-12-22`): crear `specs/modules/fx_rack_io.module.json` desde el borrador de 8.3, pasar `validateModuleSpec` sin errores y añadir los 28 controles `ui` en la rejilla de 5 px.
- Hecho (`2026-12-22`): ampliar el chasis con `processMultiBus()`, método de 4 buses que usa `processSlot`, trocea en bloques de 256 muestras y llama al limitador una vez por bloque (firma y orden en 8.4.1). La prueba `testChassisMultiBusLimiterOncePerBlock` en `DspEffectsTests.cpp` compara el resultado con un limitador aplicado una sola vez a la mezcla final.
- Hecho (`2026-12-22`): módulo `fx_rack_io` en `ABDModular` (`Source/DSP/Modules/FxRackIoModule.{h,cpp}`) conectado a `PolymorphicFxChassis`: usa `processMultiBus` cuando `mode` es 1 y `processStereo` en Loop, con `bypass`, `dry`, `send_1..4` y `return_1..4`. El chasis queda accesible con `chassis()` para cargar `fxRack.chassis` más adelante. Prueba `testFxRackIoModule` en `Tests/AbdmPhase1Tests.cpp`. No cambia el formato del patch.
- Hecho (`2026-12-22`): guardar y cargar el JSON del rack dentro del patch con el formato de 8.5.1 y la sección 9, la validación de 8.5.3, el borrado de 8.5.4 y la conservación en banco y al sumar patches (`append`).
- Hecho (`2026-12-22`): conectar `fxRack.chassis` con el chasis de `fx_rack_io` en motor nativo y WASM. El payload interno de `syncGraph` lleva `fxRack` con `ownerInstanceId`, `ownerInstanceKey` y `chassis`; el dueño es el primer `fx_rack_io`. En nativo, `ModularSession::setFxRackChassis()` aplica el JSON compactado y `clearFxRackChassis()` lo limpia al quitar el rack; `dry/ModularPluginGraphSync.h` y `Source/Plugin/PluginProcessor.cpp` leen `fxRack`. En WASM, `abdm_set_fxrack_chassis()` se llama desde `abdmWorklet.js` y `offlineBounce.mjs`. El mismo JSON no reinicia el chasis en cada `syncGraph`. Pruebas: `testModularSessionFxRackChassis`, `scripts/wasm_sync.test.mjs`, `scripts/offline_bounce.test.mjs` y `scripts/text_param_roundtrip.test.mjs`. No cambia el formato del patch.
- Hecho (`2026-12-22`): montar el panel horizontal del rack (`fxRackDock.mjs`) sobre el teclado y el botón RACK en el faceplate de `fx_rack_io`. El estado `fxRack` del patch se carga en `app.mjs`, se refleja en el panel y viaja al chasis en cada `syncGraph`; el estado completo del rack también se pasa a los modales de la barra para no perderlo al guardar.
- Hecho (`2026-12-23`): `PolymorphicFxChassis::processStereo()` procesa ya las 8 bahías en Loop con las cinco topologías (`Parallel`, `Cascade`, `Hybrid`, `Serial`, `ParallelPairs`) y conserva el formato del patch (`topology` 0..4, `fxRack.version` 1). Prueba `testChassisStereoProcessesEightSlots` en `DspEffectsTests.cpp`.
- Hecho (`2026-12-23`): medida de CPU del rack FX. Sonda `fxRackCpuProbe()` en `Tests/AbdmBenchmarks.cpp`, ejecutada con `ABDAXModular_Benchmarks.exe` (Release) en Intel Core i7-11370H: 48 kHz, subbloques de 16 muestras, 4000 bloques por repetición, 5 repeticiones (mejor tiempo), limitador activo y todas las bahías activas con Zita Reverb (`p1=0.55`, `p2=0.45`, `mix=1`), seis ejecuciones completas (las dos primeras dieron 1.17–1.18 % en Loop con 8 bahías y las cuatro siguientes 1.39–1.40 %; hay variación de frecuencia/carga de la CPU).
  - Loop: 8 bahías activas 1.17–1.40 % de un núcleo (15.6–18.7 ms por 1333.3 ms de audio, ~71–85× tiempo real); 4 activas 0.62–0.74 % (8.2–9.9 ms, ~135–162×); 2 activas 0.34–0.40 % (4.5–5.3 ms, ~253–296×); 2 activas + 2 en bypass 0.33–0.39 % (4.5–5.3 ms).
  - Multibus: 4 buses activos 0.64–0.77 % (8.5–10.2 ms); 2 activos 0.37–0.43 % (4.9–5.7 ms); 2 activos + 2 en bypass 0.36–0.42 % (4.8–5.6 ms).
  - Vacío: Loop 0.018 % (0.24–0.25 ms); Multibus 0.086–0.088 % (1.15–1.17 ms).
  - Bypass total: Loop con 8 bahías en bypass 0.019–0.020 % (0.25–0.26 ms); Multibus con 4 en bypass 0.087–0.088 % (1.16–1.18 ms).
  - Aviso de las bahías 5 a 8 en Loop: `processStereo()` ya las procesa en las cinco topologías. Antes el recorrido se limitaba a `s < 4` y Loop con 8 activas medía casi igual que con 4. Ahora Loop con 8 activas cuesta unas 1.9 veces más que con 4; las bahías vacías o en bypass no procesan.
  - Loop con 8 bahías activas en las cinco topologías (misma sonda y equipo; Zita Reverb, limitador activo, Release, 4000 bloques × 5 repeticiones): Parallel 1.47 % (19.64 ms, ~68× tiempo real), Cascade 1.50 % (19.97 ms, ~67×), Hybrid 1.52 % (20.21 ms, ~66×), Serial 1.44 % (19.17 ms, ~70×), ParallelPairs 1.48 % (19.69 ms, ~68×). Las cinco topologías procesan las 8 bahías una vez por bloque; la diferencia es de ~5 % (1.44–1.52 %), dentro de la variación de la medición. La sonda `fxRackCpuProbe()` ahora recorre las cinco topologías con `setTopologyInt()` y anota `topology=` en cada línea `FXRACK_CPU`.
  - Re-medición (`2026-12-23`, misma sonda y equipo, dos ejecuciones completas): `processStereo()` ya procesaba las 8 bahías en las cinco topologías; no hizo falta cambiar el motor. Loop con 8 bahías activas: Parallel 1.57–1.74 % (20.9–23.2 ms, ~57–64× tiempo real), Cascade 1.66–1.76 % (22.1–23.5 ms, ~57–60×), Hybrid 1.58–1.77 % (21.1–23.7 ms, ~56–63×), Serial 1.47–1.76 % (19.7–23.4 ms, ~57–68×), ParallelPairs 1.47–1.77 % (19.6–23.6 ms, ~56–68×); 4 activas 0.82–0.89 % (11.0–11.9 ms); 2 activas 0.45–0.46 % (6.1 ms); vacío 0.024–0.037 %; 8 en bypass 0.024 %; Multibus 4 buses 0.85–0.95 % (11.3–12.7 ms); 2 buses 0.48–0.50 %. Loop con 8 activas cuesta ~1.8–2.0 veces más que con 4. La diferencia entre topologías sigue en ~5 % y depende más de la carga de la CPU que de la topología; en esta re-medición la CPU estaba más ocupada que en la primera (de ahí los valores más altos).
  - Medición con más repeticiones (`2026-12-23`): la sonda hace ahora 15 repeticiones por configuración y anota la mediana (`repeats=15 medianMs=... medianCpuPct=...`) además del mejor tiempo. Tres ejecuciones completas en Loop con 8 bahías activas, mediana de cada ejecución: Parallel 1.91 / 1.56 / 1.82 % (mediana 1.82 %), Cascade 1.85 / 1.63 / 1.97 % (1.85 %), Hybrid 1.78 / 1.59 / 1.88 % (1.78 %), Serial 1.77 / 1.56 / 1.77 % (1.77 %), ParallelPairs 1.85 / 1.55 / 1.88 % (1.85 %). Las medianas quedan en 1.77–1.85 % (~4.8 % de diferencia), pero el rango dentro de una misma ejecución es del 10–16 % y el orden de las topologías cambia entre ejecuciones (Serial es la más rápida en dos y ParallelPairs en otra). Conclusión: la diferencia de ~5 % entre topologías es ruido de medición y no se puede atribuir a la topología; el coste de las cinco es equivalente.
  - Repetición en reposo (`2026-12-23`, misma sonda `fxRackCpuProbe()`, mismo equipo Intel Core i7-11370H, `ABDAXModular_Benchmarks.exe` Release, 48 kHz, subbloques de 16 muestras, 4000 bloques por repetición, 15 repeticiones, limitador activo y bahías con Zita Reverb `p1=0.55`, `p2=0.45`, `mix=1`; tres ejecuciones completas seguidas con el equipo en reposo): Loop con 8 bahías activas, mediana de cada ejecución: Parallel 2.18 / 1.97 / 2.04 % (mediana 2.04 %), Cascade 2.03 / 2.05 / 2.17 % (2.05 %), Hybrid 2.02 / 2.03 / 2.25 % (2.03 %), Serial 1.91 / 2.08 / 2.06 % (2.06 %), ParallelPairs 2.24 / 2.06 / 2.08 % (2.08 %); mejor tiempo 1.71–1.93 % (51.7–58.5× tiempo real). 4 activas 0.88–0.92 % de mejor tiempo (0.99–1.11 % de mediana, 108–114×); 2 activas 0.47–0.53 % (0.57–0.61 %, 190–215×); vacío 0.021–0.022 % (0.034–0.043 %); 8 en bypass 0.022–0.024 % (0.025–0.043 %); 2 activas + 2 en bypass 0.48–0.53 % (0.53–0.73 %). Multibus: 4 activos 0.92–0.98 % (1.10–1.18 %, 102–108×); 2 activos 0.51–0.54 % (0.55–0.67 %, 185–196×); vacío 0.10 % (0.14–0.17 %); 4 en bypass 0.10–0.12 % (0.11–0.14 %); 2 activos + 2 en bypass 0.52 % (0.57–0.68 %). Las medianas de 8 bahías quedan en 2.03–2.08 % (~2.5 % de diferencia) y el orden de topologías cambia entre ejecuciones; Loop con 8 activas cuesta ~1.9–2.1 veces más que con 4. Se confirma que el coste de las cinco topologías es equivalente y que las bahías vacías o en bypass no procesan. Los valores son ~10–15 % más altos que en la medición anterior de 15 repeticiones (1.77–1.85 %), aunque el equipo estaba en reposo al lanzar cada ejecución.
  - Medición intercalada (`2026-12-23`, misma sonda y equipo, `ABDAXModular_Benchmarks.exe` Release; `fxRackCpuProbe()` ahora mide las cinco topologías intercaladas dentro de cada repetición con orden rotado `(repeat + step) % 5`, en lugar de medir una topología completa y luego otra, para cancelar la deriva de carga y frecuencia de la CPU; tres ejecuciones completas): Loop con 8 bahías activas, mediana de cada ejecución: Parallel 2.12 / 2.12 / 2.10 % (mediana 2.12 %), Cascade 2.19 / 2.17 / 2.28 % (2.19 %), Hybrid 2.25 / 2.10 / 2.02 % (2.10 %), Serial 2.06 / 2.12 / 1.97 % (2.06 %), ParallelPairs 2.15 / 2.20 / 2.11 % (2.15 %); mejor tiempo 1.77–1.95 % (51.3–56.5× tiempo real). 4 activas 0.88–0.94 % de mejor tiempo (1.12–1.14 % de mediana, 106–114×); 2 activas 0.46–0.48 % (0.53–0.61 %, 208–219×); vacío 0.051 % (0.054–0.075 %); 8 en bypass 0.051–0.053 % (0.057–0.062 %); 2 activas + 2 en bypass 0.47–0.49 % (0.56–0.62 %). Multibus: 4 activos 0.95–1.02 % (1.16–1.22 %, 98–106×); 2 activos 0.51–0.54 % (0.68–0.74 %, 187–195×); vacío 0.105–0.115 % (0.13–0.17 %); 4 en bypass 0.105–0.116 % (0.11–0.16 %); 2 activos + 2 en bypass 0.51–0.59 % (0.61–0.68 %). Con el intercalado, las medianas globales de las cinco topologías quedan en 2.06–2.19 % (~6 % de diferencia) y el orden sigue cambiando entre ejecuciones (Hybrid es la más alta en una, ParallelPairs en otra y Cascade en la tercera); no aparece una topología sistemáticamente más cara. Los valores de 8 bahías son ~4–6 % más altos que en la repetición anterior (2.03–2.08 %) y las configuraciones que mantienen el método anterior también varían, así que la variación es del entorno y no de la topología. Se mantiene la conclusión: el coste de las cinco topologías es equivalente y las bahías vacías o en bypass no procesan.
  - Medición intercalada completa (`2026-12-23`, misma sonda y equipo, `ABDAXModular_Benchmarks.exe` Release; `fxRackCpuProbe()` aplica ahora el mismo intercalado a las demás configuraciones: las 10 configuraciones no-topológicas se miden en un solo grupo con orden rotado `(repeat + step) % 10` dentro de cada repetición, y las cinco topologías siguen en su grupo con `% 5`; tres ejecuciones completas): Loop con 8 bahías activas, mediana de cada ejecución: Parallel 1.75 / 1.72 / 1.97 % (mediana 1.75 %), Cascade 1.73 / 1.76 / 2.01 % (1.76 %), Hybrid 1.72 / 1.71 / 2.01 % (1.72 %), Serial 1.69 / 1.65 / 1.87 % (1.69 %), ParallelPairs 1.69 / 1.68 / 1.97 % (1.69 %); mejor tiempo 1.63–1.83 % (54.6–61.3× tiempo real). Loop 4 activas 0.84–0.87 % de mejor tiempo (medianas 0.87 / 0.88 / 1.11 %, 0.88 %; 115–119×); 2 activas 0.45–0.46 % (0.46 / 0.47 / 0.60 %, 0.47 %; 216–221×); vacío 0.05 % (0.05 / 0.05 / 0.07 %, 0.05 %); 8 en bypass 0.05 % (0.05 / 0.05 / 0.08 %, 0.05 %); 2 activas + 2 en bypass 0.45–0.47 % (0.47 / 0.49 / 0.58 %, 0.49 %; 213–221×). Multibus: 4 activas 0.89–0.93 % (0.91 / 0.91 / 1.27 %, 0.91 %; 107–113×); 2 activas 0.49–0.50 % (0.50 / 0.52 / 0.76 %, 0.52 %; 200–203×); vacío 0.10–0.11 % (0.10 / 0.11 / 0.18 %, 0.11 %); 4 en bypass 0.10 % (0.10 / 0.11 / 0.17 %, 0.11 %); 2 activas + 2 en bypass 0.49–0.50 % (0.50 / 0.52 / 0.70 %, 0.52 %; 199–204×). Con el intercalado completo, las medianas globales de las cinco topologías quedan en 1.69–1.76 % (~4 % de diferencia) y el orden de topologías cambia entre ejecuciones (ParallelPairs y Serial empatan en la primera, Serial en la segunda y Cascade en la tercera); no aparece una topología sistemáticamente más cara. Los valores son ~15–20 % más bajos que en la medición intercalada anterior (2.06–2.19 %) porque la CPU estaba menos cargada en esta tanda (la tercera ejecución fue la más lenta en todas las configuraciones). Se mantiene la conclusión: el coste de las cinco topologías es equivalente y las bahías vacías o en bypass no procesan.
- Hecho (`2026-12-23`): unificado el limitador en Loop y Multibus cuando no hay bahías vivas. `PolymorphicFxChassis::processStereo()` ya no retorna antes del limitador: si no hay ninguna bahía activa, deja la señal directa y aplica `MasterSafetyLimiter` si está activo (passthrough bit-exacto si está apagado). Misma salida que Multibus con solo dry. Prueba `testChassisStereoLimiterWithoutLiveSlots` en `DspEffectsTests.cpp`; actualizada `FX_RACK_CHASSIS_STANDARD.md`. No cambia el formato del patch.

---

## 9. Propuesta de guardado del rack FX en el patch

Esta sección junta la propuesta de guardado del rack de `fx_rack_io`. Es un diseño, no una norma. No se tocó código de aplicación. El diseño del módulo está en la sección 8.

### 9.1 Idea

- El rack se guarda dentro del propio patch `.abdmod`. No tiene archivo aparte y no usa SysEx.
- Se añade una clave opcional de primer nivel llamada `fxRack`, al lado de `rack`, `cables` y `macros`.
- `fxRack` apunta a su dueño con `ownerInstanceId` (el `instanceId` del módulo `fx_rack_io`).
- El estado del chasis se guarda en `fxRack.chassis` como objeto JSON, tal como sale de `PolymorphicFxChassis::toJsonString()`. Al cargar se pasa a texto con `JSON.stringify()` y se entrega a `fromJsonString()`.
- Los parámetros del módulo (`mode`, `dry`, `send_1..4`, `return_1..4`, `bypass`) siguen en `rack.modules[i].params`, como en cualquier módulo. No se copian en `fxRack`.
- Un patch sin `fx_rack_io` no lleva `fxRack`.

### 9.2 JSON exacto del bloque `fxRack`

El bloque va en la raíz del patch `.abdmod`, al lado de `rack`, `cables` y `macros`. Esta es la forma exacta: todos los tipos, todas las claves y las 8 bahías (`idx` de `0` a `7`). Ejemplo con la bahía 1 con reverb Zita y las bahías 2 a 8 vacías.

```json
"fxRack": {
  "version": 1,
  "ownerInstanceId": "fx_rk_1",
  "chassis": {
    "topology": 3,
    "slotCount": 8,
    "limiterEnabled": true,
    "limiterCeilingDb": -0.20000,
    "slots": [
      { "idx": 0, "engine": 1, "algoId": "zita", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 1, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 2, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 3, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 4, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 5, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 6, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 },
      { "idx": 7, "engine": 0, "algoId": "bypass", "name": "", "bypass": 0, "duck": 0, "duckAmt": 0.60000, "chain": -1, "mix": 1.00000, "p1": 0.50000, "p2": 0.50000, "p3": 0.50000, "p4": 0.50000, "p5": 0.50000, "p6": 0.50000, "p7": 0.50000, "p8": 0.50000, "p9": 0.50000, "p10": 0.50000, "p11": 0.50000, "p12": 0.50000, "mode": 0, "preset": 0 }
    ]
  }
}
```

El mismo bloque dentro del patch completo (con `rack.modules` y los parámetros del módulo) está en 8.5.1.

Tipos exactos:

| Clave | Tipo JSON | Notas |
|---|---|---|
| `fxRack` | objeto | Clave de primer nivel, opcional |
| `version` | entero | `1` |
| `ownerInstanceId` | texto | `instanceId` del `fx_rack_io` dueño |
| `chassis` | objeto | Estado de `PolymorphicFxChassis` |
| `topology` | entero | `0..4` |
| `slotCount` | entero | `8` |
| `limiterEnabled` | booleano | `true` o `false` |
| `limiterCeilingDb` | número | `-12.0..0.0`, 5 decimales |
| `slots` | arreglo | 8 objetos, `idx` de `0` a `7` en orden |
| `idx` | entero | `0..7` |
| `engine` | entero | Código de `PolymorphicFxEngine` (0..30, 90..95) |
| `algoId` | texto | `bypass` si la bahía está vacía |
| `name` | texto | `""` si no hay nombre propio |
| `bypass`, `duck` | entero | `0` o `1` |
| `duckAmt`, `mix` | número | `0..1`, 5 decimales |
| `chain` | entero | `-1` si no hay |
| `p1`..`p12` | número | `0..1`, 5 decimales |
| `mode` | entero | `0..15` |
| `preset` | entero | `>= 0` |

### 9.3 Qué se guarda

- **Envoltorio:** `version` (`1`) y `ownerInstanceId`.
- **Chasis:** `topology` (`0` Parallel, `1` Cascade, `2` Hybrid, `3` Serial, `4` ParallelPairs), `slotCount` (`8`), `limiterEnabled` (`true`/`false`) y `limiterCeilingDb` (`-12.0` a `0.0` dB).
- **Por bahía:** `idx` (`0..7`), `engine` (entero de `PolymorphicFxEngine`), `algoId` (por ejemplo `zita` o `stereo_delay`; `bypass` si está vacía), `name`, `bypass` (`0`/`1`), `duck` (`0`/`1`), `duckAmt` (`0..1`), `chain` (`-1` si no hay), `mix` (`0..1`), `p1`..`p12` (`0..1` normalizados), `mode` (`0..15`) y `preset` (`>= 0`).
- **Del módulo:** `mode`, `dry`, `send_1..4`, `return_1..4` y `bypass` en `rack.modules[].params`.
- **No se guarda:** los picos y la telemetría de las bahías. En Multibus se conservan la topología y las bahías 5 a 8 para cuando se vuelva a Loop.
- **Nota del lector:** el chasis lee las claves por texto (`"idx":N`, `"engine":`, `"p1":`, etc.). Hay que mantener los nombres cortos, un objeto por bahía, en orden de `idx` de 0 a 7, y no repetir esas claves fuera de `slots`.

### 9.4 Reglas de carga y validación

- Si no hay `fxRack`, el patch carga normal y el rack queda vacío y oculto.
- Si no hay `fx_rack_io`, `fxRack` se ignora y se borra al guardar.
- Si `fxRack.version` no es `1`, se ignora el bloque entero y se avisa.
- Si `ownerInstanceId` no existe en `rack.modules`, el rack se ignora y se avisa.
- Si hay dos `fx_rack_io`, el dueño es el primero de `rack.modules`. El segundo no se conecta y se avisa. Si `ownerInstanceId` apunta al segundo, se carga en el primero y se corrige al guardar.
- Si `chassis` no se puede leer, el rack queda vacío y se avisa. El patch se abre igual.
- Si un `idx` no está entre 0 y 7, se ignora esa bahía.
- Si una bahía tiene `algoId` o `engine` desconocido, esa bahía queda vacía y en bypass; las demás cargan normal.
- Un `fxRack` huérfano se ignora al cargar y se borra al guardar.
- El borrado del rack al quitar el módulo está en 8.5.4.

### 9.5 Compatibilidad con `schemaVersion` 1

- `format` sigue siendo `abdmod` y `schemaVersion` sigue siendo `1`. No se sube la versión porque `fxRack` es opcional y no cambia ninguna clave existente.
- Un patch antiguo sin `fxRack` abre igual, con el rack vacío.
- Un patch con `fxRack` y una versión nueva del editor se lee sin migración.
- Un lector viejo que no conoce `fxRack` no valida esa clave y la descarta al volver a guardar. No rompe el patch, pero pierde el rack. Hay que avisar de eso en las notas de versión.
- Los cambios futuros del formato del rack se marcan con `fxRack.version`, no con `schemaVersion`. Si `fxRack.version` sube, el editor migra el bloque o lo ignora con aviso.
- La exportación a `.axp` y `.pd` no lee `fxRack`. El módulo es `desktop_only`, así que el rack no sale a Axoloti ni a Ksoloti.

### 9.6 Precisión de `p1`..`p12` (decidido)

- Hecho (`2026-12-22`): `p1`..`p12`, `mix`, `duckAmt` y `limiterCeilingDb` se guardan con 5 decimales (`%.5f` en `PolymorphicFxChassisJson.cpp`). El paso real al guardar es `0.00001`.
- Motivo: conserva el valor de los controles finos y de los parámetros con paso `0.001`. Antes se usaba `%.3f` (paso `0.001`).
- Compatibilidad: `atof` lee cualquier número de decimales. Los patches con 3 decimales se cargan sin cambios y no cambian las claves.
- Tamaño: unos 230 bytes más en el JSON del rack de 8 bahías. Sigue cabiendo en los buffers de 4096 bytes de los llamadores.
- Parámetros del módulo: `mode`, `dry`, `send_1..4`, `return_1..4` y `bypass` no cambian. Viven en `rack.modules[].params` con paso `0.01` y `JSON.stringify` los escribe con su valor exacto. No se redondean.

**TODO de 9:**

- Hecho (`2026-12-22`): decidir la precisión de `p1`..`p12`, `mix`, `duckAmt` y `limiterCeilingDb`: 5 decimales (9.6).
- Hecho (`2026-12-22`): decidir la precisión de los parámetros guardados del módulo (`rack.modules[].params`): se quedan igual, sin cambio.
- Hecho (`2026-12-22`): guardar y cargar `fxRack` en `patchSerializer.mjs` (`serializeAbdmod` y `parseAndValidateAbdmod`) con el formato de 9.2 y las reglas de 9.4. La limpieza y los avisos viven en `WebUI/src/io/fxRackPatch.mjs`.

### 9.7 Propuestas sin decidir: compatibilidad y topología del rack

**Propuestas sin decidir.** Los puntos 1 y 2 ya están implementados como modo opcional (ver 9.7.1). Los puntos 3 a 9 siguen sin aprobar ni implementar. Todo lo nuevo es opcional y con un valor por defecto igual al comportamiento actual.

- Hecho (`2026-12-23`): tabla cerrada de 9.7.1 con versión propia (`FX_RACK_EQUIVALENCE_VERSION = 1`) y modo opcional «sustituir efecto interno» en `WebUI/src/io/fxRackEquivalence.mjs`. La tabla vive en `fxRackEquivalenceTable.mjs`; los conversores en `fxRackEquivalenceConvertCore.mjs`, `fxRackEquivalenceConvertersA.mjs`, `fxRackEquivalenceConvertersB.mjs` e índice `fxRackEquivalenceConverters.mjs`. Campo opcional booleano `fxRack.replaceInternalFx`: ausente o `false` mantiene el comportamiento actual; `true` genera las bahías con la tabla. No cambia `schemaVersion` ni `fxRack.version`; `parallelGain` no se añade (propuesta 3 pendiente). Pruebas: `scripts/fx_rack_internal_replacement.test.mjs`.

**Compatibilidad con las emulaciones**

1. **Tabla de equivalencias.** Un mapa cerrado de «efecto de la emulación → `algoId` del chasis + valores de `p1`..`p12`». Cuando el rack sustituye a un efecto interno, carga el mismo algoritmo y suena parecido. Se guarda con versión propia. No toca las claves del patch de la emulación. El detalle propuesto está en 9.7.1.
2. **Modo «sustituir efecto interno».** El patch de la emulación sigue igual. Un campo opcional decide si el rack reemplaza sus efectos. Si el campo no está, todo funciona como hoy. Así ningún patch viejo cambia de sonido.
3. **Niveles exactos.** En paralelo, el chasis hace ahora la media `1/n` de las ramas. Un `parallelGain` opcional por bahía conservaría el nivel de cada efecto. Por defecto vale 1 y no cambia nada.
4. **Regla de formato.** Todo lo nuevo es opcional y con valor por defecto igual al actual. La firma de `processStereo` y `processMultiBus` no cambia. El formato solo sube `fxRack.version`, nunca `schemaVersion`. Un lector viejo puede perder el rack, pero el patch no se rompe.

**Topología**

5. **Matriz de buses en Multibus.** Un enrutado de 4×4 que permite mandar un bus a otro bus o a su retorno. Por defecto es la identidad, es decir, lo que hay hoy.
6. **Latencia por bahía.** Un campo opcional `latencySamples` por bahía. En Loop se compensa la ruta directa. En Multibus se compensa el `dry`. Hoy todas valen 0, así que no añade retardo. Deja el chasis listo para motores con sobremuestreo.
7. **Cambio de topología sin clics.** Un crossfade corto al cambiar de topología, con 0 ms por defecto. Hoy el cambio es inmediato.
8. **Ducking por otro bus.** El `duck` de una bahía podría usar la señal de otro bus como sidechain, no solo su envío. Por defecto sigue usando su propia señal.
9. **Preset de cadena completa.** Guardar las 8 bahías y la topología como una «cadena» con nombre, aparte del patch. Se reutiliza en cualquier synth con `fx_rack_io`. El patch no cambia.

#### 9.7.1 Tabla de equivalencias propuesta (implementada como modo opcional)

**Alcance.** Cubre las emulaciones de la suite con efectos internos declarados: Roland LA (D-50/D-550, D-110, MT-32/CM-32L), Roland JV/GS (JV-880, D-70, S-760, U-220, MC-303), Juno-60/106, Korg MS2000/microKORG, Access Virus B/C, Akai (S5000/S6000, Z4/Z8, EB16 y S2000), Behringer DeepMind 6/12 (AbyssMind), NEURONik, Casio CZ-101, E-mu Emax2, Roland TB-303 y Hartmann Neuron. Las emulaciones sin efectos internos no tienen fila.

**Reglas de lectura:**

- Los valores son una propuesta de diseño. No están medidos ni comparados contra hardware. Revisado el 2026-12-23 contra los motores reales (`PolymorphicFxChassis*.cpp`, cabeceras DSP y contratos): corregidos `p2`/`p4` de Saturation, `p4` de BbdChorus, `p5` de Zita, el feedback bipolar de MS2000 y GS delay, el tamaño/filtro del Virus, el modo de Juno, el tiempo/LFO del S2000, la mezcla de AbyssMind y varios tipos/enums. El código de conversión está en `WebUI/src/io/fxRackEquivalence*.mjs` y solo se usa con el modo «sustituir efecto interno» activado.
- Los valores están normalizados de `0` a `1`, con 5 decimales, igual que el bloque `fxRack` de 9.2.
- En la columna `p1`..`p12` los valores van en orden. La notación `0.50000 ×N` significa `N` valores seguidos iguales a `0.50000`. La suma siempre es 12 valores.
- `mix` y `mode` son campos de la bahía. No se copian dentro de `p1`..`p12`.
- `engine` es el código de `PolymorphicFxEngine` (0..30 y 90..95). No es el campo `rackEngine` del registro cuando los dos no coinciden.
- Los valores base de la tabla usan el valor por defecto de la emulación cuando existe. Si no existe, se usa un punto medio propuesto. La columna «Conversión» manda cuando el patch real tenga controles.
- Un campo que el motor no lee se guarda a `0.50000`. Si el motor lo lee pero la emulación no tiene ese control, se usa un valor neutro compatible con el motor (por ejemplo `p5 = 0` en Zita para no aplicar paso alto, `p4 = 0` en BbdChorus para no añadir ruido y `p4 = 0.80` en Saturation para nivel unidad).
- `preset` guarda el índice de tipo interno cuando el motor del chasis no tiene selector de tipo (EB16, Z4/Z8 y S5000). Sin ese dato, el índice de tipo se pierde.
- Si el efecto interno está apagado en la emulación, la bahía queda en bypass. No se propone un algoritmo para sustituir un efecto apagado.

**Roland LA: D-50/D-550, D-110, MT-32/CM-32L**

| Emulación y efecto interno | `algoId` (engine) | `mode` | `mix` | `p1`..`p12` base | Conversión propuesta |
|---|---|---:|---:|---|---|
| D-50/D-550: reverb Boss (`reverbType` 0..31, `reverbBalance` 0..100) | `roland_boss_reverb` (10) | 0 | 0.35000 | `0.06452 / 1.00000 / 0.50000 ×10` | `p1 = reverbType / 31`; `p2 = 1.00000`; `p3..p12` sin uso; `mix = reverbBalance / 100`. El motor no lee `p3`. |
| MT-32/CM-32L/D-110: reverb (`reverbType` 0..3, `reverbBalance` 0..100) | `roland_mt32_reverb` (11) | 0 | 0.35000 | `0.00000 / 0.55000 / 0.50000 / 0.85000 / 0.50000 ×8` | `p1 = reverbType / 3`; `p2 = 0.55` (tiempo); `p3 = 0.50` en MT-32 y `0.00` en CM-32L/D-110 (modo de chip); `p4 = 0.85` (nivel; el motor lo multiplica por 100); `p5..p12` sin uso; `mix = reverbBalance / 100`. |
| D-50/D-110: multi-chorus (8 modos, `chorusRate`, `chorusDepth`, `chorusBalance` 0..100) | `roland_multi_chorus` (12) | 0 | 0.00000 | `0.30000 / 0.40000 / 0.00000 / 0.50000 ×9` | `p1 = chorusRate / 100`; `p2 = chorusDepth / 100`; `p3 = chorusType / 7`; `p4..p12` sin uso; `mix = chorusBalance / 100`. Los controles `l_*` del tono inferior necesitan otra bahía. |
| D-50/D-110: Tone EQ (2 bandas, `lowEqGain`/`highEqGain` codificados 0..24 con 12 = 0 dB) | `roland_tone_eq` (13) | 0 | 1.00000 | `0.50000 / 0.26667 / 0.50000 / 0.57143 / 0.25000 / 0.50000 ×7` | `p1 = lowEqGain / 24`; `p2 = lowEqFreq / 15`; `p3 = highEqGain / 24`; `p4 = highEqFreq / 21`; `p5 = highEqQ / 8`; `p6..p12` sin uso; `mix = 1.00000`. |

**Roland JV/GS, MC-303 y Juno**

Estas filas valen para JV-880, D-70, S-760 y U-220 (mismos controles `chorus.*` y `reverb.*`). En MC-303: reverb: `p1 = fx.reverbMacro / 7`, `p2 = fx.reverbTime / 127`, `mix = fx.reverbSend / 127`; chorus: `p3 = fx.chorusMacro / 7` (selector de modo), `p1 = fx.chorusRate`, `p2 = fx.chorusDepth`, `p4 = fx.chorusFeedback`, `mix = fx.chorusSend / 127`; delay: `p1 = fx.delayMacro / 9`, `p2 = fx.delayTime / 127`, `p3` centrado, `p4 = 0`, `mix = fx.delaySend / 127`.

| Emulación y efecto interno | `algoId` (engine) | `mode` | `mix` | `p1`..`p12` base | Conversión propuesta |
|---|---|---:|---:|---|---|
| JV/GS: reverb PCM (8 programas: Room 1..Pan Delay) | `roland_jv_reverb` (14) | 0 | 0.30000 | `0.57143 / 0.58000 / 0.40000 / 0.80000 / 0.45000 / 0.50000 ×7` | `p1 = reverb.program / 7` (MC-303 `fx.reverbMacro / 7`); `p2 = reverb.time` (0.58 base; en MC-303 `fx.reverbTime / 127`); `p3 = feedback de delay` (0.40 base; solo Delay/Pan Delay); `p4 = nivel` (0.80 base; el motor multiplica por 1.25); `p5 = damping` (0.45 base); `p6..p12` sin uso; `mix = reverb.mix` (MC-303 `fx.reverbSend / 127`). El código lee `p4` como nivel y `p5` como damping. |
| JV/GS: chorus estéreo (8 modos: CHR 1..S.DL FB) | `roland_jv_chorus` (15) | 0 | 0.28000 | `0.35000 / 0.40000 / 0.00000 / 0.15000 / 0.80000 / 0.50000 ×7` | `p1 = chorus.rate` (0.35 base; en MC-303 `fx.chorusRate`); `p2 = chorus.depth` (0.40 base; en MC-303 `fx.chorusDepth`); `p3 = chorus.mode / 7` (0..7; en MC-303 `fx.chorusMacro / 7`); `p4 = feedback` (0.15 base; en MC-303 `fx.chorusFeedback`); `p5 = nivel` (0.80 base; el motor multiplica por 1.25); `p6..p12` sin uso; `mix = chorus.mix` (MC-303 `fx.chorusSend / 127`). |
| MC-303/GS: delay de 3 taps (10 macros: Delay 1..Pan Repeat) | `roland_gs_delay` (16) | 0 | 0.35000 | `0.00000 / 0.40000 / 0.50000 / 0.00000 / 0.80000 / 0.50000 ×7` | `p1 = delayMacro / 9` (`fx.delayMacro`); `p2 = delayTime / 127` (`fx.delayTime`); `p3 = 0.5 + 0.5 × delayFeedback / 127` (`fx.delayFeedback`; el motor centra en 0.5 y da -0.92..+0.92; base 0.50 = feedback neutro); `p4 = 0.00` (pre-LPF; las macros MC-303 usan preLpf 0); `p5 = nivel` (0.80 base; el motor multiplica por 1.25); `p6..p12` sin uso; `mix = delaySend / 127`. |
| Juno-60/106: chorus BBD (modos I y II) | `kr106_chorus` (30) | 0 | 0.39370 | `0.50394 / 0.45000 / 0.00000 / 0.70000 / 0.50000 ×8` | `p1 = chorusRate / 127` (escala de velocidad 0.5..2.0); `p2 = 0.45` (drive BBD); `p3 = 0.00` modo I, `0.50` modo II, `1.00` modo I+II (el motor admite los tres). Codificación real de `chorus_mode`: 0/Off → bypass, 1/Mode I → `0.00`, 2/Mode II → `0.50`, 3/Mode I+II → `1.00`; también se aceptan `chorus1`/`chorus2`; `p4 = 0.70` (ruido de reloj); `p5..p12` sin uso; `mix = effectDepth / 127`. El hardware solo tiene I y II; el modo I+II es extra del motor. |

**Korg MS2000/microKORG y Access Virus B/C**

En MS2000, `modFxType` decide la fila: 0 → Chorus/Flanger, 1 → Ensemble, 2 → Phaser; si `modFxOn = 0`, bypass. En Delay, si `delayOn = 0`, bypass.

| Emulación y efecto interno | `algoId` (engine) | `mode` | `mix` | `p1`..`p12` base | Conversión propuesta |
|---|---|---:|---:|---|---|
| MS2000: Mod FX Chorus/Flanger (`modFxSpeed`, `modFxDepth`, `modFxFeedback` 0..127) | `ms2000_chorus_flanger` (17) | 0 | 1.00000 | `0.31496 / 0.50394 / 0.50000 / 0.50000 ×9` | `p1 = modFxSpeed / 127` (0.05..10 Hz); `p2 = modFxDepth / 127`; `p3 = 0.5 + 0.5 × modFxFeedback / 127` (el motor lee `(p3 - 0.5) × 1.8`, así raw 0 → 0.5 → feedback 0 y raw 127 → 1 → +0.9); `p4..p12` sin uso; `mix = 1.00000`; si `modFxOn = 0`, bypass. |
| MS2000: Mod FX Ensemble | `ms2000_ensemble` (18) | 0 | 1.00000 | `0.31496 / 0.50394 / 0.50000 ×10` | `p1 = modFxSpeed / 127`; `p2 = modFxDepth / 127`; `p3..p12` sin uso; `mix = 1.00000`; si `modFxOn = 0`, bypass. |
| MS2000: Mod FX Phaser | `ms2000_phaser` (19) | 0 | 1.00000 | `0.31496 / 0.50394 / 0.50000 / 0.50000 ×9` | `p1 = modFxSpeed / 127`; `p2 = modFxDepth / 127`; `p3 = 0.5 + 0.5 × modFxFeedback / 127` (el motor lee `(p3 - 0.5) × 1.84`); `p4..p12` sin uso; `mix = 1.00000`; si `modFxOn = 0`, bypass. |
| MS2000: Delay estéreo/cruzado/LR (`delayType` 0..2) | `ms2000_delay` (20) | 0 | 0.35000 | `0.31496 / 0.39370 / 0.31496 / 0.00000 / 0.50000 ×8` | `p1 = delayTime / 127`; `p2 = delayDepth / 127`; `p3 = delayFeedback / 127`; `p4 = delayType / 2` (0 Stereo, 0.5 Cross, 1 LeftRight); `p5..p12` sin uso; `mix = 0.35` en Loop; `delayTempoSync` no se propone todavía. El código lee `p1` como tiempo y `p4` como modo; si `delayOn = 0`, bypass. |
| MS2000: Voice Distortion (`ampDistortion` 0/1) | `ms2000_distortion` (21) | 0 | 1.00000 | `0.65000 / 0.60000 / 0.50000 ×10` | Si `ampDistortion = 0`, bypass. Si es 1: `p1 = 0.65` (drive), `p2 = 0.60` (nivel), `p3..p12` sin uso, `mix = 1.00000`. |
| MS2000: EQ de 2 bandas (`eqLowGain`/`eqHighGain` 0..127, 64 = 0 dB; `eqLowFreq`/`eqHighFreq` 0..3) | `ms2000_eq` (22) | 0 | 1.00000 | `0.50000 / 0.33333 / 0.50000 / 0.66667 / 0.50000 ×8` | `p1 = eqLowGain / 128`; `p2 = índice de eqLowFreq / 3`; `p3 = eqHighGain / 128`; `p4 = índice de eqHighFreq / 3`; `p5..p12` sin uso; `mix = 1.00000`. |
| Virus B/C: Distortion o Saturation de filtro (`dist_type`/`sat_type` 0..11, intensidad 0..127) | `virus_saturation` (94) | 0 | 1.00000 | `0.09091 / 0.00000 / 0.65000 / 0.50000 ×9` | `p1 = índice de tipo / 11` (0 Off, 1 Light, 2 Soft, 3 Mid, 4 Hard, 5 Digi, 6 Shpr, 7 Rect, 8 Bit, 9 Rate, 10 LP, 11 HP; `dist_type` manda y `sat_type` es alternativa); `p2 = dist_intensity / 127` (solo Distortion; `sat_type` no tiene control de intensidad propio); `p3 = 0.65` (nivel); `p4..p12` sin uso; `mix = 1.00000`; si el tipo es Off, bypass. `sat_type` va antes del filtro en el Virus; en el chasis es una bahía más. |
| Virus B/C: Chorus (`chorus_rate`, `chorus_depth`, `chorus_mix`) | `stereo_chorus` (3) | 0 | 0.00000 | `0.54331 / 0.12598 / 0.50000 / 0.00000 / 0.50000 ×8` | `p1 = chorus_rate / 127`; `p2 = chorus_depth / 127`; `p3 = 0.50` (spread); `p4 = 0.00` (ruido añadido del BbdChorus; sin control en Virus); `p5..p12` sin uso; `mix = chorus_mix / 127`. Es un coro BBD genérico; no reproduce delay, feedback ni forma del Virus. |
| Virus B/C: Phaser (`phaser_rate`, `phaser_depth`, `phaser_feedback`, `phaser_mix`) | `ms2000_phaser` (19) | 0 | 0.00000 | `0.28346 / 0.88189 / 0.50394 / 0.50000 ×9` | `p1 = phaser_rate / 127`; `p2 = phaser_depth / 127`; `p3 = phaser_feedback / 127` (feedback bipolar 0..127 centrado en 64; el motor centra en 0.5; 64/127 = 0.50394 ya es el centro); `p4..p12` sin uso; `mix = phaser_mix / 127`. Es el faser de 4 etapas más cercano; `phaser_mode` de 1 a 6 etapas no se representa. |
| Virus B/C: Delay (`fx_mode = DLY`, `delay_time`, `delay_feedback`, `delay_color`, `fx_send`) | `stereo_delay` (4) | 0 o 1 | 0.00000 | `0.50394 / 0.00000 / 0.49606 / 0.50000 / 0.50000 ×8` | `p1 = delay_time / 127`; `p2 = 0.92 × delay_feedback / 127` (el emulador limita a 0.92); `p3 = 1 - delay_color / 127` (el emulador pasa `delay_color / 127` directo a HiCutNorm; el chasis aplica `1 - p3`, por eso se invierte); `p4 = 0.50` (offset); `p5..p12` sin uso; `mode = 0` estéreo o `1` ping-pong; `mix = fx_send / 127`. |
| Virus B/C: Reverb (`fx_mode = REV2/REV3/REV4`, `reverb_decay`, `delay_color`, `delay_depth`, `fx_send`) | `zita` (1) | 2, 3 o 4 | 0.00000 | `0.12598 / 0.50394 / 0.92000 / 0.25000 / 0.00000 / 0.50000 ×7` | `p1 = reverb_decay / 127`; `p2 = delay_color / 127` (damping; aproximación lineal del mapeo real); `p3 = {0.25, 0.45, 0.72, 0.92}[clamp(delay_depth, 0, 3)]` (las 4 salas reales de `kRoomSizes`; `delay_depth` raw se trunca a 0..3; default 12 → sala 3 → 0.92); `p4 = 0.25` (pre-delay); `p5 = 0.00` (sin HP de Zita; el motor lee `p5`); `p6..p12` sin uso; `mode = 2`, `3` o `4` según REV2/REV3/REV4; `mix = fx_send / 127`. Si no hay `reverb_decay`, base 0.35/0.50/0.65 según modo. El shimmer no tiene equivalencia directa. |

**Akai**

En EB16 y Z4/Z8, `preset` guarda el índice de tipo. En S5000/S6000, `preset` guarda el tipo de reverb, delay o chorus. Los motores genéricos del chasis no tienen selector de tipo, por eso se guarda aparte. En Z4/Z8 y S56, `akai_s56_*` y `akai_z48_*` se resuelven a motores genéricos del chasis (Zita, StereoDelay, BbdChorus, FairComp, MidasEq y GsDelay).

| Emulación y efecto interno | `algoId` (engine) | `mode` | `mix` | `p1`..`p12` base | Conversión propuesta |
|---|---|---:|---:|---|---|
| Akai S5000/S6000: reverb (11 tipos) | `akai_s56_reverb` (1) | 0 | 0.00000 | `0.50000 / 0.45000 / 0.45000 / 0.00000 / 0.00000 / 0.50000 ×7` | `p1 = reverbDecay / 100`; `p2 = 0.45` (damping fijo); `p3 = 0.35 + 0.50 × índice de reverbType / 10` (tamaño); `p4 = reverbPreDelay / 100`; `p5 = 0.00` (sin HP de Zita; el motor lee `p5`); `p6..p12` sin uso; `preset = reverbType` (0..10); `mix = reverbLevel / 100`. |
| Akai S5000/S6000: delay estéreo, cruzado o mono (`delayType` 0, 1 o 2) | `akai_s56_delay` (4) | 0 | 0.35000 | `0.35000 / 0.30000 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = delayTime / 100`; `p2 = delayFeedback / 100`; `p3 = 0.50` (corte de agudos); `p4 = 0.50` (offset); `p5..p12` sin uso; `preset = delayType` (0 Stereo, 1 Cross, 2 Mono); `mix = send del bus / 100` (0.35 base). `akai_s56_delay` no tiene entrada en `CANONICAL_FX_PARAMS`; se usan los campos reales de `StereoDelay`, que solo distingue estéreo/ping-pong: Cross y Mono quedan en `preset` sin ruteo exacto. |
| Akai S5000/S6000: delay TapeEcho (`delayType = 3`) | `space_echo` (2) | 0 | 0.35000 | `0.35000 / 0.30000 / 0.80000 / 0.50000 / 0.50000 / 0.50000 ×7` | `p1 = delayTime / 100`; `p2 = delayFeedback / 100`; `p3 = 0.80` (nivel de salida `0.2 + p3`; 0.80 = unidad; el motor lee `p3`); `p4 = 0.50` (low cut; el motor usa `1 - p4`); `p5 = 0.50` (high cut); `p6..p12` sin uso; `preset = 3`; `mix = send del bus / 100`. El motor añade un muelle corto; es una aproximación. |
| Akai S5000/S6000: modulación (6 tipos de chorus) | `akai_s56_mod` (3) | 0 | 0.35000 | `0.30000 / 0.25000 / 0.50000 / 0.00000 / 0.50000 ×8` | `p1 = chorusRate / 100`; `p2 = chorusDepth / 100`; `p3 = 0.50` (spread); `p4 = 0.00` (ruido añadido del BbdChorus; sin control); `p5..p12` sin uso; `preset = chorusType` (0..5); `mix = send del bus / 100` (0.35 base). Los tipos con flanger o fase no se distinguen en este motor. |
| Akai EB16: reverb (4 tipos: hall, room, gated, reverse) | `akai_eb16_reverb` (90) | 0 | 0.35000 | `0.50000 / 0.45000 / 0.50000 / 0.10000 / 0.50000 ×8` | `p1 = tiempo` (0.50 base; el motor hace `0.05 + 11.95 × p1` s); `p2 = damping` (0.45 base); `p3 = diffusion` (0.50 base); `p4 = pre-delay / 250 ms` (0.10 base; el motor multiplica por 250); `p5..p12` sin uso; `preset = tipo` (0..3); `mix = 0.35`. El contrato de la EB16 no tiene rangos de parámetros; los valores base son propuestos. |
| Akai EB16: modulación (chorus, flange, phase, autopan) | `akai_eb16_mod` (91) | 0 | 0.35000 | `0.50000 / 0.50000 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = velocidad` (0.50 base; el motor hace `0.05 + 7.95 × p1` Hz); `p2 = profundidad` (0.50 base; el motor hace `0.1 + 15.9 × p2` ms); `p3` sin uso; `p4 = spread` (0.50 base); `p5..p12` sin uso; `preset = tipo` (0..3); `mix = 0.35`. |
| Akai EB16: delay (estéreo, ping-pong, mono) | `akai_eb16_delay` (92) | 0..2 | 0.35000 | `0.40000 / 0.35000 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = tiempo` (0.40 base; el motor hace `0.005 + 1.995 × p1` s); `p2 = feedback` (0.35 base; el motor hace `0.95 × p2`); `p3 = damping` (0.50 base); `p4..p12` sin uso; `mode = 0` estéreo, `1` ping-pong, `2` mono (orden real de `DspAkaiDerivedDelay::Mode`); `preset = tipo` (0..2); `mix = 0.35`. |
| Akai S2000: delay interno (L7A1045) | `akai_s2000_delay` (93) | 0..2 | 0.35000 | `0.19101 / 0.33333 / 0.45000 / 0.35000 / 0.16040 / 0.16667 / 0.50000 ×6` | `p1 = (tiempo - 0.01) / 0.89` (rango 0.01..0.90 s); `p2 = (escala - 0.50) / 1.50` (escala 0.50..2.00; 0.33333 da 1.00); `p3 = feedback`; `p4 = damping`; `p5 = (Hz - 0.02) / 7.98` (velocidad de LFO en Hz); `p6 = muestras / 24` (profundidad de LFO en muestras); `p7..p12` sin uso; `mode = 0` estéreo, `1` ping-pong, `2` mono; `mix = 0.35`. Las bases son los defaults del adaptador: tiempo 0.18 s, escala 1, feedback 0.45, damping 0.35, LFO 1.30 Hz y 4 muestras. El motor lee `mode` en la bahía, no en `p7`. |
| Akai Z4/Z8: reverb (18 tipos) | `akai_z48_reverb` (1) | 0 | 0.30000 | `0.50000 / 0.45000 / 0.50000 / 0.15000 / 0.00000 / 0.50000 ×7` | `p1 = tiempo`; `p2 = damping`; `p3 = tamaño` (0.50 base); `p4 = pre-delay`; `p5 = 0.00` (sin HP de Zita; el motor lee `p5`); `p6..p12` sin uso; `preset = índice de tipo` (0..17); `mix = nivel / 100` (0.30 base). Motor Zita; `diffusion` no se representa. |
| Akai Z4/Z8: delay (7 tipos: mono, multi-tap, panning, ping-pong, stereo, xover, echo) | `akai_z48_delay` (4) | 0 o 1 | 0.35000 | `0.50000 / 0.35000 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = tiempo`; `p2 = feedback`; `p3 = corte de agudos` (0.50 base); `p4 = offset` (0.50 base; `mod` del Z4/Z8 no se representa); `p5..p12` sin uso; `preset = índice de tipo` (0..6); `mode = 1` en ping-pong y `0` en el resto (StereoDelay solo distingue esos dos ruteos); `mix = 0.35`. Motor StereoDelay. |
| Akai Z4/Z8: modulación (17 tipos: chorus, flanger, phaser, auto-pan, trigger-pan, speaker) | `akai_z48_modulation` (3) | 0 | 0.35000 | `0.35000 / 0.45000 / 0.50000 / 0.00000 / 0.50000 ×8` | `p1 = velocidad`; `p2 = profundidad`; `p3 = spread` (0.50 base); `p4 = 0.00` (ruido añadido del BbdChorus; sin control); `p5..p12` sin uso; `preset = índice de tipo` (0..16); `mix = 0.35`. Motor BbdChorus; los tipos de pan y speaker piden `auto_pan` o `rotary` si se aprueba; `feedback` y `delay` canónicos no se representan. |
| Akai Z4/Z8: dinámica (3 tipos: limiter, expander, gate) | `akai_z48_dynamics` (8) | 0 | 1.00000 | `0.50000 / 0.50000 / 0.50000 / 0.75000 / 0.50000 ×8` | `p1 = threshold`; `p2 = tiempo`; `p3 = polarización`; `p4 = ganancia de salida` (0.75 base = 0 dB; el motor da -18..+6 dB, así 0.50 daría -6 dB); `p5..p12` sin uso; `preset = índice de tipo` (0..2); `mix = 1.00000`. Motor FairComp; expander y gate son aproximaciones. |
| Akai Z4/Z8: Tone EQ (tipo 0) | `akai_z48_tone` (7) | 0 | 1.00000 | `0.50000 / 0.50000 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = ganancia lo-mid` (`midGain`); `p2 = frecuencia lo-mid` (`midFreq`); `p3 = ganancia low shelf` (`lowGain`); `p4 = ganancia high shelf` (`highGain`); `p5..p12` sin uso; `preset = 0`; `mix = 1.00000`. Motor MidasEq; 0.50 = 0 dB. Los otros 4 tipos de la familia Tone no equivalen a una EQ; se proponen `tape_sat`, `vitalizer`, `mood_filter` o un wah, según el tipo. |

**Pendiente de Akai Z4/Z8:** la familia `pitch` (corrector y shifter) no tiene motor equivalente en el chasis. `akai_z48_pitch` cae en Bypass al resolverlo por `algoId` en el código actual. Se propone mapearlo a `dual_pitch` o `vintage_pitch` solo cuando el chasis tenga un adaptador de pitch. Hasta entonces, no se propone una fila operativa ni valores `p1`..`p12`.

**Otros motores con efectos internos**

| Emulación y efecto interno | `algoId` (engine) | `mode` | `mix` | `p1`..`p12` base | Conversión propuesta |
|---|---|---:|---:|---|---|
| Casio CZ-101: Drive (`DRIVE_AMOUNT`, `DRIVE_COLOR`, `DRIVE_MIX`) | `tape_sat` (5) | 0 | 0.00000 | `0.00000 / 0.50000 / 0.50000 / 0.80000 / 0.50000 ×8` | `p1 = DRIVE_AMOUNT`; `p2 = DRIVE_COLOR` (filtro LPF del motor: `0.15 + 0.80 × p2`); `p3 = 0.50` sin uso con `mode = 0`; `p4 = 0.80` (nivel; el motor hace `p4 × 1.25`, unidad con 0.80); `p5..p12` sin uso; `mix = DRIVE_MIX`. |
| Casio CZ-101: Chorus (`CHORUS_RATE` 0.1..10, `CHORUS_DEPTH`, `CHORUS_MIX`) | `stereo_chorus` (3) | 0 | 0.30000 | `0.04040 / 0.20000 / 0.50000 / 0.00000 / 0.50000 ×8` | `p1 = (CHORUS_RATE - 0.1) / 9.9`; `p2 = CHORUS_DEPTH`; `p3 = 0.50` (spread); `p4 = 0.00` (ruido añadido del BbdChorus; sin control); `p5..p12` sin uso; `mix = CHORUS_MIX`. |
| Casio CZ-101: Delay (`DELAY_TIME` 0..2, `DELAY_FEEDBACK` 0..0.95, `DELAY_MIX`) | `stereo_delay` (4) | 0 | 0.00000 | `0.25000 / 0.31579 / 0.50000 / 0.50000 / 0.50000 ×8` | `p1 = DELAY_TIME / 2` (el motor StereoDelay solo llega a ~0.51 s; ver Límites); `p2 = DELAY_FEEDBACK / 0.95`; `p3 = 0.50` (corte de agudos); `p4 = 0.50` (offset); `p5..p12` sin uso; `mix = DELAY_MIX`. |
| Casio CZ-101: Reverb (`REVERB_SIZE`, `REVERB_MIX`) | `zita` (1) | 0 | 0.20000 | `0.50000 / 0.50000 / 0.50000 / 0.10000 / 0.00000 / 0.50000 ×7` | `p1 = 0.50` (decay base); `p2 = 0.50` (damping base); `p3 = REVERB_SIZE`; `p4 = 0.10` (pre-delay base); `p5 = 0.00` (sin HP de Zita; el motor lee `p5`); `p6..p12` sin uso; `mix = REVERB_MIX`. |
| E-mu Emax2: Stereo Voice Chorus (`chorus` 0..127) | `stereo_chorus` (3) | 0 | 0.00000 | `0.00000 / 0.50000 / 0.50000 / 0.00000 / 0.50000 ×8` | `p1 = chorus / 127` (aproxima velocidad); `p2 = 0.50`; `p3 = 0.50` (spread); `p4 = 0.00` (ruido añadido del BbdChorus; sin control); `p5..p12` sin uso; `mix = chorus / 127`. El contrato solo tiene `chorus` 0..127; usar el mismo control para velocidad y mezcla es una aproximación. |
| Roland TB-303: Overdrive (`drive` 0..127, `driveType` OFF/SOFT/RAT) | `tape_sat` (5) para SOFT; `oversampled_dist` (5) para RAT | 0 | 1.00000 | `0.14173 / 0.50000 / 0.50000 / 0.80000 / 0.50000 ×8` | OFF: bypass. SOFT/RAT: `p1 = drive / 127`; `p2 = 0.50` (filtro LPF; el motor lee `p2`); `p3 = 0.50` sin uso con `mode = 0`; `p4 = 0.80` (nivel; el motor hace `p4 × 1.25`, unidad con 0.80); `p5..p12` sin uso; `mix = 1.00000`. Ambos algoritmos usan el motor Saturation; RAT no tiene curva propia en el chasis. |
| Hartmann Neuron: Master Delay (`SoundMFXDelay*`) | `stereo_delay` (4) | 0 | 0.35000 | `0.35000 / 0.40000 / 0.45000 / 0.50000 / 0.50000 ×8` | `p1 = (SoundMFXDelayLTime + SoundMFXDelayRTime) / 2000`; `p2 = (SoundMFXDelayFeedback + 64) / 127`; `p3 = SoundMFXDelayFdbkDamp / 127`; `p4 = 0.50` (offset); `p5..p12` sin uso; `mix = SoundMFXDelayMix / 127`. El motor no tiene tiempos L/R independientes; StereoDelay limita el tiempo a ~0.51 s. |
| Hartmann Neuron: Master Reverb (`SoundMFXReverb*`) | `zita` (1) | 0 | 0.30000 | `0.55000 / 0.45000 / 0.60000 / 0.10000 / 0.00000 / 0.50000 ×7` | `p1 = SoundMFXRevDecayTime / 127`; `p2 = SoundMFXRevHFDamp / 127`; `p3 = SoundMFXReverbRoom / 4`; `p4 = 0.10`; `p5 = 0.00` (sin HP de Zita; el motor lee `p5`); `p6..p12` sin uso; `mix = SoundMFXReverbMix / 127`. `SoundMFXRevDetune`, `SoundMFXRevSpeed` y `SoundMFXRevDiffusion` no se representan. |
| AbyssMind / DeepMind 6/12: 4 bahías internas (tipo `fxN_type` 0..49; 0 = bypass) | El `algoId` del registro con el mismo `fxId` (por ejemplo, 10 → `stereo_chorus`, 13 → `stereo_delay`, 49 → `vocoder`) | 0 | `clamp(fxN_gain / 150, 0, 1)` | `0.50000 / 0.50000 / 0.50000 ×10` (ejemplo; `p1` y `p2` se copian del slot interno) | `algoId = findAlgorithmById(fxId).id`; `p1 = fxN_param1 / 255`; `p2 = fxN_param2 / 255`; `p3..p12 = 0.50000` (ejemplo; el default real de `fxN_paramN` es 0); `mix = clamp(fxN_gain / 150, 0, 1)` (no existe `fxN_mix` en el contrato; el codec real usa `gain / 150`); `parallelGain = gain interno` (propuesta 3; si se aplica a la vez que `mix`, duplica el nivel); si `fx_mode = Bypass` o `fxId = 0`, bypass. |

**NEURONik (AbyssMind/Neuron, `fx1`..`fx4`, 4 buses)**: los 12 parámetros internos `fxNParam1..fxNParam12` ya están normalizados. Se proponen como `p1..p12` sin conversión; la base `0.50000` es genérica y no el default real (los defaults varían por bus y tipo). `fxNMix` es `mix`; `fxNGain` (0..2) no se representa. Los tipos `fxNType` son 0..12 (0 = bypass): `Chorus` → `stereo_chorus` (3), `Delay` → `stereo_delay` (4), `Reverb` → `zita` (1), `Saturation` → `tape_sat` (5), `Schroeder` → `fdn` (1), `Juno BBD Chorus` → `bbd_chorus` (3), `Shelf EQ` → `shelf_filter` (7), `Phaser` → `ms2000_phaser` (19), `Akai Derived Reverb` → `akai_eb16_reverb` (90), `Akai Derived Chorus` → `akai_eb16_mod` (91), `Akai Derived Delay` → `akai_eb16_delay` (92) y `Akai S2000 Delay` → `akai_s2000_delay` (93).

**Límites de esta propuesta:**

- No hay mediciones ni pruebas de paridad. Antes de decidirla hay que comparar el efecto interno y la bahía del chasis con el mismo patch.
- Varios motores leen los parámetros en un orden distinto al de `CANONICAL_FX_PARAMS`. La tabla sigue el orden real de `PolymorphicFxChassisParams.cpp`: `ms2000_delay`, `roland_jv_reverb`, `roland_jv_chorus`, `kr106_chorus` y los alias Akai. No se propone cambiar el código aquí.
- Algunos efectos internos no tienen motor exacto en el chasis: chorus del Virus, faser del Virus, shimmer, EQ de tono de Z4/Z8, TapeEcho de S5000, expansor/gate de Z4/Z8, pitch de Z4/Z8 y detune/velocidad del reverb Neuron. Las filas los aproximan o los dejan pendientes.
- `DspStereoDelay::timeNorm` solo llega a ~0.513 s (curva calibrada DM12); las fórmulas de tiempo de CZ-101 (0..2 s), S5000 (0..2 s), Neuron (hasta 1 s) y los controles de tiempo del Virus usan el rango declarado de la emulación y pueden saturarse o no coincidir en la zona alta.
- Zita limita el pre-delay efectivo a ~90 ms (`p4 × 100 ms × 0.9`); `akai_s56.reverb` usa `reverbPreDelay / 100` (hasta 200 ms en la emulación). El damping del reverb Virus se aproxima linealmente con `delay_color / 127`; el tamaño sí usa las 4 salas reales de `kRoomSizes`.
- `akai_s56.delay` y `akai_z48.delay` usan StereoDelay, que solo distingue estéreo y ping-pong; los tipos Cross, Mono, Xover y TapeEcho quedan como `preset` sin ruteo exacto (el TapeEcho de S5000 tiene fila propia con SpaceEcho).
- La propuesta de `parallelGain` de 9.7 (punto 3) hace falta para conservar el `gain` de AbyssMind y los niveles de ramas en paralelo. Sin ese campo, el nivel cambia.
- Los patches de emulación no cambian. La tabla solo se usa cuando el usuario activa el modo «sustituir efecto interno» (9.7, punto 2).
