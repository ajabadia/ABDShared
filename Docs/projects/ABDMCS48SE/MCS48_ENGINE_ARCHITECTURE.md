# ABDMCS48SE — Arquitectura del Motor `ABDShared::Mcs48Synth`

> **Tipo:** Proyecto · **Alcance:** `ABDMCS48SE` y motor `ABDShared/Code/SynthEngines/Mcs48/` · **Estado:** ✅ Vigente (`2026-12-25`)

---

## 1. Propósito

`ABDMCS48SE` emula la familia de microcontroladores Intel MCS-48 (8048/8049) aplicada a síntesis sonora chiptune/arcade y periféricos de sonido clásicos, ejecutándose sobre arquitectura **100 % C++20 Zero-JUCE** en formato Dual-Host (`ABDMCX0X` + plugin standalone).

---

## 2. Arquitectura Actual (Nivel Oro `SynthFactory.cmake`)

1. **Motor C++20 Compartido (`ABDShared::Mcs48Synth`):**
   - Vive en `ABDShared/Code/SynthEngines/Mcs48/` (`Mcs48SynthEngine`, `Mcs48CpuState`, perfiles hardware).
   - Implementa `ISoundEngine` con 0 asignaciones dinámicas en `renderBlock()`, sin excepciones ni RTTI (`ABD_EMBEDDED_STATIC` compatible).
2. **Contrato Declarativo y Codegen (`CDD v2.0`):**
   - Contrato único en `ABDShared/Contracts/abdmcs48_parameter_spec.json` (`12` parámetros, `6` macros de `PerformanceDeck`).
   - Registro generado determinísticamente (`ParameterRegistry.gen.h` + `registry.gen.js`) con IDs CLAP FNV-1a estables y `State Envelope v2`.
3. **Thin-Shell `SynthFactory.cmake` (`ABDMCS48SE`):**
   - `CMakeLists.txt` consume `abd_declare_synth_plugin(...)` generando `CLAP`, `VST3` y `Standalone` (`/MT`) sobre `PluginEngineBase` + `AudioPatchMailbox`, además del target obligatorio `Tier1Gate`.
   - Compilación WebAssembly unificada vía `WasmWrapper.cmake` (`WasmPluginBridge.cpp`) para AudioWorklet determinista.
4. **Interfaz Dual-Host (`UnitKit`):**
   - Panel canónico `Mcs48EnginePanel` (`ABDShared/Components/SynthEngines/Mcs48/`), compartido entre `ABDMCX0X` y el standalone `ABDMCS48SE`.

---

## Documentos Relacionados

- [Índice de Proyectos](../README.md)
- [Arquitectura Dual-Host y Synth Suite Kit](../../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md)
- [Guía de Integración de Motores `ISoundEngine`](../../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md)
- [Catálogo Lego DSP y Runtime](../../factory/03_CATALOGO_LEGO_DSP_Y_RUNTIME.md)
