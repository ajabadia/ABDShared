# Hoja de Ruta Maestra — Construcción de `Synth Factory v3` (`F0–F5`)

> **Tipo:** Hoja de ruta maestra · **Alcance:** Reestructuración DRY de `ABDShared`, gestión de bancos y fábrica declarativa de sintetizadores · **Estado:** 📋 Activo (`2026-12-22`)

Plan ejecutable de extremo a extremo para transformar la suite hacia el estándar definido en [ADR-012](../decisions/ADR-012-2026-arquitectura-declarativa-synth-factory-y-bancos.md) y [Visión General Synth Factory v3](README.md).

---

## Fase F0 — Orden Interno de `ABDShared` y Catálogo Anti-Colisiones

- [x] **F0.1 Limpieza estructural interna de `ABDShared` (`2026-12-22`):**
  - Unificados `ABDShared/Styles/` y `ABDShared/Assets/styles/` en `Assets/styles/` (`rack-kit` movido y `unit-kit-tooltip.css` fusionado) manteniendo alias en `package.json`.
  - Aplanado `Assets/assets/` -> `Assets/`, archivado `Assets.zip` y carpetas heredadas `ABDSharedCode/`/`ABDSharedAssets/` en `_Deprecados/`.
- [x] **F0.2 Registro maestro `Contracts/suite_products.json` (`2026-12-22`):**
  - Declarados los 23 productos (`dedicated_synth`, `workstation_host`, `modular_lab`, `suite_tool`) con `productId`, `engineTypeId`, `bundleId`, `vst3Tuid` (32 hex), `auSubtype`, `shortBadge` y `devPort`.
  - Corregidas colisiones reales (`ABDEMLTR-I` TUID 32-hex y puerto `5368`; `ABDMCX0X` TUID explícito y ruta relativa a `ABDMCS48SE`; `ABDJUNiO601` ruta relativa JUCE) y activado `Contracts/suiteProducts.test.js`.
- **DoD F0:** `npm test` en `ABDShared` en verde con validación anti-colisiones `0` errores y árbol de `ABDShared` sin carpetas duplicadas.

---

## Fase F1 — Higiene de Bancos, Bandeja `_pending/` y `ABDFactoryBanks`

- [x] **F1.1 Purga de `.abdbank` cruzados en repositorios de código (`2026-12-22`):**
  - Retirado `Roland_D50.abdbank` (`1,41 MB`) y su bloque `*_ROM_BANK_SIDECAR` en `dry/CMakeLists.txt` de los 10 repositorios ajenos al D-50 (`ABDAxionikVS`, `ABDCZ101`, `ABDEep`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDMikroVius`, `ABDModular`, `ABDMS2000`, `ABDNeural`, `ABDPro008`), además de eliminar la copia duplicada en `ABDRD110/Banks/`.
- [x] **F1.2 Bandeja oficial `_pending/` en `WORKING FOLDER` (`2026-12-22`):**
  - Actualizados `BanksWorkspaceSeeder.cpp`, `BanksWorkspaceServiceFs.cpp`, `webFsAccessDriver.js`, `indexedDbDriver.js` y `ABDBankManager` (`pendingCuration.js` + `workspaceScanner.js`) para aislar `_pending/` de los motores en vivo (`includePending: false`) y habilitar su curación/promoción atómica (`promotePendingBank`).
- [x] **F1.3 Repositorio `ABDFactoryBanks` + Catálogo de Semillas Pesadas (`2026-12-22`):**
  - Creado `ABDFactoryBanks` (`light/` para `< 2 MB` + `factory_banks_catalog.json` con `SHA-256` de semillas ligeras y pesadas `>= 2 MB`).
  - Implementados `abd-tools banks:hydrate` (`hydrate_factory_banks.mjs`) y `abd-tools banks:micro-fixture` (`generate_micro_fixture.mjs`, `< 50 KB` clean-room para CI offline).
- [x] **F1.4 Graduación de bancos desde `ABDMCX0X` a `WORKING FOLDER/<Marca>/` y exclusión de `structured_rompler` (`2026-12-22`):**
  - Migrados los `490` archivos de `ABDMCX0X/WebUI/public/banks/PENDING/` hacia `WORKING FOLDER/_pending/` y documentada la jerarquía `<MarcaOriginal>/<ModeloOriginal>/Banks/Factory|User/<Nombre grupo>/` multi-formato (incluyendo directorios de presets/instrumentos sueltos) en [04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md](04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md).
  - Aplicada en `ABDMCX0X` (`McxBankGraduationPolicy.ts`, `vite.config.ts`, `McxSoundBankManager.ts`, `McxPartBankAdapter.ts`, `McxPartBankWaveOps.ts`, `McxLibraryBankScanner.cpp` e `index.json`) la exclusión automática de todos los bancos graduados fuera del `structured_rompler` base.
- **DoD F1:** `0` `.abdbank` cruzados en repositorios de código de sintes; `ABDBankManager` cura y promueve desde `_pending/`; `abd-tools banks:hydrate` verificado; `0` bancos graduados visibles en el rompler base de `ABDMCX0X`.

---

## Fase F2 — Contrato Único SSOT (`CDD v2.0` + `synth.manifest.json`)

- [x] **F2.1 Unificación de `parameters_schema.json` en `Contracts/` (`2026-12-22`):**
  - Ampliado `parameter_dictionary.schema.json` con `hostMin`, `hostMax`, `hostDefault`, `synth`, `version`, `engineId` y `modulationMatrixId`; creado el traductor aséptico centralizado `Code/SynthCore/CddParamTranslator.h` (`Wire <-> Normalized <-> Domain <-> Host`) y ampliado `modulation_matrix.schema.json` v1.1 + `ModCurveShaper.h` + `ModMatrix.h` (`viaSource`, curvas no lineales $C^1$ y `combineMode`).
  - Actualizado `Scripts/registry/cli.mjs` (`registry_core.mjs` + `registry_cpp_emit.mjs`) para emitir `kParamLaws` (`ParamLawEntry`) y consumir directamente `ABDShared/Contracts/<modelo>_parameter_spec.json`.
  - Promovidos los generadores D-50 a `Contracts/generators/` y retirados `Source/State/parameters_schema.json` y `Scripts/sync_d50_contracts.mjs` en `ABDRD50`.
- [x] **F2.2 Esquema `Contracts/synth_manifest.schema.json` (`2026-12-22`):**
  - Formalizado `synth_manifest.schema.json` (`productId`, `archetype`, `theme`, `engine`, `banks`, `fxRack`, `hardwareBridge`, `tools`, `custom`) y creado `ABDRD50/synth.manifest.json`.
- [x] **F2.3 Bloque declarativo `realtimeSync` en `hardware_profile.schema.json` (`2026-12-22`):**
  - Incorporado `txProtocol`, `rxEnabled`, `addressEncoding`, `paramThrottleMs` DIN-5 y `echoSuppressionWindowMs` en `hardware_profile.schema.json`, `roland_d50.json` y `behringer_pro800.json` según [06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md](06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md).
- **DoD F2:** `ABDRD50` compila y pasa `registry/cli.mjs --check` leyendo exclusivamente `ABDShared/Contracts/roland_d50_parameter_spec.json`.

---

## Fase F3 — Estandarización de Enchufes LEGO DSP (`DspCore` / `SynthCore` / `LutDSP`)

- [x] **F3.1 Interfaz uniforme C++20 (`abd::dsp::LegoConcepts`) (`2026-12-22`):**
  - Creado `Code/DspCore/LegoConcepts.h` (`DspLifecycleNode`, `OscillatorNode`, `SampleFilterNode`, `BlockProcessorNode`, `EnvelopeNode`, `ModulatorNode`, `PolyVoiceBlueprint`, `prepareLegoNode`) sin llamadas virtuales y compatible con `-fno-exceptions -fno-rtti` y `ABD_EMBEDDED_FLOAT32=1`, más shims mínimos en `DspCem3320Vcf.h`, `EnvelopeAnalog.h` y `LfoAnalog.h`.
- [x] **F3.2 `PolyVoiceAssembler` y Tabla Maestra LEGO (`2026-12-22`):**
  - Implementado `Code/SynthCore/PolyVoiceAssembler.h` (`0` heap, `0` `<vector>`, escalera MS2000 6 niveles, rampa anti-clic, dispersión determinista `exp2`, `LinearSmoother` y auto-sleep `0 % CPU`) verificado con `LegoVoiceAssemblerTests.inc` y `LegoEmbeddedSmoke.cpp` (`-fno-exceptions -fno-rtti`, `ABD_EMBEDDED_FLOAT32=1`).
  - Promovidas todas las fuentes puras de `Mcs48` desde `ABDMCS48SE/source/` a `ABDShared/Code/SynthEngines/Mcs48/` (`50` archivos), eliminando la dependencia lateral de `ABDMCX0X/dry/CMakeLists.txt` y actualizando [03_CATALOGO_LEGO_DSP_Y_RUNTIME.md](03_CATALOGO_LEGO_DSP_Y_RUNTIME.md).
- [x] **F3.3 `UnitKit v3`, `SynthNavBar` Canónica, Paridad 20 Temas y `abd-tools ui:gallery` (`2026-12-22`):**
  - Implementados `unitKitV3Contract.js`, `unitKitVisualCells.js`, `unit-kit-v3.css` (`0 #hex`/`0 rgb()`), `canonicalSynthMenus.js` y `canonicalSynthHud.js` (validados en `ABDRD50` y `fase3UnitKitAndNavbar.test.js`).
  - Cerrada la paridad CSS de las 20 familias (`s760-dark.css`/`s760-light.css` en `Assets/styles/index.css`) y añadido el escaparate `abd-tools ui:gallery` (`demo/gallery.{html,css,js}` + `serve_ui_gallery.mjs`).
- **DoD F3:** `RefLegoVaVoice` y `EmbeddedLegoVoice` compilando y pasando `0` fallos en Desktop, WASM (cuando `em++` está disponible) y perfil embebido `float32` sin excepciones/RTTI.

---

## Fase F4 — *Standalone Host Runtime* y Certificación Automática

- [x] **F4.1 C++20 Runtime (`ABDShared/Code/PluginWrapper/`, `2026-12-22`):**
  - Extraídos `AudioPatchMailbox.h` (`AudioPatchMailbox<PayloadT>` + `LockFreeBankSlot<PoolT>`), `StandaloneSynthTelemetry.h` (`StandaloneSynthTelemetry<128>`), `StandaloneSynthCommands.h` (`SynthUiCommand` + `bootstrapSynthWorkspaceBank`) y `StandaloneSynthRpc.h` (`handleCanonicalSynthRpc` con 19 métodos canónicos y validación anti-traversal `isSafeBankOrSysexPath`).
  - Implementado `SynthFactory.cmake` (`abd_declare_synth_engine`, `abd_declare_synth_plugin_from_manifest`, `abd_add_synth_headless_test`) leyendo `synth.manifest.json` y `Contracts/suite_products.json` vía `string(JSON ...)`.
- [x] **F4.2 WebUI & WASM Runtime (`@abdsynths/shared/standalone-host`, `2026-12-22`):**
  - Creado `Utils/wasm/universalSynthWorklet.js` (`abd_wasm_*` sin `TextEncoder`/`TextDecoder`) y el paquete `Components/StandaloneHost/` (`mountStandaloneSynthApp`, `createUniversalSynthBridge`, `standaloneTopLcdBar`, `standalonePatchHistory`, `standaloneToolsSuite`, `createSynthViteConfig`, `createSynthVitestConfig`, `runStandaloneSynthCertification` + `runStandaloneUiCertification` con `63+` tests automáticos).
- [x] **F4.3 Build, Hub Web y CI Declarativos ([07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md](07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md), `2026-12-22`):**
  - Implementados `abd-tools web:hub` (`serve_web_hub.mjs`, servidor único puerto `5300` con `COOP/COEP`), `abd-tools synth:build` (`synth_build.mjs`, multiplataforma + wrappers `build.bat`), `abd-tools synth:snapshot` (`snapshot_synth.mjs`, backups ZIP reproducibles en `_backups/`) y `.github/workflows/reusable-synth-ci.yml`.
- [x] **F4.4 Prueba de Fuego Dual (`ABDRD50` + `ABDRJV880`, `2026-12-22`):**
  - Migrado `ABDRJV880` a *Thin-Shell* lock-free (eliminado `std::mutex` en `renderBlock`/`handleRawMidi`, retirado `Source/State/parameters_schema.json`, ampliado de `7` a `66` tests Vitest, `3/3` CTest incluyendo `ABDRJV880_AudioThreadSafetyTests`, WASM y nativo `CLAP`/`VST3`/`VST2`/`Standalone` verificados).
  - Migrado `ABDRD50` sobre `StandaloneSynthTelemetry`, `StandaloneSynthRpc`, `SynthFactory.cmake`, `universalSynthWorklet.js`, `createSynthViteConfig` y `runStandaloneSynthCertification` (`21/21` archivos Vitest, `94/94` tests, `5/5` CTest, WASM y nativo verificados).
- **DoD F4:** `ABDRD50` y `ABDRJV880` en verde completo compartiendo el mismo *Standalone Host Runtime*.

---

## Fase F5 — Generador `synth:new`, Auditor `synth:doctor` y Flota

- [x] **F5.1 `abd-tools synth:new` (`--mode shared-engine` y `--mode incubate`, `2026-12-22`):**
  - Implementado generador en `Scripts/factory/` (`synth_new.mjs`, `synth_new_templates_cpp.mjs`, `synth_new_templates_web.mjs`) que crea un repo *Thin-Shell* C++20 lock-free + WebUI + `63+` tests `Vitest` asignando TUID VST3, `auSubtype` y `devPort` únicos en `suite_products.json`.
- [x] **F5.2 Gate CI en `ABDShared` (`2026-12-22`):**
  - Implementados `abd-tools synth:verify-new --with-cpp` (`verify_synth_new.mjs`) y `.github/workflows/synth-factory-gate.yml`: generan un sinte efímero completo, pasan `Vitest`, `CTest` C++20 (`RtAllocationGuard`) e higiene, y eliminan la carpeta temporal sin ensuciar el workspace.
- [x] **F5.3 `abd-tools suite:audit` / `synth:doctor [--fix]` ([08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md](08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md)) y despliegue de manifiestos (`2026-12-22`):**
  - Implementado el motor determinista por reglas (`Scripts/audit/{audit_rules.mjs,suite_audit.mjs,synth_doctor.mjs}`) y desplegado `synth.manifest.json` v1.0.0 en los `20/20` productos de instrumento/host de la flota (`web:hub` descubre `23` productos, `20` con manifiesto v3).
  - La migración progresiva de los sintes clásicos restantes (`parameters_schema.json` locales y `CMakeLists.txt` JUCE raíz) queda gobernada de forma incremental por `abd-tools suite:audit` y `synth:doctor`.
- **DoD F5:** generador `synth:new`, gate efímero `synth:verify-new`, auditor `suite:audit`/`synth:doctor` y `20/20` manifiestos v3 operativos en verde.
