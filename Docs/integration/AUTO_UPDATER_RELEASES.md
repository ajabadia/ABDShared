# AutoUpdater y Releases Centralizadas (`ABDSynths-releases`)

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`ABDShared::AutoUpdater`, `AboutDialog`, `ABDSynths-releases`) · **Estado:** ✅ Vigente (`2026-12-26`)

> **Repositorio de releases (público):** `https://github.com/ajabadia/ABDSynths-releases`  
> **Módulo C++ (sin JUCE):** [`ABDShared/Code/AutoUpdater/`](../../Code/AutoUpdater/AutoUpdater.h)  
> **Componente WebUI:** [`ABDShared/Components/AboutDialog/`](../../Components/AboutDialog/AboutDialog.js)  
> **Guía visual de UI:** [`ABOUT_DIALOG.md`](../ui-ux/ABOUT_DIALOG.md)

---

## 1. Arquitectura general

Los repositorios de código fuente de cada sintetizador pueden ser **privados**, mientras todas las descargas públicas y manifiestos viven en un **único repositorio público centralizado** (`ajabadia/ABDSynths-releases`).

```text
Plugin C++ (ABDShared::AutoUpdater) ── o ── WebUI JS (AboutDialog)
                 │
                 ▼ GET (CDN estática, sin token, sin límite de 60 req/h)
  https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/<productId>.json
                 │
                 ▼ compara manifest.version vs currentVersion (SemVer)
                 │   [si hay versión nueva -> abre URL de descarga en navegador]
  https://github.com/ajabadia/ABDSynths-releases/releases/download/<productId>-vX.Y.Z/...
```

Ventajas frente a consultar `api.github.com/repos/<owner>/<repo>/releases/latest` por separado:
1. Un único repo público para toda la suite (incluso con los repos de código en privado).
2. Sin límite de **60 peticiones/hora por IP** de la API REST de GitHub.
3. Un JSON independiente por producto (`manifests/<productId>.json`), sin colisiones entre sintetizadores.
4. Control explícito de pre-releases (`alpha` / `beta`) y enlaces directos por sistema operativo (`windows`, `macos`, `linux`) aunque los binarios lleven la versión en el nombre del archivo.

---

## 2. Convenciones del repositorio `ABDSynths-releases`

| Elemento | Regla | Ejemplo (`ABDAXModular`) |
|---|---|---|
| `productId` | Slug en minúsculas `[a-z0-9-]` | `abdmodular` |
| Ruta del manifest | `manifests/<productId>.json` | `manifests/abdmodular.json` |
| URL pública (`manifestUrl`) | `https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/<productId>.json` | `.../manifests/abdmodular.json` |
| Tag Git / GitHub Release | `<productId>-v<semver>` | `abdmodular-v0.1.0` |
| URL de release fallback | `https://github.com/ajabadia/ABDSynths-releases/releases/tag/<productId>-v<semver>` | `.../releases/tag/abdmodular-v0.1.0` |

### Estructura mínima de `manifests/<productId>.json`

Validada por `manifests/schema.json`:

```json
{
  "product": "abdmodular",
  "appName": "ABDAXModular",
  "version": "0.1.0",
  "channel": "prod",
  "prerelease": false,
  "publishedAt": "2026-12-09T14:00:00Z",
  "releaseNotes": "Notas breves de la versión.",
  "releaseUrl": "https://github.com/ajabadia/ABDSynths-releases/releases/tag/abdmodular-v0.1.0",
  "assets": {
    "windows": "https://github.com/ajabadia/ABDSynths-releases/releases/download/abdmodular-v0.1.0/ABDAXModular-0.1.0-win64.zip",
    "macos": "https://github.com/ajabadia/ABDSynths-releases/releases/download/abdmodular-v0.1.0/ABDAXModular-0.1.0-macos.dmg",
    "linux": ""
  },
  "sha256": {
    "windows": "...",
    "macos": "..."
  },
  "channels": {
    "prod": { "version": "0.1.0", "prerelease": false, "assets": { "windows": "..." } },
    "beta": { "version": "0.2.0-beta.1", "prerelease": true, "assets": { "windows": "..." } }
  }
}
```

- Si `assets.windows` / `macos` / `linux` está vacío (`""`), tanto C++ (`ABDShared::AutoUpdater`) como JS (`AboutDialog`) hacen fallback automático a `releaseUrl` (la página de la release en GitHub).
- **Canales `prod` / `beta` / `alpha` y `prerelease: true`:** `publish-release.mjs` mantiene la tabla `channels.{prod,beta,alpha}` y apunta la raíz del JSON al canal `prod` cuando existe. Así `AutoUpdater` y `AboutDialog` solo avisan de `prerelease: true` si el cliente tiene `allowPrerelease = true`, mientras `ABDPluginManager` y el portal web muestran todos los canales publicados.

---

## 3. Cómo dar de alta un sintetizador nuevo (3 pasos)

### Paso 1: Elegir `productId`
Usa un identificador estable en minúsculas (ej. `abdeep`, `abdcz101`, `abdms2000`, `abdmcs48se`, `abdaudiolab`, `abdmodular`, `abdneumodmakr`). Será la clave en `manifests/<productId>.json` y el prefijo de todos sus tags (`<productId>-vX.Y.Z`).

### Paso 2: Configurar la URL en WebUI JS y/o C++

#### En WebUI JS (`mountStandaloneSynthApp` / `AboutDialog`)

En los sintes `Synth Factory v3`, **`mountStandaloneSynthApp` cablea `AboutDialog` automáticamente** construyendo `manifestUrl: https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/${manifest.productId}.json` a partir de `manifest.productId`, `aboutVersion`, `aboutRepo` y `aboutImageSrc`.

> [!IMPORTANT]
> Mientras no ejecutes `node Scripts/abd-tools.mjs web:sync` en `ABDShared` y subas `manifests/<productId>.json` a `ajabadia/ABDSynths-releases`, el botón *Buscar actualizaciones* del `AboutDialog` devolverá **`HTTP 404`**.

Para usos manuales fuera de `mountStandaloneSynthApp` (`AboutDialog` o `SynthNavBar.aboutDialog`):
```javascript
import { createAboutDialog } from '@abdsynths/shared/components';

const aboutDialog = createAboutDialog({
  appName: 'ABDAXModular',
  version: '0.1.0-alpha', // debe coincidir con el build actual (sin 'v' o con 'v')
  manifestUrl: 'https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json',
  // allowPrerelease: false, // opcional; poner true en builds beta/nightly
});
```

- Si el host también tiene backend nativo C++ (`window.__ABD_BRIDGE__`), el diálogo pregunta primero al backend nativo y usa `manifestUrl` cuando corre en web/WASM o en hosts CHOC sin handler nativo.
- Nota: `repo` sigue funcionando como modo heredado para repositorios públicos individuales con `/releases/latest`, pero para la suite consolidada debe usarse `manifestUrl`.

#### En C++ (`ABDShared::AutoUpdater`, 100 % sin JUCE)
```cpp
ABDShared::AutoUpdaterConfig cfg;
cfg.currentVersion      = abd::build::kVersion; // desde BuildInfo o versión CMake
cfg.manifestUrl         = "https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdcz101.json";
cfg.appName             = "ABDCZ101";
cfg.checkOnStartup      = true;
cfg.checkIntervalHours  = 24;
cfg.allowPrerelease     = false;

// Importante: ABDShared::AutoUpdater corre en std::thread sin depender de JUCE.
// En hosts PluginWrapper/CHOC, despachar al hilo UI del host (p. ej. choc::messageloop o cola UI de StandaloneHost).
cfg.dispatchToUi = [&host](std::function<void()> fn) {
    host.dispatchToUi(std::move(fn));
};

auto updater = std::make_unique<ABDShared::AutoUpdater>(cfg);
```

> El estado del último chequeo periódico se guarda en JSON estándar (`CHOC JSON`) dentro de `%APPDATA%\<appName>\update_state.json` (Windows), `~/Library/Application Support/<appName>/update_state.json` (macOS) o `~/.config/<appName>/update_state.json` (Linux).

### Paso 3: Publicar una release en `ABDSynths-releases`

Clona `https://github.com/ajabadia/ABDSynths-releases.git` (por ejemplo junto a `ABDShared`, en `../ABDSynths-releases`) y asegúrate de tener `gh` autenticado (`gh auth status`).

#### Con el script automático (recomendado)
```bash
cd ABDSynths-releases

# 1) Probar primero sin publicar ni tocar disco (--dry-run)
node scripts/publish-release.mjs \
  --product abdmodular \
  --app "ABDAXModular" \
  --version 0.2.0 \
  --notes "Nuevo módulo y mejoras de rendimiento." \
  --dry-run

# 2) Publicar release real con instaladores/zips y subir manifest + catalog.json
node scripts/publish-release.mjs \
  --product abdmodular \
  --app "ABDAXModular" \
  --version 0.2.0 \
  --notes-file ../ABDModular/CHANGELOG_0.2.0.md \
  --win dist/ABDAXModular-0.2.0-win64.zip \
  --mac dist/ABDAXModular-0.2.0-macos.dmg
```

Qué hace `scripts/publish-release.mjs` automáticamente:
1. Calcula el `SHA-256` de cada binario y genera `SHA256SUMS.txt`.
2. Crea (o actualiza con `--clobber`) la GitHub Release `<product>-v<version>` en `ajabadia/ABDSynths-releases` adjuntando los instaladores y `SHA256SUMS.txt`.
3. Genera `manifests/<product>.json` con las URLs exactas de descarga y actualiza `manifests/catalog.json`.
4. Crea el commit `release(<product>): v<version>` y hace `git push origin main` (salvo `--no-push`).

#### Modo pre-release (alpha / beta)
Añade `--prerelease` al comando (con `--version 0.2.0-beta.1`). La release quedará marcada como *Pre-release* en GitHub y `"prerelease": true` en `manifests/<product>.json`.

#### Modo manual (sin usar el script)
1. Crea una GitHub Release en `https://github.com/ajabadia/ABDSynths-releases/releases/new` con tag `<productId>-vX.Y.Z` y sube los instaladores.
2. Edita `manifests/<productId>.json` actualizando `version`, `releaseUrl`, `releaseNotes` y `assets.{windows,macos,linux}`.
3. Haz commit y `git push origin main`.

---

## 4. Cómo funciona SemVer y cómo verificar un producto

- `isNewerVersion(remote, local)` (idéntico en C++ y JS):
  - Elimina un prefijo `v`/`V` inicial (`v0.1.0` ≡ `0.1.0`).
  - Compara parte numérica `major.minor.patch`.
  - Si empatan en número, una estable (`0.1.0`) **siempre es mayor** que una prerelease (`0.1.0-alpha`).
  - Por tanto, si el build compilado tiene `0.1.0-alpha` y `manifest` publica `0.1.0`, el usuario verá actualización disponible.
  - Cuando compiles el siguiente build con `version = "0.1.0"`, el diálogo mostrará *"Estás ejecutando la última versión"* sin falsos positivos.

### Verificación rápida en local / CI
1. **JS (`ABDShared`)**: `npx vitest run Components/AboutDialog/AboutDialog.test.js`
2. **C++ standalone sin JUCE + chequeo en vivo WinHTTP**:
   ```powershell
   # Compilar Code/AutoUpdater/AutoUpdater.cpp + Code/tests/test_AutoUpdater.cpp con winhttp.lib shell32.lib
   test_AutoUpdater.exe --live https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json 0.1.0-alpha
   ```
3. **Comprobar que el manifest responde HTTP 200**:
   ```powershell
   Invoke-RestMethod https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json
   ```

---

## 5. Empaquetado de compilados, limitaciones de descarga directa y portal web

### Empaquetado de binarios por plataforma
Los ejecutables y bundles compilados (`.exe`, `.vst3`, `.clap`, `.component`, `.dmg`, `.tar.gz`) **no se suben sueltos al árbol Git**: se empaquetan mediante `abd-tools synth:package` en un `.zip` estándar por sistema operativo (`CLAP/`, `VST3/`, `AU/`, `VST2/`, `Standalone/` + `sha256`) y se adjuntan a la GitHub Release con `publish-release.mjs` (o automáticamente desde `.github/workflows/release.yml`).

```powershell
# 1) Empaquetar build Release del sinte con SHA-256 en _releases_staging/
cd ABDShared
node Scripts/abd-tools.mjs synth:package --product abdmodular --version 0.1.0 --channel prod

# 2) Publicar ZIP en ABDSynths-releases y regenerar manifests + GitHub Pages
cd ..\ABDSynths-releases
node scripts/publish-release.mjs --product abdmodular --app "ABDAXModular" --version 0.1.0 --win "..\_releases_staging\abdmodular\prod\0.1.0\abdmodular-0.1.0-windows.zip"
```

### Limitaciones reales de la descarga directa
- **Qué NO tiene límite en este esquema:** los manifiestos en `raw.githubusercontent.com` y las descargas de assets desde GitHub Releases no consumen la cuota de **60 req/h** de la API REST (límite por archivo adjunto en GitHub Releases: **2 GB**).
- **Por qué los archivos adjuntos no se auto-instalan dentro del plugin:**
  1. **Bloqueo del DAW:** si el usuario tiene cargado el `.vst3` o `.clap` en su DAW, Windows bloquea la sobrescritura en disco del binario en uso.
  2. **Permisos UAC (`C:\Program Files\Common Files\VST3` / `CLAP`):** escribir en rutas de sistema requiere elevación de administrador.
  3. **SmartScreen / Gatekeeper:** los binarios sin firma digital (*code signing* Authenticode en Windows o notarización en macOS) muestran aviso del sistema operativo la primera vez que se ejecutan.
- **Sobre `Source code (zip)` y `Source code (tar.gz)` en GitHub Releases:** GitHub añade esos dos archivos automáticamente a toda release pública, pero corresponden al **repositorio `ABDSynths-releases`** (solo contiene manifiestos, la web estática y `scripts/`), nunca al código fuente privado de cada sintetizador.

### Política de historial de versiones (`history[]`)
- `ABDShared::AutoUpdater` y `AboutDialog` siempre apuntan a la **última versión** en la raíz del JSON (`version`).
- Conviene conservar las versiones estables anteriores para que un usuario pueda hacer *rollback* si un cambio afecta a proyectos antiguos del DAW, manteniendo la tarjeta limpia y plegada.
- `publish-release.mjs` guarda automáticamente la versión sustituida en `manifest.history[]` (por defecto hasta **10 versiones**, configurable con `--max-history <N>`). Alphas/betas rotas o intermedias pueden podarse sin problema usando `--max-history 0` o editando `history[]`.

### Portal web público (GitHub Pages)
El repositorio incluye un portal estático sin paso de compilación (`index.html`, `styles.css`, `ui-shared.js`, `app.js`, `synth-page.js`, `.nojekyll`) publicado en:
- **Catálogo general:** `https://ajabadia.github.io/ABDSynths-releases/`
- **Página dedicada por sintetizador:** `https://ajabadia.github.io/ABDSynths-releases/<productId>/` (ejemplo: `https://ajabadia.github.io/ABDSynths-releases/abdmodular/`).

Al ejecutar `publish-release.mjs` (o `node scripts/build-pages.mjs` en manual), se regenera automáticamente `<productId>/index.html` con sus metatags OpenGraph/SEO, ficha bilingüe ES/EN, descarga recomendada según el sistema operativo del visitante, hashes `SHA-256` copiables, guía rápida de instalación e historial plegable (`<details>`).

Campos opcionales de presentación admitidos en `manifests/<productId>.json` (ignorados sin impacto por el parser C++ y JS del `AutoUpdater`):
- `category` / `categoryEs`, `tagline` / `taglineEs`, `description` / `descriptionEs`
- `formats`: lista de formatos incluidos, p. ej. `["Standalone", "VST3", "CLAP"]`
- `image`: URL de captura/arte de portada para la tarjeta y OpenGraph
- `accentColor`: color hex para el panel visual si no hay imagen externa

---

## 6. Gestor Desktop (`ABDPluginManager v1.0.0`) y CI Release

- Los usuarios finales disponen de **`ABDPluginManager`** (gestor desktop autónomo C++20 + CHOC) que consume el catálogo publicado en `ABDSynths-releases` para instalar, actualizar o desinstalar `CLAP`, `VST3`, `AU` y `Standalone` junto a bancos de `WORKING FOLDER`.
- Las publicaciones multi-OS se automatizan mediante `abd-tools synth:package` y `.github/workflows/reusable-synth-release.yml` (ver [`11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md`](../factory/11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md)).
