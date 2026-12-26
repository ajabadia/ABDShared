# `pluginval` a strictness 10 y convenciones de merge del CI

> **Tipo:** Criterio de CI · **Alcance:** Validación `pluginval` (strictness 10) y convenciones de merge CI en `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-26`)

Documento normativo de la suite: fija el criterio de validación de plugins con `pluginval` y las convenciones con las que un cambio de CI entra en la rama principal (`main` en todos los repositorios nuevos; los workflows escuchan `[main, master]` por compatibilidad con históricos). El criterio técnico detallado vive en [`CALIDAD_Y_ESTANDARES_VST3.md`](CALIDAD_Y_ESTANDARES_VST3.md) §10.

La infraestructura CI/Release transversal vive centralizada en `ABDShared/.github/workflows/` (`reusable-synth-ci.yml`, `reusable-synth-release.yml`, `synth-factory-gate.yml`) y se propaga a cada repositorio con `abd-tools ci:sync-workflows`. Ejecuta matriz gratuita (`0 €`) en `windows-latest`, `ubuntu-latest` (incluyendo `sanitize-linux` con ASan+UBSan) y `macos-latest` Universal (`arm64;x86_64`, firma ad-hoc `-`), combinando `ci:bootstrap` (`Scripts/ci/sdk-pins.json`), `suite:audit`, `Tier1Gate` (`CLAP Strictness-10` + `RtAllocationGuard` + `GoldenAudioRegression`), `clap-validator`, `pluginval` (strictness 10), `binary:deps` (`/MT`) y `Vitest`.

---

## 1. Criterio vigente

Un VST3 de la suite **no se considera validado** si no pasa `pluginval` en el nivel máximo.

```powershell
pluginval.exe --strictness-level 10 --skip-gui-tests --timeout-ms 120000 --output-dir reports --validate "<ruta>.vst3"
```

| Parámetro | Por qué está ahí |
| :--- | :--- |
| `--strictness-level 10` | Conjunto completo de pruebas del SDK de Steinberg (estado, hilos, automatización, guardado/restauración, estrés). Por debajo de 10 quedan fuera pruebas que sí detectan defectos reales de tiempo real, así que no acredita el criterio. |
| `--skip-gui-tests` | Los tests de editor exigen sesión gráfica interactiva y son la causa habitual de falsos negativos en CI. **Consecuencia asumida:** el editor no se valida automáticamente; se prueba a mano. |
| `--timeout-ms 120000` | El límite por prueba (30 s) se queda corto: a strictness 10, `Parameter thread safety` recorre los 367 programas y cada carga de preset resincroniza los 445 parámetros. |
| `--output-dir reports` | Deja el informe `.txt` en `reports/`; es la prueba de que la validación se ejecutó. |

**Nivel 5 — histórico.** Se aceptó hasta el 2026-11-07. El workflow nació en strictness 5 (`d8a32ba`) y subió a 10 (`2d018df`). No es criterio de aceptación: citarlo como «validado» es un error de estado, no una variante admitida.

**Cuándo se ejecuta.** En cada push a `main`/`master`, en cada pull request y a mano (`workflow_dispatch`).

**Antecedente en verde.** El run `42424775480` de GitHub Actions sobre `ABDAxionikVS` terminó en `SUCCESS`, según recoge `CALIDAD_Y_ESTANDARES_VST3.md` §10; su fecha no consta en esa fuente y por eso no se fija aquí.

### 1.1 Matriz de Tests, Benchmarks y Presupuesto Pre-Release

Todo sintetizador / plugin debe cubrir antes de release:
- **Tests C++ headless:** extremos (`0.0`, `0.5`, `1.0`), tamaños de bloque variables (`32..4096` muestras), tolerancia multi-instancia (`8+` instancias simultáneas), `0` muestras no finitas y conversión/roundtrip de contratos.
- **Benchmarks RT:** `< 50 %` del presupuesto de tiempo real de bloque y **`0` asignaciones en heap** (`operator new` auditado en CI).
- **Tiempo de arranque (cold-scan):** carga e instanciación en DAW `< 1.5 s`.
- **Tests WebUI (Vitest):** fuzzing de controles, i18n, a11y, contratos JSON y puente.

### 1.2 Secuencia Local Estándar de Verificación Pre-Release (6 Pasos)
1. Validar contratos y registro: `npm run check:registry` (o `Contracts.test.js`).
2. Ejecutar suite web y bundle de producción: `npm test` y `npx vite build`.
3. Compilar WASM y nativo: `wasm\build_wasm.bat` y `build.bat` (Release).
4. Ejecutar tests unitarios C++ (`ctest --output-on-failure`).
5. Ejecutar benchmarks de tiempo real (`*_Benchmarks`, verificando `0 allocs`).
6. Validar artefacto VST3: `pluginval.exe --strictness-level 10 --skip-gui-tests --validate-in-process --random-seed 42 --output-dir reports --validate "<ruta>.vst3"`.

### 1.3 Reglas de Higiene en Tests y Guardas de CI
- **Código muerto y tests rotos:** no dejar funciones/cabeceras/archivos huérfanos en el repo ni mantener tests rotos marcados en rojo: se corrigen o eliminan en el mismo cambio junto con su código.
- **Pruebas independientes del directorio de trabajo (CWD):** validar desde al menos dos CWDs distintos resolviendo rutas mediante jerarquía explícita (`env` -> ruta relativa al ejecutable -> fallback CWD).
- **Allowlists por migración:** mantener allowlists separadas por dominio y podarlas conforme avanzan las migraciones (nunca reciclar una allowlist obsoleta para ocultar deuda nueva).
- **Guardas verificadas contra falsos negativos:** exigir `scanned > 0` al recorrer árboles de archivos, normalizar separadores de ruta (`/` vs `\`) y comprobar que la guarda realmente falla si se inyecta una regresión sintética. Auditar helpers existentes antes de diseñar utilidades nuevas.

---

## 2. Cómo lo aplica el workflow (`PluginWrapper` CI)

Los workflows por proyecto ejecutan la compilación `PluginWrapper` (`CLAP` / `VST3` / `AUv2` en macOS / `Standalone`) sobre los SDKs vendoreados offline en `ABDShared/SDKs/`:

| Paso | Qué garantiza |
| :--- | :--- |
| `abd-tools ci:bootstrap` (`Scripts/ci/sdk-pins.json`) | Hidrata `ABDShared/SDKs/` (`clap`, `clap-wrapper`, `vst3sdk`, `choc`, `miniaudio`, `libremidi`) con commits fijados y `actions/cache` para compilar sin JUCE ni NuGet. |
| `abd-tools binary:deps` | Verifica en PE Windows `0` JUCE, `0` CRT dinámico (`/MD`) y `0` DLLs de terceros. |
| `node ABDShared/Scripts/webui/verify_embedded_bundle.mjs` | Verifica que `WebUI/dist/` esté embebido sin fugas ni `*.abdbank` pesados dentro del binario nativo. |
| `python ABDShared/Scripts/docs/sync_obsidian_docs.py --check` | Verifica sincronización e integridad documental cuando el PR toca `Docs/`. |
| `cmake -S dry -B build-dry -DCMAKE_BUILD_TYPE=Release` + `ctest` | Compila los targets `CLAP`, `VST3`, `AUv2` (macOS) y `Standalone` y ejecuta los tests C++ headless. |
| Descargar `pluginval` y validar con los argumentos de §1 | CLI 1.0.4: `--validate` + ruta al `.vst3`, sin subcomando `validate` ni `--junit-xml`. |
| `Start-Process -Wait -PassThru` y comprobar `ExitCode` | `pluginval.exe` es subsistema GUI: con `&` PowerShell vuelve antes y `$LASTEXITCODE` queda vacío, así que se espera y se lee el código. |
| Compuerta sobre el informe y subida de `reports/` | Si no hay `.txt` en `reports/` o están vacíos, el job falla; el artefacto se sube siempre (`if: always()`). |

### 2.1 Flujo GitHub Multi-Repositorio, `ci:sync-workflows` y Releases Automáticas

1. **Generación y comprobación de workflows:** todo repositorio de sintetizador debe mantener `.github/workflows/ci.yml` y `.github/workflows/release.yml` sincronizados desde `synth.manifest.json` ejecutando `node Scripts/abd-tools.mjs ci:sync-workflows --repo ABD<Modelo>` (y validar con `--check`). Ambos delegan en `ajabadia/ABDShared/.github/workflows/reusable-synth-ci.yml@main` y `reusable-synth-release.yml@main`.
2. **Orden estricto de `git push` multi-repositorio:** como los workflows de cada sinte hacen `checkout` de `ajabadia/ABDShared@main` y `ajabadia/ABDBankManager@main`, el orden obligatorio de subida cuando se crea o actualiza un producto es:
   - **`1º ABDShared`** (contratos, `suite_products.json`, `DspCore`, `.webp`) y **`ABDBankManager`** (si cambió).
   - **`2º ABDFactoryBanks`** (semillas Factory nuevas).
   - **`3º ABD<Modelo>`** (código del sinte y `.github/workflows/*.yml`).
   - **`4º ABDSynths-releases` y `ABDSynthsWeb`** (manifiestos y fichas generados por `abd-tools web:sync`).
   *(Subir `ABD<Modelo>` antes que `ABDShared` provoca fallo inmediato en GitHub Actions al no encontrar su contrato en `ABDShared`.)*
3. **Permisos PAT y Secret de Release:**
   - Para empujar `.github/workflows/*.yml` por HTTPS en GitHub, el *Personal Access Token* del desarrollador necesita scopes **`repo` + `workflow`**.
   - El secret **`ABDSYNTHS_RELEASE_TOKEN`** (PAT con permiso `repo` sobre `ajabadia/ABDSynths-releases`) permite que al empujar un tag `vX.Y.Z` o lanzar `workflow_dispatch` eligiendo canal (`prod | beta | alpha`), `reusable-synth-release.yml` compile Windows + macOS Universal + Linux, empaquete con `synth:package` y publique automáticamente en `ABDSynths-releases` vía `publish-release.mjs`. Si el secret no está definido, los ZIPs quedan disponibles igualmente como artefactos del workflow.

---

## 3. Convenciones de merge del CI

Registradas a partir de cómo está construido el historial de ambos repositorios, no de una preferencia teórica. Son las que hay que seguir en el próximo cambio de CI.

### 3.1 Historial lineal: un commit por cambio

Sin merge commits (verificado: `git log --merges` vacío en `ABDAxionikVS` y en `ABDShared` al 2026-11-08). Un pull request entra como **un solo commit**; preferentemente por `rebase` o `squash`, nunca con merge commit ni con la rama de trabajo visible en `master`.

### 3.2 Mensaje: Conventional Commits con scope de área

- Forma: `tipo(scope): asunto en minúscula` — `ci(pluginval)`, `ci(bridge)`, `docs(qa)`, `fix(gestos)`, `feat(ui)`, `test(ui)`.
- El cuerpo explica **el porqué** y las alternativas descartadas, no repite el diff; los commits de agente cierran con la atribución al pie.
- Los tipos usados en la práctica son `feat`, `fix`, `docs`, `ci`, `test`, `refactor`, `chore`.

### 3.3 Un cambio de CI = un commit `ci(...)`

Las iteraciones propias de un cambio de CI no entran sueltas: se integran en `master` ya squasheadas. Ejemplo real: los cuatro commits del workflow de `pluginval` (`d8a32ba` strictness 5, `c7fefc9` SDK WebView2, `338de0d` espera del exit code, `2d018df` strictness 10) quedaron como un único `6dd1ca6 ci(pluginval): valida el VST3 en CI a strictness 10`.

**La fidelidad del squash se comprueba, no se supone:** el árbol del commit resultante debe ser idéntico al último commit de la rama.

```bash
git diff --stat <ultimo-commit-de-la-rama> <commit-squasheado>   # vacío = squash fiel
```

### 3.4 Rama de respaldo antes de reescribir

Cuando el cambio exige reescribir historial (squash de varios commits, split de uno, cambio de mensajes), se crea antes una rama de respaldo `backup/pre-squash-<tema>-<fecha>` (por ejemplo `backup/pre-squash-pluginval-2026-11-08`) y se publica en `origin`.

Se borra **solo** cuando las tres comprobaciones salen bien:

```bash
# 1. El CI quedó intacto: los workflows son idénticos entre respaldo y master
git diff --stat backup/pre-squash-<tema>-<fecha> master -- .github    # vacío

# 2. Lo único distinto es trabajo posterior a la reescritura
git diff --name-only backup/pre-squash-<tema>-<fecha> master

# 3. El contenido del respaldo ya está en origin/master
git diff --stat <tip-del-respaldo> origin/master                      # vacío
```

Si alguna falla, la rama se queda hasta resolverlo. El borrado de la copia remota (`git push origin --delete …`) es una operación de publicación y se pide explícitamente.

### 3.5 Reparto por tema cuando un commit mezcla asuntos

Un commit que mezcla temas se parte por tema, no por ficheros ni por líneas. Ejemplo real en `ABDShared`: `41e578e` mezclaba el criterio de `pluginval` con la corrección de referencias relativas y se separó en `2976afa docs(specs): …` (6 ficheros) y `f214560 docs(pluginval): …` (1 fichero).

El reparto se hace sin tocar el árbol de trabajo y se verifica con dos igualdades:

```bash
git diff --stat <commit-original> <nuevo-tip>    # vacío: el historial nuevo suma lo mismo
git diff --stat <commit-antiguo> <replay>        # vacío: los commits reaplicados no cambian
```

### 3.6 Nada se publica sin autorización

Reescribir historial, hacer `push`, borrar ramas remotas o forzar `origin` son operaciones externas: se hacen cuando se piden, y el resultado declarado es el que se ha comprobado (`git rev-parse`, `git diff`, `git status`), no el que se esperaba.

**Disparadores y checklist previo a commit (`git tag -a` en releases):**
- Ejecutar commit al cerrar una fase probada, tras arreglar un bug verificado o antes de un refactor grande; en hitos/releases etiquetar con `git tag -a vX.Y.Z -m "..."`.
- Antes de cada commit: (1) builds nativo + WASM + Vite en verde, (2) 0 archivos temporales o basura en staging, (3) 0 secretos/claves o `DBG` activos, (4) mensaje Conventional Commit claro y verificado con `git status`.

### 3.7 El CI no debe duplicar trabajo

Los workflows se disparan en `push` a `master` y en `pull_request`, no en cada rama (`bbe4295 ci: limita el push a master para no duplicar checks en PRs`). Donde hay riesgo de solapamiento se usa `concurrency` por referencia, como en `ABDShared/.github/workflows/bridge-guard.yml`.

---

## 4. Dónde vive cada cosa

| Repositorio | Ruta | Propósito |
| :--- | :--- | :--- |
| `ABDShared` | `Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md` §10.1 | Criterio técnico vigente (criterio 16) y justificación de cada parámetro. |
| `ABDShared` | `Docs/architecture/PLUGINVAL_Y_CONVENCIONES_CI.md` | Este documento: criterio registrado y convenciones de merge. |
| `ABDShared` | `.github/workflows/reusable-synth-ci.yml`, `reusable-synth-release.yml`, `synth-factory-gate.yml` | Workflows reutilizables multi-OS (`0 €`), releases y gate efímero `synth:verify-new`. |
| `ABD<Modelo>` (20 repos) | `.github/workflows/ci.yml`, `.github/workflows/release.yml` | Generados por `abd-tools ci:sync-workflows`; invocan los reutilizables de `ABDShared@main`. |
| `ABDAxionikVS` | `.github/workflows/pluginval.yml` | Validación específica de VST3 con `pluginval` (además de `ci.yml`/`release.yml`). |

---

## 5. Registro verificado

| Fecha | Hecho | Evidencia |
| :--- | :--- | :--- |
| 2026-11-07 | El criterio sube de strictness 5 a 10 con `--skip-gui-tests` y `--timeout-ms 120000`. | `2d018df` en `ABDAxionikVS`. |
| 2026-11-08 | Los 4 commits del workflow se integran como uno solo, con árbol idéntico. | `6dd1ca6`; `git diff 2d018df 6dd1ca6` vacío. |
| 2026-11-08 | La rama de respaldo `backup/pre-squash-pluginval-2026-11-08` se borra tras comprobar `.github` intacto y contenido ya presente en `origin/master`. | `git diff d46238c master -- .github` vacío. |
| 2026-11-08 | El commit `41e578e` de `ABDShared` se parte en bloque de specs (`2976afa`) y criterio `pluginval` (`f214560`) con árbol final idéntico. | `git diff 41e578e f214560 -- Docs/` vacío. |

---

## 6. Mantenimiento

- Si cambia el criterio, se cambia **en el mismo commit** `ci(pluginval)`: workflow, §10.1 de `CALIDAD_Y_ESTANDARES_VST3.md`, este documento y la tabla de fases y checklists de [`GUIA_CREACION_SINTETIZADORES.md`](GUIA_CREACION_SINTETIZADORES.md). Un criterio escrito en cuatro sitios y cambiado en dos es justo el defecto que este documento evita.
- Un cambio de nivel **no** se aplica retroactivamente al registro de §5: se añade una fila nueva, porque el nivel anterior sigue siendo historia verificable.
