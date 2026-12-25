# Portal Web por Contratos, Releases Multi-Canal e Instalador de Suite

> **Tipo:** Arquitectura e Implementación · **Alcance:** `ABDSynthsWeb`, catálogo `ABDSynths-releases`, canales `alpha/beta/production` y gestor desktop `ABDPluginManager` (TUS) · **Estado:** ✅ Vigente (`2026-12-25`)

Ecosistema unificado de publicación, descarga, actualización y distribución de la suite `ABDSynths`, generado directamente desde los contratos de `Synth Factory v3`.

---

## 1. Portal Web Declarativo (`ABDSynthsWeb` + `abd-tools web:sync`)

- `Scripts/web/sync_web_catalog.mjs` (`abd-tools web:sync`) lee `Contracts/suite_products.json`, `<Repo>/synth.manifest.json`, `<modelo>_parameter_spec.json`, `CHANGELOG.md` e iconos `512×512` para emitir el catálogo y las fichas de `ABDSynthsWeb` (`ajabadia.es`) sin maquetación manual por instrumento.

---

## 2. Catálogo Público y Releases Multi-OS (`ABDSynths-releases`)

- **Repositorio estático (`ABDSynths-releases`):** sirve `index.json` / `catalog_full.json`, `23` fichas HTML de producto, `24` iconos y enlaces a artefactos por canal (`production`, `beta`, `alpha`) y plataforma (`win-x64`, `macos-universal`, `linux-x64`).
- **Publicación automatizada:** `Scripts/release/synth_package.mjs` (`synth:package`), `Scripts/release/publish-release.mjs` y el workflow reutilizable `.github/workflows/reusable-synth-release.yml` empaquetan los formatos nativos verificados, calculan `SHA-256` y actualizan el manifiesto de releases.

---

## 3. Gestor e Instalador Desktop estilo TUS (`ABDPluginManager v1.0.0`)

Aplicación de escritorio **100 % C++20 + `CHOC` (`0 %` JUCE, CRT `/MT`)** inspirada en el gestor de *The Usual Suspects*:

- **Inventario local en tiempo real:** escanea rutas estándar (`Common Files/CLAP`, `Common Files/VST3`, `Audio/Plug-Ins/Components`, `Standalone` y `suite_config.json`) comparando versiones instaladas frente al catálogo remoto.
- **Instalación, actualización y desinstalación selectiva:** descarga paquetes verificados por `SHA-256` y permite elegir qué formatos (`CLAP`, `VST3`, `AU`, `Standalone`) instalar o retirar, además de hidratar `WORKING FOLDER` desde `ABDFactoryBanks`.

---

## Documentos Relacionados

- [Auto-Updater y Canales de Release](../integration/AUTO_UPDATER_RELEASES.md)
- [Guía de Build y Empaquetado](../integration/BUILD_AND_PACKAGING_GUIDE.md)
- [Hub Web Único, Build y Testing](07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md)
- [Consola Web Administrativa (`web:hub /admin/`)](10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md)
