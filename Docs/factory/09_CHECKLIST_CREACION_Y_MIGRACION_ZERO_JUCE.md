# Checklist Operativo — Creación (`synth:new`) y Migración Zero-JUCE

> **Tipo:** Runbook / Checklist Verificable · **Alcance:** Creación de nuevos sintes y migración de flota existente (`ADR-010` + `ADR-012`) · **Estado:** ✅ Vigente (`2026-12-25`)

Procedimiento paso a paso para operar `Synth Factory v3` sin desviaciones. El detalle normativo de cada capa vive en [Visión General Synth Factory v3](README.md) y en [SUITE_COMPLIANCE_CHECKLIST.md](../architecture/SUITE_COMPLIANCE_CHECKLIST.md).

---

## 1. Flujo A — Creación de un Sintetizador Nuevo (`abd-tools synth:new`)

1. **Pre-vuelo de identidad (`Contracts/suite_products.json`):**
   - Elegir `productId` en minúsculas (`abd<modelo>`), carpeta `ABD<Modelo>`, familia de tema (`Themes/`) y `engineTypeId`.
   - `synth:new` asigna automáticamente `vst3Tuid` (32 hex), `auSubtype` (4 chars) y `devPort` libres sin colisión.
2. **Generación automática del esqueleto *Thin-Shell* (C++20 + CLAP + WASM + CI + 4 docs raíz, `0 %` JUCE):**
   - Desde `ABDShared/`:
     `node Scripts/abd-tools.mjs synth:new --id abd<modelo> --repo ABD<Modelo> --title "<Título>" --family <tema>`
   - Genera automáticamente `synth.manifest.json`, `CMakeLists.txt`, `dry/CMakeLists.txt` (con `Tier1Gate`), `wasm/CMakeLists.txt` + `wasm/build_wasm.bat`, `.github/workflows/{ci,release}.yml`, `WebUI/`, tests `Vitest`/`CTest` y los 4 documentos raíz (`README.md`, `CHANGELOG.md`, `HANDOFF.md`, `ROADMAP.md`).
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
6. **Baseline `golden_audio.json`, WASM, Promoción y Gate Final:**
   - **Baseline de audio (`Tier1Gate`):** `dry/CMakeLists.txt` ya incluye `abd_add_synth_tier1_gate`. Tras compilar `build-dry`, ejecutar `<Synth>_Tier1Gate.exe --write-golden Tests/fixtures/golden_audio.json` y comprobar que `ctest` pasa `18/18` (`rtAllocs = 0`).
   - **WASM AudioWorklet:** `wasm/CMakeLists.txt` y `wasm/build_wasm.bat` ya vienen preconfigurados sobre `WasmWrapper.cmake`; compilar con `wasm/build_wasm.bat` y sellar con `node Scripts/abd-tools.mjs wasm:stamp --repo abd<modelo> --write`.
   - **Promoción opcional a `ABDMCX0X`:** si el sinte se creó en `--mode incubate` y debe aparecer también dentro de `ABDMCX0X`, promover `ISoundEngine` + `<engine>Blocks.js` a `ABDShared` siguiendo [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md).
   - **Gate de certificación obligatorio:** ejecutar `node Scripts/abd-tools.mjs synth:certify --repo abd<modelo> --with-cpp`, `binary:deps` y probar WebUI/WASM en `abd-tools web:hub` (`http://127.0.0.1:5300/`).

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
   - Migrar adaptador a `AudioPatchMailbox` + `StandaloneSynthTelemetry` + `handleCanonicalSynthRpc`, retirar cualquier esquema de parámetros JSON local heredado hacia `ABDShared/Contracts/` y mover `.abdbank` sueltos a `WORKING FOLDER` / `ABDFactoryBanks`.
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

- **Frontera `suite_tool`:** `20/20` instrumentos/hosts y `ABDBankManager` + `ABDNeuModMakr` + `ABDPluginManager` operan `100 %` libres de JUCE y en `/MT` (`binary:deps` + `Tier1Gate` `18/18` en toda la flota de sintes); `ABDAudioLab_DryApp.exe` también compila en `/MT` Zero-JUCE (`Web Hub` `0` errores).
