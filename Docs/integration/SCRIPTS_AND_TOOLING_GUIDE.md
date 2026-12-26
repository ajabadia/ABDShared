# Guía de Scripts y Tooling (`ABDShared/Scripts`)

> **Tipo:** Guía de integración · **Alcance:** Toda la suite `ABDSynths` (`ABDShared/Scripts/`, `build.bat`, CI y tests) · **Estado:** ✅ Vigente (`2026-12-26`)

---

## 1. Organización de `ABDShared/Scripts/`

Todo script transversal de la suite vive agrupado por dominio en `ABDShared/Scripts/`:

```text
ABDShared/Scripts/
├── abd-tools.mjs                 # Lanzador CLI unificado + modo interactivo `console`
├── abd-tools.ps1                 # Wrapper PowerShell para Windows
├── assets/                       # generate_app_icons.py, optimize_model_image.py, optimize_vumeter_layers.py
├── audit/                        # suite_audit.mjs, synth_doctor.mjs, synth_certify.mjs, binary_deps_check.mjs, wasm_freshness.mjs
├── banks/                        # hydrate_factory_banks.mjs, generate_micro_fixture.mjs
├── ci/                           # sdk-pins.json, bootstrap_ci_workspace.mjs, sync_synth_workflows.mjs
├── cli/                          # Menú interactivo de consola (`abd-suite-tools.bat`)
├── contracts/                    # Validadores de contratos CDD y catálogo
├── docs/                         # sync_obsidian_docs.py + test_sync_obsidian_docs.py
├── dsp/                          # Herramientas auxiliares DSP
├── factory/                      # synth_new.mjs, verify_synth_new.mjs
├── hygiene/                      # audit_line_limits.py, prune_baselines.sh
├── i18n/ & icons/ & styles/      # Validación i18n, generación de SVGs/iconos y tokens CSS
├── installer/                    # synth_packager.mjs (`synth:package`), suite_installer.mjs (`suite:installer`), installer_paths.mjs
├── lib/                          # cliUtils.mjs, safeWrite.mjs, syncDir.mjs
├── qa/                           # security_scan.mjs, fuzz_roundtrip.mjs, reaper-param-groups/
├── registry/                     # cli.mjs, registry_core.mjs, registry_cpp_emit.mjs (CDD -> C++/JS)
├── release/                      # synth_build.mjs, verify_release.mjs, snapshot_synth.mjs, check_clean_clone.py
├── security/                     # Reglas de seguridad
├── web/                          # sync_web_and_releases.mjs (`web:sync`), product_catalog_compiler.mjs, product_specs_deriver.mjs
└── webui/                        # serve_web_hub.mjs, web_hub_assets.mjs, verify_embedded_bundle.mjs, admin/
```

---

## 2. Lanzador Unificado (`abd-tools.mjs`)

```bash
node Scripts/abd-tools.mjs list
node Scripts/abd-tools.mjs synth:doctor --all
node Scripts/abd-tools.mjs suite:audit --scope suite --min-severity medium
```

| Grupo | Comandos principales | Propósito |
|---|---|---|
| **Fábrica y Certificación** | `synth:new`, `synth:verify-new`, `synth:certify`, `synth:doctor`, `suite:audit` | Crear *Thin-Shells*, gate efímero CI, semáforo `20/20` y auditor determinista |
| **Build, WASM y Binarios** | `synth:build`, `wasm:stamp`, `binary:deps`, `release:verify` | Compilación multiplataforma, frescura WASM (`18/18`) y chequeo CRT `/MT` |
| **Assets e Iconos** | `assets:app-icons`, `assets:model-webp`, `assets:vumeter-webp` | Iconos `.ico`/`.icns`/`.png` (`512x512`) y WebP en `ABDShared/Assets/` |
| **Empaquetado y Backups** | `synth:package`, `suite:installer`, `synth:snapshot` | Paquetes release `SHA-256` y snapshots ZIP reproducibles en `_backups/` |
| **CI Multi-OS (`0 €`)** | `ci:bootstrap`, `ci:sync-workflows` | Hidratación de `SDKs/` desde `sdk-pins.json` y sincronización de `ci.yml`/`release.yml` |
| **Hub Web, Portal y Galería** | `web:hub`, `web:sync`, `ui:gallery` | Servidor único `:5300` (`/` + `/admin/`), catálogo `ABDSynthsWeb` y galería `UnitKit v3` |
| **Bancos y Contratos** | `banks:hydrate`, `banks:micro-fixture`, `registry` | Semillas `ABDFactoryBanks`, fixtures CI y codegen `ParameterRegistry.gen.h`/`registry.gen.js` |
| **Docs y Seguridad** | `docs:check`, `docs:sync`, `qa:security`, `hygiene:lines`, `console` | Consistencia Obsidian (`0` errores), XSS scan, límites `< 300` / `< 200` y consola |

---

## 3. Comandos Esenciales de Referencia

- **Codegen SSOT desde `Contracts/`:**
  `node ../ABDShared/Scripts/registry/cli.mjs --input ../ABDShared/Contracts/<modelo>_parameter_spec.json --cpp Source/Generated/ParameterRegistry.gen.h --js WebUI/src/contracts/registry.gen.js --namespace <Synth>::Registry --check`
- **Validación Obsidian:**
  `python Scripts/docs/sync_obsidian_docs.py --write` y `python Scripts/docs/sync_obsidian_docs.py --check`
- **Verificación de binario embebido y CRT `/MT`:**
  `node Scripts/abd-tools.mjs binary:deps --root <Repo> --strict`

---

## Documentos Relacionados

- [Consola Web Administrativa (`web:hub /admin/`)](../factory/10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md)
- [Hub Web Único, Build y Testing](../factory/07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md)
- [Auditor por Reglas y Snapshots Locales](../factory/08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md)
- [Convenciones de CI, `pluginval` y `Tier1Gate`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md)
