# Pendientes de revisión — Motores `DspEffects` y módulos CV

> **Tipo:** Lista de revisión · **Alcance:** Motores de `ABDShared/Code/DspEffects` sin módulo en `ABDModular` y revisión de módulos CV de `ABDModular` · **Estado:** Abierto (`2026-12-21`)  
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

Si todas las bahías están vacías o en bypass, el chasis no toca el buffer. Pasa la señal exacta y no gasta CPU.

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

El rack vive dentro del propio patch `.abdmod`. No tiene archivo aparte y no usa SysEx. Aquí va el resumen; la propuesta completa, con el TODO de precisión, está en la sección 9.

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

- TODO @ajaba: guardar y cargar `fxRack` en `patchSerializer.mjs` (`serializeAbdmod` y `parseAndValidateAbdmod`) con el formato de 8.5.1 y las reglas de 8.5.3.
- TODO @ajaba: aplicar el borrado de `fxRack` al quitar `fx_rack_io` en una sola acción con deshacer (8.5.4).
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
- TODO @ajaba: ampliar el chasis con un método de 4 buses que use `processSlot` y el limitador (firma y orden en 8.4.1).
- TODO @ajaba: guardar el JSON del rack dentro del patch (formato en 8.5.1 y en la sección 9, validación en 8.5.3, borrado en 8.5.4).
- TODO @ajaba: montar el panel del rack y el faceplate del módulo.
- TODO @ajaba: medir CPU con 8 bahías activas y con 4 buses.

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
