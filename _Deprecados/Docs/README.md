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

| [`UNIFIED_ENGINE_REGISTRATION_CONTRACT.md`](UNIFIED_ENGINE_REGISTRATION_CONTRACT.md) — antes en `Docs/` | [`Docs/architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../../Docs/architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) | Puntero SSOT redundante; reglas consolidadas en `SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md` §3.1 y `SYNTH_ENGINE_INTEGRATION_GUIDE.md`. | 2026-12-21 |
| [`LECCIONES_APRENDIDAS_DSP_THREAD_SAFETY.md`](LECCIONES_APRENDIDAS_DSP_THREAD_SAFETY.md) — antes en `Docs/architecture/` | [`Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md`](../../Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md) | Registro histórico / post-mortem JUCE con anexos sin contraste; toda regla vigente vive ya en `CALIDAD_Y_ESTANDARES_VST3.md` y `PLUGINVAL_Y_CONVENCIONES_CI.md`. | 2026-12-21 |
| [`MODULE_CONSUMERS_MAP.md`](MODULE_CONSUMERS_MAP.md) — antes en `Docs/architecture/` | [`Docs/architecture/MODULE_CATALOG.md`](../../Docs/architecture/MODULE_CATALOG.md) | Observación histórica pre-fusión (`ABDSharedCode`) con duplicaciones; inventario vigente en `MODULE_CATALOG.md` y adopción en `status/`. | 2026-12-21 |
| [`ARPEGGIATOR_INTEGRATION_GUIDE.md`](ARPEGGIATOR_INTEGRATION_GUIDE.md) — antes en `Docs/dsp/` | [`Docs/dsp/ARPEGGIATORS_GUIDE.md`](../../Docs/dsp/ARPEGGIATORS_GUIDE.md) | Guía redundante de `Arpeggiator`; tabla de 11 modos y estructuras fusionadas en `ARPEGGIATORS_GUIDE.md`. | 2026-12-21 |
| [`SYNTHCORE_TRIAD_GUIDE.md`](SYNTHCORE_TRIAD_GUIDE.md) — antes en `Docs/dsp/` | [`Docs/dsp/CONTROL_SEQUENCER_INTEGRATION_GUIDE.md`](../../Docs/dsp/CONTROL_SEQUENCER_INTEGRATION_GUIDE.md) | Guía temprana de shims JUCE para la tríada `SynthCore`; superada por `ARPEGGIATORS_GUIDE.md`, `CONTROL_SEQUENCER_INTEGRATION_GUIDE.md` y `MOD_MATRIX_GUIDE.md`. | 2026-12-21 |
| [`WEBUI_COMPONENT_WRAPPERS.md`](WEBUI_COMPONENT_WRAPPERS.md) — antes en `Docs/integration/` | [`Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../../Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) | Wrappers locales `ABD*.js` de `ABDMS2000` retirados el 2026-11-30; sustituidos por `UnitKit v2`. | 2026-12-21 |
| [`auditoria-push-directo-2026-10-06.md`](auditoria-push-directo-2026-10-06.md) — antes en `Docs/decisions/` | [`Docs/architecture/PLUGINVAL_Y_CONVENCIONES_CI.md`](../../Docs/architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) | Auditoría puntual de commits en el repo retirado `ABDSharedCode`; las reglas de PR/CI viven en `PLUGINVAL_Y_CONVENCIONES_CI.md` §3. | 2026-12-21 |
| [`cmake-bankmanager-block.md`](cmake-bankmanager-block.md) — antes en `Docs/decisions/` | [`Docs/decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md`](../../Docs/decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) | Snippet crudo de CMake JUCE para el antiguo `BankManager`; superado por `ADR-010` y `ADR-011`. | 2026-12-21 |
| [`fuentes-sin-consumidor.md`](fuentes-sin-consumidor.md) — antes en `Docs/decisions/` | [`Docs/architecture/MODULE_CATALOG.md`](../../Docs/architecture/MODULE_CATALOG.md) | Escaneo pre-fusión (`ABDSharedCode`) de cabeceras sin consumidor; inventario vigente en `MODULE_CATALOG.md`. | 2026-12-21 |
| [`homonimias-cabeceras.md`](homonimias-cabeceras.md) — antes en `Docs/decisions/` | [`Docs/architecture/MODULE_CATALOG.md`](../../Docs/architecture/MODULE_CATALOG.md) | Escaneo pre-fusión de homonimias JUCE; superado por `ADR-010` (`PluginWrapper`) y `MODULE_CATALOG.md`. | 2026-12-21 |
| [`PLAN_ESTANDARIZACION.md`](PLAN_ESTANDARIZACION.md) — antes en `Docs/projects/ABDCZ101/` | [`Docs/status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](../../Docs/status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) | Plan obsoleto basado en JUCE/`APVTS`/`WebView2Bridge`; `ABDCZ101` completó su migración `PluginWrapper` (`dry/`) el 2026-12-13. | 2026-12-21 |
| [`HOJA_RUTA_CONSOLIDACION_SCOPE.md`](HOJA_RUTA_CONSOLIDACION_SCOPE.md) — antes en `Docs/status/` | [`Docs/integration/SCOPE_INTEGRATION_GUIDE.md`](../../Docs/integration/SCOPE_INTEGRATION_GUIDE.md) | Hoja de ruta 100 % cerrada (`2026-11-10`); la guía vigente vive en `SCOPE_INTEGRATION_GUIDE.md`. | 2026-12-21 |
| [`HOJA_RUTA_MIGRACION_EFECTOS_FX.md`](HOJA_RUTA_MIGRACION_EFECTOS_FX.md) — antes en `Docs/status/` | [`Docs/dsp/EFECTOS_CATALOGO_EMULACION.md`](../../Docs/dsp/EFECTOS_CATALOGO_EMULACION.md) | Hoja de ruta 100 % cerrada (`2026-12-01`); el catálogo medido vive en `EFECTOS_CATALOGO_EMULACION.md`. | 2026-12-21 |
| [`MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](MASTER_EXECUTION_PLAYBOOK_UNITKIT.md) — antes en `Docs/status/` | [`Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../../Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) | Playbook `T0.1..T3.6` 100 % cerrado (`2026-12-01`); las reglas viven en `ADR-008` y `UNIT_UI_KIT_AND_SHELL_GUIDE.md`. | 2026-12-21 |
| [`ROADMAP_COMPONENTES_TRANSVERSALES.md`](ROADMAP_COMPONENTES_TRANSVERSALES.md) — antes en `Docs/status/` | [`Docs/status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](../../Docs/status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) | Foto desfasada (`2026-11-28`); diseño de `MidiMonitor` y tareas vivas trasladadas a `ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`. | 2026-12-21 |
| [`CHECKLIST_MAESTRO_ESTANDARES_SUITE.md`](CHECKLIST_MAESTRO_ESTANDARES_SUITE.md) — antes en `Docs/status/` | [`Docs/architecture/SUITE_COMPLIANCE_CHECKLIST.md`](../../Docs/architecture/SUITE_COMPLIANCE_CHECKLIST.md) | Auditoría cerrada Fases 1–4 (`2026-12-09`, 117 KB); checklist normativo destilado en `SUITE_COMPLIANCE_CHECKLIST.md` y deuda abierta en `ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`. | 2026-12-21 |
| [`ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md`](ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md) — antes en `Docs/status/` | [`Docs/ui-ux/SYNTH_NAVBAR.md`](../../Docs/ui-ux/SYNTH_NAVBAR.md) y [`Docs/factory/05_INTERFACES_VISUALES_UNITKIT_V3.md`](../../Docs/factory/05_INTERFACES_VISUALES_UNITKIT_V3.md) | Auditoría histórica puntual de 14 repositorios (`2026-12-19`) previa a la flota Roland y al cierre Zero-JUCE 20/20. | 2026-12-25 |
| [`PLAN_BANK_MANAGER_UNIFICADO.md`](PLAN_BANK_MANAGER_UNIFICADO.md) — antes en `Docs/status/` | [`Docs/architecture/WORKSPACE_DISK_FIRST_STANDARD.md`](../../Docs/architecture/WORKSPACE_DISK_FIRST_STANDARD.md) y [`Docs/integration/BANK_MANAGER_INTEGRATION.md`](../../Docs/integration/BANK_MANAGER_INTEGRATION.md) | Plan de migración `B0–B6` 100 % completado (Zero-Iframe, FSK `ABDJUNiO601`, `ABDBankManager` `/MT`). | 2026-12-25 |
| [`HEADLESS_CORE_ARCHITECTURE_MCS48.md`](HEADLESS_CORE_ARCHITECTURE_MCS48.md) — antes en `Docs/projects/ABDMCS48SE/` | [`Docs/projects/ABDMCS48SE/MCS48_ENGINE_ARCHITECTURE.md`](../../Docs/projects/ABDMCS48SE/MCS48_ENGINE_ARCHITECTURE.md) | Documento de diseño inicial con referencias JUCE superado por `ABDShared::Mcs48Synth` y `SynthFactory.cmake`. | 2026-12-25 |

---

## 3. Cómo citar un documento archivado

Se cita por su ruta en este archivo y se enlaza el sustituto vigente:

> «…según la guía anterior del `DriftEngine` (`_Deprecados/Docs/DRIFT_ENGINE_INTEGRATION_GUIDE.md`), hoy superada por [`DRIFT_ENGINE_GUIDE.md`](../../Docs/dsp/DRIFT_ENGINE_GUIDE.md)…»

Nunca se cita un documento archivado como si fuese normativo.
