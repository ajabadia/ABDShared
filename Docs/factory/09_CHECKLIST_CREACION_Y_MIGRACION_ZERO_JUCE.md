# Checklist Operativo — Creación (`synth:new`) y Migración Zero-JUCE

> **Tipo:** Runbook / Checklist Verificable · **Alcance:** Creación de nuevos sintes y migración de flota existente (`ADR-010` + `ADR-012`) · **Estado:** ✅ Vigente (`2026-12-23`)

Procedimiento paso a paso para operar `Synth Factory v3` sin desviaciones. El detalle normativo de cada capa vive en [Visión General Synth Factory v3](README.md) y en [SUITE_COMPLIANCE_CHECKLIST.md](../architecture/SUITE_COMPLIANCE_CHECKLIST.md).

---

## 1. Flujo A — Creación de un Sintetizador Nuevo (`abd-tools synth:new`)

1. **Pre-vuelo de identidad (`Contracts/suite_products.json`):**
   - Elegir `productId` en minúsculas (`abd<modelo>`), carpeta `ABD<Modelo>`, familia de tema (`Themes/`) y `engineTypeId`.
   - `synth:new` asigna automáticamente `vst3Tuid` (32 hex), `auSubtype` (4 chars) y `devPort` libres sin colisión.
2. **Generación automática del esqueleto *Thin-Shell* (C++20 + CLAP, `0 %` JUCE):**
   - Desde `ABDShared/`:
     `node Scripts/abd-tools.mjs synth:new --id abd<modelo> --repo ABD<Modelo> --title "<Título>" --family <tema>`
   - Para enlazar un motor ya promovido en `ABDShared`: añadir `--mode shared-engine --panel-export <FuncionPanel>`.
3. **Contrato SSOT y traductor aséptico (`CDD v2.0`):**
   - Completar `ABDShared/Contracts/<modelo>_parameter_spec.json` (`hostMin/Max/Default`, `semanticRole`, `SymBipolar` con `wireZeroCenter`).
   - Si aplica modulación no lineal o hardware externo: enlazar `modulationMatrixId` y bloque `realtimeSync` ([06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md](06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md)).
   - Regenerar y validar `ParameterRegistry.gen.h` + `registry.gen.js` con `node ../ABDShared/Scripts/abd-tools.mjs registry --check`.
4. **Ensamblaje *Voice Blueprint* LEGO C++20 (`Source/Engine/` o `ABDShared/Code/SynthEngines/`):**
   - Cablear piezas de `DspCore`, `SynthCore`, `DspEffects` y `LutDSP` (`abd::dsp::LegoConcepts` + `PolyVoiceAssembler`).
   - Reglas duras: `< 300` líneas por `.h`/`.cpp`, `0` heap, `0` `std::mutex` en `renderBlock()`/`handleRawMidi()`.
5. **Interfaz `UnitKit v3` + Especialidades (`custom/`):**
   - Declarar bloques/controles en `WebUI/src/` sobre `mountStandaloneSynthApp`, `SynthNavBar` canónica y tokens CSS (`0` `#hex`, `0` `rgb()`, `0` emojis, `< 200` líneas).
6. **Gate de certificación obligatorio antes de darlo por listo:**
   - `node Scripts/abd-tools.mjs synth:certify --repo abd<modelo> --with-cpp`
   - Compilar bundle y probar WASM/WebUI vía `abd-tools web:hub` (`http://127.0.0.1:5300/`).

---

## 2. Flujo B — Migración de Sinte Existente y Erradicación Zero-JUCE (5 Pasos)

1. **Snapshot ZIP preventivo obligatorio:**
   - `node Scripts/abd-tools.mjs synth:snapshot --repo <productId>` (guarda copia limpia en `_backups/` con `SHA-256` antes de tocar código).
2. **Colapso de guardas condicionales en cabeceras/fuentes activas:**
   - Hacer incondicional el camino C++20 puro (`*_PURE_CORE` / `*_NO_JUCE`), eliminando ramas `#ifndef` con `JuceHeader.h` o `juce::`.
3. **Unificación de builds CMake (Nativo `dry/` + `wasm/` + raíz):**
   - `CMakeLists.txt` raíz delega en `dry/CMakeLists.txt` (`ABDShared::PluginWrapper` -> `.clap`, `.vst3`, `.au`, `.dll`, `.exe`) y habilita `enable_testing()` para `DrySmoke` / tests headless.
   - `wasm/CMakeLists.txt` compila la misma lista `DspSources.cmake` en C++20 puro (`0` `JUCE_MODULES`, `0` `juce_shim`).
4. **Purga de wrappers muertos de JUCE:**
   - Confirmar que ningún build activo incluye `PluginProcessor*`, `PluginEditor*`, `APVTS`, `JuceHeader.h` ni tests ligados a JUCE, y eliminarlos del repositorio.
5. **Convergencia *Thin-Shell* y Certificación:**
   - Migrar adaptador a `AudioPatchMailbox` + `StandaloneSynthTelemetry` + `handleCanonicalSynthRpc`, retirar `Source/State/parameters_schema.json` local hacia `ABDShared/Contracts/` y mover `.abdbank` sueltos a `WORKING FOLDER` / `ABDFactoryBanks`.
   - Ejecutar `node Scripts/abd-tools.mjs synth:certify --repo <productId> --with-cpp` hasta obtener `ARCH-001 = 0`, `issues = 0` y `CTest = PASS`.

---

## 3. Matriz Rápida de Comandos y Frontera de Herramientas

| Objetivo | Comando desde `ABDShared/` | Criterio de aprobación |
|---|---|---|
| Generar sinte nuevo | `node Scripts/abd-tools.mjs synth:new --id <id> --repo <Repo>` | Directorio generado + `registry --check` OK |
| Validar generador en CI | `node Scripts/abd-tools.mjs synth:verify-new --with-cpp` | Vitest + CTest C++20 + `0` JUCE |
| Backup ZIP preventivo | `node Scripts/abd-tools.mjs synth:snapshot --repo <id>` | `.zip` + `SNAPSHOT_MANIFEST.json` en `_backups/` |
| Auditoría por reglas | `node Scripts/abd-tools.mjs suite:audit --scope repo:<id>` | `0` hallazgos `danger` / `high` (`ARCH-001 = 0`) |
| Certificación integral | `node Scripts/abd-tools.mjs synth:certify --repo <id> --with-cpp` | Manifiesto + Zero-JUCE + Seguridad + CTest |
| Semáforo de toda la flota | `node Scripts/abd-tools.mjs synth:doctor --all` | `20/20` instrumentos/hosts con `juce=0` |

- **Frontera `suite_tool`:** los `20/20` instrumentos y hosts más `ABDBankManager` y `ABDNeuModMakr` operan `100 %` libres de JUCE. `ABDAudioLab` mantiene `ABDSHARED_ENABLE_LEGACY_WEBVIEW2_BRIDGE=ON` aislado únicamente para su host metrológico ARA/LV2 mientras converge su vía `dry/`.
