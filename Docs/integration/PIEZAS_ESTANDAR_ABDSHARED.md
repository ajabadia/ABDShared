# Piezas Estándar de `ABDShared` — Catálogo de Integración

> **Tipo:** Referencia de ingeniería  
> **Alcance:** Toda la suite `ABDSynths` (`ABDShared`, `ABDPro008`, `ABDMCX0X` y plugins individuales)  
> **Estado:** ✅ Vigente (`2026-12-16`)  
> **SSOT:** Cada pieza listada vive en `ABDShared` y es reutilizable por cualquier sintetizador nuevo o existente sin duplicar código.  
> **Regla de oro:** antes de crear un módulo nuevo, compruebe aquí si ya existe uno equivalente para actualizarlo/extenderlo en lugar de duplicarlo.

---

## Índice

1. [Resumen de piezas estándar](#1-resumen-de-piezas-estándar)
2. [Core DSP: `OversampledOutput2x.h` y `DspCem3320Vcf.h`](#2-core-dsp-oversampledoutput2x-y-dspcem3320vcf)
3. [Micro-tuning: `MicroTuningTable.h` + `MicroTuningModal`](#3-micro-tuning-microtuningtable-y-microtuningmodal)
4. [Reloj MIDI: `MidiClockFollower.h`](#4-reloj-midi-midiclockfollower)
5. [Utilidades y Rack FX 19": `Base64Codec.h`, `PolymorphicFxChassis`, `FxRackChassisPanel` y `MultiBusFxRackAdapter.h`](#5-utilidades-y-rack-fx-19-base64codech-polymorphicfxchassis-fxrackchassispanel-y-multibusfxrackadapterh)
6. [Controles UI: `Knob` (`knobTicks`), `Toggle`, `unitKeyboardMasterStrip`, `mountKitVoiceLeds`](#6-controles-ui-knob-toggle-unitkeyboardmasterstrip-y-mountkitvoiceleds)
7. [Historial de parches: `createPatchHistory`](#7-historial-de-parches-createpatchhistory)
8. [Referencia cruzada con guías existentes](#8-referencia-cruzada-con-guías-existentes)

---

## 1. Resumen de piezas estándar

| Pieza | Ruta | Namespace / Export | Estado | Usado por |
|---|---|---|---|---|
| `OversampledOutput2x.h` | `ABDShared/Code/DspCore/OversampledOutput2x.h` | `abd::dsp::OversampledOutput2x` | ✅ Disponible | `ABDPro008` |
| `DspCem3320Vcf.h` | `ABDShared/Code/DspCore/DspCem3320Vcf.h` | `abd::dsp::Cem3320Vcf` | ✅ Disponible | `ABDPro008` |
| `MicroTuningTable.h` | `ABDShared/Code/SynthCore/MicroTuningTable.h` | `abd::synth::MicroTuningTable` | ✅ Disponible | Cualquier motor |
| `MicroTuningModal.js` | `ABDShared/Components/MicroTuning/MicroTuningModal.js` | (UI Modal) | ✅ Disponible | Cualquier motor |
| `MidiClockFollower.h` | `ABDShared/Code/SynthCore/MidiClockFollower.h` | `abd::synth::MidiClockFollower` | ✅ Disponible | Cualquier motor |
| `MidiEffects / MidiFxChain.h` | `ABDShared/Code/SynthCore/MidiEffects/MidiEffects.h` | `abd::midi_fx` ([[MIDI_EFFECTS_GUIDE]]) | ✅ Disponible | `ABDRD50`, cualquier motor |
| `MidiFaceplateModal + StandaloneMidiFxChain` | `ABDShared/Components/MidiFaceplates/` | `@abdsynths/shared/components` ([[MIDI_EFFECTS_CREATION_AND_INTEGRATION]]) | ✅ Disponible | `ABDRD50`, `ABDPro008`, `ABDMCX0X` |
| `StandaloneArpRunner` | `ABDShared/Components/Arpeggiator/StandaloneArpRunner.js` | `@abdsynths/shared/components` (`createStandaloneArpRunner`) | ✅ Disponible | `ABDRD50`, standalones |
| `Base64Codec.h` | `ABDShared/Code/PluginWrapper/Base64Codec.h` | `abd::plugin::base64Encode/Decode` | ✅ Disponible | `ABDPro008` |
| `PolymorphicFxChassis` | `ABDShared/Code/DspEffects/PolymorphicFxChassis.h` (+ `PolymorphicFxSlot.h`) | `abd::dsp::PolymorphicFxChassis` (1..8 bahías) | ✅ Disponible | `ABDPro008` (4 bahías), `ABDMCX0X` (8 bahías) |
| `FxRackChassisPanel.js` | `ABDShared/Components/MultiBusFxRack/FxRackChassisPanel.js` | `@abdsynths/shared/components` → `FxRackChassisPanel` | ✅ Disponible | `ABDPro008` (horizontal 4), `ABDMCX0X` (vertical 8) |
| `MultiBusFxRackAdapter.h` | `ABDShared/Code/PluginWrapper/MultiBusFxRackAdapter.h` | `abd::plugin::MultiBusFxRackAdapter` *(alternativo para `DspMultiBusFxRack`)* | ✅ Disponible | Racks `DspMultiBusFxRack` |
| `createPatchHistory` | `ABDShared/Utils/patchHistory.js` | `@abdsynths/shared/utils` → `createPatchHistory` | ✅ Disponible | `ABDPro008` |
| `Knob` con `knobTicks` | `ABDShared/Components/UnitKit/unitKitControls.js` / `unitKitRegistry.js` | `mountKitKnob` | ✅ Disponible | Cualquier motor |
| `Toggle` con `glyph`/`iconOnly` | `ABDShared/Components/UnitKit/unitKitControls.js` | `mountKitToggle` | ✅ Disponible | Cualquier motor |
| `unitKeyboardMasterStrip` | `ABDShared/Components/UnitKit/` | `mountKeyboardMasterStrip` | ✅ Disponible | Cualquier motor |
| `mountKitVoiceLeds` (clicables) | `ABDShared/Components/UnitKit/unitKitMetrology.js` | `mountKitVoiceLeds` | ✅ Disponible | `ABDPro008` (Kill Voices) |

---

## 2. Core DSP: `OversampledOutput2x.h` y `DspCem3320Vcf.h`

### `OversampledOutput2x.h` — `ABDShared/Code/DspCore/OversampledOutput2x.h`

Etapa de salida 2× global reutilizable por cualquier motor VA. Header-only, 0% JUCE, 0 heap en el hilo de audio, bit-exacto mediante `flushDenorm` en cada etapa.

**Clases:**
- `FirLowpass` — FIR lineal-fase Kaiser-windowed generado en `prepare()`; `push(x)` devuelve `true` y escribe el muestrado decimado cada segunda llamada.
- `Lp1` — Pasa-bajos de un polo.
- `BiquadLp2` — Pasa-bajos Butterworth de 2 polos (biquad).
- `OversampledOutput2x` — Etapa completa: 2× entrada → decimación por 2 con FIR (por canal) → LP1 → biquad LP2.

**Valores por defecto (calibración Pro-800):**
- FIR: 95 taps, corte en `0.46 × Nyquist de salida`
- LP1: 17 kHz
- Biquad LP2: 41 kHz, Q = 1.2

**Uso mínimo:**
```cpp
#include <DspCore/OversampledOutput2x.h>

abd::dsp::OversampledOutput2x outputStage;
outputStage.prepare(sampleRate);   // valores por defecto Pro-800

float outL, outR;
if (outputStage.pushStereo(x2xL, x2xR, outL, outR)) {
    // outL/outR contienen la muestra de salida (ya diezmada y filtrada)
}
```

### `DspCem3320Vcf.h` — `ABDShared/Code/DspCore/DspCem3320Vcf.h`

Filtro pasa-bajo OTA-C de 4 polos modelado tras CEM3320, con:
- 2× sobremuestreo interno, topología ZDF/TPT, fuga de polo (DC gain), compensación de graves en realimentación (`OUT4 - [RHF·OUT2 + RQ·LP(OUT2)]`), saturación OTA suave Padé 3/3.
- Dos perfiles de calibración: `pro800()` (warp ~35 kHz n=3, KSLOPE 0.015, `resonanceK` curva Hermite, RHF 0.70 / RQ 0.30) y `classic()` (polinomio original).

**Uso mínimo:**
```cpp
#include <DspCore/DspCem3320Vcf.h>

abd::dsp::Cem3320Vcf vcf(abd::dsp::Cem3320Profile::pro800());
vcf.prepare(sampleRate);
float out = vcf.processSample(input, cutoffHz, resonance01);
```

`Pro008Vcf3320.h` (ABDPro008) es ahora un shim que hereda de `Cem3320Vcf` con `Cem3320Profile::pro800()`.

---

## 3. Micro-tuning: `MicroTuningTable.h` + `MicroTuningModal`

### `MicroTuningTable.h` — `ABDShared/Code/SynthCore/MicroTuningTable.h`

Tabla de afinación microtonal de 12 notas (-100..+100 cents), header-only, 0% JUCE, reutilizable por todos los sintetizadores.

**API principal:**
```cpp
abd::synth::MicroTuningTable tuning;
tuning.reset12Tet();
tuning.setNoteCents(0, -24.7f);   // Do
tuning.setNoteCents(2, -7.7f);    // Re
// ...

float cents  = tuning.centsForMidiNote(60);   // cents de la nota 60 (Do central)
float hz     = tuning.midiNoteToHz(60.0f, 440.0f); // frecuencia en Hz con afinación
std::string json = tuning.toJson();            // serialización JSON [c0,c1,...,c11]
```

### `MicroTuningModal.js` — `ABDShared/Components/MicroTuning/MicroTuningModal.js`

Modal UI para editar la tabla de afinación por nota. Se abre desde el menú Tools del sintetizador y escribe de vuelta al puente (bridge) la tabla completa de 12 centavos.

---

## 4. Reloj MIDI: `MidiClockFollower.h`

`ABDShared/Code/SynthCore/MidiClockFollower.h`

Seguidor de reloj MIDI basado en muestras (24 PPQ) para los mensajes de tiempo en tiempo real (0xF8 clock, 0xFA start, 0xFB continue, 0xFC stop). Cero asignaciones, 0% JUCE, estrictamente < 120 líneas.

**API principal:**
```cpp
abd::synth::MidiClockFollower clock;
clock.prepare(sampleRate);

// En el hilo de audio / proceso de MIDI:
clock.handleByte(statusByte, sampleTime);   // devuelve true si consumió el byte

if (clock.isRunning() && clock.hasLock()) {
    double bpm = clock.estimatedBpm();      // BPM estimado con bloqueo
}
clock.onStart();   // 0xFA
clock.onStop();    // 0xFC
clock.advance(sampleTime);  // para detección de silencio / pérdida de pulso
```

---

## 5. Utilidades y Rack FX 19": `Base64Codec.h`, `PolymorphicFxChassis`, `FxRackChassisPanel` y `MultiBusFxRackAdapter.h`

### `Base64Codec.h` — `ABDShared/Code/PluginWrapper/Base64Codec.h`

Codificador/decodificador Base64 compacto para cargas útiles de SysEx RPC y binario-en-JSON. Header-only, RT-safe.

```cpp
#include <PluginWrapper/Base64Codec.h>

std::string encoded = abd::plugin::base64Encode(data, len);
std::vector<std::uint8_t> decoded = abd::plugin::base64Decode(input);
```

`ABDPro008/Source/Plugin/Pro008Base64.h` queda como alias mínimo que re-exporta estas dos funciones bajo `abd::pro008::plugin`.

### `PolymorphicFxChassis` — `ABDShared/Code/DspEffects/PolymorphicFxChassis.h`

Chasis de efectos 19" polimórfico compartido (1..8 bahías, `PolymorphicFxChassis(int slotCount = 8)`), acompañado de `PolymorphicFxSlot.h` (catálogo `PolymorphicFxEngine` 0..30, 90..94 y mapeo `algoId` → motor).

- Topologías soportadas: `Parallel`, `Cascade`, `Hybrid`, `Serial`, `ParallelPairs`, además de `MasterSafetyLimiter`.
- Cuando todas las bahías están vacías o en bypass, `processBlock` no toca el buffer (passthrough bit-exacto, 0% CPU).
- Serialización completa (bahías, algoritmos, parámetros, mutes, topología y limitador) en JSON (`toJsonString` / `fromJsonString` o `serializeJson` / `deserializeJson`). **Nunca en SysEx.**

### `FxRackChassisPanel` — `ABDShared/Components/MultiBusFxRack/FxRackChassisPanel.js`

Componente WebUI unificado del Armario Rack 19" (CSS tokenizado en `fxRackChassisPanel.css`, 0 literales de color).

- Opciones principales: `orientation: 'horizontal' | 'vertical'`, `slotCount: 4 | 8`, `collapsible`, `initialCollapsed` (`true` por defecto en horizontal) y `collapsedLabel: 'EFFECTS RACK'`.
- Flujo integrado: `+ BAHÍA N: AÑADIR EFECTO` abre `FxPickerModal` (catálogo de 56 algoritmos), `► FACEPLATE` abre el faceplate 19" flotante y `TOPOLOGÍA` abre `MultiBusFxRackModal` (`enableSidechainConfig: false` en sintes monotímbricos).
- **Regla de host:** cuando un sintetizador corre embebido en `ABDMCX0X`, no monta ni activa su propio rack: los efectos pertenecen a `ABDMCX0X`.

### `MultiBusFxRackAdapter.h` — `ABDShared/Code/PluginWrapper/MultiBusFxRackAdapter.h`

Adaptador genérico alrededor de `abd::dsp::DspMultiBusFxRack` (alternativo para racks basados en `DspMultiBusFxRack`). Mantiene el estado serializable de la UI (topología, retornos, silencios de bus, motores de ranura, limitador) y lo sincroniza al DSP en cada `prepare`/`syncToDsp`. Header-only, RT-safe.

Los sintetizadores concretos subclasean y sobrescriben `mapEngine()` (mapea ID de algoritmo a motor de ranura DSP) y `applySlotPreset()` (aplica preset por índice de ranura).

**Uso mínimo en un sintetizador:**
```cpp
class MyFxRack : public abd::plugin::MultiBusFxRackAdapter {
public:
    using MultiBusFxRackAdapter::MultiBusFxRackAdapter;
    abd::dsp::DspMultiBusFxRack::SlotEngine mapEngine(int slot, std::string_view id) const noexcept override { ... }
    void applySlotPreset(int slot, int idx) noexcept override { ... }
};
```

---

## 6. Controles UI: `Knob` (`knobTicks`), `Toggle`, `unitKeyboardMasterStrip`, `mountKitVoiceLeds`

Todos residen en `ABDShared/Components/UnitKit/` y se consumen vía `UnitKit` (`@abdsynths/shared/components/unit-kit`).

### `Knob` con ticks radiales (`knobTicks`)

Control de perilla con marca de ticks radiales configurables. Disponible a través de `mountKitKnob` con la opción `knobTicks` (también configurable por spec y por defecto del registro de unidad).

**Uso:**
```js
mountKitKnob(grid, shell.scope, bridge, spec, {
    knobTicks: 11,   // 11 marcas radiales
    ...
});
```

### `Toggle` con `glyph` / `iconOnly`

Control de conmutador que soporta glifo y modo solo-icono (`iconOnly`), útil para botones de estado compactos en la cara de hardware.

**Uso:**
```js
mountKitToggle(grid, shell.scope, bridge, spec, {
    glyph: WAVEFORM_GLYPHS[2],   // o cualquier glifo SVG
    iconOnly: true,
    ...
});
```

### `unitKeyboardMasterStrip`

Tira de teclado maestro con controles de volumen, afinación y pan, montada a la derecha del teclado en el shell standalone. Se conecta al puente y expone los controles `masterTune`, `masterPan`, `mainVolume`.

### `mountKitVoiceLeds` (clicables — `Kill Voices`)

Monte de 8 LEDs de voz (`V 1..8`) en la barra LCD superior. Ahora son **clicables**: cada LED tiene `cursor: pointer`, `role="button"`, `aria-pressed`, y dispara un callback `onToggleVoice(idx)` que alterna el bit correspondiente de `voiceMask` (bit `i` = 0 silencia la voz `i`).

**Uso en el panel del sintetizador:**
```js
this.voiceLedsApi = mountKitVoiceLeds(voiceLedsHost, {
    count: 8, label: 'V',
    onToggleVoice: (idx) => {
        const mask = this.bridge.getParam?.('voiceMask') ?? 255;
        this.bridge.setParam('voiceMask', mask ^ (1 << idx));
    },
});

// Sincronizar estado visual desde el estado del bridge:
panel?.voiceLedsApi?.setMask?.(st.voiceMask);
```

**Estilos CSS (tokens, 0 literales `#hex/rgb/hsl`):**
- `.abyssmind-voice-led` — base (borde, fondo, texto apagado)
- `.is-active` — activo (borde y fondo de acento, texto en color de acento, sombra)
- `.is-killed` — voz silenciada/matada (opacidad reducida, borde atenuado)

---

## 7. Historial de parches: `createPatchHistory`

`ABDShared/Utils/patchHistory.js` — exportado desde `@abdsynths/shared/utils` como `createPatchHistory`.

Historial de deshacer/rehacer genérico para el estado de parche de sintetizador. Agnóstico de cualquier sintetizador concreto: habla con el puente únicamente a través de `getStateJson()`/`setEngineStateJson()` (instantánea de estado completo), más `getPresetName()`/`setPresetName()` y `getParam()`/`setParam()` como fallback.

**Contrato del puente (bridge):**
| Método | Descripción |
|---|---|
| `getStateJson()` → string | Serialización completa del estado (obligatorio) |
| `setEngineStateJson(json)` | Aplica una instantánea de estado completa (obligatorio) |
| `getPresetName()` / `setPresetName(name)` | Nombre del preset (opcional) |
| `getParam(key)` / `setParam(key, value)` | Parámetro individual (fallback) |
| `onStateChange(cb)` | Suscriptor de cambios de estado (opcional) |

**API del historial:**
```js
import { createPatchHistory } from '@abdsynths/shared/utils';

const hist = createPatchHistory(bridge, {
    maxSteps: 50,
    debounceMs: 350,
    onRestored: () => { /* UI se sincroniza */ },
    onStatus: (st) => { /* actualiza botones deshacer/rehacer */ },
});

hist.undo();   // → true si hubo deshacer
hist.redo();   // → true si hubo rehacer
hist.getStatus(); // → { canUndo, canRedo, undoCount, redoCount, ... }
hist.destroy();
```

**Atajos de teclado (registrados automáticamente en `document`):**
- `Ctrl/Cmd + Z` → deshacer
- `Ctrl/Cmd + Shift + Z` → rehacer
(Se desactivan si el foco está en un `<input>`, `<textarea>`, `<select>` o elemento editables.)

`ABDPro008/WebUI/src/ui/patchHistory.js` queda como adapter delgado que re-exporta `createPatchHistory` y expone `createPro008PatchHistory(bridge, {onRestored, onStatus})`.

---

## 8. Referencia cruzada con guías existentes

| Pieza | Dónde se detalla |
|---|---|
| `OversampledOutput2x.h`, `DspCem3320Vcf.h` | [`DSP_MODULE_PROMOTION_WORKFLOW.md`](../architecture/DSP_MODULE_PROMOTION_WORKFLOW.md), [`GUIA_CREACION_SINTETIZADORES.md`](../architecture/GUIA_CREACION_SINTETIZADORES.md) §4 |
| `MicroTuningTable.h`, `MicroTuningModal` | [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](SYNTH_ENGINE_INTEGRATION_GUIDE.md) |
| `MidiClockFollower.h` | [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](SYNTH_ENGINE_INTEGRATION_GUIDE.md) |
| `PolymorphicFxChassis`, `FxRackChassisPanel` | [`FX_RACK_CHASSIS_STANDARD.md`](../FX_RACK_CHASSIS_STANDARD.md), [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md) |
| `Base64Codec.h`, `MultiBusFxRackAdapter.h` | [`PLUGIN_WRAPPER_INTEGRATION_GUIDE.md`](../integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md), [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md) |
| `createPatchHistory` | [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md) (Deshacer/Rehacer) |
| `Knob` (`knobTicks`), `Toggle`, `unitKeyboardMasterStrip`, `mountKitVoiceLeds` | [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), [`CONTROLS_CATALOG_REFERENCE.md`](../ui-ux/CONTROLS_CATALOG_REFERENCE.md) |

---

> **Última actualización:** 2026-12-16  
> **Mantenedor:** ABD Synths (ajabadia)  
> **Regla:** toda pieza promovida a `ABDShared` debe ser 100% aséptica (cero referencias a un sintetizador concreto), 0% JUCE en C++, C++ `< 300` líneas, JS/TS/CSS `< 200` líneas, y `0` literales `#hex/rgb/hsl` en CSS.
