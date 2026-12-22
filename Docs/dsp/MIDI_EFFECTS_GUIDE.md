# Guía de Efectos MIDI (`ABDShared::SynthCore` / `abd::midi_fx`)

> **Tipo:** Guía de integración · **Alcance:** `ABDShared/Code/SynthCore/MidiEffects/` (`ABDShared::SynthCore`, namespace `abd::midi_fx` y `abd::synth`) · **Estado:** ✅ Vigente (`2026-12-21`)
>
> **Estándar:** C++20 header-only, *zero-alloc* en tiempo real, sin dependencias de JUCE ni GUI.  
> **Guía compañera:** [Creación e Integración de Efectos MIDI (WebUI + Dual-Host)](../integration/MIDI_EFFECTS_CREATION_AND_INTEGRATION.md)

---

## 1. Ecosistema MIDI de `SynthCore`

`ABDShared/Code/SynthCore/` separa claramente dos familias de módulos MIDI en tiempo real:

1. **Generadores y Reloj (`abd::synth`):**
   - `Arpeggiator`, `GrooveArpeggiator` y `ArpeggiatorJuno` ([`ARPEGGIATORS_GUIDE.md`](ARPEGGIATORS_GUIDE.md)): arpegiadores deterministas *sample-accurate*.
   - `ChordEngine` y `ChordMemory`: expansión de acordes, inversiones, *voicings* y memoria de 16 *slots*.
   - `ControlSequencer` ([`CONTROL_SEQUENCER_INTEGRATION_GUIDE.md`](CONTROL_SEQUENCER_INTEGRATION_GUIDE.md)) y `PatternSequencerEngine`: secuenciación de pasos y modulación.
   - `MidiClockFollower` ([`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md)): sincronización externa a reloj MIDI (`24 PPQN`).
   - `VelocitySensitivityCurves`: curvas de respuesta dinámica por parámetro de síntesis.

2. **Procesadores en Cadena (`abd::midi_fx` en `SynthCore/MidiEffects/`):**
   - Procesadores compactos, encadenables en tiempo real sobre flujos `Note-On` / `Note-Off` mediante `MidiFxChain` (`0%` CPU en *bypass*).

```mermaid
flowchart LR
  IN["MIDI Note-On / Note-Off"] --> SC["MidiScaleHarmonizer"]
  SC --> VEL["MidiVelocityShaper"]
  VEL --> STR["MidiStrummer"]
  STR --> REP["MidiNoteRepeat"]
  REP --> CHS["MidiChaseDelay (bypassChase si motor nativo)"]
  CHS --> HUM["MidiHumanizer"]
  HUM --> OUT["Voz / Motor DSP"]
```

---

## 2. Procesadores en `SynthCore/MidiEffects/`

| Módulo | Archivo | Función principal | Cola / Estado acotado |
|---|---|---|---|
| **Scale & Harmonizer** | `MidiScaleHarmonizer.h` | Cuantiza a 8 escalas y añade voz diatónica (`+3rd`, `+5th`, `+8va`, `-8va`) | Tabla estática `128` notas (garantiza *Note-Off* pareado) |
| **Velocity Shaper** | `MidiVelocityShaper.h` | Curvas `Linear`, `Soft`, `Hard`, `S-Curve`, `Fixed` + ventana `[Min, Max]` | Sin estado |
| **Chord Strummer** | `MidiStrummer.h` | Detecta clústeres (`~15 ms`) y desgrana notas (`5–80 ms`, `Down`/`Up`/`Alt`) | Cola estática `64` eventos |
| **Note Repeat** | `MidiNoteRepeat.h` | Redisparo sincronizado a BPM (`1/8`, `1/8T`, `1/16`, `1/16T`, `1/32`) y *Gate* | Tabla fija `16` notas retenidas |
| **Chase Play** | `MidiChaseDelay.h` | Eco por capas `U-U`, `U-L`, `U-L-U` (originario del Roland D-50) | Cola estática `64` eventos |
| **Micro Humanizer** | `MidiHumanizer.h` | Micro-retardo (`0–25 ms`) y deriva de velocidad (`±0–25`) con PRNG Xorshift32 | Cola estática `64` eventos |
| **Cadena Unificada** | `MidiFxChain.h` | Orquesta los 6 procesadores con `setBypassChase(bool)` y `isAnyActive()` | Compuesto |

### Delegación por capas (`bypassChase`)
En motores con arquitectura dual *Upper/Lower* como `La50SoundEngine` ([`LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md`](../integration/LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md)), `MidiChaseDelay` se ejecuta **dentro** del motor de síntesis para alternar fielmente los tonos `Upper` y `Lower`. Cuando `MidiFxChain` se antepone a un motor así (por ejemplo en `ABDMCX0X` sobre una pista `la50_synth`), se activa `setBypassChase(true)` para evitar ecos duplicados.

---

## 3. Reglas de Tiempo Real y Calidad
1. **Zero-alloc:** prohibido `malloc`, `new` o `std::vector` en `noteOn()`, `noteOff()` y `process()`.
2. **Note-Off garantizado:** todo retardo o transposición en `noteOn` debe almacenar su nota/retardo resultante para emitir el `noteOff` correspondiente sin notas colgadas (*stuck notes*).
3. **Determinismo:** usar Xorshift32 con semilla explícita (véase [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md)).
4. **Umbrella header:** exportar todo nuevo procesador en `ABDShared/Code/SynthCore/MidiEffects/MidiEffects.h`.
