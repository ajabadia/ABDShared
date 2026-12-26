# Hub Web Único, Compilación Multiplataforma, CMake Declarativo y Testing

> **Tipo:** Estándar de Infraestructura `F4` / `T5` · **Alcance:** Dev server unificado, `build.bat`/multiplataforma, `SynthFactory.cmake`, CI `0 €` y estrategia `Vitest` + `CTest` · **Estado:** ✅ Vigente (`2026-12-25`)

Documenta la infraestructura operativa unificada de desarrollo, compilación, trazabilidad WASM y pruebas continuas de `Synth Factory v3` ([01_ROADMAP_SYNTH_FACTORY.md](01_ROADMAP_SYNTH_FACTORY.md) y [12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md](12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md)).

---

## 1. Hub Web Único (`abd-tools web:hub`)

- **Puerto único (`http://127.0.0.1:5300`):** [serve_web_hub.mjs](../../Scripts/webui/serve_web_hub.mjs) y `web_hub_assets.mjs` sirven toda la suite bajo un único proceso HTTP con cabeceras `COOP`/`COEP` (`same-origin` / `require-corp`) obligatorias para `AudioWorklet` + `SharedArrayBuffer`.
- **Rutas activas:** `/` (panel de los 23 productos con iconos y estado), `/gallery` (escaparate `UnitKit v3`), `/synth/<ProductId>/` (con resolución universal de assets y `.wasm`) y `/admin/` ([10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md](10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md)).
- **Modo nativo HMR:** los binarios Debug pueden apuntar `ABD_DEV_URL` a `http://127.0.0.1:5300/synth/<ProductId>/`.

---

## 2. Orquestador Multiplataforma, WASM y CI (`0 €`)

`abd-tools synth:build` (`Scripts/release/synth_build.mjs`) unifica la compilación nativa, pruebas headless CTest/Vitest y verificación de bundles:

| Perfil / Comando | Plataforma / Toolchain | Artefactos y Verificaciones |
|---|---|---|
| `win-x64` | MSVC / Ninja x64 (`/MT`) | `Standalone (.exe)`, `CLAP`, `VST3`, `VST2`, `WASM`, `binary:deps` |
| `linux-x64` | GCC / Clang + GTK3 / WebKitGTK 4.1 / ALSA | `Standalone`, `CLAP`, `VST3`, ASan/UBSan (`sanitize-linux`) |
| `macos-universal` | Clang Apple (`arm64;x86_64`, firma *ad-hoc* `-`) | `Standalone (.app)`, `CLAP`, `VST3`, `AUv2 (.component)` |
| `embedded-float32` | `ABD_EMBEDDED_FLOAT32=1`, `ABD_EMBEDDED_STATIC=1`, `-fno-exceptions -fno-rtti` | Núcleo DSP estático para MCU (`felucca-bsp`) |
| `wasm:stamp` + `rebuild-all-wasm.ps1` | Emscripten (`emcmake + Ninja`) | Los `18+` `.wasm` detectados por `findWasmBinary` y sellados con hash de `ABDShared` (`wasm_freshness.mjs`); todo sinte nuevo debe añadir su `wasm\build_wasm.bat` en `rebuild-all-wasm.ps1` |
| `ci:bootstrap` + `ci:sync-workflows` | `Scripts/ci/sdk-pins.json` + `.github/workflows/reusable-synth-ci.yml` | Hidrata SDKs cacheados en CI (`0 €`) y sincroniza `ci.yml`/`release.yml` |

---

## 3. Estructura Dual CMake Uniforme (`SynthFactory.cmake`)

Todo sintetizador *Thin-Shell* generado con `synth:new` (patrón `ABDRD50`) mantiene una estructura dual limpia delegando en `ABDShared/Code/PluginWrapper/SynthFactory.cmake`:

- **`CMakeLists.txt` raíz (headless tests):** desactiva `ABDSHARED_BUILD_PLUGINWRAPPER=OFF` y registra tests C++20 puros con `abd_add_synth_headless_test(...)`.
- **`dry/CMakeLists.txt` (targets nativos + `Tier1Gate`):** invoca `abd_init_dry_project()`, declara el motor con `abd_declare_synth_engine(...)`, registra `CLAP`/`VST3`/`AUv2`/`Standalone` (`/MT`) leyendo `synth.manifest.json` + `Contracts/suite_products.json` mediante `abd_declare_synth_plugin_from_manifest(...)`, y añade el gate obligatorio con `abd_add_synth_tier1_gate(...)` (`CLAP Strictness-10` + `RtAllocationGuard` + `State Envelope v2` + `GoldenAudioRegression`).
- **`wasm/CMakeLists.txt` (AudioWorklet):** consume el mismo `DspSources.cmake` con `abd_add_wasm_plugin(...)` (`WasmWrapper.cmake`).

---

## 4. Estrategia de Testing (`Vitest` + `CTest` + `Playwright`)

- **`Vitest` (JSDOM):** `createSynthVitestConfig()` + `ABDShared/tests/setup.js` + `runStandaloneSynthCertification(manifest)` (`63+` tests automáticos por sinte sin duplicar `suiteCompliance.test.js`).
- **`CTest` (`build-headless` + `Tier1Gate`):** ejecutado antes de `Vitest` en `synth:build` y CI.
- **`Playwright` (humo real Chromium):** verificación end-to-end contra `web:hub` (`26/26` apps con `0` errores de consola ni recursos rotos).

---

## Documentos Relacionados

- [Convenciones de CI, `pluginval` y `Tier1Gate`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md)
- [Consola Web Administrativa (`web:hub /admin/`)](10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md)
- [Guía de Scripts y Herramientas (`abd-tools`)](../integration/SCRIPTS_AND_TOOLING_GUIDE.md)
