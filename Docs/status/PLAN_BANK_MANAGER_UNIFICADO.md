# Plan Maestro Ejecutable: Bank Manager Unificado Zero-Iframe + Workspace Compartido

> **Estado:** Listo para ejecutar (ver [ADR-011](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md))  
> **Fecha de diseño:** `2026-12-09`  
> **Objetivo:** Sustituir las 4 implementaciones paralelas actuales de gestión de bancos por **un único motor headless** + **una única UI componible Zero-Iframe en `ABDShared`** + **un directorio de trabajo compartido (`banksRootDir`)**, preservando los bancos existentes y capacidades especiales como el lector de cintas FSK de `ABDJUNiO601`.

---

## 1. Principios Innegociables

1. **Cero creación manual de carpetas para clasificar:** el usuario elige Origen/Autor/Librería en la UI y el motor crea `<BanksRoot>/<modelId>/<origin>/<slug>/` y mueve/guarda el banco allí.
2. **Cero JSON manual:** nombres, descripciones, origen, etiquetas (`tags[]`) y portadas (`cover.webp`) se editan desde modales en la interfaz; el gestor serializa `.abdbank` (`manifest.json` + `cover.webp`), `library.json` o sidecars `<archivo>.meta.json`.
3. **Cero pérdida de datos previos:** bancos ROM/fábrica intactos (solo lectura), compatibilidad completa con `.abdbank` v1/v2/v3, `.syx`, `.mid`, `.wav` de cinta, `.json`, `.abdmodbank`, más migrador no destructivo desde IndexedDB/Dexie hacia `<BanksRoot>`.
4. **Drop-in pasivo no invasivo:** los archivos copiados a mano dentro de `<BanksRoot>` se detectan y muestran automáticamente por contenido (con caché `_meta/index.cache.json`), sin mover ni sobrescribir ficheros del usuario sin confirmación explícita.
5. **Preservación de capacidades de modelo:** el subsistema C++ de cinta FSK de `ABDJUNiO601` (`JunoTapeDecoder`, `JunoTapeEncoder`, `TapeSignalRestorer`, `JunoTapeImporter`) se enchufa al `Format Importer Registry`, nunca se recorta.
6. **Cero `iframe` y cero espejos al terminar:** desaparición completa de `WebUI/abdbank/`, `sync_bankmanager*.js` y copias de `BankManagerModal.js` cuando cada sinte migre.
7. **Estándares de calidad:** `0` dependencias JUCE, `< 200` líneas por archivo JS/TS/CSS (`< 300` en C++), `0 #hex/rgb` en CSS, `0` emojis en código UI, `I18n` ES/EN, `THEME_FAMILIES`, `security_scan.mjs = 0`.

---

## 2. Inventario Verificado del Estado Actual (`2026-12-09`)

| Proyecto | Estado actual verificado | Acción objetivo |
|---|---|---|
| **`ABDBankManager`** | Host JUCE ya eliminado (`dry/` CHOC + `libremidi` y `cpp/` C++20 listos; `1.276` tests verdes). Quedan monolito `WebUI/src/app.js` (2.945 L), 22 propios + 5 `.gen.js` `>= 200` L, `0` adopción `SynthNavBar`/`I18n`/`THEME_FAMILIES`, y archivos temporales en raíz. | Conservar motor (`packages/core`, `packages/contracts`, `packages/adapters`); reducir UI standalone a shell mínimo multi-modelo (`B6`). |
| **`ABDShared/Components/bank/`** | `createBankShell`, `bankCard`, `bankChips`, `bankCategories`, `bankCatalogState`, `bankIcons`, `bankPalette32`, `savePresetModal` (usado por `ABDMCX0X`, `ABDAxionikVS`, `ABDNeuModMakr`). | Evolucionar y fusionar con `Components/BankManager/` como UI única Zero-Iframe (`B3`). |
| **`ABDShared/Components/BankManager/`** | `bankManagerView.js` (170 L), `bankManagerModal.js` (77 L), `bankDataSheetView.js`, `bankManagerEmbedLauncher.js` (79 L). | Fusionar en la UI única Zero-Iframe y retirar launcher por `iframe` cuando terminen `B4`. |
| **`ABDShared/Components/CoverPopup/`** | `coverPopup.js` (`attachCoverPopup`, `openCoverModal`, `hideCoverHoverPopover`). | Reutilizar para previsualización y zoom de portadas de bancos/librerías. |
| **`ABDMCX0X`** | Ya usa `Components/bank/` (`McxBankDrawer`, `McxSoundBankModal`, `McxTrackCoverPopup`, `McxRenameBankModal` con chips, `McxAbdbankParser.ts` con `manifest.json` + `cover.webp`), pero aún tiene copia `WebUI/abdbank/`. | Adoptar el motor workspace compartido y eliminar `ABDMCX0X/WebUI/abdbank/` (`B4`). |
| **`ABDEep`** | Usa `openUniversalBankManager` con `iframeSrc: 'abdbank/root.html'` (`abdeep_bank_manager_bridge.js`, `abdeep_bank_manager_codec.js`) + copia `ABDEep/WebUI/abdbank/`. | **Piloto B4:** cambiar launcher a Zero-Iframe + `banksRootDir` y borrar `WebUI/abdbank/`. |
| **`ABDMS2000`** | Usa `@abdsynths/bank-manager-ui`, `bridgeCore.js` (`window.__synthBridge`), `WebUI/src/components/bank/BankManagerModal.*`, `Scripts/sync_bankmanager*.js` y copia `ABDMS2000/WebUI/abdbank/`. | Migrar en `B4` reutilizando su puente `bridgeCore` en DOM directo y borrando `WebUI/abdbank/` + scripts de sync. |
| **`ABDCZ101`** | Gestor local en `WebUI/src/ui/bankManager.js`, `contracts/bankManager.js`, `bankLibrary.js`, `styles/bankManager.css`, pese a existir `casio-cz101` en contratos compartidos. | Sustituir UI local por Bank Manager unificado con adaptador interno/cartucho (`B5`). |
| **`ABDJUNiO601`** | Browser local `Source/UI/WebUI/browser.js` + subsistema C++ FSK (`JunoTapeDecoder.h`, `JunoTapeEncoder.h`, `TapeSignalRestorer.h/.cpp`, `JunoTapeImporter.h/.cpp`). | Conservar lector/grabador de cinta FSK como capacidad en `Format Importer Registry` y adoptar UI unificada (`B5`). |
| **`ABDModular`** | Wrapper local `WebUI/src/ui/bankManagerModal.mjs` + manejo `.abdmodbank`. | Conectar al workspace compartiendo carpeta `abd-modular/` y UI unificada (`B5`). |

---

## 3. Especificación Técnica del Workspace y Metadatos

### 3.1. Configuración global de suite (`%APPDATA%/ABDSynths/suite_config.json`)
En Windows: `%APPDATA%\ABDSynths\suite_config.json` (macOS: `~/Library/Application Support/ABDSynths/suite_config.json`; Linux: `~/.config/ABDSynths/suite_config.json`), compartida con los `*_standalone.json` de `StandaloneHost.cpp`:
```json
{
  "schemaVersion": 1,
  "banksRootDir": "C:/Users/<usuario>/Documents/ABDSynths/Banks",
  "autoScanOnOpen": true,
  "preserveOriginalOnClassify": false,
  "recentTags": ["pads", "bass", "leads", "fx", "acid", "trance"]
}
```
- **Regla de resolución en C++ (`BanksWorkspaceService`):** prioridad `env ABDSYNTHS_BANKS_DIR` (tests) → `suite_config.json` (`banksRootDir`) → default `<Documents>/ABDSynths/Banks` (creándolo si no existe al primer acceso de lectura/escritura).

### 3.2. Árbol físico en `<BanksRoot>`
```text
<BanksRoot>/
  ├── <modelId>/                      # Ej: access-virus-b, korg-ms2000, roland-juno60, abd-mcx0x...
  │   ├── official/                   # Bancos oficiales / ROM dumps de usuario
  │   ├── commercial/
  │   │   └── <slug-autor-o-pack>/    # Creado automáticamente desde UI al clasificar
  │   │       ├── library.json
  │   │       ├── cover.webp
  │   │       └── banco.abdbank
  │   ├── community/
  │   ├── user/                       # Por defecto para bancos nuevos/guardados
  │   └── tapes/                      # Cintas (.wav FSK) si aplica al modelo
  ├── _inbox/                         # Opcional: soltar aquí archivos para sugerir auto-clasificación
  └── _meta/
      ├── index.cache.json            # Índice incremental (relPath, size, mtimeMs, detectedModel, sha1)
      └── user_prefs.json             # Favoritos cross-instancia y últimas etiquetas usadas
```
- Los nombres `official`, `commercial`, `community`, `user`, `tapes` son orígenes estándar sugeridos en el desplegable de la UI, pero también se permiten nombres de colección personalizados creados desde la propia UI.

### 3.3. Esquemas JSON sin edición manual

#### A) Dentro de `.abdbank` (ZIP): `manifest.json` + `cover.webp`
Compatible con `McxAbdbankParser.ts` (extiende `version: 2` ya usada en `ABDBankManager` sin romper v1/v2/v3):
```json
{
  "schemaVersion": 2,
  "bankId": "virus-b-custom-pads",
  "bankName": "Ambient Pads 01",
  "modelId": "access-virus-b",
  "compatibleModels": ["access-virus-c"],
  "origin": "user",
  "libraryName": "Mis Pads",
  "author": "Usuario",
  "description": "Colección de pads modulados para directo",
  "tags": ["pads", "ambient", "lush"],
  "cover": "cover.webp",
  "createdAt": "2026-12-09T18:00:00Z",
  "updatedAt": "2026-12-09T18:30:00Z"
}
```

#### B) En carpetas de librería/colección: `library.json` + `cover.webp`
Generado automáticamente por la UI al editar una carpeta/colección o clasificar bancos dentro de ella:
```json
{
  "schemaVersion": 1,
  "name": "Vengeance Virus Collection",
  "modelId": "access-virus-b",
  "origin": "commercial",
  "author": "Vengeance Sound",
  "description": "Librería trance/electro",
  "tags": ["trance", "leads"],
  "cover": "cover.webp"
}
```

#### C) Sidecar para archivos crudos (`.syx`, `.mid`, `.wav`, `.json`, `.bnk`): `<archivo>.meta.json` + `<archivo>.webp`
Se crea **únicamente** cuando el usuario edita etiquetas, portada, descripción o asigna manualmente un equipo a un archivo no reconocido sin querer convertirlo aún a `.abdbank`:
```json
{
  "schemaVersion": 1,
  "displayName": "Juno-60 Tape Side A",
  "modelId": "roland-juno60",
  "origin": "tapes",
  "libraryName": "Roland Tape Archive",
  "author": "Roland",
  "description": "Volcado restaurado 1983",
  "tags": ["factory", "tape", "vintage"],
  "cover": "Cinta_A.webp",
  "manualOverride": true
}
```

### 3.4. Contrato Host ↔ WebUI (`hostInfo` + `banksFs.*`)
En el handshake inicial emitido por el host C++ (`PluginWrapper` y `ABDBankManager/dry`):
```json
{
  "action": "hostInfo",
  "data": {
    "modelId": "roland-juno60",
    "compatibleModels": ["roland-juno6", "roland-juno106"],
    "banksRootDir": "C:/Users/usuario/Documents/ABDSynths/Banks",
    "supportsNativeFs": true,
    "capabilities": ["tape-fsk-import", "tape-fsk-export", "hardware-syx"]
  }
}
```
Acciones RPC `banksFs.*` en el puente (`choc::ui::WebView::bind` / `PluginWrapper`):
- `banksFs.getConfig` → `{ banksRootDir, defaultDir, exists }`
- `banksFs.pickBanksRootDir` → abre diálogo nativo de carpeta, actualiza `suite_config.json` y devuelve el nuevo `banksRootDir`.
- `banksFs.listTree` `{ scopeModels?: string[], includeUnclassified?: boolean }` → lista recursiva ligera (`relPath`, `name`, `ext`, `sizeBytes`, `mtimeMs`, `hasLibraryMeta`, `hasSidecarMeta`).
- `banksFs.readFile` `{ relPath, encoding: 'base64'|'utf8' }` → contenido seguro validando que `canonical(banksRootDir + '/' + relPath)` empieza por `canonical(banksRootDir)`.
- `banksFs.writeFileAtomic` `{ relPath, content, encoding }` → crea directorios padre si no existen, escribe `.tmp` y renombra atómicamente.
- `banksFs.moveItem` `{ fromRelPath, toRelPath, overwrite?: boolean }` → mueve archivo + su sidecar `.meta.json`/`.webp` asociado (creando carpeta destino si no existe); limpia directorios vacíos opcionalmente.
- `banksFs.deleteItem` `{ relPath }` → elimina dentro de `<BanksRoot>` (con sidecars opcionales).

---

## 4. Fases de Ejecución Paso a Paso

### Fase B0 — Higiene inicial de `ABDBankManager` y línea base
- **Tareas:**
  1. Eliminar temporales de raíz de `ABDBankManager` (comprobando antes que no están referenciados en código ni CI): `rustup-init.exe`, `f1-build.log`, `f1-lint.log`, `f1-tc.log`, `f1-vitest.log`, `f1-webui.log`, `preview.log`, `standalone_debug.log`, `debug_contract.mjs`, `debug_format.mjs`, `deep_debug.mjs`, `analyze_dx7.mjs`, `check_names.mjs`.
  2. Registrar estado base ejecutando `npm test` en `ABDBankManager` (`76/76` ficheros, `1.276/1.276` tests) y en `ABDShared`.
- **Criterio de terminado:** raíz de `ABDBankManager` limpia y tests de referencia en verde.

### Fase B1 — Cimientos de Workspace Compartido (`suite_config.json` + `BanksWorkspaceService` + `GlobalSettingsModal`)
- **Tareas:**
  1. Crear en `ABDShared/Code/PluginWrapper/` `BanksWorkspaceService.h` y `BanksWorkspaceService.cpp` (`< 300` líneas cada uno) con lectura/escritura de `%APPDATA%/ABDSynths/suite_config.json`, validación estricta anti *path traversal*, escritura atómica `.tmp` → rename y resolución de rutas para Windows/macOS/Linux.
  2. Exponer `banksFs.*` y ampliar `hostInfo` en `PluginWrapper` (`ChocWebViewHost.cpp` / `StandaloneHost.cpp`) y en `ABDBankManager/dry/BankManagerDryMain.cpp`.
  3. Añadir en `ABDShared/Components/AudioMidiSettings/GlobalSettingsModal.js` la sección compartida *"Carpeta de Bancos de la Suite"* (mostrar ruta actual + botón *Cambiar carpeta...* conectado a `banksFs.pickBanksRootDir` + aviso si cambia de ruta).
  4. Crear adaptador JS unificado de almacenamiento en `ABDShared/Utils/BanksStorage/` (`workspaceStorageDriver.js` con 3 drivers: `NativeFsDriver` via `banksFs.*`, `WebFsAccessDriver` via `showDirectoryPicker()`, `IndexedDbDriver` como fallback) + módulo `indexedDbMigrator.js` para volcar bancos existentes en Dexie a `<BanksRoot>` sin borrar los originales hasta confirmación.
  5. Añadir tests C++ (validación path traversal, escritura atómica, creación de subdirectorios) y Vitest JS (drivers + migrador).
- **Criterio de terminado:** cualquier host standalone/plugin y navegador moderno lee/escribe en el mismo `<BanksRoot>` de forma atómica y segura.

### Fase B2 — Motor Headless Unificado (`Scan`, `Format Importer Registry`, `Classifier`, `Tags` & `Covers`)
- **Tareas:**
  1. Extraer y consolidar en paquetes puros (sin DOM ni `window.__JUCE__`) el motor existente de `ABDBankManager/packages/` (`contracts`, `core`, `adapters`) junto con utilidades de workspace en `ABDShared` o `ABDBankManager/packages/workspace/`:
     - **`workspaceScanner.js`:** escaneo recursivo usando `banksFs.listTree`, lectura incremental comparando `size + mtimeMs` contra `_meta/index.cache.json`.
     - **`formatImporterRegistry.js`:** registro enchufable `{ id, extensions, modelIds?, canDecode(bytes, ctx), decode(bytes, ctx), encode? }` con prioridad:
       1. `.abdbank` (manifest ZIP + portadas + parches, v1/v2/v3, unificando `ABDBankManager` + `McxAbdbankParser.ts`).
       2. Contratos SysEx/MIDI estándar de los 31 modelos (`detectModel` por contenido).
       3. Formatos de sinte específicos (`.abdmodbank` de `ABDModular`, etc.).
       4. Adaptadores de capacidad por modelo (p. ej. `.wav` FSK cuando `roland-juno60` o pista de carpeta `tapes/`).
     - **`bankClassifier.js`:** dado un banco/archivo + `{ modelId, origin, libraryName, author }`, genera ruta slug segura `<modelId>/<origin>/<slug>/`, crea carpetas, escribe/actualiza `library.json` si procede, actualiza `manifest.json` dentro de `.abdbank` o sidecar `.meta.json` y ejecuta `banksFs.moveItem`.
     - **`coverImageCodec.js`:** convierte `File`/`Blob`/paste del navegador a `cover.webp` (`<= 512x512`, manteniendo proporción con Canvas offscreen/DOM) sin salir del navegador.
  2. Mantener **bandeja virtual *Sin clasificar*** para cualquier archivo que ningún decoder reconozca o tenga baja confianza, guardando motivo + primeros bytes hex para inspección.
  3. Tests Vitest exhaustivos: drop-in en carpeta mixta (`modelId` por contenido prevalece sobre carpeta), desambiguación por carpeta, `tags[]`, clasificación automática con movimiento + sidecar, conversión `cover.webp`, lectura retrocompatible `.abdbank` v1/v2/v3.
- **Criterio de terminado:** 1.276 tests previos + nuevos tests de workspace en verde.

### Fase B3 — UI Única Zero-Iframe en `ABDShared` (`Components/bank/` + `Components/BankManager/`)
- **Tareas:**
  1. Consolidar componentes en `ABDShared/Components/BankManager/` y `ABDShared/Components/bank/` (todos `< 200` líneas, `0 #hex/rgb`, `I18n` ES/EN, compatibles con los 11 temas `THEME_FAMILIES` L/D y `NoticeService`):
     - **Shell unificado (`UnifiedBankDrawer` / `UnifiedBankModal` sobre `WebFrame v2`):**
       - **Vista Instrumento (rápida):** barra lateral/rail de colecciones (`Todo` / `Oficial` / `Comercial` / `Comunidad` / `Usuario` / `Cintas` + subcarpetas/autores + *Sin clasificar*), chips multi-filtro por `tags[]` y categorías musicales, buscador instantáneo, tarjetas con portada en cascada (`bank` → `library` → equipo `ABDShared/Assets` → icono), botón *Favorito*, doble clic cargar, menú contextual.
       - **Acciones de workspace en barra:** `+ Guardar preset/banco`, `Importar / Drop-in` (cualquier formato), *Organizar fuera de sitio* (si hay archivos sueltos en otra carpeta), *Refrescar carpeta* y botón *Vista Avanzada* (`DataSheet` / MIDI SysEx / Hex).
       - **Ranura de capacidades de modelo:** renderiza acciones declaradas por `hostInfo.capabilities` (p. ej. botones de *Importar cinta WAV*, *Restaurar señal*, *Exportar a cinta WAV* para `roland-juno60`).
     - **Modal "Propiedades del Banco / Librería" (`bankPropertiesModal.js`, `WebFrame v2`):**
       - Campos visuales: Nombre, Equipo (`modelId` bloqueado o editable), Origen (`official`/`commercial`/`community`/`user`/`tapes`/personalizado), Autor / Nombre de librería (con selector de librerías existentes o crear nueva), Descripción, chips interactivos de etiquetas `tags[]` + autocompletado, checkbox opcional *"Mover automáticamente a su carpeta organizada"*.
       - **Selector visual de portada:** arrastrar/soltar imagen, botón *Elegir imagen*, *Pegar (Ctrl+V)* y *Quitar portada*, previsualización en vivo + enlace a `CoverPopup`.
       - Cero edición de JSON expuesta al usuario.
     - **Modal/Vista "Sin clasificar":** listado de archivos no reconocidos, vista previa hex básica, selector manual de Equipo/Formato + botón *Guardar clasificación* (crea sidecar y opcionalmente mueve a su carpeta).
  2. Migrar `openUniversalBankManager` en `ABDShared/Components/BankManager/bankManagerEmbedLauncher.js` para abrir el nuevo modal Zero-Iframe en DOM directo cuando se invoque sin `iframe`, manteniendo firma compatible durante la transición.
- **Criterio de terminado:** tests DOM (`vitest` jsdom) de filtros por origen/`tags[]`, modal de propiedades con portada/etiquetas, clasificación y bandeja *Sin clasificar*; `security_scan.mjs = 0`.

### Fase B4 — Migración de Sintes con `iframe` (Piloto `ABDEep` → `ABDMS2000` → `ABDMCX0X`)
- **Orden y tareas:**
  1. **Piloto `ABDEep`:** conectar `abdeep_bank_manager_bridge.js` al nuevo `UnifiedBankModal` Zero-Iframe + `banksRootDir` (`behringer-dm12`), verificar carga/guardado/A..H x 128 y SysEx hardware/software; borrar `ABDEep/WebUI/abdbank/` y sacar `'abdbank'` de `ABDEep/WebUI/vite.build.config.js`.
  2. **`ABDMS2000`:** mantener `bridgeCore.js` y sustituir `BankManagerModal` (`@abdsynths/bank-manager-ui`) por el componente unificado de `ABDShared` (`korg-ms2000` + `korg-microkorg`), borrar `ABDMS2000/WebUI/abdbank/`, `ABDMS2000/WebUI/src/components/bank/BankManagerModal.*` y `ABDMS2000/Scripts/sync_bankmanager*.js`.
  3. **`ABDMCX0X`:** conectar `McxBankDrawer`, `McxSoundBankModal`, `McxAbdbankParser` y `McxSoundBankManager` al motor workspace compartido (`abd-mcx0x/` dentro de `<BanksRoot>`), añadiendo edición visual de portadas/etiquetas desde el drawer existente; borrar `ABDMCX0X/WebUI/abdbank/`.
- **Verificación por sinte:** `npm test` + `npm run build` en verde y verificación manual/E2E de que los bancos antiguos y las copias en `<BanksRoot>` abren con su portada, tags y tema del instrumento.

### Fase B5 — Migración de Gestores Locales y Capacidades Especiales (`ABDCZ101`, `ABDJUNiO601`, `ABDModular`, etc.)
- **Tareas:**
  1. **`ABDJUNiO601` (Crítico — Lector/Grabador de Cintas FSK):**
     - Exponer en el puente C++ / WASM de `ABDJUNiO601` las acciones `tape.importWav`, `tape.restoreSignal`, `tape.exportWav` llamando directamente a `JunoTapeImporter`, `TapeSignalRestorer` y `JunoTapeEncoder` (sin reescribir el DSP FSK en JS).
     - Registrar el adaptador `.wav` FSK para `roland-juno60` en `formatImporterRegistry` conectado al botón/drop-in de `tapes/`.
     - Reemplazar `Source/UI/WebUI/browser.js` por el componente unificado (conservando el display 7-segmentos `BK`/`PT` en el frontal).
  2. **`ABDCZ101`:** retirar `WebUI/src/ui/bankManager.js`, `contracts/bankManager.js`, `bankLibrary.js` y `styles/bankManager.css`, adoptando el componente unificado con adaptador interno/cartucho sobre el contrato `casio-cz101` ya existente.
  3. **`ABDModular`:** conectar `WebUI/src/ui/bankManagerModal.mjs` al directorio `<BanksRoot>/abd-modular/` y el formato `.abdmodbank`.
  4. **Resto de sintes (`ABDMikroVius`, `ABDAxionikVS`, `ABDNeural`, `ABDMCS48SE`, `ABDPro008`):** alinear en sus respectivos turnos de Fase 2 usando el componente unificado desde el primer día.

### Fase B6 — `ABDBankManager` Standalone como Shell Mínimo Multi-Modelo
- **Tareas:**
  1. Reemplazar `ABDBankManager/WebUI/src/app.js` (2.945 L) por una entrada mínima (`< 200` L) compuesta por:
     - `SynthNavBar` + `AboutDialog` + `GlobalSettingsModal` + selector de tema (`11/11` `THEME_FAMILIES` L/D) + `I18n` ES/EN + `NoticeService`.
     - El componente unificado de `ABDShared` en modo multi-modelo (`31` equipos) + puente MIDI hardware `dry/` (CHOC/`libremidi`).
  2. Retirar los 22 módulos UI legados redundantes de `ABDBankManager/WebUI/src/` y validar `npm test` + `npm run build:webui` + compilación C++ `ABDBankManager_DryApp` y `ABDBankManagerCoreTests`.

---

## 5. Riesgos y Salvaguardas

| Riesgo | Mitigación |
|---|---|
| Corrupción si el usuario abre el sinte en el DAW y `ABDBankManager` standalone a la vez sobre `<BanksRoot>` | 1 fichero `.abdbank` por banco + escritura atómica `.tmp`→rename + re-escaneo ligero por `mtime` al enfocar ventana o abrir modal. |
| Acceso accidental o malicioso fuera de `<BanksRoot>` | `BanksWorkspaceService` resuelve `weakly_canonical` en C++ y rechaza cualquier ruta fuera de `canonical(banksRootDir)`. |
| Regresión en lector FSK de `ABDJUNiO601` | Mantener `JunoTapeDecoder`/`JunoTapeEncoder`/`TapeSignalRestorer` en C++ intactos con sus suites `TapeTests` + `SmartTapeTests`; solo añadir fachada puente. |
| Fallo en navegadores sin File System Access API o plugins web sin disco | Driver `IndexedDbDriver` transparente bajo la misma interfaz + exportación/importación `.abdbank` estándar. |
| Rotura de tests de `ABDBankManager` (`1.276`) durante refactor | Separar paquetes headless primero (`B2`) manteniendo la suite `1.276` en verde en cada commit antes de retirar la UI vieja (`B6`). |

---

## 5b. Pendientes a estudiar en detalle (Post-B6 / Backlog)

- **Migración asistida al cambiar `banksRootDir`:** si el usuario cambia el directorio de trabajo y existe contenido en el directorio anterior, preguntar si desea **migrar** al nuevo directorio o **partir en blanco**. Si elige migrar, mostrar un selector granular para **elegir qué se migra y qué no** (por marca/modelo/agrupación/banco), resolviendo colisiones, sidecars `.meta.json`/`.webp`, `library.json` y rollback seguro antes de mover o copiar.

---

## 6. Prompt de Arranque para Continuar en Otra Conversación

Si retomas este plan en una conversación nueva, puedes copiar y pegar directamente este bloque:

> Lee primero `ABDShared/Docs/decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md`, `ABDShared/Docs/status/PLAN_BANK_MANAGER_UNIFICADO.md` y `ABDShared/Docs/status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`.
> Vamos a ejecutar el **Plan del Bank Manager Unificado Zero-Iframe + Workspace Compartido** respetando todas sus reglas (cero JUCE, cero JSON manual, cero creación manual de carpetas para clasificar, edición visual de etiquetas `tags[]` y portadas `cover.webp`, drop-in pasivo sin mover archivos a escondidas, preservación de cintas FSK de `ABDJUNiO601`, `< 200` líneas JS/CSS y `< 300` C++).
> Empieza verificando el estado actual del repo y dime qué fase toca ejecutar ahora (`B0` + `B1`, o la fase que corresponda) antes de editar código.
