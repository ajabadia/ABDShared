# Acta de verificación en equipo limpio (Windows 11) — plantilla `T7.5`

> **Tipo:** norma (`S11.1`–`S11.12`) y plantilla de acta · **Sustitución de soporte:** [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) (`ADR-010`) · **Bloque:** [`ROADMAP.md`](../../ROADMAP.md) `T7.5`.
> **Nota de vigencia (`2026-12-09`):** Este documento es el propietario normativo de las reglas de empaquetado portable WebView2 (`S11.1`–`S11.12`), válido para `ABDShared::PluginWrapper` (`CLAP`/`clap-wrapper`/`ChocWebViewHost`) y mantenimiento de plugins legacy JUCE.
> **Para qué:** dar por buena una release solo después de instalar en una máquina Windows 11 **sin** Visual Studio, sin JUCE, sin el repositorio y sin WebView2 Runtime preinstalado (o con el runtime mínimo soportado), y comprobar que la UI no depende de nada de la máquina de desarrollo.
> **Cómo se usa:** una copia de la plantilla (§1–§5) por plugin y release, con el nombre `Acta_T7.5_<plugin>_<version>_<fecha>.md`. No se marca `T7.5` como cumplido en `ROADMAP.md` hasta que exista un acta cerrada.

## 0. Reglas Normativas de Distribución Portable (`S11.1`–`S11.12`)

### 0.1 Enlace estático de WebView2 (sin DLL externa)
- **S11.1:** El target real (`_Standalone`, `_VST3`, `_CLAP`, app) enlaza WebView2 estáticamente (`NEEDS_WEBVIEW2`, `JUCE_USE_WIN_WEBVIEW2_WITH_STATIC_LINKING=1` en JUCE o `ChocWebViewHost` estático en `PluginWrapper`).
- **S11.2:** Gate de binario: `dumpbin /DEPENDENTS` sobre el `.exe` y el `.vst3` compilados **no** lista `WebView2Loader.dll`.

### 0.2 `UserDataFolder` y opciones del navegador
- **S11.3:** `.withUserDataFolder(...)` / `webviewUDF` apunta a `%APPDATA%\ABDSynths\<plugin>\WebView2` (nunca junto al `.exe` ni en `%TEMP%`), se crea antes de instanciar la vista y aisla por PID/instancia según [`ADR-003`](../decisions/ADR-003-2026-integration-puente-telemetria.md) §A.2.
- **S11.4:** Fijar color de fondo opaco del tema (`.withBackgroundColour(...)`) para evitar destellos blanco/negro al abrir y deshabilitar barra de estado (`.withStatusBarDisabled()`).

### 0.3 Resolución en Release (`BinaryData` / embebido primero)
- **S11.5:** En Release el proveedor de recursos sirve exclusivamente desde memoria embebida (`embed_resources.py` / `BinaryData`); cualquier referencia a `__FILE__`, rutas locales del repo o `localhost` queda bloqueada detrás de `#if !defined(NDEBUG)` / `JUCE_DEBUG`. Un `__FILE__` en Release es defecto bloqueante.
- **S11.6:** Todo activo servido a la UI (JS, CSS, SVG, imágenes, fuentes, JSON, WASM) entra en el bundle embebido o lo instala el paquete final; cero lecturas hacia la carpeta del repositorio.

### 0.4 Nombres embebidos (`embed_resources.py` / `juceaide`) y MIME
- **S11.7:** La búsqueda resuelve por ruta/sufijo exacto y basename exacto (case-insensitive). En `BinaryData` legado está prohibido derivar nombres con `.replace("-", "_")` porque `juceaide` elimina guiones (`top-bar.js` -> `topbar_js`) y añade sufijos numéricos en colisiones.
- **S11.8:** Sin basenames duplicados que colisionen y con tabla MIME cerrada y completa (`.html`, `.js`, `.mjs`, `.css`, `.svg`, `.png`, `.webp`, `.avif`, `.woff2`, `.wasm`, `.json`).
- **S11.9:** Gate automatizado ([`webviewAssetsGate.mjs`](../../Code/WebView2Bridge/testing/webviewAssetsGate.mjs)): comprueba que `src`/`href` de `index.html`, `url(...)` en CSS e imports dinámicos resuelvan contra los recursos embebidos con MIME válido.

### 0.5 Recursos secundarios y equipo limpio
- **S11.10:** Bancos, presets (`.syx`, `.abdbank`, `.json`, `.xml`), IRs y fuentes funcionan entregando solo el binario/instalador (embebidos, copiados por el instalador o con fallback al bundle embebido).
- **S11.11:** Verificación manual obligatoria en equipo limpio Windows 11 (§1–§5 inferior) antes de publicar release.
- **S11.12:** `pluginval` nivel 10 (`PLUGINVAL_Y_CONVENCIONES_CI.md`) y el gate `S11.9` corren en CI para bloquear regresiones de empaquetado.

### 0.6 Configuración reproducible en Windows (VS 18 BuildTools + SDK `10.0.26100.0`)
Cuando el entorno disponga únicamente de BuildTools, fijar explícitamente instancia y SDK destino en CMake:
```bat
cmake -S . -B build -G "Visual Studio 18 2026" -A x64 ^
  -DCMAKE_GENERATOR_INSTANCE="C:/Program Files (x86)/Microsoft Visual Studio/18/BuildTools" ^
  -DCMAKE_SYSTEM_VERSION=10.0.26100.0
```

## 1. Identificación

| Campo | Valor |
|---|---|
| Plugin / formato | |
| Versión y build (`kBuildNumber` o `JUNO_BUILD_VERSION`) | |
| Fecha del acta y responsable | |
| Instalador usado (SHA-256) | |
| Windows 11 (edición / build / idioma) | |
| WebView2 Runtime presente antes de instalar | `sí` / `no` · versión |

## 2. Preparación del equipo limpio

- [ ] Máquina virtual o PC recién instalado: **sin** Visual Studio, **sin** JUCE, **sin** el repositorio `ABDSynths` en disco.
- [ ] `git`, `cmake` y cualquier SDK ausentes del `PATH` (no debe poder compilarse nada).
- [ ] WebView2 Runtime **no** preinstalado: se instala como dependencia del instalador o se deja que el Evergreen lo resuelva.
- [ ] Copia del instalador descargada fuera del árbol de trabajo y verificada su SHA-256.
- [ ] Punto de restauración o instantánea tomada antes de instalar.

## 3. Instalación

- [ ] El instalador termina sin errores y sin pedir credenciales de desarrollo.
- [ ] Rutas creadas: `%APPDATA%\ABDSynths\<plugin>\WebView2` (S11.3). **No** debe aparecer ninguna carpeta `WebView2` junto al `.exe` ni en `%TEMP%`.
- [ ] `dumpbin /DEPENDENTS` sobre el binario instalado: **sin** `WebView2Loader.dll` (S11.2).
- [ ] El binario no contiene rutas del repositorio del desarrollador (`strings` sobre el `.exe`/`.vst3` sin `D:\desarrollos` ni `ABDSynth`).

## 4. Recorrido de la interfaz (S11.11)

| Zona | Abre | Sin pantalla en blanco/negro | Sin 404 | Observaciones |
|---|---|---|---|---|
| Editor principal | [ ] | [ ] | [ ] | |
| Modales (About, SysEx, Bank Manager) | [ ] | [ ] | [ ] | |
| Carga de un banco / librería | [ ] | [ ] | [ ] | |
| Carga y guardado de presets | [ ] | [ ] | [ ] | |
| Cambio de tema | [ ] | [ ] | [ ] | |
| Cerrar y reabrir en el DAW (VST3) | [ ] | [ ] | [ ] | |

- [ ] En el log del plugin no aparece `[RESOURCE] ... Not found`, ni lecturas de disco del repositorio, ni rutas con `__FILE__`.
- [ ] Los recursos secundarios (bancos, presets, IRs, fuentes) funcionan solo con el binario instalado (S11.10).
- [ ] `pluginval` (§10.1) en nivel 10 (`--strictness-level 10 --skip-gui-tests`) pasa en el equipo limpio.

## 5. Cierre

| Resultado | |
|---|---|
| Veredicto | `APTO` / `NO APTO` |
| Defectos abiertos (con `S11.x` incumplida) | |
| Evidencias adjuntas (log, capturas, salida de `dumpbin`) | |

> Un acta `NO APTO` deja el bloque `T7.*` abierto: el defecto se registra con la regla `S11.x` que incumple y no se marca `T7.5` hasta repetir la prueba con el arreglo.
