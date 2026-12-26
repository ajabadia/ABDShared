# Checklist Operativo — Creación (`synth:new`) y Migración Zero-JUCE

> **Tipo:** Runbook / Checklist Verificable · **Alcance:** Creación de nuevos sintes y migración de flota existente (`ADR-010` + `ADR-012`) · **Estado:** ✅ Vigente (`2026-12-26`)

Procedimiento paso a paso para operar `Synth Factory v3` sin desviaciones. El detalle normativo de cada capa vive en [Visión General Synth Factory v3](README.md) y en [SUITE_COMPLIANCE_CHECKLIST.md](../architecture/SUITE_COMPLIANCE_CHECKLIST.md).

---

## 1. Flujo A — Creación de un Sintetizador Nuevo (`abd-tools synth:new`)

0. **Pre-vuelo de Repositorio, Corpus y Assets (Paso 0):**
   - Si el directorio se crea nuevo, inicializar Git (`git init -b main`) con `.gitignore` completo (`node_modules/`, `WebUI/dist/`, `build*/`, `wasm/build_wasm/`, `reports/`, `__pycache__/`, `*.pyc`) y `.gitattributes` (`* text=auto eol=lf`, `*.bat text eol=crlf`, y `binary` para `.png`, `.webp`, `.ico`, `.icns`, `.abdbank`, `.syx`).
   - **Aislamiento de corpus pesados:** los WAV de captura hardware (p. ej. 96 kHz) y JSONs masivos de análisis viven fuera de Git en `<SuiteWorkspaceRoot>/_captures/<Modelo>/`; dentro del repo solo van informes resumidos (`DOCS/`), scripts `< 300` líneas y `Tests/fixtures/golden_audio.json` (`< 50 KB`).
   - **Iconos y frontera entre repositorios:** prohibido escribir o copiar `.webp` dentro de otros repos de sintes (como `ABDMS2000`). Generar la miniatura/imagen del modelo exclusivamente en `ABDShared/Assets/models/` mediante `abd-tools assets:model-webp`. Si existe arte oficial del instrumento, generar los iconos de aplicación en `<Repo>/Assets/icons/` con `node Scripts/abd-tools.mjs assets:app-icons --input <imagen_oficial.png> --name abd<modelo> --out-dir ../ABD<Modelo>/Assets/icons --trim` (`.ico`, `.icns`, `.rc` y `_{32,192,256,512}.png`). **Prohibido inventar o sintetizar iconos placeholder** si falta arte oficial: dejarlo ausente para que la auditoría visual detecte los faltantes.

1. **Identidad, Tema y Alta `N -> N+1` (`Contracts/suite_products.json`):**
   - Elegir `productId` en minúsculas (`abd<modelo>`), carpeta `ABD<Modelo>`, `engineTypeId` (`<modelo>_synth`) y `theme.defaultFamily` (prohibido usar `audiolab` en sintes musicales; reutilizar una familia hardware afín o dar de alta la familia `N+1` en `Components/Theme/themeCatalog.js` + `Assets/styles/themes/<familia>{,-light}.css`).
   - En todo `dedicated_synth` de hardware graduado, declarar `"graduatesFromBaseRompler": true` en `synth.manifest.json`.
   - **`--mode incubate` vs Promoción Dual-Host a `ABDMCX0X`:** todo sintetizador musical de la suite tiene como destino canónico la arquitectura Dual-Host (standalone + motor seleccionable en `ABDMCX0X` siguiendo [SYNTH_ENGINE_INTEGRATION_GUIDE.md](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md)). `--mode incubate` (`STANDALONE_SPEC_IDS` en `tests/engineTypeIdContract.test.js`) es únicamente un andamio temporal de incubación o para herramientas no multitímbricas; al promover el motor a `ABDShared` + `ABDMCX0X`, **debe** retirarse de `STANDALONE_SPEC_IDS`, completar `engineMetadata.js` (`CoverPopup`) y mantener `"graduatesFromBaseRompler": true` en `synth.manifest.json`.
   - **Tabla de Puntos de Registro `N -> N+1` al añadir producto en `suite_products.json`:**
     - `ABDShared/Contracts/parameterSpecCatalog.js` (aliases de `engineTypeId` y `productId`).
     - `<SuiteRoot>/rebuild-all-wasm.ps1` (añadir `ABD<Modelo>\wasm\build_wasm.bat` en `$BatTargets`).
     - `ABDShared/Code/MidiKeyboard/tests/host-strip-height.test.js` (añadir entry en `HOSTS`).
     - `ABDShared/Scripts/ci/ci_tools.test.mjs`, `tests/fase5FactoryAndAudit.test.js`, `tests/fase6WebAndInstaller.test.js`, `tests/webAdminConsole.test.js`.
     - Ejecutar `node Scripts/abd-tools.mjs web:sync` tras compilar para alinear `ABDSynthsWeb` y `ABDSynths-releases`.

2. **Generación del Esqueleto *Thin-Shell* (`synth:new`):**
   - Desde `ABDShared/`: `node Scripts/abd-tools.mjs synth:new --id abd<modelo> --repo ABD<Modelo> --title "<Título>" --family <tema>`.
   - Para enlazar un motor ya promovido en `ABDShared`, añadir `--mode shared-engine --panel-export <FuncionPanel>`.

3. **Contrato SSOT `CDD v2.0` y Capa Aséptica (`CddParamTranslator.h`):**
   - Completar `ABDShared/Contracts/<modelo>_parameter_spec.json` (`hostMin/Max/Default`, `semanticRole`, `SymBipolar` con `wireZeroCenter`, `performanceDeck`) y `<modelo>.json` (`"isSoftsynth": false` para emulación de hardware físico, `true` para software puro; `realtimeSync` según [06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md](06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md)).
   - **Fidelidad matemática exacta:** prohibido declarar `"curve": "Exp"` si el DSP usa tabla medida multi-nudo o rodilla; declarar `"curve": "Lut"` + `lutId` en `Contracts/lut_tables.json` (o `"PiecewiseLinear"` / `"Pow"` exacto).
   - Regenerar y validar `ParameterRegistry.gen.h` + `registry.gen.js` con `abd-tools registry --check`. Usar `CddParamTranslator.h` (`kParamLaws`) y mantener el `struct Patch` del DSP en unidades físicas puras (`0` `switch (idx)` manuales ni valores `0..1`/`0..127` internos).

4. **Ensamblaje *Voice Blueprint* C++20 y Adaptador Lock-Free:**
   - Cablear `DspCore`, `SynthCore`, `DspEffects` y `LutDSP` sobre `abd::dsp::PhaseReal`, `DspMath.h`, FTZ/DAZ al entrar a `renderBlock()`, `LinearSmoother` anti-zipper en corte/volumen/pan y colas Delay/Reverb drenando entrada `0.0f` en `processBlockBypassed()` (prohibido `clearOnBypass()`).
   - **0 parámetros muertos:** todo parámetro declarado en el contrato debe probar en `Tests/` que altera el audio renderizado (`min` vs `max` produce delta medible).
   - **Sincronización RT:** usar `PluginEngineBase` + `AudioPatchMailbox<SnapshotT>` (control escribe bajo `controlMutex_` y publica snapshot; audio consume con `tryConsumeForAudio()` y devuelve CC/PC vía cola SPSC `audioToControl`), prohibido `std::array<std::atomic<float>, N>` escrito desde `renderBlock()`. Límites: `< 300` líneas por `.h`/`.cpp` y `0` `std::vector` en hot paths.

5. **Bancos Disk-First Reales y Formatos Propios Isomórficos (Nativo + WASM):**
   - Elegir `"presets"` (`supportsBankArchives = false`) si el VA solo usa presets internos, o `"abdbank"`/`"sysex"` si carga bancos reales en `mountBankFromFile()`, `IPluginEngine::mountBankMemory()` (WASM) y `UnifiedBankModal` (`getBankPresets(bank)` lee realmente el banco seleccionado; prohibidos stubs no-op o `.abdbank` con WAVs mudos falsos). En `FactoryBankSeed`, embeber datos reales (`embeddedData`/`embeddedSize`) o hidratar `ABDFactoryBanks`.
   - Todo importador/exportador de archivo invocado desde UI (`.PRM`, `.syx`, etc.) debe implementar su codec en JS (`-> bridge.setStateJson(...)`), porque `WasmPluginBridge.cpp` no expone `handleCustomBridgeCall`.

6. **Interfaz `UnitKit v3`, `i18n` de 2 Capas y Límites:**
   - Montar `mountStandaloneSynthApp` con sub-paths directos, `i18n` de 2 capas (`@abdsynths/shared/i18n`: `SHARED_ES`/`SHARED_EN` + `deepMergeLocales`), tokens CSS (`0` `#hex`/`rgb()`, `0` emojis, `< 200` L en Web/MJS y `< 300` L en `Scripts/**/*.py`).
   - Cablear en `extraActions` cualquier acción fuera de las integradas por defecto (`importSyx`, `exportSyx`, `openWorkspaceBackup`, `factoryReset`, `openChordMemory`, `perfDeck`, `openScope`, `openRecordWav`).

7. **Baseline `golden_audio.json`, WASM y Certificación Final:**
   - Ejecutar `<Synth>_Tier1Gate.exe --write-golden Tests/fixtures/golden_audio.json` y verificar `ctest` (`rtAllocs = 0`).
   - Compilar `wasm/build_wasm.bat`, sellar con `wasm:stamp --repo abd<modelo> --write`, validar `synth:certify --repo abd<modelo> --with-cpp`, `binary:deps` y probar **tanto Nativo como navegador WASM** en `abd-tools web:hub` (incluyendo presets, `Import/Export` y `UnifiedBankModal`).

8. **Ecosistema de Publicación (GitHub, GitHub Actions, `ABDPluginManager`, `AutoUpdater` y `ABDSynthsWeb`):**
   - **Workflows CI/Release:** ejecutar `node Scripts/abd-tools.mjs ci:sync-workflows --repo ABD<Modelo>` y verificar con `--check` que `.github/workflows/{ci,release}.yml` apuntan a `ajabadia/ABDShared/.github/workflows/reusable-synth-{ci,release}.yml@main`.
   - **Semillas Factory (`ABDFactoryBanks`):** si el sinte aporta banco propio, registrar su semilla y `sha256` en `<SuiteRoot>/ABDFactoryBanks/factory_banks_catalog.json` (`light/<Repo>/` si `< 2 MB`, o tier `heavy`) y verificar con `node Scripts/abd-tools.mjs banks:hydrate --product abd<modelo> --check`.
   - **Portal Web y Manifiestos de Actualización (`web:sync`):** ejecutar `node Scripts/abd-tools.mjs web:sync` para generar `ABDSynths-releases/manifests/abd<modelo>.json`, `manifests/catalog.json`, `icons/abd<modelo>_512.png`, la ficha `ABDSynths-releases/abd<modelo>/index.html` y `ABDSynthsWeb/.../generated_suite.ts`. *(Sin este paso y su subida a `ABDSynths-releases`, el `AboutDialog` cableado automáticamente por `mountStandaloneSynthApp` recibirá `HTTP 404`.)*
   - **Empaquetado para `ABDPluginManager` (`synth:package`):** tras compilar `Release`, ejecutar `node Scripts/abd-tools.mjs synth:package --product abd<modelo> --version 0.1.0 --channel prod` para generar `<productId>-<version>-<os>.zip` (`CLAP/`, `VST3/`, `AU/`, `VST2/`, `Standalone/` + `package_manifest.json` con `sha256`).
   - **Alta en GitHub y Orden Obligatorio de `push` Multi-Repo (solo bajo autorización explícita):** conectar remoto `https://github.com/ajabadia/ABD<Modelo>.git` en rama `main` (un PAT HTTPS necesita scopes `repo` + `workflow` al empujar `.github/workflows/*.yml`). Respetar el orden estricto de subida: **`1º ABDShared`** (y `ABDBankManager` si cambió) -> **`2º ABDFactoryBanks`** -> **`3º ABD<Modelo>`** -> **`4º ABDSynths-releases` y `ABDSynthsWeb`** (si se sube antes `ABD<Modelo>`, GitHub Actions fallará porque `reusable-synth-ci.yml@main` clona `ajabadia/ABDShared@main`). Para lanzar una release multi-OS automática (`Windows`, `macOS Universal`, `Linux`), etiquetar `git tag -a vX.Y.Z -m "..."` o ejecutar `workflow_dispatch` con `ABDSYNTHS_RELEASE_TOKEN`.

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
| Generar icono aplicación | `node Scripts/abd-tools.mjs assets:app-icons --input <png> --name <id> --out-dir <dir> --trim` | `.ico`, `.icns`, `.rc` y PNGs hasta `512x512` |
| Sincronizar workflows CI | `node Scripts/abd-tools.mjs ci:sync-workflows --repo <Repo> --check` | `ci.yml` y `release.yml` alineados |
| Sincronizar web y releases | `node Scripts/abd-tools.mjs web:sync --check` | `ABDSynths-releases` + `ABDSynthsWeb` al día |
| Empaquetar para ABDPluginManager | `node Scripts/abd-tools.mjs synth:package --product <id> --version <X.Y.Z>` | ZIP multi-formato + `SHA-256` en staging |
| Semáforo de toda la flota | `node Scripts/abd-tools.mjs synth:doctor --all` | `20/20` instrumentos/hosts con `juce=0` |

- **Frontera `suite_tool`:** `20/20` instrumentos/hosts y `ABDBankManager` + `ABDNeuModMakr` + `ABDPluginManager` operan `100 %` libres de JUCE y en `/MT` (`binary:deps` + `Tier1Gate` `18/18` en toda la flota de sintes); `ABDAudioLab_DryApp.exe` también compila en `/MT` Zero-JUCE (`Web Hub` `0` errores).
