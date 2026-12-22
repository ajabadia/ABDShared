# Creación e Integración de Efectos MIDI (`MidiFaceplates` + Dual-Host)

> **Tipo:** Guía · **Alcance:** `ABDShared/Components/MidiFaceplates/`, `ABDShared/Code/SynthCore/MidiEffects/`, `ABDRD50`, `ABDPro008`, `ABDMCX0X` · **Estado:** ✅ Vigente (`2026-12-21`)

> **Ubicación WebUI:** `ABDShared/Components/MidiFaceplates/` · **Contratos:** `ABDShared/Contracts/midiFaceplateBridge.ts` · **DSP relacionado:** [`MIDI_EFFECTS_GUIDE.md`](../dsp/MIDI_EFFECTS_GUIDE.md)

---

## 1. Taxonomía UX: Editores Independientes vs. Rack en Cadena

La suite distingue dos niveles de herramientas MIDI según su densidad visual:

- **Editores dedicados (ventanas propias):** `PianoRollModal`, `MpcPadModal`, `GrooveArpeggiatorModal` (con `createStandaloneArpRunner` en `Components/Arpeggiator/StandaloneArpRunner.js` — ver [`ARPEGGIATORS_GUIDE.md`](../dsp/ARPEGGIATORS_GUIDE.md)), `ChordMemory` y `GrooveShuffleModal`.
- **Procesadores MIDI en cadena (`MidiFaceplateModal` con `mode: 'fx_rack'`):** carátulas compactas sobre [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) (`UnitKit v2`, `skin: 'pg1000'`) presentadas en una ventana con **barra de pestañas y LEDs `ON/OFF` en vivo** por cada módulo (`CHASE`, `STRUM`, `HUMAN`, `VELO`, `SCALE`, `REPEAT`).
  - **Estándar estricto:** `0` etiquetas `<select>` ni `<input type="range">` en carátulas o modo `fx_rack`, `0` literales `#hex`/`rgb`/`hsl` en CSS, y `< 200` líneas por archivo JS/TS/CSS.

---

## 2. Cómo crear un nuevo Efecto MIDI en `ABDShared`

1. **Cabecera C++20 RT-safe:** crear `ABDShared/Code/SynthCore/MidiEffects/Midi<Nombre>.h` en `namespace abd::midi_fx` e incluirlo en `MidiEffects.h` y `MidiFxChain.h`.
2. **Matemática pura JS:** añadir la función determinista y los presets de fábrica en `ABDShared/Components/MidiFaceplates/midiFxMath.js` e integrarlo en `StandaloneMidiFxChain.js`.
3. **Carátula `UnitKit v2`:** crear `ABDShared/Components/MidiFaceplates/faceplates/<Nombre>MidiFaceplate.js` (`< 120` líneas) usando `mountKitToggle`, `mountKitSegmented` (`variant: 'led'`) y `mountKitFader` (`format: (v) => ...`).
4. **Registro y Contrato:**
   - Añadir el `id` en `ABDShared/Contracts/midiFaceplateBridge.ts`.
   - Registrar descriptor (incluyendo `switchKey` para el LED de pestaña), `MIDI_FX_CHAIN_IDS` y factoría en `midiFaceplateRegistry.js`, y reexportar en `MidiFaceplates/index.js` e `index.d.ts`.
5. **Pruebas:** añadir cobertura en `ABDShared/tests/midiFxChainAndModal.test.js` y prueba C++ en `SynthCore`.

---

## 3. Integración Dual-Host (`ABDRD50` vs `ABDMCX0X`)

### 3.1 Sintetizador Standalone (`ABDRD50` / `ABDPro008`)
- Instanciar `createStandaloneMidiFxChain({ partCount: 1, isNativeChasePart: () => true, ... })` en `d50ToolsController.js`.
- Pasar `partCount: 1, mode: 'fx_rack'` a `MidiFaceplateModal` (oculta el selector de parte `P01..P16`).
- Encaminar teclado virtual, `createStandaloneArpRunner` (`Components/Arpeggiator/StandaloneArpRunner.js`), `MpcPadModal` y `PianoRoll` por `midiFx.noteOn/noteOff`.

### 3.2 Host Multitímbrico (`ABDMCX0X`) y Delegación Nativa de `Chase`
En `ABDMCX0X` (`McxMidiFxWiring.ts`), cada parte (`P01..P16`) tiene su propia instancia en la cadena MIDI FX. Cuando una pista ejecuta **`la50_synth` (`ABDRD50 (Roland D-50)`)**, los parámetros de **Chase Play** deben delegarse al motor nativo para aprovechar la alternancia real `Upper`/`Lower` sin duplicar ecos:

```mermaid
sequenceDiagram
  participant UI as MidiFaceplateModal (P01..P16)
  participant Chain as StandaloneMidiFxChain
  participant Bridge as McxPartEngineBridge / La50SoundEngine
  UI->>Chain: setParam('chaseTime', 16)
  alt Parte usa la50_synth
    Chain->>Bridge: setParam('chaseTime', 16) -> C++ MidiChaseDelay
    Note over Chain: Omite eco Chase en JS (evita doble eco)
  else Otro motor (TB-303, Pro-800, Rompler...)
    Chain->>Chain: Ejecuta Chase/Echo a nivel de nota MIDI
  end
```

---

## 4. Referencias Cruzadas
- [`MIDI_EFFECTS_GUIDE.md`](../dsp/MIDI_EFFECTS_GUIDE.md) — Guía DSP de Efectos MIDI (`SynthCore`).
- [`ARPEGGIATORS_GUIDE.md`](../dsp/ARPEGGIATORS_GUIDE.md) — Arpegiadores C++20 y `StandaloneArpRunner`.
- [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](FX_FACEPLATES_AND_MODAL_INTEGRATION.md) — Faceplates de Audio FX.
- [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) — Estándar Dual-Host.
- [`PIEZAS_ESTANDAR_ABDSHARED.md`](PIEZAS_ESTANDAR_ABDSHARED.md) — Catálogo de Piezas Estándar.
- [`SUITE_COMPLIANCE_CHECKLIST.md`](../architecture/SUITE_COMPLIANCE_CHECKLIST.md) — Checklist Maestro de Estándares.
