# Documentos retirados — inventario

> **Qué es:** el registro de los documentos de `Docs/` que dejaron de regir y se conservan archivados.
> **Qué no es:** un almacén de trabajo. Un documento se archiva cuando su contenido deja de regir y su parte viva ya está en el documento vigente; si sigue siendo la única copia de una regla, no se archiva.
> **Tipo:** Histórico · **Alcance:** toda la documentación de `ABDShared` · **Estado:** 🗄️ registro de solo lectura

---

## 1. Reglas

1. **No se borra.** El documento superado se conserva íntegro, con una nota en su cabecera que indica qué lo sustituye.
2. **No hay copias.** Al archivar, el original **se mueve** aquí: no queda ninguna copia en `Docs/`.
3. **Se registra.** Cada documento archivado tiene una fila en la tabla de §2 con fecha, motivo y sustituto.
4. **No se mantiene.** Un documento archivado no se corrige, ni se le añaden secciones nuevas, ni se le actualizan rutas de código. Su contenido es registro, no referencia vigente.
5. **El sustituto manda.** Las rutas de código que aparezcan aquí pueden nombrar repositorios fusionados (`ABDSharedCode`, `ABDSharedAssets`) porque son registro de la época; nunca se usan como ruta de trabajo.

---

## 2. Inventario

| Documento archivado | Sustituto vigente | Motivo | Fecha |
|---|---|---|---|
| [`DRIFT_ENGINE_INTEGRATION_GUIDE.md`](DRIFT_ENGINE_INTEGRATION_GUIDE.md) — antes en `Docs/specs/` | [`Docs/dsp/DRIFT_ENGINE_GUIDE.md`](../../Docs/dsp/DRIFT_ENGINE_GUIDE.md) | Versión anterior de la guía del motor de deriva; el documento de `dsp/` es la guía vigente. | 2026-12-01 |
| [`JUNO_HPF_DESIGN_AND_INTEGRATION.md`](JUNO_HPF_DESIGN_AND_INTEGRATION.md) — antes en `Docs/specs/` | [`Docs/dsp/JUNO_HPF_FILTER_GUIDE.md`](../../Docs/dsp/JUNO_HPF_FILTER_GUIDE.md) | Versión anterior del diseño del HPF Juno; el documento de `dsp/` es la guía vigente. | 2026-12-01 |
| [`SCOPE_INTEGRATION_AND_SYNCHRONIZATION.md`](SCOPE_INTEGRATION_AND_SYNCHRONIZATION.md) — antes en `Docs/specs/` | [`Docs/integration/SCOPE_INTEGRATION_GUIDE.md`](../../Docs/integration/SCOPE_INTEGRATION_GUIDE.md) | Guía de integración/sincronización superada; el procedimiento vigente vive en `integration/`. | 2026-12-01 |
| [`SYNTHCORE_TRIAD_INTEGRATION_GUIDE.md`](SYNTHCORE_TRIAD_INTEGRATION_GUIDE.md) — antes en `Docs/specs/` | [`Docs/dsp/SYNTHCORE_TRIAD_GUIDE.md`](../../Docs/dsp/SYNTHCORE_TRIAD_GUIDE.md) | SSOT anterior de la tríada `SynthCore`; el documento de `dsp/` es el vigente. | 2026-12-01 |
| [`PROMOTION_WORKFLOW_CHECKLIST.md`](PROMOTION_WORKFLOW_CHECKLIST.md) — antes en `Docs/decisions/` | [`Docs/architecture/DSP_MODULE_PROMOTION_WORKFLOW.md`](../../Docs/architecture/DSP_MODULE_PROMOTION_WORKFLOW.md) | Checklist de promoción superado y mal clasificado como acta; el procedimiento vigente es normativo y vive en `architecture/`. | 2026-12-01 |
| [`PERFORMANCE_DECK_GUIDE.md`](PERFORMANCE_DECK_GUIDE.md) — antes en `Docs/ui-ux/` | [`Docs/integration/INTEGRACION_PERFORMANCE_DECK.md`](../../Docs/integration/INTEGRACION_PERFORMANCE_DECK.md) | Guía anterior del componente `PerformanceDeck`; la guía vigente vive en `integration/`. | 2026-12-01 |
| [`efectos 1 a 1.txt`](prompts/efectos%201%20a%201.txt) — antes en `Docs/--PROMPTS--/` | [`Docs/integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](../../Docs/integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) | Prompts de generación de carátulas 1:1; el catálogo de 72 carátulas con su `.webp` y las reglas de empaquetado son la referencia vigente. | 2026-12-01 |
| [`efectos rack 19.txt`](prompts/efectos%20rack%2019.txt) — antes en `Docs/--PROMPTS--/` | [`Docs/integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](../../Docs/integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) | Prompts de carátulas 19'' 1U/2U/3U; absorbidos por el mismo catálogo. | 2026-12-01 |
| [`REVISION GENERAL.txt`](prompts/REVISION%20GENERAL.txt) — antes en `Docs/--PROMPTS--/` | [`Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md`](../../Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md) §11 y [`Docs/README.md`](../../Docs/README.md) §4 | Checklist de auditoría integral; sus reglas de oro ya son normas (límites, tokens, emojis, RT) y su eje de distribución es hoy §11. Su regla de enlaces `file:///` contradice `Docs/README.md` §4.5. | 2026-12-01 |
| [`REVISION PARA QUE FUNCIONE EL INTERFACE EN OTROS EQUIPOS.txt`](prompts/REVISION%20PARA%20QUE%20FUNCIONE%20EL%20INTERFACE%20EN%20OTROS%20EQUIPOS.txt) — antes en `Docs/--PROMPTS--/` | [`Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md`](../../Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md) §11 (`S11.1`..`S11.12`) | Transcrito como norma de distribución portable (WebView2 estático, `UserDataFolder`, `BinaryData`, equipo limpio); su ejecución por plugin queda en `ROADMAP.md` `T7.0..T7.5`. | 2026-12-01 |

---

## 3. Cómo citar un documento archivado

Se cita por su ruta en este archivo y se enlaza el sustituto vigente:

> «…según la guía anterior del `DriftEngine` (`_Deprecados/Docs/DRIFT_ENGINE_INTEGRATION_GUIDE.md`), hoy superada por [`DRIFT_ENGINE_GUIDE.md`](../../Docs/dsp/DRIFT_ENGINE_GUIDE.md)…»

Nunca se cita un documento archivado como si fuese normativo.
