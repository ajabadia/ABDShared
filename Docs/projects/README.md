# Documentación de producto

> **Tipo:** Índice · **Alcance:** Documentos que describen un sintetizador o aplicación concreta de la suite, no una regla compartida · **Estado:** ✅ Vigente (`2026-12-21`)
> **Regla:** si un documento de esta carpeta contradice un estándar de `architecture/`, `integration/`, `specs/` o `ui-ux/`, el estándar manda y el documento de producto está desactualizado.

---

## 1. Por qué está separado

`ABDShared` es la infraestructura común; sus estándares deben poder leerse sin saber qué está pasando en `ABDCZ101` o `ABDJUNiO601`. Los documentos de producto (arquitectura de un core, investigación de un circuito, referencia de calibración de un instrumento, plan de estandarización) tienen otro ritmo de cambio y otro dueño, y mezclados hacían que un estándar pareciera provisional.

Un documento de producto **sí** puede citar estándares; lo que no debe es *ser* el estándar.

---

## 2. Productos

| Producto | Documento | Qué es | Estado |
|---|---|---|---|
| `ABDAudioLab` | [HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md](ABDAudioLab/HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md) | Protocolos de captura hardware y señales de excitación para caracterización y modelado | Referencia de producto |
| `ABDCZ101` | [CZ101_PD_SYSEX_REFERENCE.md](ABDCZ101/CZ101_PD_SYSEX_REFERENCE.md) | Referencia hardware Casio CZ-101 (PD DCO/DCW/DCA, 8-stage EG, SysEx nibble) | Referencia de producto |
| `ABDJUNiO601` | [ANALOG_MODELING_RESEARCH_KR106.md](ABDJUNiO601/ANALOG_MODELING_RESEARCH_KR106.md) | Investigación de modelado del Juno-106 y comparación con el Ultramaster KR-106: DCO, VCF OTA, ADSR, coro BBD | Referencia de diseño |
| `ABDJUNiO601` | [HARDWARE_CALIBRATION_REFERENCE.md](ABDJUNiO601/HARDWARE_CALIBRATION_REFERENCE.md) | Referencia de los parámetros de **General Settings → Calibration** y de las tablas CSV exportables | Referencia de producto |
| `ABDMCS48SE` | [MCS48_ENGINE_ARCHITECTURE.md](ABDMCS48SE/MCS48_ENGINE_ARCHITECTURE.md) | Arquitectura vigente Zero-JUCE de `ABDShared::Mcs48Synth` y Thin-Shell `SynthFactory.cmake` (`Tier1Gate`, Dual-Host `UnitKit`) | Vigente (`2026-12-25`) |
| `ABDMS2000` | [MS2000_NATIVE_SYSEX_V2.md](ABDMS2000/MS2000_NATIVE_SYSEX_V2.md) | Referencia de protocolo SysEx nativo v2 del Korg MS2000 / microKORG | Referencia de producto |
| `ABDNeural` (NEURONiK) | [MZ950_REAPROVECHAMIENTO.md](ABDNeural/MZ950_REAPROVECHAMIENTO.md) | Investigación de lo que el emulador Akai S950 (`Mz950`, AGPLv3) ya resuelve y cómo lo reutilizan el motor y la WebUI de NEURONiK | Investigación de referencia |

---

## 3. Qué va aquí y qué no

**Aquí:** arquitectura de un producto, investigación previa a un motor, referencias de parámetros o calibración de un instrumento, planes de trabajo de un producto.

**No aquí:** reglas que aplican a toda la suite (`architecture/`), cómo se integra un módulo (`integration/`), protocolos de datos (`specs/`), sistema de diseño (`ui-ux/`), decisiones fechadas (`decisions/`) ni seguimiento de trabajo transversal (`status/`).

Cuando un documento de producto deje de describir el presente (porque el producto cambió), se anota el motivo y se traslada a `_Deprecados/Docs/`; si parte de su contenido sigue vivo, se transcribe antes al documento canónico que corresponda.
