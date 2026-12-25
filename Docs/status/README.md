# Seguimiento de trabajo — estado de la suite y listas abiertas

> **Tipo:** Índice · **Alcance:** Documentos de seguimiento que describen en qué punto está la flota y qué revisiones siguen abiertas · **Estado:** ✅ Vigente (`2026-12-25`)
> **Regla:** aquí no vive ninguna norma. Si un documento de esta carpeta y uno de `architecture/`, `integration/`, `specs/` o `ui-ux/` se contradicen, manda el normativo y el de aquí está desactualizado.

---

## 1. Para qué existe esta carpeta

Los documentos de trabajo tienen una vida distinta a la de los estándares: se cierran, se repriorizan y envejecen. Los planes ya 100 % completados se archivan en [`../../_Deprecados/Docs/README.md`](../../_Deprecados/Docs/README.md).

Aquí permanecen únicamente los rastreadores vivos de estado de flota y listas abiertas:

---

## 2. Documentos Activos

| Documento | Qué sigue | Estado (`2026-12-25`) | Referencia canónica |
|---|---|---|---|
| [ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md](ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) | Estado maestro certificado de la flota (`20/20` Zero-JUCE, `18/18` `Tier1Gate`) y backlog vivo | ✅ Hitos F0–F6 / T1–T6 cerrados; backlog multi-OS abierto | [`SUITE_COMPLIANCE_CHECKLIST.md`](../architecture/SUITE_COMPLIANCE_CHECKLIST.md) y [`01_ROADMAP_SYNTH_FACTORY.md`](../factory/01_ROADMAP_SYNTH_FACTORY.md) |
| [PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md](PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md) | Motores de `DspEffects` sin módulo en `ABDModular` y revisión pendiente de módulos CV (`§8 fx_rack_io` ya implementado) | 📋 Abierto | [`EFECTOS_CATALOGO_EMULACION.md`](../dsp/EFECTOS_CATALOGO_EMULACION.md) |

---

## 3. Cómo se mantiene un documento de esta carpeta

1. **Cabecera obligatoria** con `Tipo`, `Alcance`, `Estado` y fecha de la última comprobación.
2. **Estado explícito por fase:** `✅ completada`, `🟡 en curso`, `📋 pendiente`, `❌ descartada`.
3. **Sin duplicar referencia:** las normas y catálogos viven en `architecture/`, `factory/`, `integration/`, `dsp/` y `ui-ux/`.
4. **Al cerrarse un plan**, se archiva en `_Deprecados/Docs/` con su fila en el inventario del archivo.
