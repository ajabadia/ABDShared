# ADR-011: Bank Manager Unificado Zero-Iframe, Workspace Compartido y Clasificación Visual de Bancos

> **Estado:** ✅ Adoptado  
> **Fecha:** `2026-12-09`  
> **Ámbito:** Gestión de bancos, presets, librerías, portadas, SysEx y formatos especiales (cintas FSK) en `ABDShared`, `ABDBankManager` y todos los sintetizadores de la suite `ABDSynths`  
> **Documento de plan asociado:** [`PLAN_BANK_MANAGER_UNIFICADO.md`](../../_Deprecados/Docs/PLAN_BANK_MANAGER_UNIFICADO.md)

---

## 1. Contexto

Al auditar el estado de la gestión de bancos y presets tras el desacoplamiento de JUCE en `ABDBankManager` (`2026-12-09`), se verificó la coexistencia de **cuatro implementaciones paralelas** dentro de la suite:

1. **Espejo en `iframe` de `ABDBankManager` (`WebUI/abdbank/`):**
   - Copiado físicamente en `ABDMS2000/WebUI/abdbank/`, `ABDEep/WebUI/abdbank/` y `ABDMCX0X/WebUI/abdbank/` junto con scripts de sincronización (`ABDMS2000/Scripts/sync_bankmanager*.js`), copias locales de `BankManagerModal.js` y puente `window.__synthBridge`.
   - El frontend de `ABDBankManager` concentra un monolito en `WebUI/src/app.js` (**2.945 líneas**) y **22 módulos propios `>= 200` líneas** (`27` contando los 5 generados), sin adoptar `SynthNavBar`, `AboutDialog`, `I18n`, `THEME_FAMILIES` ni `NoticeService`.
2. **Drawer nativo en DOM sobre `ABDShared/Components/bank/`:**
   - (`createBankShell`, `bankCard`, `bankChips`, `bankCategories`, `savePresetModal`) usado activamente en **`ABDMCX0X`**, **`ABDAxionikVS`** y **`ABDNeuModMakr`**.
   - `ABDMCX0X` ya amplió el formato ZIP `.abdbank` en `WebUI/src/app/McxAbdbankParser.ts` con `manifest.json` (`author`, `description`, `compatibleEngines`) y portada (`cover.webp`/`png`/`jpg`), integrado con `CoverPopup/coverPopup.js` (`attachCoverPopup`, `openCoverModal`) y etiquetas rápidas en `McxRenameBankModal.ts`.
3. **Vista unificada Zero-Iframe incipiente en `ABDShared/Components/BankManager/`:**
   - `bankManagerView.js` (170 líneas), `bankManagerModal.js` (77 líneas) y `bankDataSheetView.js`, que ya combinan navegador de presets, matriz de slots (`DataSheet`) y acciones SysEx MIDI sin `iframe`, aunque todavía sin respaldo de workspace en disco ni edición visual de librerías.
4. **Gestores locales desconectados y capacidades específicas:**
   - **`ABDCZ101`:** `WebUI/src/ui/bankManager.js` + `contracts/bankManager.js` + `bankLibrary.js` + `styles/bankManager.css` (duplicado pese a que `casio-cz101` ya existe en los contratos compartidos).
   - **`ABDJUNiO601`:** `Source/UI/WebUI/browser.js` + subsistema C++ completo de lector/grabador y restauración de **cintas FSK** (`JunoTapeDecoder.h`, `JunoTapeEncoder.h`, `TapeSignalRestorer.h/.cpp`, `JunoTapeImporter.h/.cpp`, `TapeTests.cpp`, `SmartTapeTests.cpp`).
   - **`ABDModular`:** `WebUI/src/ui/bankManagerModal.mjs`.

Además, la persistencia estaba fragmentada (IndexedDB/Dexie aislado en `ABDBankManager`, archivos locales por plugin o carpetas ad-hoc), sin una carpeta de trabajo común compartida por toda la suite ni herramientas visuales para clasificar librerías, añadir etiquetas o asignar portadas y descripciones sin tocar JSON a mano.

---

## 2. Decisión

Se adopta la siguiente arquitectura unificada para toda la suite `ABDSynths`, ejecutada de forma progresiva sin romper integraciones existentes según [`PLAN_BANK_MANAGER_UNIFICADO.md`](../../_Deprecados/Docs/PLAN_BANK_MANAGER_UNIFICADO.md):

### 2.1. Separación en dos capas (Motor Headless + UI Única Zero-Iframe)
- **No se refactorizará el monolito `ABDBankManager/WebUI/src/app.js` para mantener embeds en `iframe`.**
- **Capa 1 — Motor headless único (`packages/core`, `packages/contracts`, `packages/adapters` + `ABDShared/Code/BankManager`):** conserva los contratos de los **31 modelos** (`25` TS + `6` JSON hidratados), códecs SysEx/nibble, importación/exportación (`.abdbank` v2 con retrocompatibilidad v1/v2/v3, `.syx`, `.mid`, `.json`, `.bnk`, `.abdmodbank`), deduplicación, validación Zod y transporte MIDI/hardware/software, protegidos por su suite de tests actual (**1.276 tests**).
- **Capa 2 — UI componible única Zero-Iframe en `ABDShared`:** fusiona `Components/bank/` (drawer rápido integrado en el instrumento: rail de bancos, filtros, favoritos, búsqueda y guardado ágil) y `Components/BankManager/` (matriz de slots `DataSheet`, puente MIDI/SysEx hardware, gestión de colecciones y bandeja *Sin clasificar*).
- **Estándar DRY de detección y transporte hardware (§6.6 de `GUIA_CREACION_SINTETIZADORES.md`):** todo plugin y standalone usa `WebMidiService` + `WebMidiDiscovery` + `hardwareIdentityCatalog.js` en WebUI y `ABDShared::HardwareMidiDetect` (`LibreMidiHardwareBackend.h`, 0 JUCE) + `ABDShared::HardwareDrivers` en C++ nativo, quedando prohibidos bridges MIDI locales ad-hoc por sintetizador.
- **Standalone `ABDBankManager`:** se simplificará en la fase final a una carcasa mínima multi-modelo (`SynthNavBar` + UI unificada de `ABDShared` + selector de los 31 equipos sobre el host `dry/` CHOC/`libremidi`). Cualquier mejora en la UI beneficia a la vez a todos los plugins y al standalone.

### 2.2. Directorio de trabajo compartido (`banksRootDir`) inyectado por el anfitrión
- Toda la suite comparte una única raíz configurable guardada en `%APPDATA%/ABDSynths/suite_config.json` (valor por defecto: `Documentos/ABDSynths/Banks/`), editable desde `GlobalSettingsModal`.
- **Única fuente de la verdad del workspace (`<SuiteWorkspaceRoot>`):** todos los instrumentos y utilidades comparten esa raíz única sin colisiones mediante rutas jerárquicas por marca y modelo:
  - `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/Banks/` para bancos completos y patches de instrumento (incluyendo presets de rack/patch completo en `ABDModular`).
  - `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/Presets/` para presets de sub-piezas no equivalentes a un patch completo del sinte (p. ej. módulos sueltos o selecciones parciales en `ABDModular`; Parts `.abdpart` o Multis en `ABDMCX0X`).
  - `<SuiteWorkspaceRoot>/ABDSynths/<Modelo>/{Modules,Exports,MidiLearn,Models}/` para recursos específicos de cada instrumento (`ABDModular`, `ABDMCX0X`, etc.), junto a `<Marca>/<Modelo>/Banks/...`, `_inbox/` y `_meta/`.
- Cada host nativo (`ABDShared::PluginWrapper` / `ABDBankManager/dry`) inyecta `banksRootDir`, `modelId`, `compatibleModels` y `capabilities` en `hostInfo`, y expone operaciones de lectura/escritura **acotadas exclusivamente a esa raíz** mediante validación de ruta canónica anti *path traversal* y escritura atómica (`.tmp` + rename) para evitar corrupción entre varias instancias abiertas en el DAW.
- En navegador web/WASM puro se ofrece vinculación por *File System Access API* (Chrome/Edge) con fallback automático a IndexedDB y un migrador no destructivo de bancos existentes en IndexedDB hacia disco.
- Cada instrumento muestra por defecto su subdirectorio `<modelId>/` más los de sus `compatibleModels`; `ABDBankManager` standalone expone el árbol completo de equipos.

### 2.3. Clasificación asistida desde la UI (creación automática de carpetas) y Drop-in no invasivo
- **Clasificación desde la UI:** el usuario no necesita crear subdirectorios manualmente en el explorador. Al clasificar o guardar un banco en la UI indicando **Origen** (`official`, `commercial`, `community`, `user`, `tapes` o personalizado) y opcionalmente **Autor / Librería** (`author` / `libraryName`), el motor calcula `<BanksRoot>/<modelId>/<origin>/<slug-libreria-o-autor>/`, crea los directorios automáticamente si no existen y mueve o guarda el banco allí junto con su metadata.
- **Drop-in pasivo:** si el usuario copia manualmente `.syx`, `.mid`, `.json`, `.bnk`, `.abdmodbank`, `.wav` de cinta o `.abdbank` en cualquier carpeta dentro de `<BanksRoot>`, el escáner recursivo (acelerado por caché `_meta/index.cache.json` por `path + size + mtime`) los indexa al instante sin alterar ni mover archivos originales sin permiso. La detección por **contenido** (cabecera SysEx, fabricante/ID, `manifest.json`) prevalece sobre la carpeta donde estén; la carpeta actúa como pista en formatos sin cabecera inequívoca. Cuando un archivo reconocido esté fuera de su carpeta `<modelId>/`, la UI ofrece una acción explícita *Organizar / mover a su equipo*.

### 2.4. Etiquetas de banco, descripciones y portadas 100 % visuales (cero JSON manual)
- **Etiquetas de banco (`tags[]`):** gestión mediante chips editables, autocompletado con etiquetas ya usadas y filtrado combinable en la UI (complementario a las categorías musicales por preset).
- **Portadas (`cover.webp`) y descripciones sin tocar JSON a mano:** desde el modal **Propiedades del Banco / Librería** (`WebFrame v2`), el usuario puede introducir nombre, origen, autor/librería, descripción, `tags[]` y asignar imagen por selector de archivo, arrastrar y soltar o pegar desde el portapapeles; el cliente redimensiona/comprime automáticamente a WebP (`<= 512x512`).
- **Persistencia transparente según formato:**
  - En **`.abdbank` (ZIP):** dentro del propio paquete (`manifest.json` + `cover.webp`), portable en un único archivo.
  - En **carpetas de librería/colección:** `library.json` + `cover.webp` en el directorio correspondiente.
  - En **archivos crudos sin convertir** (`.syx`, `.wav`, etc.): sidecar `<archivo>.meta.json` + `<archivo>.webp` al lado del original, sin modificar el binario hardware.
- **Cascada visual de portada:** portada del banco → portada de su librería/carpeta → imagen oficial del equipo en `ABDShared/Assets/` → icono SVG de categoría (`CoverPopup`).

### 2.5. Bancos no reconocidos y `Format Importer Registry` (cintas FSK y futuros formatos)
- Todo archivo no reconocido con confianza suficiente pasa a una bandeja virtual **Sin clasificar** (mostrando extensión, tamaño, motivo, inspección hex y asignación manual de equipo/formato persistida en `.meta.json`).
- Los formatos especiales se registran en un **`Format Importer Registry`** (`canDecode`, `decode`, `encode?` y acciones UI declarativas por modelo). El lector/grabador y restaurador de cintas de **`ABDJUNiO601`** (`JunoTapeDecoder`, `JunoTapeEncoder`, `TapeSignalRestorer`, `JunoTapeImporter`) se conserva íntegro y se conecta a través de este registro como primera capacidad FSK enchufable para `roland-juno60`, dejando listo el patrón para futuras cintas de otros sintetizadores (Poly-800, Polysix, JX-3P, etc.).

---

## 3. Alternativas Rechazadas

1. **Seguir refactorizando `ABDBankManager/WebUI/src/app.js` y sincronizando copias `WebUI/abdbank/` por `iframe`:** rechazado porque perpetúa duplicación en disco, dobles bridges, desalineación visual de temas/I18n y mantenimiento multiplicado entre `ABDMCX0X` (`Components/bank/`) y `ABDBankManager`.
2. **Reemplazar el motor de `ABDBankManager` desde cero dentro de `ABDMCX0X`:** rechazado porque los contratos de 31 modelos, códecs SysEx/Casio y 1.276 tests existentes de `ABDBankManager` son activos maduros reutilizables como librería headless.
3. **Mover automáticamente archivos copiados manualmente por el usuario sin confirmación:** rechazado para no romper rutas externas, scripts o copias de seguridad del usuario.
4. **Exigir edición manual de `library.json` o `manifest.json` para portadas, etiquetas o descripciones:** rechazado por fricción de UX; todo debe editarse desde modales nativos en la interfaz.

---

## 4. Consecuencias

- **Sin regresiones durante la transición:** `ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDJUNiO601` y `ABDMCX0X` mantienen sus mecanismos actuales hasta que cada uno migre en su fase asignada (`B4`/`B5`), momento en el que se eliminarán sus copias espejo `WebUI/abdbank/`, scripts `sync_bankmanager*.js` y UIs locales redundantes.
- **Preservación de bancos previos:** ROMs de fábrica permanecen intactas como solo lectura; archivos de usuario existentes (`.abdbank` v1/v2/v3, `.syx`, `.mid`, `.wav` FSK, `.json`, `.abdmodbank`) se leen sin conversión forzada; los bancos guardados en IndexedDB contarán con migración verificada a `<BanksRoot>`.
- **Impacto en Roadmap:** sustituye el enfoque anterior del punto 12 de Fase 2 en [`ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](../status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) e introduce la arquitectura de workspace compartido documentada en [`PLAN_BANK_MANAGER_UNIFICADO.md`](../../_Deprecados/Docs/PLAN_BANK_MANAGER_UNIFICADO.md).

---

## Estado (2026-12-21)

Decisión adoptada y en ejecución transversal. Las especificaciones normativas vigentes de workspace en disco e integración del Bank Manager residen en [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md) y [`BANK_MANAGER_INTEGRATION.md`](../integration/BANK_MANAGER_INTEGRATION.md); el seguimiento de tareas pendientes se mantiene en [`PLAN_BANK_MANAGER_UNIFICADO.md`](../../_Deprecados/Docs/PLAN_BANK_MANAGER_UNIFICADO.md).
