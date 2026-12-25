# ADR-012: Arquitectura Declarativa `Synth Factory v3`, Runtime Standalone y Gestión Escalable de Bancos

**Estado:** ✅ Adoptado  
**Fecha:** 2026-12-22  
**Ámbito:** Arquitectura transversal (`ABDShared`), contratos `CDD v2.0`, piezas LEGO DSP, Runtime Standalone (`PluginWrapper`/WebUI/WASM) y gestión de bancos (`WORKING FOLDER`)

---

## 1. Contexto

La auditoría transversal de los 17 sintetizadores activos de la suite realizada el `2026-12-22` (con `ABDRD50` ya certificado como patrón de referencia) evidenció cuatro fuentes estructurales de duplicación y deriva:

1. **Pegamento de host repetido por repositorio (~5.000 líneas/sinte):** aunque `ABDShared/Code/SynthEngines/` y `ABDShared/Components/SynthEngines/` ya alojan 19 motores y paneles reutilizables, cada repositorio de sintetizador replica el adaptador C++20, los ~11 módulos de pegamento WebUI (`navBarSetup`, `topLcdBar`, `settingsWiring`, `bankSetup`, `patchHistory`, etc.), su propio `*Worklet.js`, `vite.config.js`, `build.bat`, `ci.yml` y la batería de tests. Esto provoca deriva inmediata entre hermanos (p. ej. `ABDRD50` con triple-buffer lock-free `AudioPatchMailbox` y `27` archivos de test frente a `ABDRJV880` con `std::mutex` y `4` archivos de test).
2. **Doble fuente de verdad en parámetros:** los repositorios recientes mantienen `Source/State/parameters_schema.json` en paralelo a `ABDShared/Contracts/<modelo>_parameter_spec.json`, sincronizados mediante scripts locales (`Scripts/sync_*_contracts.mjs`).
3. **Colisiones de identidad y desorden interno:** existen colisiones reales (`ABDEMLTR-I` con `VST3_TUID` de 16 caracteres hexadecimales en lugar de 32; puerto `5360` compartido entre `ABDRMT32` y `ABDEMLTR-I`) y duplicidades internas en `ABDShared` (`Styles/` vs `Assets/styles/`, `Assets/assets/`).
4. **Distribución de bancos binarios y crecimiento hacia samplers (100+ GB):** `Roland_D50.abdbank` (`1,41 MB`) apareció commiteado en 10 repositorios ajenos al D-50, mientras `WORKING FOLDER` (`688 MB` actuales) crecerá hasta decenas o cientos de GB con librerías de samplers, necesitando además una bandeja clara para bancos aún no curados.

---

## 2. Decisión

Se adopta la arquitectura **`Synth Factory v3`** apoyada en cuatro pilares:

### 2.1 Frontera de Oro: Declarativo vs. *Voice Blueprint* C++20 vs. Runtime Único
1. **Contrato Único Declarativo (JSON):** identidad de producto (`Contracts/suite_products.json`), parámetros, curvas/LUTs, CC/NRPN/SysEx (`Contracts/<modelo>_parameter_spec.json` + `<modelo>.json`) y manifiesto de sinte (`synth.manifest.json` para bloques `UnitKit v2`, `FxRack`, herramientas y puertos). `Scripts/registry/cli.mjs` genera C++ y JS directamente desde `Contracts/<modelo>_parameter_spec.json`, eliminando `parameters_schema.json` por repositorio.
2. **Ficha LEGO C++20 (`Voice Blueprint`, ~100 líneas):** el cableado muestra a muestra del audio (osciladores, filtros, envolventes, modulaciones cruzadas y dispersión) se escribe en C++20 ensamblando piezas estandarizadas (`prepare / reset / setParams / process`) de `DspCore`, `SynthCore` y `LutDSP`.
3. **Standalone Host Runtime y Certificación Automática en `ABDShared`:**
   - C++20: `StandaloneSynthAdapter<EngineT, PolicyT>` con `AudioPatchMailbox<PatchT>` lock-free y `abd_declare_synth_targets` + `abd_add_synth_certification_tests` en CMake.
   - WebUI/WASM: `@abdsynths/shared/standalone-host` (`mountStandaloneSynthApp`, `UniversalWasmWorklet`, `createSynthViteConfig`, `runStandaloneSynthCertification`).
   - CI/Build: `abd-tools synth:build`, `abd-tools synth:dev` y `reusable-synth-ci.yml`.
4. **Extensiones aisladas (`custom/`) y repos *Thin-Shell* (`< 150` líneas):** las especialidades únicas de un hardware (joystick 2D, decodificador FSK, menús LCD propios) viven en módulos opcionales `custom/` sin contaminar el estándar.

### 2.2 Unificación de Código en `ABDShared`
Todo el código transversal (`Code/`, `Components/`, `Contracts/`, `Styles/`, `Assets/`, `Scripts/`, `Docs/`, `SDKs/`) permanece en **un único repositorio Git (`ABDShared`)** para mantener commits atómicos entre contrato, DSP y UI, ordenando su interior en subpaquetes (`@abdsynths/*`) y limpiando carpetas duplicadas (`Styles/` vs `Assets/styles/`, `Assets/assets/`).

### 2.3 Arquitectura de Bancos en 3 Niveles y `WORKING FOLDER`
1. **`<SuiteWorkspaceRoot>` (`WORKING FOLDER`) es solo almacenamiento local de ejecución (nunca un repo Git):** añade la bandeja oficial **`_pending/<Marca>/<Modelo>/`** para bancos sin curar (invisible para los sintes en directo, curada desde `ABDBankManager` / `ABDNeuModMakr` y promovida atómicamente a `Banks/Factory/` o `Banks/User/`).
2. **Semillas curadas en 2 niveles fuera de los repos de código:**
   - *Nivel 1 (`< 2 MB`):* repositorio único **`ABDFactoryBanks`** (cero `.abdbank` dentro de repos de código de sintes).
   - *Nivel 2 (`>= 2 MB` hasta 100+ GB):* artefactos binarios inmutables en Releases/almacén externo indexados por `factory_banks_catalog.json` con `SHA-256` e hidratados bajo demanda con `abd-tools banks:hydrate`.
3. **Micro-fixtures sintéticos (`< 50 KB`) para CI:** tests rápidos y deterministas sin descargas multi-GB.

### 2.4 Generador y Auditor CLI (`abd-tools synth:new` y `synth:doctor`)
Se sustituye la idea de clonar un repositorio plantilla estático por `abd-tools synth:new` (`--mode shared-engine` y `--mode incubate`), auto-verificado en la CI de `ABDShared`, junto con `abd-tools synth:doctor [--fix]` para alinear la flota existente.

---

## 3. Alternativas Rechazadas

- **Clonar un repositorio plantilla completo (derivado de `ABDRD50`):** genera *template drift* inmediato (cada mejora en Runtime, Worklet, Vite o tests obliga a editar manualmente 17+ repositorios).
- **Dividir `Styles`, `Contracts`, `Components` y `DSP` en 4–5 repositorios GitHub distintos:** para ~20 MB de código fuente introduce infierno de versiones cruzadas (*dependency hell*) sin beneficio técnico real, rompiendo la atomicidad de cambios entre contrato, C++ y WebUI.
- **Convertir `WORKING FOLDER` en repositorio Git / Git-LFS:** incompatible con librerías de samplers de decenas/cientos de GB (límites de GitHub, duplicación `.git/objects` en disco, estado sucio constante por `_meta/` y `Banks/User/`, y mezcla de volcados sin curar con semillas oficiales).
- **Describir el grafo de audio muestra-a-muestra en JSON:** penaliza el rendimiento RT, impide optimizaciones SIMD/inline del compilador C++ y portabilidad MCU, y crea un DSL frágil imposible de depurar.

---

## 4. Consecuencias

- **Positivas:** reducción estimada >90 % del código repetido por repositorio de sinte; paridad automática de calidad (`AudioPatchMailbox` lock-free, `64+` tests WebUI, `5` gates C++ y `pluginval` 10) en toda la flota; cero colisiones de TUID/puertos; escalabilidad limpia de `WORKING FOLDER` hacia samplers pesados.
- **Coste de transición:** exige ejecutar las Fases F0–F5 de [01_ROADMAP_SYNTH_FACTORY.md](../factory/01_ROADMAP_SYNTH_FACTORY.md) de forma incremental, validando primero sobre `ABDRD50` y `ABDRJV880` antes de migrar el resto de la suite.
