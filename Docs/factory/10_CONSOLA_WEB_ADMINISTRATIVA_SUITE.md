# Consola Web Administrativa de la Suite (`web:hub /admin/`)

> **Tipo:** Especificación de Arquitectura Futura · **Alcance:** Panel Web unificado para documentación, auditoría, backups y administración de `ABDSynths` · **Estado:** 📋 Planificado (`2026-12-23`)

Evolución del servidor único [serve_web_hub.mjs](../../Scripts/webui/serve_web_hub.mjs) (`http://127.0.0.1:5300/`) para ofrecer una **interfaz web administrativa** desde la que operar todas las utilidades de `abd-tools.mjs`, consultar la documentación del Vault Obsidian y supervisar la flota sin depender exclusivamente de la terminal.

---

## 1. Módulos Funcionales Previstos

1. **Visor de Documentación Técnica (`.md` + `.canvas`):**
   - Navegador por árbol de `ABDShared/Docs/` (arquitectura, `factory/`, `decisions/`, `dsp/`, `ui-ux/`, `specs/`) y `DOCS/` propios de cada sintetizador.
   - Renderizado limpio de Markdown con tablas, alertas, bloques de código, diagramas Mermaid y vista interactiva de los grafos `.canvas`.
   - Buscador instantáneo por título, etiqueta o palabra clave.
2. **Panel de Auditoría Determinista (`suite:audit` & `synth:doctor`):**
   - Semáforo en vivo de los `20` productos (`score`, `manifest`, `juce=0`, hallazgos por severidad).
   - Filtros interactivos por ámbito (`suite`, `shared`, `repo:<id>`), dominio (`dsp`, `webui`, `contracts`, `banks`) y severidad (`danger` .. `cosmetic`), con enlace directo a `archivo:línea`.
   - Editor visual de reglas personalizadas sobre `Contracts/audit_rules_catalog.json` (activar/desactivar reglas o añadir patrones regex/ruta sin tocar código).
3. **Centro de Copias de Seguridad (`_backups/` + `synth:snapshot`):**
   - Listado de snapshots `.zip` en `_backups/` con fecha, commit `HEAD`, tamaño y descarga/inspección de `SNAPSHOT_MANIFEST.json`.
   - Botones de disparo bajo demanda: snapshot individual (`--repo`), snapshot completo de flota (`--all`) y opciones `--include-binaries` / `--with-sdks`.
4. **Operaciones Administrativas Extensibles:**
   - **Asistente `synth:new`:** formulario validado contra `Contracts/suite_products.json` para crear nuevos sintes *Thin-Shell* con previsualización `--dry-run`.
   - **Lanzador de Certificación y Compilación:** ejecución de `synth:certify --with-cpp` y `synth:build` con streaming de salida en tiempo real (Server-Sent Events / SSE).
   - **Explorador de Bancos (`WORKING FOLDER` / `_pending/`):** estado de hidratación `ABDFactoryBanks` e inventario de bancos pendientes de curación.
   - **Inspector Git Multi-Repo (Solo lectura):** estado `clean/dirty` y rama actual de los repositorios (sin `commit` ni `push` automáticos).

---

## 2. Arquitectura Técnica y Seguridad Local

- **Backend ligero sin dependencias pesadas:** ampliación modular de `Scripts/webui/serve_web_hub.mjs` (con handlers dedicados bajo `Scripts/webui/admin/` respetando el límite `< 200` líneas por módulo).
- **Frontend:** construido sobre `UnitKit v3` y los tokens CSS compartidos de `Assets/styles/`, reutilizando `data-theme` claro/oscuro.
- **Guardas de seguridad obligatorias:**
  - Enlace exclusivo a `127.0.0.1` (nunca `0.0.0.0`).
  - Token CSRF efímero por sesión para cualquier petición `POST` que dispare comandos o edite `audit_rules_catalog.json`.
  - Ejecución de procesos hijos siempre vía `spawn`/`spawnSync` con lista blanca de comandos de `TOOLS_CATALOG` (`shell: false`, cero interpolación de comandos).
