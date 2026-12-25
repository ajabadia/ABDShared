# Portal Web por Contratos, Releases Multi-Canal e Instalador de Suite

> **Tipo:** Especificación de Arquitectura Futura · **Alcance:** `ABDSynthsWeb`, canal de actualizaciones `alpha/beta/production` en `AutoUpdater` y gestor instalador estilo TUS · **Estado:** 📋 Planificado (`2026-12-23`)

Estrategia unificada de publicación, actualización y distribución de toda la suite `ABDSynths`, apoyada en los contratos de `Synth Factory v3` para eliminar páginas web manuales y unificar la experiencia del usuario final.

---

## 1. Portal Web Generado por Contratos (`ABDSynthsWeb`)

En lugar de maquetar páginas HTML individuales para cada instrumento en `ABDSynthsWeb`, el sitio se genera de forma **100 % data-driven** leyendo las fuentes únicas ya existentes:
- **Catálogo e identidad:** `Contracts/suite_products.json` + `<Repo>/synth.manifest.json` (`brand`, `archetype`, `theme`).
- **Ficha técnica automática:** `<modelo>_parameter_spec.json` (conteo de parámetros, topología, secciones, rangos), `CHANGELOG.md` y documentación pública de producto.
- **Identidad visual y demo viva:** `Assets/models/*.webp`, paleta CSS del tema (`Assets/styles/themes/<familia>.css`) y embedding opcional del bundle `WebUI/dist` + `.wasm` como prueba interactiva en navegador (con cabeceras COOP/COEP).
- **Resultado:** al dar de alta un sinte con `abd-tools synth:new`, su ficha web y tarjeta en el catálogo se generan automáticamente en el siguiente build del portal.

---

## 2. Repositorio Central de Actualizaciones (`alpha` / `beta` / `production`)

`Code/AutoUpdater/AutoUpdaterConfig.h` ya contempla `manifestUrl` junto a `allowPrerelease` para desacoplar las comprobaciones del límite de `60 req/h` de la API REST de GitHub:
- **Manifiesto estático central (`releases_manifest.json`):** publicado en el repositorio dedicado de actualizaciones de GitHub con una entrada por `productId` y tres canales explícitos:
  - `production` (estable), `beta` (candidatos públicos) y `alpha` (compilaciones tempranas).
  - Cada canal declara `version`, `releaseDate`, `notesUrl`, y artefactos por plataforma (`win-x64`, `macos-universal`, `linux-x64`, `rpi-arm64`) con `downloadUrl` y `sha256`.
- **Integración con `AboutDialog`:** selector de canal (`Production` / `Beta` / `Alpha`) persistido en `%APPDATA%/ABDSynths/` y comprobación manual/automática desde el propio diálogo *Acerca de* de cada instrumento.

---

## 3. Gestor e Instalador Unificado estilo TUS (`ABD Suite Manager`)

Aplicación de escritorio ligera (**C++20 + `CHOC`, `0 %` JUCE**) inspirada en el instalador de *The Usual Suspects* (TUS):
- **Inventario local en tiempo real:** escanea rutas estándar del sistema (`Common Files/CLAP`, `Common Files/VST3`, `Audio/Plug-Ins/Components`, carpeta `Standalone` y `suite_config.json`) mostrando qué versión y canal tiene instalado cada uno de los `20` productos.
- **Instalación y cambio de canal en 1 clic:** descarga el paquete desde `releases_manifest.json`, verifica `SHA-256`, instala o actualiza solo los formatos elegidos (`CLAP`, `VST3`, `AU`, `VST2`, `Standalone`) y permite degradar de `beta`/`alpha` a `production` si hace falta.
- **Configuración inicial Disk-First:** inicializa `WORKING FOLDER` en `suite_config.json` e hidrata las semillas oficiales desde `ABDFactoryBanks/factory_banks_catalog.json` en la primera instalación.
