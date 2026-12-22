# Seguimiento de trabajo — planes, hojas de ruta y matrices de estado

> **Tipo:** Índice · **Alcance:** Documentos de seguimiento que describen en qué punto está un trabajo, no cómo debe hacerse · **Estado:** ✅ Vigente (`2026-12-21`)
> **Regla:** aquí no vive ninguna norma. Si un documento de esta carpeta y uno de `architecture/`, `integration/`, `specs/` o `ui-ux/` se contradicen, manda el normativo y el de aquí está desactualizado.

---

## 1. Para qué existe esta carpeta

Los documentos de trabajo tienen una vida distinta a la de los estándares: se cierran, se repriorizan y envejecen. Mezclarlos con las reglas hacía que una guía normativa pareciera provisional y que un plan cerrado pareciera una obligación vigente.

Aquí van:

* Hojas de ruta de migraciones y refactorizaciones.
* Matrices de adopción por sintetizador.
* Listas de fases con su estado (completada / abierta / descartada).

**No van aquí:** decisiones cerradas (van a `decisions/` como ADR), reglas de ingeniería (`architecture/`), procedimientos de integración (`integration/`), protocolos (`specs/`), sistema de diseño (`ui-ux/`) ni documentación de un solo producto (`projects/`).

---

## 2. Documentos

| Documento | Qué sigue | Estado (`2026-12-21`) | Referencia canónica |
|---|---|---|---|
| [ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md](ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) | Modernización integral de la suite ABDSynths (Fases 0–3: componentes transversales, migración `PluginWrapper`/`CHOC`, cierre CI y empaquetado) | 📋 Activo | [`SUITE_COMPLIANCE_CHECKLIST.md`](../architecture/SUITE_COMPLIANCE_CHECKLIST.md) y [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) |
| [ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md](ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE.md) | Auditoría de adopción por repositorio de `SynthNavBar`, utilidades y contratos WebUI | 📋 Activo | [`SYNTH_NAVBAR.md`](../ui-ux/SYNTH_NAVBAR.md) |
| [PLAN_BANK_MANAGER_UNIFICADO.md](PLAN_BANK_MANAGER_UNIFICADO.md) | Plan de ejecución y migración por fases del Bank Manager Unificado Zero-Iframe | 📋 Activo | [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md) y [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md) |
| [PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md](PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md) | Motores de `DspEffects` sin módulo en `ABDModular` (52 headers) y revisión pendiente de módulos CV | 📋 Abierto | [`EFECTOS_CATALOGO_EMULACION.md`](../dsp/EFECTOS_CATALOGO_EMULACION.md) |

Para hojas de ruta y checklists cerrados y archivados, consultar [`../../_Deprecados/Docs/README.md`](../../_Deprecados/Docs/README.md).

---

## 3. Cómo se mantiene un documento de esta carpeta

1. **Cabecera obligatoria** con `Tipo`, `Alcance`, `Estado` y fecha de la última comprobación.
2. **Estado explícito por fase**, no en prosa: `✅ completada`, `🟡 en curso`, `📋 pendiente`, `❌ descartada`.
3. **Sin duplicar referencia.** Si un catálogo, tabla de parámetros o contrato se consulta al trabajar, se transcribe a la carpeta normativa y aquí queda solo el enlace.
4. **Al cerrarse**, el documento se archiva en `_Deprecados/Docs/` con su fila en el inventario del archivo; las reglas que haya dejado se mueven antes.
