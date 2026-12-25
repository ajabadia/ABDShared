# `StepMatrix` — Matriz de Pasos y Filas de Tracker (`ABDShared`)

> **Tipo:** Guía de componente · **Alcance:** Matriz tabular de pasos y filas de tracker (`ABDShared/Components/Controls/stepMatrix.js`, `@abdsynths/shared/components`) · **Estado:** ✅ Vigente (`2026-12-21`)

> **Propósito:** Matriz de pasos editable (nota, destino, valor, probabilidad, retardo, mutación) compartida por toda la suite. Es una **vista**: no tiene parámetro propio ni escribe audio.

> **Diferencia frente a controles hermanos:** `StepMatrix` es una tabla por filas tipo tracker (`nota`, `destino`, `probabilidad`, `mutación`). Para botoneras lineales de pasos de caja de ritmos/secuenciador (16/32 steps) usa `StepButtonStrip` (`stepButtonStrip.js`), y para carriles modales de secuenciación de control/parámetros usa `ControlSequencerModal` (`unitKitControlSeq.js`).

- **Módulo:** `Components/Controls/stepMatrix.js`
- **Estilos:** `Assets/styles/components/step-matrix.css` (importado por `@abdsynths/shared/styles`)
- **Export:** `@abdsynths/shared/components` (`StepMatrix`, `midiNoteToName`) y `@abdsynths/shared/components/controls/stepMatrix.js`
- **Test:** `Components/Controls/stepMatrix.test.js`

---

## 1. Contrato

```js
import { StepMatrix, midiNoteToName } from '@abdsynths/shared/components';

const matrix = new StepMatrix(container, {
  rows,                // filas iniciales (si faltan, se pintan rowCount en blanco)
  rowCount: 8,
  ariaLabel: 'Matriz de pasos',
  targets: [{ id: 'engine_clock', label: 'CLOCK' }, { id: 'latch_write', label: 'LATCH' }],
  mutations: ['none', 'increment', 'decrement', 'random', 'wrap'],
  targetRange: (targetId) => ({ min, max, step, decimals }),
  formatValue: (targetId, value) => string,
  onChange: (rowIndex, row) => {},
});
```

| Método | Efecto |
| --- | --- |
| `setRows(rows)` | Aplica datos del host. **No** dispara `onChange`, no pisa el control que tiene el foco y **añade filas** si el host manda más de las pintadas. |
| `getRows()` | Devuelve todas las filas en el formato de `setRows`/`onChange`. |
| `rowData(index)` | Una fila concreta, o `null` si ese índice no existe. |
| `triggerStep(index)` | Enciende el LED de la fila 180 ms. Repetirlo dentro de la ventana reinicia el temporizador. |
| `destroy()` | Cancela temporizadores y vacía el contenedor. |

`midiNoteToName(n)` traduce `0..127` a nombre científico (`60 -> C4`); cualquier otro valor devuelve `–`, nunca `NaN`.

## 2. Modelo de datos

```js
{
  enabled: true,          // checkbox ON
  note: 48,               // MIDI 0..127
  target: 'engine_clock', // uno de options.targets[].id
  value: 1.0,             // dentro del rango de targetRange(target)
  probability: 1.0,       // 0..1 (se muestra como %)
  delayMs: 0,             // 0..5000
  mutation: 'none',       // uno de options.mutations
  mutationAmount: 0.0625,
}
```

Al cambiar de destino, el slider se reajusta al rango del nuevo target y la cantidad de mutación vuelve a su valor por defecto (`1` para rangos enteros, `0.0625` para continuos).

## 3. Accesibilidad

- La tabla lleva `aria-label` (`options.ariaLabel`).
- Las 10 columnas son `th[scope="col"]`.
- Cada control tiene nombre propio (`Paso 3: activo`, `Paso 3: nota MIDI`, `Paso 3: probabilidad`...).
- Los botones de destino exponen `aria-pressed` y su estado visual (`.active`) se mantiene estable.
- El LED de trigger es decorativo (`aria-hidden`); el estado real vive en el atributo `data-triggered` de la fila.

## 4. Estilos

Cero colores literales en el componente: todo sale de tokens (`--color-accent`, `--color-panel-border`, `--font-mono`...) con fallback. El estado lo llevan dos clases:
- `.step-row-disabled` — paso apagado (atenúa los controles de edición).
- `.step-triggered` — destello del paso mientras suena.

## 5. Límites conocidos

- El componente no secuencia nada: no hay reloj, transporte ni disparo automático. `triggerStep` solo enciende el LED cuando el host se lo pide.
- No hay filas reordenables ni borrado desde la UI; el número de filas lo decide `rows`/`rowCount` y `setRows`.
- La matriz no valida el rango de `value` contra `targetRange` al recibirlo de `setRows`: si el host manda `900` en un target `0..255`, el slider se recorta al pintarlo y `getRows()` devuelve el valor recortado.

---

## Documentos Relacionados

- [Guía de Modales Compartidos](SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md)
- [Guía de Integración Piano Roll](PIANO_ROLL_INTEGRATION_GUIDE.md)
- [Guía de Arpegiadores](../dsp/ARPEGGIATORS_GUIDE.md)
