# Portal Web por Contratos, Releases Multi-Canal e Instalador de Suite

> **Tipo:** Arquitectura e Implementación · **Alcance:** `ABDSynthsWeb`, catálogo `ABDSynths-releases`, canales `alpha/beta/prod` y gestor desktop `ABDPluginManager` · **Estado:** ✅ Vigente (`2026-12-26`)

Ecosistema unificado de publicación, descarga, actualización y distribución de la suite `ABDSynths`, generado directamente desde los contratos de `Synth Factory v3`.

---

## 1. Portal Web Declarativo (`ABDSynthsWeb` + `abd-tools web:sync`)

- **`Scripts/web/sync_web_and_releases.mjs` + `Scripts/web/product_catalog_compiler.mjs` (`abd-tools web:sync`):** leen `Contracts/suite_products.json`, `Contracts/web_product_narratives.json` (opcional), `<Repo>/synth.manifest.json`, `Contracts/<modelo>.json`, `Contracts/<modelo>_parameter_spec.json`, los tokens de `Assets/styles/themes/<family>.css` y los iconos `<Repo>/Assets/icons/<productId>_512.png`.
- **Salidas generadas en `ABDSynthsWeb/abd-ia_synths/` (`ajabadia.es`):**
  - `src/data/instruments/generated_suite.ts` (catálogo tipado de instrumentos y herramientas).
  - `messages/es/instruments.json` y `messages/en/instruments.json`.
  - `public/images/icons/<productId>_512.png` y `public/images/models/*.webp`.
- **Regla de iconos (`abd-tools assets:app-icons`):** cada producto obtiene su `.ico`, `.icns`, `.rc` y PNGs (`32`, `192`, `256`, `512`) en `<Repo>/Assets/icons/` a partir de arte oficial. **Prohibido inventar o sintetizar imágenes placeholder** si falta arte fuente: la ausencia del icono debe quedar visible en auditorías.

---

## 2. Catálogo Público y Releases Multi-Canal (`ajabadia/ABDSynths-releases`)

- **Repositorio estático (`ABDSynths-releases`):** publicado en `https://ajabadia.github.io/ABDSynths-releases/` y consumido vía CDN (`raw.githubusercontent.com`). `web:sync` mantiene sincronizados:
  - `manifests/catalog.json` (índice maestro por `productId`, versión por canal y tag activo).
  - `manifests/<productId>.json` (ficha de producto, `channel`, `channels.{prod,beta,alpha}`, `assets.{windows,macos,linux}`, `sha256` e `history[]`).
  - `icons/<productId>_512.png` y fichas HTML estáticas `<productId>/index.html` regeneradas automáticamente por `ABDSynths-releases/scripts/build-pages.mjs`.
- **Canales soportados:** `prod` (estable por defecto en `AutoUpdater` y `AboutDialog`), `beta` (pre-releases / RC) y `alpha` (builds tempranos).

---

## 3. Empaquetado (`abd-tools synth:package`) y Publicación Multi-OS

- **Empaquetador unificado (`Scripts/installer/synth_packager.mjs`):** escanea `build-dry/Release` (o `build/Release`) y empaqueta los formatos nativos del instrumento en `_releases_staging/<productId>/<channel>/<version>/`:
  - Archivo ZIP `<productId>-<version>-<windows|macos|linux>.zip` con estructura de carpetas estándar `CLAP/`, `VST3/`, `AU/`, `VST2/`, `Standalone/`.
  - `package_manifest.json` con lista de formatos, artefactos y `sha256`.
- **Publicación manual o automatizada:**
  - En local: `ABDSynths-releases/scripts/publish-release.mjs --product <id> --app "<Nombre>" --version <semver> --channel <prod|beta|alpha> --win ... --mac ... --linux ...` sube los ZIPs + `SHA256SUMS.txt` a la GitHub Release `<productId>-v<semver>`, actualiza `manifests/<productId>.json` + `manifests/catalog.json` y regenera las páginas estáticas.
  - En GitHub Actions: al empujar un tag `vX.Y.Z` o lanzar `workflow_dispatch`, `.github/workflows/release.yml` invoca `ajabadia/ABDShared/.github/workflows/reusable-synth-release.yml@main`, compila en `windows-latest`, `macos-latest` (`x86_64;arm64`) y `ubuntu-latest`, ejecuta `synth:package` y, si existe el secret `ABDSYNTHS_RELEASE_TOKEN` (PAT con permiso `repo` sobre `ajabadia/ABDSynths-releases`), invoca `publish-release.mjs` automáticamente.

---

## 4. Gestor e Instalador Desktop (`ABDPluginManager`)

Aplicación de escritorio **100 % C++20 + `CHOC` (`0 %` JUCE, CRT `/MT`)** para la suite `ABDSynths`:

- **Cadena de descubrimiento del catálogo remoto:** consulta `https://ajabadia.es/api/plugins/catalog` con fallback automático a `https://ajabadia.github.io/ABDSynths-releases/manifests/catalog.json`, `https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/catalog.json` y caché local offline.
- **Inventario local y rutas (`Scripts/installer/installer_paths.mjs`):** escanea las rutas estándar del sistema (`Common Files\CLAP\ABDSynths`, `Common Files\VST3\ABDSynths`, `LocalAppData\Programs\ABDSynths\Standalone` en Windows; `~/Library/Audio/Plug-Ins/{CLAP,VST3}/ABDSynths` y `~/Applications/ABDSynths` en macOS; `~/.clap`, `~/.vst3`, `~/.local/bin` en Linux), registra versiones instaladas en `installed_state.json` y aplica elevación UAC bajo demanda (`--apply-job`) si la ruta destino lo exige.
- **Instalación, actualización, desinstalación e hidratación de bancos:** descarga los ZIPs verificando `SHA-256`, extrae selectivamente `CLAP`, `VST3`, `AU`, `VST2` y `Standalone`, e hidrata `WORKING FOLDER` (`Banks/Factory`) desde `ABDFactoryBanks/factory_banks_catalog.json` (`abd-tools banks:hydrate`).

---

## 5. Checklist de Alta de un Producto Nuevo en el Ecosistema

1. **Iconos y contrato:** crear `<Repo>/Assets/icons/<productid>_512.png` con `abd-tools assets:app-icons` (solo si hay arte oficial) y dar de alta el producto en `ABDShared/Contracts/suite_products.json`.
2. **Workflows CI/Release:** ejecutar `node Scripts/abd-tools.mjs ci:sync-workflows --repo ABD<Modelo>` (`--check` en validación).
3. **Semillas Factory:** registrar el banco Factory en `<SuiteRoot>/ABDFactoryBanks/factory_banks_catalog.json` y validar con `banks:hydrate --product <id> --check`.
4. **Sincronización declarativa:** ejecutar `node Scripts/abd-tools.mjs web:sync` para emitir `ABDSynths-releases/manifests/<id>.json`, `catalog.json` y `ABDSynthsWeb/.../generated_suite.ts` (evita `HTTP 404` en `AboutDialog`).
5. **Empaquetado:** ejecutar `node Scripts/abd-tools.mjs synth:package --product <id> --version <semver> --channel <prod|beta|alpha>`.
6. **Orden de `git push`:** subir `1º ABDShared` -> `2º ABDFactoryBanks` -> `3º ABD<Modelo>` -> `4º ABDSynths-releases` y `ABDSynthsWeb`.

---

## Documentos Relacionados

- [Auto-Updater y Canales de Release](../integration/AUTO_UPDATER_RELEASES.md)
- [Guía de Build y Empaquetado](../integration/BUILD_AND_PACKAGING_GUIDE.md)
- [Checklist Creación y Migración Zero-JUCE](09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md)
- [Convenciones de CI, `pluginval` y `Tier1Gate`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md)
