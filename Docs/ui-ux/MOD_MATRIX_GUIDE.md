# Guía Técnica y de Integración: `ModMatrix v2` (`ABDShared`)

> **Tipo:** Guía de componente · **Alcance:** Todos los sintetizadores y motores DSP de la suite `ABDSynths` con matriz de modulación (`Components/ModMatrix/`, `Code/SynthCore/ModMatrix.h`) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Arquitectura SSOT (`Components/ModMatrix/` y `Code/SynthCore/ModMatrix.h`)

`ModMatrix v2` unifica en un único componente transversal tanto las matrices informativas de solo lectura (ej. cajón de `NEURONiK`) como las matrices editables multipágina con grafo Bezier interactivo (ej. `ABDEep` de 8 buses y `AbyssMind Pro` de 32 buses), bajo política Zero-Fork y límite estricto de `< 200` líneas por archivo JS/CSS y `0` literales `#hex`/`rgb`/`rgba`.

| Fichero | Responsabilidad |
|---|---|
| `Components/ModMatrix/ModMatrix.js` | Clase principal `ModMatrix`: cabecera, contador `Active`, conmutador `List / Graph`, paginador `B1..B4`, acciones `Compact` / `Reset`, `paint()`, `setLive()` y ciclo de vida. |
| `Components/ModMatrix/modMatrixHelpers.js` | Normalización (`normalizeRoute`), regla de ruta viva (`isRouteLive`), formato (`formatModAmount`, `describeRoute`), compactado puro (`compactRoutes`), mapa de tokens `CATEGORY_TOKEN` y constructores de cabecera/páginas. |
| `Components/ModMatrix/modMatrixRows.js` | Constructores de filas en modo solo lectura (`<button>`) y modo edición inline (`Source`, deslizador bipolar `-128..+127` o `-1..+1`, `Destination`), más pintor de tiras y barra `setLive`. |
| `Components/ModMatrix/modMatrixGraphCanvas.js` | Lienzo `<canvas>` (`ModMatrixGraphCanvas`): gestión del canvas, *hover* y clic por zona. |
| `Components/ModMatrix/modMatrixGraphDraw.js` | Primitivas de dibujo del grafo Bezier doble por lane, grosor por `|amount|` y polaridad tokenizada (`--color-accent` / `--color-danger`). |
| `Components/ModMatrix/index.js` | Barrel público (`@abdsynths/shared/components` y `@abdsynths/shared/components/mod-matrix`). |
| `Components/modMatrix.js` | Shim de compatibilidad retrocompatible (1 línea reexportando `./ModMatrix/index.js`). |
| `Assets/styles/components/mod-matrix.css` | Hoja CSS 100% tokenizada con `@container (max-width: 560px)`. |
| `Components/SynthEngines/AbyssMind/abyssMindModMatrixView.js` | Adaptador fino para `AbyssMind` / `ABDEep` sobre `ModMatrix v2` y `Contracts/abdeep_modulation_matrix.json`. |

---

## 2. Contrato de Datos JSON (`Contracts/*_modulation_matrix.json`)

Los identificadores de fuente y destino viajan como índices enteros alineados con el contrato JSON del motor y con los enums C++ del DSP:

```json
{
  "slots": 8,
  "sources": [
    { "label": "None", "category": "none", "perNote": false },
    { "label": "LFO 1", "category": "lfo", "perNote": false }
  ],
  "destinations": [
    { "label": "None", "category": "none", "parameterId": null, "implemented": true },
    { "label": "VCF Frequency", "category": "filter", "parameterId": "vcfCutoff", "implemented": true }
  ]
}
```

### Regla de ruta viva (`isRouteLive`)

Una ruta se considera activa **exactamente** cuando el motor la evalúa (`abd::synth::ModMatrixT` / `isInert`):
1. La fuente no pertenece a `category: 'none'`.
2. El destino no es inerte (`category !== 'none'` y distinto de `'Off'`/`'None'` en índice `0` o `parameterId: null`).
3. `amount !== 0`.

---

## 3. Modos de Operación y API JS

### 3.1 Opciones del constructor `new ModMatrix(container, options)`

- `contract`: objeto del contrato `{ slots, sources, destinations }`.
- `slots`: sobrescribe `contract.slots` (p. ej. `8` o `32`).
- `visibleSlots`: filas visibles por página (por defecto `Math.min(slotCount, 8)`). Si `slotCount > visibleSlots`, monta automáticamente las pestañas `B1..Bk`.
- `editable`: `boolean` (por defecto `Boolean(options.onRouteChange)`).
  - `false`: filas `<button role="listitem">` tabulables que disparan `onSelectSlot(slot1Based)`.
  - `true`: controles inline por fila (`select[data-field="source"]`, `input[data-field="depth"]` bipolar con doble clic para resetear a `0`, `select[data-field="destination"]`) disparando `onRouteChange(slotIndex0Based, normalizedRoute)`.
- `depthMode`: `'unit'` (`-1..+1`, defecto) o `'bipolar128'` (`-128..+127`, hardware DeepMind / AbyssMind).
- `showGraphToggle` / `viewMode`: habilita y selecciona `'list'` (defecto) o `'graph'` (Canvas Bezier).
- `compact` / `onCompact`: muestra el botón `Compact`. Si `editable: true` y no se pasa `onCompact`, `ModMatrix` compacta internamente moviendo las rutas vivas al frente mediante `compactRoutes()` y notifica `onRouteChange`.
- `onReset`: habilita el botón `Reset` (`[data-el="mod-reset"]`).
- `locale`: `'en'` | `'es'`.

### 3.2 Métodos públicos

- `paint(routes)`: actualiza rutas, recuento vivo, badges de página `B1..B4` (`B3 (1)`), lista y grafo.
- `setLive(contributions)`: recibe un objeto `{ [destIndex]: valorNormalizado }` o `Map` (telemetría ~15 Hz) y pinta la barra firmada `.mod-matrix__live` (`data-side="positive"|"negative"|"none"`) sin reconstruir filas.
- `setViewMode('list' | 'graph')`, `setPage(pageIndex)`, `setSlotCount(nextCount)` (actualiza dinámicamente el número de slots y recalcula páginas `B1..Bk`), `reset()`, `destroy()`.

---

## 4. Integración C++ (`ModMatrixT` + `AbyssMindSoundEngine`)

- **`Code/SynthCore/ModMatrix.h`:** Plantilla `abd::synth::ModMatrixT<kNumSlots, kZeroIdInert>` RT-safe sin asignaciones dinámicas ni dependencias JUCE.
- **`ABD::ModulationMatrix` (`ABDEep` / `AbyssMindSoundEngine`):** Expone `kNumSlots = 8` cuando `DEEP_TARGET_MODEL < 2` (compatibilidad hardware DM12) y `kNumSlots = 32` cuando `DEEP_TARGET_MODEL >= 2` (AbyssMind Pro).
- **Adaptación en `AbyssMindSoundEngine` (`Code/SynthEngines/AbyssMind/`):**
  - `AbyssMindSoundEngine::kModSlotCount = ABD::ModulationMatrix::kNumSlots` y `kSysexModSlotCount = 8`.
  - `setParamByKey` / `getParamByKey` aceptan claves `mod.<0..31>.source`, `mod.<0..31>.destination` y `mod.<0..31>.depth` (`-128..127` en wire, normalizado `/ 127.0f` al entrar en `modMatrix_.setRoute`).
  - `loadDeepMindSysEx` decodifica los 8 buses originales del formato DM12 (bytes `93..116`) y limpia los slots `8..kModSlotCount-1` cuando compila en modo de 32 buses.

---

## 5. Ejemplo rápido (Modo Editable 32 slots)

```js
import { ModMatrix } from '@abdsynths/shared/components';

const matrix = new ModMatrix(hostEl, {
  contract: abyssMindContract,
  slots: 32,
  visibleSlots: 8,
  editable: true,
  depthMode: 'bipolar128',
  onRouteChange: (slot, route) => {
    bridge.setModMatrixSlot(slot, { source: route.source, depth: route.depth, destination: route.destination });
  },
});
matrix.paint(currentSlots);
matrix.setLive({ 19: 0.42 }); // contribución viva en destino 19
```

---

## Documentos Relacionados

- [Estándar Dual-Host y Synth Suite Kit](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md)
- [Contrato Único y Matrices No Lineales](../factory/02_CONTRATO_UNICO_Y_MANIFIESTO.md)
- [Guía de Integración Control Sequencer](../dsp/CONTROL_SEQUENCER_INTEGRATION_GUIDE.md)
