# Referencia Hardware Casio CZ-101 — Síntesis Phase Distortion y SysEx

> **Tipo:** Referencia de producto (`ABDCZ101`)  
> **Alcance:** Arquitectura DCO -> DCW -> DCA, envolventes de 8 etapas y protocolo SysEx nibble de Casio CZ-101  
> **Estado:** Vigente como referencia de producto (reubicado desde `GUIA_CREACION_SINTETIZADORES.md` el `2026-12-09`)

---

## 1. The Three Stages: DCO -> DCW -> DCA

Unlike standard VA (OSC -> Filter -> Amp), the CZ-101 signal flow is:

```
┌─────────────┐     ┌─────────────┐     ┌─────────────┐
│     DCO     │────►│     DCW     │────►│     DCA     │──► OUT
│  (Phase     │     │  (Digital   │     │  (Digital   │
│  Distortion │     │  Clock      │     │  Controlled │
│  Oscillator)│     │  Waveform)  │     │  Amplifier) │
└─────────────┘     └─────────────┘     └─────────────┘
     ▲                    ▲                    ▲
     │                    │                    │
  Waveform            DCW Envelope         DCA Envelope
  Selection           (Timbre/Filter)      (Amplitude)
```

| Stage | What It Does | Analogy in VA Synth |
|---|---|---|
| **DCO** | Generates waveform via phase distortion (not raw oscillator) | Oscillator |
| **DCW** | Controls timbre by distorting the phase of the waveform | Filter cutoff |
| **DCA** | Controls amplitude over time | VCA / Amp envelope |

**Key insight:** There is NO traditional filter in the CZ-101. The "filter" is the DCW timbre control — it reshapes the waveform itself rather than removing harmonics.

---

## 2. Phase Distortion Oscillator (DCO)

Phase Distortion works by distorting the phase accumulator of a sine wave to generate harmonics. The DCW amount controls how much distortion is applied:

```
DCW = 0.0  → Pure sine wave (no distortion)
DCW = 0.5  → Moderate harmonic content
DCW = 1.0  → Maximum harmonic content (full waveform)
```

### Waveforms (8 total)

| Index | Name | Character |
|---|---|---|
| 0 | **Sawtooth** | Bright, classic analog-like |
| 1 | **Square** | Hollow, organ-like |
| 2 | **Pulse** | Narrow spike, nasal |
| 3 | **Double Sine** | Two sine cycles per period, bell-like |
| 4 | **Saw+Pulse** | Composite: saw first half, pulse second |
| 5 | **Reso1** | Resonant formant peak |
| 6 | **Reso2** | Different resonant formant |
| 7 | **Reso3** | Third resonant formant |

### Window Functions (applied to composite waveforms)

| Window | Effect |
|---|---|
| `WIN_NONE` | No windowing |
| `WIN_SAW` | Saw-shaped window |
| `WIN_TRIANGLE` | Triangle window |
| `WIN_TRAPEZOID` | Trapezoidal window |
| `WIN_PULSE` | Pulse window |
| `WIN_DOUBLESAW` | Double-saw window |

### Composite Waveforms

The CZ-101 allows combining two waveforms with a window function:
```cpp
osc.setWaveforms(firstWave, secondWave, window);
// Example: Saw + Square with Triangle window = complex timbre
```

### Phase Distortion Algorithm

Each waveform has a piecewise-linear distortion curve defined by breakpoints:

```cpp
// Sawtooth: fast ramp 0->0.5 in first m-fraction, slow ramp 0.5->1 for rest
static constexpr PDCurve kSawtoothPD[] = {
    {0.00f,  0.0f, 0.0f},  // Start at 0
    {0.00f,  1.0f, 0.5f},  // Breakpoint slides with DCW (m parameter)
    {1.00f,  0.0f, 1.0f}   // End at 1
};

// m parameter: m = 0.5 - dcwValue * 0.49
// m = 0.50 -> pure sine (DCW = 0.00)
// m = 0.01 -> max distortion (DCW = 1.00)

// Final output = cos(2*pi * distortedPhase)
//             == getSine(distortedPhase + 0.25)  // 90 deg phase shift trick
```

### Anti-Aliasing

Use **PolyBLEP** on the distorted waveform edges to prevent aliasing at high frequencies:
```cpp
float sample = applyPhaseDistortion(phase, dcwAmount, waveform);
sample = cos(2.0 * M_PI * (sample + 0.25));  // Sine lookup
// Apply PolyBLEP correction at phase discontinuities
```

---

## 3. 8-Stage Envelope Architecture

The CZ-101 uses a unique **8-stage envelope** (not standard ADSR). Each stage has:

```cpp
struct Stage {
    float level = 0.0f;  // Target level [0.0, 1.0]
    float rate  = 0.5f;  // Speed to reach level [0.0, 1.0]
    // 1.0 = instant, 0.0 = very slow
};
```

### Envelope State Machine

```
Stage 0 -> Stage 1 -> ... -> Sustain Point (holds while key pressed)
                                    |
                              Key Released
                                    v
                           Stage N -> ... -> End Point -> Idle
```

| Parameter | Description |
|---|---|
| **Sustain Point** | Stage index where envelope holds while key is held (-1 = no sustain / one-shot) |
| **End Point** | Final stage index (default 7 = all 8 stages) |
| **Control Rate** | Polled every 8 samples (not per-sample) for CPU efficiency |

### Typical CZ-101 Envelope Configurations

**Piano-like (percussive):**
```
Stage 0: Rate=0.9, Level=1.0  (fast attack)
Stage 1: Rate=0.3, Level=0.6  (decay to 60%)
Stage 2: Rate=0.0, Level=0.5  (slow further decay)
Stage 3: Rate=0.99, Level=0.5 (sustain hold)
Sustain Point: 3
End Point: 7
```

**Pad (slow swell):**
```
Stage 0: Rate=0.2, Level=1.0  (slow attack)
Stage 1: Rate=0.5, Level=0.8  (gentle decay)
Stage 2: Rate=0.3, Level=0.7  (further decay)
Stage 3: Rate=0.99, Level=0.7 (sustain hold)
Sustain Point: 3
End Point: 7
```

**One-shot FX:**
```
Stage 0: Rate=0.8, Level=0.3  (quick rise)
Stage 1: Rate=0.1, Level=1.0  (slow swell)
Stage 2: Rate=0.2, Level=0.0  (fade out)
Sustain Point: -1  (no sustain)
End Point: 2
```

### ADSR -> 8-Stage Converter

For familiar workflow, convert standard ADSR to 8-stage:

```cpp
// Stage 0: Attack    -> ramp 0 -> 1.0
// Stage 1: Decay     -> ramp 1.0 -> sustainLevel
// Stage 2: Sustain   -> hold at sustainLevel (rate ~ 0.99)
// Stage 3: Release   -> ramp sustainLevel -> 0.0
// Stages 4-7: unused (rate=0, level=0)

auto msToRate = [](float ms) -> float {
    float sec = std::clamp(ms / 1000.0f, 0.003f, 25.0f);
    float norm = std::pow((sec - 0.003f) / 25.0f, 1.0f / 4.5f);
    return std::clamp(1.0f - norm, 0.0f, 1.0f);
};
```

### Two Independent Envelopes

| Envelope | Target | What It Controls |
|---|---|---|
| **DCW Envelope** | DCW amount (timbre) | How much phase distortion is applied (like a filter envelope) |
| **DCA Envelope** | Amplitude (volume) | Output level over time |

Both use the same 8-stage architecture but with independent stage configurations.

---

## 4. Line Modulation Modes

The CZ-101 has three modulation modes between OSC1 and OSC2:

| Mode | Description | Effect |
|---|---|---|
| **Off** | No modulation | Two independent oscillators |
| **Ring Mod** | `output = OSC1 * OSC2` | Metallic, bell-like inharmonic tones |
| **Hard Sync** | OSC2 phase resets on OSC1 zero-crossing | Screaming sync leads |
| **Mod Special** | Ring mod + sync combined | Complex harmonics |

---

## 5. Casio SysEx Protocol

The CZ-101 uses a **4-bit nibble packing** scheme (different from Korg 7-bit or Roland checksum):

### SysEx Header
```
F0 44 [ModelID] [DeviceID] [Command] [Data...] F7
```

| Byte | Value | Description |
|---|---|---|
| `F0` | — | SysEx start |
| `44` | — | Casio Manufacturer ID |
| `ModelID` | `0x00` (CZ-101) | Model identifier |
| `DeviceID` | `0x0n` | MIDI channel (n = 0-F) |

### Commands

| Command | Description |
|---|---|
| `0x00` | Single Patch Send (1 tone) |
| `0x01` | Single Patch Receive |
| `0x10` | Bulk Patch Send (all tones in bank) |
| `0x11` | Bulk Patch Receive |

### 4-Bit Nibble Unpacking

```cpp
// CZ-101 packs 2 data nibbles per byte (LSB first)
// Byte layout: [nibble0_low] [nibble0_high][nibble1_low] [nibble1_high]...

void unpackCasioNibbles(const uint8_t* sysex, uint8_t* unpacked, size_t unpackedSize) {
    for (size_t i = 0; i < unpackedSize; ++i) {
        uint8_t lo = sysex[i * 2]     & 0x0F;  // Low nibble
        uint8_t hi = sysex[i * 2 + 1] & 0x0F;  // High nibble
        unpacked[i] = lo | (hi << 4);           // Combine into byte
    }
}
```

### Patch Data Layout (64 bytes unpacked)

| Offset | Size | Parameter |
|---|---|---|
| `0x00` | 1 | Waveform Selection (OSC1 first, OSC2 second) |
| `0x01` | 1 | DCO Waveform (combines first/second/window) |
| `0x02` | 1 | DCW Waveform |
| `0x03` | 1 | DCA Waveform |
| `0x04-0x0B` | 8 | DCW Envelope (8 x rate+level pairs) |
| `0x0C-0x13` | 8 | DCA Envelope (8 x rate+level pairs) |
| `0x14` | 1 | Sustain Point |
| `0x15` | 1 | End Point |
| `0x16-0x1F` | 10 | Reserved / Performance params |
| `0x20-0x2F` | 16 | Patch Name (ASCII) |
| `0x30-0x3F` | 16 | Additional parameters |

---

## 6. CZ-101 vs Standard VA Architecture

| Feature | CZ-101 (Phase Distortion) | Standard VA (MS2000/DeepMind) |
|---|---|---|
| **Oscillator** | Phase-distorted sine wave | PolyBLEP Saw/Square/Tri |
| **"Filter"** | DCW timbre control (reshapes waveform) | Resonant low-pass filter (removes harmonics) |
| **Envelope** | 8-stage (rate+level per stage) | 4-stage ADSR (exponential curves) |
| **Modulation** | Ring Mod, Hard Sync, Mod Special | Ring Mod, Hard Sync, Cross Mod |
| **Wavetables** | 8 waveforms + 6 windows + composites | 64+ hardware waveforms |
| **SysEx packing** | 4-bit nibbles (Casio) | 7-bit (Korg) or checksum (Roland) |
| **Voice count** | 4 (8 in CZ-5000) | 4 (expandable in advanced mode) |
| **Special feature** | Reso1-3 formant waveforms | DWGS wavetable, Vocoder |

---

## 7. Implementation Checklist for Phase Distortion Synth (`ABDCZ101`)

- [ ] **PhaseDistOscillator:** Piecewise-linear PD curves for all 8 waveforms
- [ ] **PolyBLEP anti-aliasing** on distorted waveform edges
- [ ] **Composite waveforms:** first + second + window function
- [ ] **DCW Envelope:** 8-stage envelope controlling timbre (not a filter)
- [ ] **DCA Envelope:** 8-stage envelope controlling amplitude
- [ ] **ADSR -> 8-stage converter** for familiar workflow
- [ ] **Line Modulation:** Ring Mod, Hard Sync, Mod Special
- [ ] **4-bit nibble SysEx codec** (Casio-specific)
- [ ] **Patch name:** 16-char ASCII with Casio encoding
- [ ] **Velocity sensitivity** on DCW and DCA independently
- [ ] **Glide/Portamento** with legato detection
- [ ] **LFO** (1 per voice) with standard waveforms

---

## Documentos Relacionados

- [Índice de Documentación de Producto](../README.md)
- [Especificación SysEx ABDSynths](../../specs/ABDSYNTHS_SYSEX_SPEC.md)
- [Checklist Maestro de Cumplimiento](../../architecture/SUITE_COMPLIANCE_CHECKLIST.md)
