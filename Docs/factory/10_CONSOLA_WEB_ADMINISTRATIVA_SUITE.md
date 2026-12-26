# Consola Web Administrativa de la Suite (`web:hub /admin/`)

> **Tipo:** Arquitectura e Implementación · **Alcance:** Panel Web unificado para documentación Obsidian, auditoría, backups, certificación y releases de `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-25`)

Interfaz web administrativa servida en `http://127.0.0.1:5300/admin/` por [serve_web_hub.mjs](../../Scripts/webui/serve_web_hub.mjs) y los módulos de `Scripts/webui/admin/`, permitiendo operar `abd-tools.mjs` y explorar el Vault Obsidian desde el navegador.

---

## 1. Módulos Implementados (`Scripts/webui/admin/`)

1. **Visor de Documentación Técnica y Grafos (`admin_md.js` + `admin_canvas.js`):**
   - Árbol completo de `ABDShared/Docs/` (`factory/`, `architecture/`, `dsp/`, `ui-ux/`, `specs/`, `integration/`, `decisions/`, `projects/`, `status/`).
   - Renderizado de Markdown con tablas, alertas, bloques de código, enlaces internos clicables y visor interactivo `.canvas` con zoom/pan (`00_GRAFO_ARQUITECTURA.canvas`, `factory/00_SYNTH_FACTORY.canvas`).
2. **Panel de Auditoría y Semáforo (`suite:audit` & `synth:doctor`):**
   - Estado en vivo de los `20` productos (`score`, `manifest`, `juce=0`, hallazgos por severidad) y filtros por ámbito/severidad con ejecución directa vía `/api/audit` y `/api/doctor`.
3. **Centro de Snapshots y Certificación (`synth:snapshot` + `synth:certify` + `binary:deps`):**
   - Inventario de backups ZIP en `_backups/`, generación bajo demanda por repo o `--all` y lanzamiento de certificación `Tier1Gate`.
4. **Panel de Instalador y Releases (`admin_installer.js` + `icon_preview.js`):**
   - Inspección del catálogo `ABDSynths-releases`, estado de publicación de los 23 productos y vista ampliada de iconos `512×512`.

---

## 2. Arquitectura y Guardas de Seguridad Local

- **Backend modular (`< 200` líneas por módulo):** `admin_app.js` + rutas `/api/docs`, `/api/audit`, `/api/doctor`, `/api/snapshot`, `/api/certify`, `/api/installer/*`.
- **Frontend:** construido sobre `UnitKit v3` y los tokens CSS de `Assets/styles/` con soporte Claro/Oscuro (`data-theme`).
- **Seguridad:** escucha estricta en `127.0.0.1`, validación de rutas canónicas dentro de `ABDShared/Docs/`, ejecución de subprocesos con `shell: false` sobre lista blanca de comandos y cobertura automatizada en `tests/webAdminConsole.test.js`.

---

## Documentos Relacionados

- [Mapa de Documentación Obsidian](../00_MAPA_DOCUMENTACION_OBSIDIAN.md)
- [Hub Web Único, Build y Testing](07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md)
- [Auditor por Reglas y Snapshots Locales](08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md)
- [Portal Web, Releases e Instalador (`ABDPluginManager`)](11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md)
