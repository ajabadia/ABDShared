# Integración de Faceplates y Catálogo de 95 Efectos de Hardware (`FxFaceplates`)

> **Tipo:** Guía · **Alcance:** `ABDShared/Components/MultiBusFxRack/`, `ABDShared/Components/FxFaceplates/`, `ABDShared/Components/UnitKit/` y consumidores (`ABDMCX0X`, `ABDEep`, `ABDJUNiO601`, `ABDMS2000`, `ABDAxionikVS`) · **Estado:** ✅ Vigente (`2026-12-21`)

> **SSOT de chasis:** [`FX_RACK_CHASSIS_STANDARD.md`](../architecture/FX_RACK_CHASSIS_STANDARD.md) · **Estándar:** 100% DRY sobre `UnitKit`, CSS Design Tokens (`0 #hex`/`rgb`), `< 200` líneas por archivo JS/TS/CSS.

---

## 1. Visión General

El sistema de efectos para racks de estudio proporciona una experiencia fotorrealista basada en hardware analógico y digital clásico de 19 pulgadas. Ofrece dos niveles de presentación sincronizados:

1. **Vistas de Bahía / Rack (Nivel Compacto)**:
   - Medición estéreo en tiempo real (Peak L/R con Clip-Hold).
   - Interruptores de Bypass / Power (0% CPU con rampa micro-crossfade).
   - Miniatura de carátula fotográfica del modelo emulado.
   - Selector multinivel clasificado por categorías (`Reverbs`, `Delays / Echo`, `Modulation`, `Distortion / Drive`, `Filters / EQ`, `Dynamics`, `Pitch / Special`).

2. **Modal de Edición Detallada (`FxFaceplateModal` + `UnitFxShell` sobre `WebFrame v2`)**:
   - Diálogo `<dialog>` gestionado con **`WebFrame v2`** (`createModalDialog`, `size: 'lg'`, `mode: 'modeless'`, coordinador `Escape` LIFO y drag limitado al viewport vía `dialogDragCore.js`, manteniendo compatibilidad de clase `.abd-fx-modal-backdrop` para el fondo fotográfico).
   - Fondo fotorrealista con escalado proporcional a la altura total (`background-size: auto 100%`) y anclado a la izquierda (`background-position: left center`), con degradado de máscara hacia el fondo del rack.
   - Toda carátula nueva o migrada se construye de forma declarativa sobre **`UnitFxShell` / `createKitFxFaceplate`** (`@abdsynths/shared/components/unit-kit`), compartiendo exactamente las mismas tarjetas `.abd-kit-card`, tiras `Segmented` de modo, potenciómetros `'ms2000'` talla `lg` (`48 px`) con lectura `.abd-kit-val` y el slot opcional `mountVisual(host, shell)` (p. ej. `TapeEchoVisual` en RE-201 o curvas EQ/compresión) que los motores de sintetizador. Véase §6.1 y [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md).

---

## 2. Catálogo Completo de Modelos de Hardware (95 Algoritmos)

Todos los algoritmos base (`Contracts/fx-effects.json` / `FXSlot_Factory.cpp`) más las extensiones Roland (`61..67`, `95`), Korg MS2000 DSP56362 (`68..73`), Hartmann Neuron Silver (`74..77`), Golana/Iterum/RE-201 WDF/KR-106 (`78..81`), Akai S5000/EB16/Z4-Z8/S2000 (`82..91`) y Virus Saturation (`94`) están mapeados en `multiBusFxRegistry.js` (y en `McxRackSlot.h` para el rack de `ABDMCX0X`):

| Cat. | Algoritmo | ID C++ | Modelo Hardware Emulado | Asset WebP (512px) |
| :--- | :--- | :---: | :--- | :--- |
| **REV** | `hall` | 1 | Lexicon 480L Hall | `lexicon_480l.webp` |
| **REV** | `plate` | 2 | EMT 140 Vintage Plate | `plate_emt140.webp` |
| **REV** | `rich_plate` | 3 | EMT 250 Rich Space Plate | `emt_250.webp` |
| **REV** | `ambience` | 4 | Lexicon 480L Ambience | `lexicon_480l.webp` |
| **REV** | `gated` | 5 | AMS RMX16 Gated Reverb | `ams_rmx16.webp` |
| **REV** | `reverse` | 6 | AMS RMX16 NonLin Reverse | `ams_rmx16.webp` |
| **REV** | `deep_verb` | 22 | TC Electronic M3000 / VSS3 | `tc_m3000.webp` |
| **REV** | `flang_verb` | 23 | Yamaha SPX90 Flang Verb | `yamaha_spx90.webp` |
| **REV** | `chorus_verb` | 24 | Yamaha SPX90 Chorus Verb | `yamaha_spx90.webp` |
| **REV** | `delay_verb` | 25 | Yamaha SPX90 Delay Verb | `yamaha_spx90.webp` |
| **REV** | `chamber` | 26 | Lexicon 480L Chamber | `lexicon_480l.webp` |
| **REV** | `room` | 27 | Lexicon 480L Acoustic Room | `lexicon_480l.webp` |
| **REV** | `vintage_verb`| 28 | Lexicon 224 Concert Hall | `lexicon_224.webp` |
| **REV** | `spring` | 39 | Accutronics / Fender '63 Spring Tank | `fender_spring.webp` |
| **REV** | `fdn` | 52 | 8x8 Householder Matrix Reverb | `fdn_reverb.webp` |
| **REV** | `zita` | 53 | Fons Adriaensen Zita-Rev1 | `zita.webp` |
| **REV** | `roland_boss_reverb` | 61 | Roland LA-50 Boss Reverb (MB87136) | `roland_boss_reverb.webp` |
| **REV** | `roland_mt32_reverb` | 62 | Roland MT-32 / CM-32L Boss Reverb | `roland_mt32_reverb.webp` |
| **REV** | `roland_jv_reverb` | 65 | Roland JV-880 / GS PCM Reverb | `roland_jv_reverb.webp` |
| **REV** | `golana_reverb` | 78 | Hügelton Golana Reverb | `golana_reverb.webp` |
| **REV** | `akai_s56_reverb` | 53 | Akai S5000/S6000 Multi-Reverb | `akai_s56_multireverb.webp` |
| **REV** | `akai_eb16_reverb` | 82 | Akai EB16 Studio Reverb | `akai_eb16_studio_reverb.webp` |
| **REV** | `akai_z48_reverb` | 84 | Akai Z4/Z8 Multi-Reverb (18 tipos) | `akai_z48_fx.webp` |
| **DEL** | `stereo_delay` | 13 | Synchronized Stereo Digital Delay | `stereo_delay.webp` |
| **DEL** | `roland_gs_delay` | 67 | Roland GS / MC-303 3-Tap Delay | `roland_gs_delay.webp` |
| **DEL** | `ms2000_delay` | 71 | Korg MS2000 Stereo / Cross Delay | `korg_ms2000r.webp` |
| **DEL** | `tc_2290_3tap` | 14 | TC 2290 3-Tap Dynamic Delay | `tc_2290.webp` |
| **DEL** | `tc_2290_4tap` | 15 | TC 2290 4-Tap Rhythm Delay | `tc_2290.webp` |
| **DEL** | `mod_delay_verb`| 12 | Yamaha SPX90 Mod Delay Verb | `yamaha_spx90.webp` |
| **DEL** | `telray_delay` | 21 | Tel-Ray Adineko Oil Can Delay | `telray_delay.webp` |
| **DEL** | `decim_delay` | 34 | Decimator Lo-Fi Bitcrusher Delay | `decimator.webp` |
| **DEL** | `space_echo` | 39 | Roland Space Echo RE-201 | `re201.webp` |
| **DEL** | `analog_tape` | 40 | Echoplex EP-3 Solid-State Tape Delay | `echoplex_ep3.webp` |
| **DEL** | `shimmer_delay`| 41 | Eventide Pitch-Shifted Shimmer | `shimmer_delay.webp` |
| **DEL** | `granular_delay`| 42| Mutable Clouds Granular Texture Delay| `granular_delay.webp` |
| **DEL** | `ducking_delay`| 44 | TC 2290 Sidechain Ducking Delay | `tc_2290.webp` |
| **DEL** | `spectral_delay`| 45| FFT Frequency-Domain Spectral Delay | `spectral_delay.webp` |
| **DEL** | `iterum_delay` | 79 | Krate Iterum 11-Mode Delay | `iterum_delay.webp` |
| **DEL** | `akai_s56_delay` | 13 | Akai S5000/S6000 Multi-Delay | `akai_s56_multidelay.webp` |
| **DEL** | `akai_z48_delay` | 85 | Akai Z4/Z8 Multi-Delay (7 tipos) | `akai_z48_fx.webp` |
| **DEL** | `akai_eb16_delay` | 90 | Akai EB16 Derived Delay | `akai_eb16_delay.webp` |
| **DEL** | `akai_s2000_delay` | 91 | Akai S2000 L7A1045 Delay (derivado) | `akai_s2000_delay.webp` |
| **MOD** | `stereo_phaser`| 9 | Mu-Tron Bi-Phase 12-Stage Optical | `mutron_biphase.webp` |
| **MOD** | `stereo_chorus`| 10 | Boss CE-1 Chorus Ensemble | `boss_ce1.webp` |
| **MOD** | `stereo_flanger`| 11| Stereo BBD TZF Flanger | `flanger.webp` |
| **MOD** | `rotary` | 16 | Leslie 122 Rotary Speaker Horn/Drum | `leslie_rotary.webp` |
| **MOD** | `dimension_d` | 17 | Roland Dimension D SDD-320 | `dimension_d.webp` |
| **MOD** | `auto_pan` | 20 | Rhodes Suitcase Optical Panner | `rhodes_panner.webp` |
| **MOD** | `bbd_chorus` | 36 | Roland Juno-106 BBD Chorus | `bbd_chorus.webp` |
| **MOD** | `solina` | 37 | Solina String Ensemble 3-Phase | `solina_ensemble.webp` |
| **MOD** | `ring_mod` | 38 | Moog / Maestro IRCAM Ring Modulator | `ring_modulator.webp` |
| **MOD** | `roland_multi_chorus` | 63 | Roland LA-50 BBD Multi-Chorus | `roland_multi_chorus.webp` |
| **MOD** | `roland_jv_chorus` | 66 | Roland JV-880 / GS Stereo Chorus | `roland_jv_chorus.webp` |
| **MOD** | `ms2000_chorus_flanger` | 68 | Korg MS2000 Chorus / Flanger | `korg_ms2000r.webp` |
| **MOD** | `ms2000_ensemble` | 69 | Korg MS2000 3-Phase Ensemble | `korg_ms2000r.webp` |
| **MOD** | `ms2000_phaser` | 70 | Korg MS2000 4-Stage Phaser | `korg_ms2000r.webp` |
| **MOD** | `neuron_silver_time` | 76 | Hartmann Neuron Silver TimeFX | `hartmann_neuron_fx.webp` |
| **MOD** | `neuron_slicer` | 77 | Hartmann Neuron 2D/3D Slicer | `hartmann_neuron_fx.webp` |
| **MOD** | `kr106_chorus` | 81 | Juno-6/106 KR-106 BBD Chorus | `kr106_chorus.webp` |
| **MOD** | `akai_s56_mod` | 36 | Akai S5000/S6000 Modulation | `akai_s56_modulation.webp` |
| **MOD** | `akai_eb16_mod` | 83 | Akai EB16 Multi-Modulation | `akai_eb16_multimodulation.webp` |
| **MOD** | `akai_z48_modulation` | 86 | Akai Z4/Z8 Chorus/Flanger/Phaser (17 tipos) | `akai_z48_fx.webp` |
| **DST** | `rack_amp` | 7 | Tech 21 SansAmp PSA-1 Tube Preamp | `sansamp_psa1.webp` |
| **DST** | `multiband_dist`| 32| Thermionic Culture Vulture MBD | `culture_vulture.webp` |
| **DST** | `oversampled_dist`| 50| Culture Vulture 4x Oversampled Valve | `oversampled_dist.webp` |
| **DST** | `wave_shaper` | 51 | Analog Wave Shaper / Sine Folder | `wave_shaper.webp` |
| **DST** | `tape_sat` | 58 | Discrete Preamp & Tape Saturation | `saturation.webp` |
| **DST** | `ms2000_distortion` | 72 | Korg MS2000 Voice Distortion & Cab | `korg_ms2000r.webp` |
| **DST** | `re201_wdf` | 80 | Roland RE-201 WDF Tape & Spring | `re201_wdf.webp` |
| **DST** | `virus_saturation` | 94 | Access Virus 12-Mode Saturation | `virus_saturation.webp` |
| **FLT** | `mood_filter` | 8 | Moog 24dB Transistor Ladder Filter | `mood_filter.webp` |
| **FLT** | `midas_eq` | 30 | Midas Heritage 4-Band Studio EQ | `midas_eq.webp` |
| **FLT** | `harmonic_reso`| 47 | Bode Resonant Bandpass Filter Bank | `harmonic_reso.webp` |
| **FLT** | `combulator` | 48 | Crossed-Stereo Comb Combulator | `combulator.webp` |
| **FLT** | `shelf_filter` | 60 | Pultec EQP-1A Passive Tube Shelf EQ | `pultec_eq.webp` |
| **FLT** | `roland_tone_eq` | 64 | Roland LA-50 Parametric Tone EQ | `roland_tone_eq.webp` |
| **FLT** | `ms2000_eq` | 73 | Korg MS2000 2-Band Shelf EQ | `korg_ms2000r.webp` |
| **FLT** | `neuron_silver_filter` | 74 | Hartmann Neuron Silver Filter | `hartmann_neuron_fx.webp` |
| **FLT** | `akai_z48_tone` | 88 | Akai Z4/Z8 Digital EQ / Tone (5 tipos) | `akai_z48_fx.webp` |
| **FLT** | `roland_dac_32k` | 95 | Roland DAC 32kHz (PCM54HP) | `roland_dac_32k.webp` |
| **DYN** | `vitalizer` | 18 | SPL Stereo Vitalizer Mk2-T Enhancer | `spl_vitalizer.webp` |
| **DYN** | `fair_comp` | 31 | Fairchild 670 Variable-Mu Limiter | `fair_comp.webp` |
| **DYN** | `noise_gate` | 33 | Drawmer DS201 Dual Optical Gate | `drawmer_ds201.webp` |
| **DYN** | `akai_z48_dynamics` | 87 | Akai Z4/Z8 Dynamics (3 tipos) | `akai_z48_fx.webp` |
| **PIT** | `edison_imager`| 19 | Behringer Edison EX1+ Stereo Imager | `edison_imager.webp` |
| **PIT** | `dual_pitch` | 29 | Eventide H910 / H949 Harmonizer | `eventide_h949.webp` |
| **PIT** | `vintage_pitch`| 35 | Eventide H910 Vintage Micro-Pitch | `eventide_h910.webp` |
| **PIT** | `pattern_freeze`| 43| Granular Buffer Glitch Stutter Loop | `pattern_freeze.webp` |
| **PIT** | `freq_shifter` | 46 | Bode Inharmonic Frequency Shifter | `bode_freq_shifter.webp` |
| **PIT** | `vocoder` | 49 | Roland SVC-350 Multiband Vocoder | `vocoder_svc350.webp` |
| **PIT** | `nimbus` | 54 | Clouds Nimbus Granular Cloud Ambient | `nimbus.webp` |
| **PIT** | `bonsai` | 55 | Bonsai Pitch Shifter & Lo-Fi Drive | `bonsai.webp` |
| **PIT** | `tree_monster` | 56 | Tree Monster Formant Pitch Resonator| `tree_monster.webp` |
| **PIT** | `neuron_silver_freq` | 75 | Hartmann Neuron Silver FreqFX | `hartmann_neuron_fx.webp` |
| **PIT** | `akai_z48_pitch` | 89 | Akai Z4/Z8 Pitch (2 tipos) | `akai_z48_fx.webp` |

### 2.1 Cobertura Completa de Motores en `Code/DspEffects/`

- **Rack universal (`multiBusFxRegistry.js` — 95 algoritmos):** reúne los algoritmos modelados de `Contracts/fx-effects.json` (IDs `1..56`, `58` saturación y `60` shelf filter; `39` compartido entre `spring` y `space_echo`), los **7 motores Roland (`fxId 61..67`)** más `roland_dac_32k` (`fxId 95`), los **6 motores Korg MS2000 DSP56362 (`fxId 68..73`)**, **Hartmann Neuron Silver (`fxId 74..77`)**, **Golana / Iterum / RE-201 WDF / KR-106 (`fxId 78..81`)**, **Akai S5000/S6000/EB16/Z4-Z8/S2000 (`fxId 82..91` + variantes mapeadas)** y **`virus_saturation` (`fxId 94`)**:
  - **LA-50 / MT-32 (`fxId 61..64`):** `DspRolandBossReverb.h` (`61` y `62`), `DspRolandMultiChorus.h` (`63`) y `DspRolandToneEq.h` (`64`), con carátulas dedicadas en `faceplates/RolandLa50FxFaceplates.js`.
  - **JV-880 / GS / MC-303 (`fxId 65..67`, `95`):** `DspRolandJvReverb.h` (`65`), `DspRolandJvChorus.h` (`66`), `DspRolandGsDelay.h` (`67`) y `roland_dac_32k` (`95`), perfil hardware `profiles/RolandGsMc303FxProfile.h`, contrato `Contracts/roland_jv880_fx_microprogram.json` y carátulas en `faceplates/RolandJvGsFxFaceplates.js`.
  - **Korg MS2000 / microKORG (`fxId 68..73`):** `DspMS2000ChorusFlanger.h` (`68`), `DspMS2000Ensemble.h` (`69`), `DspMS2000Phaser.h` (`70`), `DspMS2000Delay.h` (`71`), `DspMS2000VoiceDistortion.h` (`72`) y `DspMS2000ShelfEq.h` (`73`), perfil `profiles/MS2000EqProfile.h` y carátulas en `faceplates/Ms2000FxFaceplates.js`.
  - **Hartmann Neuron (`fxId 74..77`):** `DspNeuronSilverFilter.h` (`74`), `neuron_silver_freq` (`75`), `neuron_silver_time` (`76`) y `neuron_slicer` (`77`), disponibles también en el selector universal (`multiBusFxRegistry.js`).
- **Nota sobre `Contracts/fx-effects.json`:** se mantiene congelado en 61 filas (`0..60`, incluyendo `57` `DspReverb` FreeVerb y `59` `DspSchroederReverb` base usados en `FxDefaultCatalogue.h`) para preservar compatibilidad binaria con `ABDEep`.
- **Motores dedicados adicionales por sintetizador:** `DspNeuronSilverRack.h`, `DspNeuronMasterFX.h`, `DspAxionikPlusRack.h`, `DspAxionikPlusVoiceFilter.h`, `DspAxionikExpandedRack.h`, `DspPlus*FX.h` y `DspExpanded*FX.h`.

---

## 3. Selector Universal de Efectos (`FxPickerModal`)

Para seleccionar cualquiera de los 95 modelos DSP con una experiencia visual enriquecida y unificada:

- **Componente**: `ABDShared/Components/MultiBusFxRack/FxPickerModal.js`
- **Estilos**: `ABDShared/Assets/styles/components/fx-picker.css`
- **Características clave**:
  - Buscador reactivo por texto (nombre, algoritmo o tecnología).
  - Pestañas de categorías con diseño flexible adaptable (`flex-wrap: wrap; gap: 5px;`) evitando desbordamientos y scrolls horizontales.
  - Ancho de diálogo optimizado a `520px` (`max-width: 95vw`).
  - Tarjetas interactivas con badges de hardware, nombres descriptivos y miniaturas fotográficas WebP de 512px.
  - Opción destacada para `Bypass (0% CPU // Mute)`.

Uso transversal en cualquier aplicación consumidora:
```typescript
import { openFxPicker } from '@abdsynths/shared/components';

openFxPicker({
  slotIdx: 0,
  activeId: 'space_echo',
  onSelect: (algo) => {
    // algo: { id, fxId, name, badge, category, ... }
  }
});
```

---

## 4. Modal de Topología Multibus Polimórfica (`MultiBusFxRackModal`)

La modal de matriz de topología permite gobernar los 4 buses de envío y su ruteo hacia el limitador Master:

- **Estructura en Matriz 2 × 2**: Los 4 envíos (`Envío A`, `Envío B`, `Envío C`, `Envío D`) se presentan en una cuadrícula de 2 columnas por 2 filas (`.fx-slots-grid`), proporcionando espacio horizontal suficiente para carátulas y selectores sin recortes ni barras de desplazamiento vertical excesivas.
- **Módulo Visual de Bahías (`.fx-bay-visual-module`)**:
  - Cada ranura de envío muestra un módulo de rack empotrado con LED de estado, miniatura del procesador activo, badge físico (`B1..B8`), botón `▶ FACEPLATE` para abrir la carátula de hardware y un selector desplegable filtrado que lista únicamente las bahías ocupadas más `-- DESCONECTADO (MUTE) --`.
- **Diagrama de Flujo por Etapas (Stage Flow Vectorial en LCD)**:
  - En la mitad derecha de la pantalla virtual, la señal se esquematiza mediante bloques de etapa etiquetados (`[A]`, `[B]`, `[C]`, `[D]`) que iluminan la arquitectura de la topología activa (Serie, Paralelo, Parejas, Bifurcaciones, Feedback Loop, etc.) enlazados con la suma `∑` y el limitador de seguridad.
- **Selector Desplegable de Topología Estilizado (`.fx-topo-select`)**:
  - Caja con acabado metálico de estudio, borde ámbar de contraste, flecha SVG integrada y menú de alto contraste.
- **Barra de Sidechain Ducking Optimizada**:
  - Selector `SRC` agrupado jerárquicamente por bancos (`optgroup`) desde `P01 (A1)` hasta `P64 (H8)`, evitando listas interminables.

---

## 5. Gestor de Presets Compartido (`FxPresetManager`)

Ubicado en `ABDShared/Components/FxFaceplates/presets/fxPresetManager.ts`:
- **Catálogo de fábrica integrado** para los algoritmos analógicos y digitales principales.
- **Almacenamiento dual**: soporte para `localStorage` (`abd_fx_user_presets_${algoId}`) y serialización JSON directa para guardar presets de efecto en disco (`Presets/Effects/`).
- **Autonomía en Ficheros de Canción**: Los sintetizadores (`ABDMCX0X`, etc.) congelan los 12 parámetros DSP (`p1..p12`), ganancia, mezcla y ruteo en el propio JSON de la canción, garantizando que el sonido se conserve al 100% independientemente de si los ficheros de preset externos están presentes en el equipo.

---

## 6. Guía de Integración para Nuevos Sintetizadores

Para consumir el rack de efectos y las carátulas en cualquier sintetizador de `ABDSynths`:

```typescript
import { 
  findAlgorithmById, 
  getAllAlgorithms, 
  FX_CATEGORIES 
} from '@abdsynths/shared/components';
import { 
  FxFaceplateModal, 
  getFxDescriptor 
} from '@abdsynths/shared/components';

// 1. Instanciar la modal
const fxModal = new FxFaceplateModal({
  onNameChange: (slotIdx, newName) => {
    // Sincronizar etiqueta de bahía
  }
});

// 2. Abrir la modal conectando el puente de ranura
fxModal.open(slotIdx, algoId, customName, slotBridge);
```

### Reglas de Empaquetado Vite
Para distribuir los assets fotográficos en producción, incluir en `vite.config.ts`:
```typescript
path.join('fx', 'models', '*.webp')
```
Los archivos `.webp` se sirven en caliente durante desarrollo desde `ABDShared/Assets/assets/fx/models/` y se copian al bundle final en `dist/assets/fx/models/`.

---

### 6.1 Autoría Declarativa de Nuevos Faceplates con `UnitFxShell` (`2026-11-28`)

Queda prohibido duplicar helpers de creación de knobs o escribir estilos con `#hex`/`rgba` en `Components/FxFaceplates/faceplates/`. Para añadir o migrar la carátula de cualquier algoritmo, declara un manifiesto con **`createKitFxFaceplate`** desde `@abdsynths/shared/components/unit-kit`:

```javascript
import { createKitFxFaceplate } from '@abdsynths/shared/components/unit-kit';

export const createBbdChorusFaceplate = createKitFxFaceplate({
  algoId: 'bbd_chorus',
  title: 'BBD Stereo Chorus',
  subtitle: 'Juno-106 Bucket Brigade',
  modeKey: 'mode',
  modes: [['OFF', 0], ['MODE I', 1], ['MODE II', 2], ['I + II', 3]],
  params: [
    { key: 'rate', label: 'Rate', labelEs: 'Velocidad', min: 0.1, max: 8.0, unit: 'Hz', defaultValue: 0.6 },
    { key: 'depth', label: 'Depth', labelEs: 'Profundidad', min: 0, max: 100, intStep: true, unit: '%', defaultValue: 65 },
    { key: 'mix', label: 'Mix', labelEs: 'Mezcla', min: 0, max: 100, intStep: true, unit: '%', defaultValue: 50 },
  ],
  // Opcional: lienzo interactivo o visor específico (aislado automáticamente por runUnitBoundary)
  mountVisual: (visualHost, shell) => {
    // Montar p. ej. TapeEchoVisual, curva EQ o medidor GR y devolver () => cleanup()
  },
});
```

- **Tamaños y faders:** Por defecto `UnitFxShell` monta knobs `'ms2000'` talla `lg` (`48 px`) con valor numérico inferior. Para ecualizadores gráficos (como `midas_eq`), usa `kind: 'fader'` (`mountKitFader` vertical).
- **Seguridad:** `UnitFxShell` aplica `safeSetBridgeParam` (impidiendo `NaN`/`Infinity` hacia `FxSlot`) y limpia todos los listeners en `destroy()`.
- Especificación completa: [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) · Chasis rack: [`FX_RACK_CHASSIS_STANDARD.md`](../architecture/FX_RACK_CHASSIS_STANDARD.md) · Plan histórico de migración `T2.1`..`T2.4`: [`MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](../../_Deprecados/Docs/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md).
