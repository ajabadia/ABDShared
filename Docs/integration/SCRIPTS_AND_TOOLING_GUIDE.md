# Guía de Scripts y Tooling (`ABDShared/Scripts`)

> **Tipo:** Guía de integración · **Alcance:** Toda la suite `ABDSynths` (`ABDShared/Scripts/`, `build.bat`, CI y tests) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Organización de `ABDShared/Scripts/`

Todo script transversal de la suite vive agrupado por dominio en `ABDShared/Scripts/`, sin dependencias npm externas (solo stdlib de Node.js >= 20 y Python >= 3.10, salvo `Pillow` en `assets/`):

```text
ABDShared/Scripts/
├── abd-tools.mjs                 # Lanzador unificado CLI (catálogo + despacho)
├── abd-tools.ps1                 # Wrapper PowerShell para Windows
├── lib/
│   ├── cliUtils.mjs              # normalizeEol, writeIfChanged, isCliMain
│   ├── safeWrite.mjs             # writeReportSafely (protección contra sobrescritura)
│   └── syncDir.mjs               # syncDirectory (espejo determinista + CLI)
├── docs/
│   ├── sync_obsidian_docs.py     # Validador de enlaces, canvas, MOC y gobernanza LLM
│   └── test_sync_obsidian_docs.py
├── registry/
│   ├── cli.mjs                   # CLI codegen C++20/JS y --check anti-deriva
│   └── registry_core.mjs         # Validación de esquemas JSON de parámetros
├── webui/
│   ├── build_webui.mjs           # verifyDistBundle, findBareImports, writeIfChanged
│   ├── verify_embedded_bundle.mjs# verifyEmbeddedBinary (.exe/.vst3/.clap)
│   └── sync_abdbank.mjs          # Shim retrocompatible -> ../lib/syncDir.mjs
├── qa/
│   ├── security_scan.mjs         # Auditor estático XSS sobre fuentes y dist/
│   ├── fuzz_roundtrip.mjs        # Motor Mulberry32 de property-based fuzzing
│   └── reaper-param-groups/      # Verificador DAW REAPER (Lua + PowerShell)
├── hygiene/
│   ├── audit_line_limits.py      # Gate < 300 C++ / < 200 Web
│   └── prune_baselines.sh        # Poda .github/*-baseline.txt (clang-format/cppcheck)
├── release/
│   ├── check_clean_clone.py      # Export limpio git archive HEAD + comando opcional
│   ├── verify_release.mjs        # Orquestador clean-clone + QA + line-limits + tests
│   └── verify_release.ps1        # Wrapper PowerShell de verify_release.mjs
└── assets/
    ├── generate_app_icons.py     # Genera .ico, .icns, .rc y PNG (32/192/256/512)
    ├── optimize_model_image.py   # Trim alpha + WebP 512px + thumb 256px
    └── optimize_vumeter_layers.py# Convierte 4 capas PNG de VU a WebP 512x512
```

---

## 2. Lanzador Unificado (`abd-tools`)

Para descubrir comandos o lanzarlos desde cualquier repositorio sin memorizar rutas:

```bash
# Desde ABDShared:
node Scripts/abd-tools.mjs list
node Scripts/abd-tools.mjs docs:check
npm run tools -- qa:security --root WebUI

# Desde un sintetizador hermano (PowerShell):
..\ABDShared\Scripts\abd-tools.ps1 list
..\ABDShared\Scripts\abd-tools.ps1 release:verify --root . --dry-run
```

Todos los argumentos posteriores al subcomando (`--help`, `--root`, `--check`, etc.) se reenvían tal cual al script subyacente y se devuelve su código de salida exacto.

---

## 3. Referencia CLI por Dominio

### 3.1 Documentación (`docs/`)
- `python Scripts/docs/sync_obsidian_docs.py --check`: valida en modo CI que no haya huérfanos, enlaces rotos, errores en `00_GRAFO_ARQUITECTURA.canvas`, desincronización del mapa ni violaciones de gobernanza LLM (`Tipo/Alcance/Estado`, `0` `file:///` fuera de `decisions/`, `0` `D:/desarrollos` y `<= 400` líneas en carpetas normativas, `0` wikilinks fuera del MOC).
- `python Scripts/docs/sync_obsidian_docs.py --write`: regenera inventario y métricas en `Docs/00_MAPA_DOCUMENTACION_OBSIDIAN.md`.
- `python Scripts/docs/test_sync_obsidian_docs.py`: ejecuta la suite `unittest` del validador.

### 3.2 Registro de Parámetros (`registry/`)
Ver guía dedicada [REGISTRY_CODEGEN.md](REGISTRY_CODEGEN.md):
```bash
node ../ABDShared/Scripts/registry/cli.mjs \
  --input Source/State/parameters_schema.json \
  --cpp Source/Generated/ParameterRegistry.gen.h \
  --js WebUI/src/contracts/registry.gen.js \
  --namespace MiSinte::Registry --check
```

### 3.3 WebUI y Binarios Embebidos (`webui/`)
- **Verificar `dist/` sin *bare imports*:**
  `node ../ABDShared/Scripts/webui/build_webui.mjs --dist WebUI/dist`
- **Verificar bundle embebido en `.exe` / `.vst3` / `.clap`:**
  `node ../ABDShared/Scripts/webui/verify_embedded_bundle.mjs --binary build-dry/Release/MiSinte.exe --require index.html --require assets/`
- **Espejo determinista de directorios (`lib/syncDir.mjs`):**
  `node ../ABDShared/Scripts/lib/syncDir.mjs --src <origen> --dst <destino> [--dry-run]`
  *(Nota: `Scripts/webui/sync_abdbank.mjs` se conserva como shim retrocompatible tras la retirada del iframe `WebUI/abdbank/` por `ADR-011`.)*

### 3.4 Seguridad, Fuzzing y DAW QA (`qa/`)
- **Escáner XSS (`security_scan.mjs`):** acepta indistintamente `--dir <ruta>` o `--root <ruta>`, más `--include-dist` y `--json`:
  `node ../ABDShared/Scripts/qa/security_scan.mjs --root WebUI`
- **Fuzzing determinista (`fuzz_roundtrip.mjs`):** módulo ESM importado desde Vitest (`createMulberry32`, `runRoundTripFuzz`).
- **Grupos de parámetros VST3 en REAPER (`qa/reaper-param-groups/`):**
  `powershell -ExecutionPolicy Bypass -File ../ABDShared/Scripts/qa/reaper-param-groups/run-reaper-param-groups.ps1 -PluginName "MiSinte" -ExpectedSections "OSC,VCF,ENV" -MinGrouped 10`

### 3.5 Higiene y Baselines (`hygiene/`)
- **Límites de líneas (`audit_line_limits.py`):** `< 300` C++ / `< 200` Web (`--strict` ignora waivers de deuda y allowlists):
  `python ../ABDShared/Scripts/hygiene/audit_line_limits.py --root . --strict`
- **Poda de baselines CI (`prune_baselines.sh`):** elimina firmas pagadas en `.github/clang-format-baseline.txt` y `.github/cppcheck-baseline.txt` (nunca añade regresiones):
  `bash ../ABDShared/Scripts/hygiene/prune_baselines.sh --repo-dir . --dry-run`

### 3.6 Release (`release/`)
- **Clean-clone HEAD (`check_clean_clone.py`):**
  `python ../ABDShared/Scripts/release/check_clean_clone.py --repo . --check-dirty --json`
- **Orquestador (`verify_release.mjs` / `verify_release.ps1`):** ejecuta en secuencia `clean-clone`, `security_scan`, `audit_line_limits`, `npm test` y `ctest`:
  `node ../ABDShared/Scripts/release/verify_release.mjs --root . --build-dir build-dry --dry-run`

### 3.7 Activos Gráficos (`assets/`, requiere `Pillow`)
- **Iconos de app:** `python Scripts/assets/generate_app_icons.py --input logo.png --name misinte --out-dir Assets/icons`
- **Miniaturas de modelos:** `python Scripts/assets/optimize_model_image.py --input raw.png --slug mi-sinte`
- **Capas VU analógico:** `python Scripts/assets/optimize_vumeter_layers.py --input-dir <carpeta_png>`

---

## 4. APIs ESM Reutilizables y Puertas CI

- **APIs importables en tests:** `lib/cliUtils.mjs` (`normalizeEol`, `writeIfChanged`, `isCliMain`), `lib/safeWrite.mjs` (`writeReportSafely`), `lib/syncDir.mjs` (`syncDirectory`), `qa/fuzz_roundtrip.mjs`, `qa/security_scan.mjs`, `registry/registry_core.mjs`, `webui/build_webui.mjs` y `webui/verify_embedded_bundle.mjs`.
- **Workflows CI que consumen `ABDShared/Scripts/`:** `tests.yml` (`docs/test_sync_obsidian_docs.py` + `--check`), `reusable-registry-check.yml` (`registry/cli.mjs`), `reusable-webui-visual-qa.yml` (`webui/build_webui.mjs`), `reusable-property-fuzzing.yml` (`qa/security_scan.mjs` + `hygiene/audit_line_limits.py`) y la plantilla estándar [build.bat.template](../templates/build.bat.template).
