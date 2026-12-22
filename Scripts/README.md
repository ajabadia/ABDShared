# `ABDShared/Scripts` — Herramientas CLI de la Suite ABDSynths

Directorio centralizado de automatización, validación, codegen, QA, higiene y release para `ABDShared` y todos los repositorios consumidores de la suite.

> **Guía completa de integración y referencia API:** [`../Docs/integration/SCRIPTS_AND_TOOLING_GUIDE.md`](../Docs/integration/SCRIPTS_AND_TOOLING_GUIDE.md)

---

## Estructura

```text
Scripts/
├── abd-tools.mjs           # Lanzador unificado multiplataforma (Node)
├── abd-tools.ps1           # Wrapper PowerShell del lanzador
├── lib/                    # Primitivas ESM compartidas (cliUtils, safeWrite, syncDir)
├── docs/                   # Validador Obsidian y gobernanza LLM
├── registry/               # Codegen C++20 / ESM desde parameters_schema.json
├── webui/                  # Verificación de dist/, binarios embebidos y shim sync_abdbank
├── qa/                     # Seguridad XSS, fuzzing round-trip y QA DAW (REAPER)
├── hygiene/                # Auditoría de límites de líneas y poda de baselines CI
├── release/                # Gates clean-clone y orquestador verify_release
└── assets/                 # Generación de iconos (.ico/.icns/.rc/PNG) y optimización WebP
```

---

## Inicio Rápido (`abd-tools`)

Desde la raíz de `ABDShared` (o `..\ABDShared\Scripts\abd-tools.ps1` desde un sinte hermano):

```bash
node Scripts/abd-tools.mjs list
node Scripts/abd-tools.mjs docs:check
node Scripts/abd-tools.mjs qa:security --root .
node Scripts/abd-tools.mjs hygiene:lines --root . --strict
```

Atajos en `ABDShared/package.json`:

```bash
npm run tools -- list
npm run docs:check
npm run docs:sync
npm run qa:security
npm run hygiene:lines
```

---

## Requisitos de Runtime

- **Node.js >= 20** (ESM nativo, `node:*` built-ins; sin dependencias npm externas).
- **Python >= 3.10** (stdlib para `docs/`, `hygiene/`, `release/`; **Pillow** solo para `assets/*.py`).
- **Bash / `clang-format` / `cppcheck`** solo para `hygiene/prune_baselines.sh`.
- **REAPER** solo para `qa/reaper-param-groups/`.
