# AboutDialog — Guía de Componente

> **Tipo:** Guía de componente · **Alcance:** Diálogo modal universal de identidad, versión y actualizaciones (`ABDShared/Components/AboutDialog/`, `@abdsynths/shared/components`) · **Estado:** ✅ Vigente (`2026-12-25`)
>
> Implementación única sobre [`WebFrame v2`](WEB_FRONTEND_FRAMEWORK.md) (`createModalDialog`, `mode: 'modal'`).

---

## 1. Propósito

**`AboutDialog`** es el diálogo modal universal de identidad, información de versión y comprobación de actualizaciones para los sintetizadores y utilidades de la suite ABD.

* Montaje exclusivo sobre `<dialog>` nativo (`WebFrame v2`, `mode: 'modal'`, `closedby="any"`), con cierre único en cabecera (`X`, sin botón `CLOSE` duplicado al pie).
* Soporte nativo bilingüe **EN / ES** (`SHARED_EN.aboutDialog` / `SHARED_ES.aboutDialog`, `setLocale()`, evento global `abd:locale-change`).
* Control de apariencia desde el hospedador mediante **`theme`**, **`mode`** (`'light' | 'dark' | 'auto'`) y suscripción opcional a `themeManager` (o herencia en vivo del documento si no se fijan).
* Dos diseños desde una única clase: **estándar** (`sm`) y **split con imagen** (`md` cuando se pasa `imageSrc`).
* Conectado de forma nativa con **`ABDShared::AutoUpdater`** (C++), con manifiestos estáticos centralizados (`manifestUrl` en `ajabadia/ABDSynths-releases`) o con GitHub Releases vía `fetch` en modo standalone web / WASM.
* Ver guía completa del flujo de publicaciones y manifiestos en [`AUTO_UPDATER_RELEASES.md`](../integration/AUTO_UPDATER_RELEASES.md).

---

## 2. Opciones y API del Hospedador

| Opción | Tipo | Descripción |
|---|---|---|
| `appName` | `string` | Nombre de la aplicación/sintetizador |
| `subtitle` / `subtitleEs` | `string` | Subtítulo en EN / ES |
| `description` / `descriptionEs` | `string` | Descripción en EN / ES |
| `details` / `detailsEs` | `string` | Detalles técnicos / DSP opcionales |
| `category` / `categoryEs` | `string` | Badge de cabecera (`ABOUT` por defecto) |
| `version`, `buildNumber`, `buildDate`, `buildInfo` | `string \| number` | Metadatos de versión y compilación |
| `author`, `copyright` | `string` | Pie de autoría/copyright |
| `imageSrc`, `modelId`, `statusText` / `statusTextEs` | `string` | Activa el layout split con arte lateral (`MODEL_ARTWORK_MAP` resuelve artwork oficial por `modelId`/`repo`/`appName` si no se pasa `imageSrc`) |
| `manualUrl` | `string` | Enlace opcional al manual del instrumento |
| `repo` | `string` | Repositorio GitHub (`owner/repo`) para Releases heredado |
| `manifestUrl` | `string` | URL de manifest JSON estático centralizado (prioritario sobre `repo`) |
| `allowPrerelease` | `boolean` | Si `true`, acepta versiones marcadas con `"prerelease": true` en `manifestUrl` |
| `locale` | `'en' \| 'es'` | Idioma inicial (actualizable con `setLocale()`) |
| `theme` | `string \| null` | Familia o ID de tema (`ms2000`, `juno-light`, etc.) |
| `mode` | `'light' \| 'dark' \| 'auto' \| null` | Esquema de color explícito o automático |
| `themeManager` | `ThemeManager` | Suscripción automática a `onChange(family, scheme)` |
| `bridge` / `window.__ABD_BRIDGE__` | `object` | Puente nativo `CHOC` (`StandaloneSynthRpc`) o fallback HTTP/fetch en Web/WASM |

Métodos públicos: `open(triggerEl?)`, `close()`, `setLocale(locale)`, `setTheme(theme, mode?)`, `setMode(mode)`, `setAppearance({ theme, mode, locale })`, `checkForUpdates()`, `queryUpdateStatus()`, `renderUpdateResult(data)`, `renderUpdateError(reason)`, `destroy()`.

---

## 3. Timeout, Errores y Comportamiento Sin Red

| Ruta | Quién consulta | Timeout |
|---|---|---|
| Nativa (`PluginWrapper` / `WinHTTP` / `curl`) | `ABDShared::AutoUpdater::fetchLatestRelease` | **4 s** por intento HTTP (`4000 ms` + reintentos) y **15 s** de guarda en el diálogo |
| Web / WASM / fallback CHOC sin handler | `fetch` a `manifestUrl` o `api.github.com/.../releases/latest` con `AbortController` | **10 s** (`fetchTimeoutMs ?? 10000`) |

Estados y contrato del updater:

| Situación | Estado mostrado |
|---|---|
| Consulta en curso | `Checking for updates...` / `Buscando actualizaciones...` (botón deshabilitado) |
| Hay versión nueva (`isNewerVersion`, soportando prefijo `v` y sufijos prerelease) | `New version available: vX.Y.Z` + `DOWNLOAD {version}` |
| Respondió y no hay nada más nuevo | `You are running the latest version.` / `Estás ejecutando la última versión.` |
| Sin red / `checkFailed: true` / JSON inválido | Mensaje de error + botón `RETRY` / `REINTENTAR` |
| Timeout (`AbortError` o expiración backend) | Mensaje de timeout + botón `RETRY` / `REINTENTAR` |
| GitHub HTTP 403 / 404 | Mensaje específico de límite de peticiones / sin releases + `RETRY` |

En `__ABD_BRIDGE__` (CHOC), un retorno vacío `"{}"` en `getUpdateStatus` no se interpreta como "al día", y si `checkForUpdates` responde `"{}"` o `{ handled: false }`, el diálogo hace fallback automático a `fetch` en GitHub Releases.

---

## 4. Ejemplo de Uso

```javascript
import { createAboutDialog } from '@abdsynths/shared/components';

const dialog = createAboutDialog({
  appName: 'ABDAXModular',
  subtitle: 'Virtual Eurorack Modular Synthesizer',
  subtitleEs: 'Sintetizador Modular Eurorack Virtual',
  version: '0.1.0-alpha',
  manifestUrl: 'https://raw.githubusercontent.com/ajabadia/ABDSynths-releases/main/manifests/abdmodular.json',
  locale: 'es',
  theme: 'ms2000',
  mode: 'dark',
});

// Cambios dinámicos desde el host:
dialog.setTheme('cz101', 'light');
dialog.setLocale('en');
dialog.open();
```
