# Auditor Declarativo por Reglas (`suite:audit`) y Snapshots Locales (`synth:snapshot`)

> **Tipo:** Arquitectura y Gobernanza · **Alcance:** Auditoría determinista multi-regla y copias locales reproducibles · **Estado:** ✅ Vigente (`2026-12-22`)

Evaluación arquitectónica e implementación de dos herramientas complementarias para `Synth Factory v3`: un **auditor determinista por reglas** (`F5.3`) y un **empaquetador de snapshots locales reproducibles** (`F4` / `F5`).

---

## 1. Motor Declarativo de Auditoría por Reglas (`abd-tools suite:audit` / `synth:doctor`)

**Veredicto arquitectónico:** **SÍ rotundo.** Actualmente existen validadores aislados (`audit_line_limits.py`, `security_scan.mjs`, tests de cumplimiento por sinte). Unificarlos en un motor declarativo sobre `git ls-files` evita búsquedas a fuerza bruta, cubre archivos fuera de ruta esperada (p. ej. `.css` o `.abdbank` sueltos) y audita ~30 repositorios en `< 1.5 s`.

### 1.1 Taxonomía de Veredictos y Reglas

| Severidad | Significado operativo | Ejemplos de reglas deterministas |
|---|---|---|
| `danger` | Bloqueante de seguridad o RT-audio; rompe CI | `RT-001` (`std::mutex`/`malloc`/`new` en `renderBlock`), `SEC-001` (`innerHTML` sin sanitizar), `SEC-002` (path traversal en `mountBankFromFile`) |
| `high` | Violación estructural de frontera o contrato SSOT | `ARCH-001` (`#include <JuceHeader.h>` en código nuevo), `ARCH-002` (esquema JSON de parámetros local duplicado), `PATH-001` (`.abdbank` cruzado o `.css` fuera de `styles/`) |
| `medium` | Deuda técnica o deriva visual/higiene | `UI-001` (literales `#hex`, `rgb()`, `rgba()`), `HYG-001` (C++ `>= 300` L, Web/Node `>= 200` L, `main.js >= 150` L) |
| `low` | Aviso preventivo o metadato incompleto | `MAN-001` (campos opcionales ausentes en `synth.manifest.json`), `DOC-001` (enlace Obsidian desactualizado) |
| `cosmetic` | Estilo o limpieza menor no bloqueante | `UI-002` (emojis Unicode en código/UI), `HYG-002` (comentarios `TODO` antiguos) |

### 1.2 Tipos de Motores de Regla y Selectores de Ámbito

- **Motores deterministas soportados:** `regex-content` (patrones sobre texto línea a línea), `path-policy` (rutas prohibidas o extensiones fuera de carpeta), `line-limit` (conteo exacto por extensión), `json-contract` (validación contra esquemas de `Contracts/`).
- **Selectores multinivel en CLI:**
  - `--scope suite|shared|repo:<id>|staged` (permite auditar un sinte, solo `ABDShared`, cambios preparados en Git o toda la flota).
  - `--domain dsp|webui|contracts|banks|docs` (filtra familias de reglas según el subsistema).
  - `--min-severity cosmetic|low|medium|high|danger` (umbral configurable para revisión diaria vs. gate de CI).
  - `--format table|json|markdown` (salida legible en consola o reporte estructurado).

---

## 2. Snapshots Reproducibles Locales (`abd-tools synth:snapshot`)

**Veredicto arquitectónico:** **SÍ, con restricción estricta de contenido.** Comprimir carpetas crudas en disco incluyendo `build*/`, `node_modules/` o `.tools/emsdk/` genera archivos de 2–8 GB por sintetizador, lentos y con artefactos efímeros corruptibles.

### 2.1 Anatomía de un Snapshot Limpio (`~10–25 MB`)

El comando `abd-tools synth:snapshot --repo <ruta|id>` empaqueta en `_backups/<ProductId>_<YYYYMMDD-HHMMSS>_<sha>.zip` (fuera de Git, hermano de los repositorios):

1. **Fuentes limpias del sintetizador** (`git ls-files --cached --others --exclude-standard`, excluyendo `build*`, `node_modules`, `.git`, `*.zip`).
2. **Núcleo `ABDShared` limpio** (`Code/`, `Contracts/`, `Components/`, `Assets/`, `Scripts/`, `Utils/`, `package.json`, `CMakeLists.txt`).
3. **Semilla de fábrica correspondiente** desde `ABDFactoryBanks` (si existe y aplica al modelo).
4. **`SNAPSHOT_MANIFEST.json`** en la raíz del ZIP con `productId`, fecha ISO, commits `HEAD` de cada repo, conteo de archivos y `SHA-256` de cada archivo empaquetado para verificación de integridad y restauración determinista.

- **Opciones explícitas bajo demanda:** `--include-binaries` (añade `WebUI/dist/` y binarios compilados si se desea archivar un release exacto) y `--include-working-banks` (incluye bancos curados de `WORKING FOLDER/<Marca>/`).
- **Relación con Git:** GitHub sigue siendo el historial principal de cambios; `synth:snapshot` actúa como **caja negra autocontenida local** previa a refactorizaciones mayores (como `F4.4` o migraciones de flota en `F5.3`).

---

## 3. Comandos Operativos Implementados (`F5.3`) y Línea Base de Flota

- `node Scripts/abd-tools.mjs suite:audit --scope suite --min-severity high` — Escanea los repositorios vía `git ls-files` en `< 2 s` con salida `table|json` y `--fail-on danger|high|medium|low|cosmetic`.
- `node Scripts/abd-tools.mjs synth:doctor --all [--fix]` — Calcula la madurez `Synth Factory v3` de los `20` productos de instrumento/host (`--fix` genera automáticamente `synth.manifest.json` v1.0.0 cuando falta).
- `node Scripts/abd-tools.mjs synth:new --id <id> --repo <Repo>` — Crea un sinte *Thin-Shell* nuevo asignando TUID VST3, código AU y puerto libres sin colisión.
- `node Scripts/abd-tools.mjs synth:verify-new --with-cpp` — Gate efímero que genera un sinte temporal, valida `Vitest` + `CTest` C++20 y lo elimina al terminar.
- `node Scripts/abd-tools.mjs synth:certify --repo <id> --with-cpp` — Gate todo-en-uno de certificación (`manifest`, `ARCH-001 = 0` Zero-JUCE, `security_scan`, snapshot opcional y `CTest` C++20).
- `Contracts/audit_rules_catalog.json` — Catálogo JSON editable de reglas base y `customRules` para extender el auditor sin tocar código.
- **Estado basal de flota (`2026-12-25`):** `20/20` productos cuentan ya con `synth.manifest.json` v1.0.0 válido; el menú interactivo `abd-suite-tools.bat` permite operar auditorías, backups `--all` y certificaciones desde consola sin memorizar flags. Véase [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) y [10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md](10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md).
