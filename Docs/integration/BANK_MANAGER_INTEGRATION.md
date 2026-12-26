# Integración de Bank Manager Unificado y Workspace Compartido

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`PluginWrapper`, `ABDBankManager`, `ABDAudioLab` y sintetizadores individuales) · **Estado:** ✅ Vigente (`2026-12-25`)

> **SSOT normativos relacionados:** [`WORKSPACE_DISK_FIRST_STANDARD.md`](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md) (reglas Disk-First obligatorias) y [`ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md`](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md) (decisión Zero-Iframe).

---

## 1. Principios de Arquitectura (Zero-Iframe + Disk-First)

1. **UI única en DOM directo:** cada instrumento abre `UnifiedBankModal` (`Components/BankManager/unifiedBankModal.js`) o `openUniversalBankManager` desde `@abdsynths/shared` (`workspace:*`). Prohibido usar `<iframe>`, carpetas embebidas heredadas de `abdbank/` o scripts `sync_bankmanager.js`. La app standalone `ABDBankManager` comparte además `SynthNavBar`, `NoticeService`, `MidiMonitorModal`, `GlobalSettingsModal` y `20` temas en `/MT`.
2. **Almacenamiento Disk-First compartido:** todos los plugins, standalones y `ABDBankManager` leen y escriben sobre un mismo `<SuiteWorkspaceRoot>` en disco mediante `createWorkspaceStorageDriver()` (`NativeFsDriver` sobre `banksFs.*` en C++ / `WebFsAccessDriver` en navegador).
3. **100% gobernado por contrato:** el catálogo en `Code/BankManager/Contracts/Models/` (31+ modelos hardware y propios) define capacidad de banco, sub-bancos, tamaño de patch, categorías y codecs SysEx/MIDI. Los instrumentos importan solo sus contratos; `ABDBankManager` y `ABDAudioLab` cargan el catálogo completo.
4. **Cero edición manual de JSON ni carpetas:** la UI gestiona clasificación, etiquetas `tags[]`, metadatos y portadas deduplicadas (`_covers/`). Los volcados de 1 solo preset (`.syx`, `.mid`, `.abdmod`, `.abdpart`, `.abdmulti`) se enrutan a `Presets/<Origen>/singles.abdbank` con deduplicación por `patchHash`.

---

## 2. Configuración Global y Árbol Físico del Workspace

### 2.1 `suite_config.json`

Ubicación estándar: `%APPDATA%/ABDSynths/suite_config.json` (Windows), `~/Library/Application Support/ABDSynths/suite_config.json` (macOS) o `~/.config/ABDSynths/suite_config.json` (Linux):

```json
{
  "schemaVersion": 1,
  "banksRootDir": "C:/Users/<usuario>/Documents/ABDSynths/Banks",
  "autoScanOnOpen": true,
  "preserveOriginalOnClassify": false,
  "recentTags": ["pads", "bass", "leads", "fx", "acid", "trance"]
}
```

Resolución en C++ (`BanksWorkspaceService`): `env ABDSYNTHS_BANKS_DIR` (tests) -> `suite_config.json` (`banksRootDir`) -> default `<Documents>/ABDSynths/Banks`.

### 2.2 Estructura de `<SuiteWorkspaceRoot>`

```text
<SuiteWorkspaceRoot>/
  ├── <Marca>/                          # Hardware real (Access Music, Behringer, Casio, Korg, Roland, Yamaha)
  │   └── <Modelo>/
  │       ├── Banks/{Official,Factory,Commercial,Community,User}/
  │       ├── Presets/User/singles.abdbank
  │       └── Tapes|Exports|MidiLearn|Modules/
  ├── ABDSynths/                        # Instrumentos propios (ABDEep, ABDModular, ABDMCX0X, etc.)
  │   └── <Modelo>/
  │       └── Banks/{Factory,User}/
  ├── _originals/                       # Almacén CAS: <sourceHash>.<ext> (binarios originales deduplicados)
  ├── _covers/                          # Almacén CAS: <coverHash>.webp (portadas deduplicadas)
  ├── _inbox/                           # Bandeja de entrada escaneada automáticamente (incl. .zip)
  └── _meta/
      ├── index.cache.json              # Índice incremental v2 (relPath, sizeBytes, mtimeMs, presetNames[])
      └── user_prefs.json               # Favoritos cross-instancia y etiquetas recientes
```

---

## 3. Formatos de Metadatos y Archivo `.abdbank` v2

- **`.abdbank` (ZIP):** contiene `manifest.json`, `patches/bank.json` y `cover.webp` opcional. En disco usa `"packaging": "workspace"` (referencia a `_originals/` vía `sources[].sourceHash`, `contentHash`, `baseContentHash`, `revision`); al exportar se hidrata con `hydrateAbdbankPortable()` (`"packaging": "portable"`, binarios en `source/*`).
- **`library.json`:** metadatos de colección en carpetas (`schemaVersion`, `name`, `modelId`, `origin`, `author`, `description`, `tags[]`, `cover`).
- **`<archivo>.meta.json`:** sidecar creado por `createWorkspacePropertiesSaver()` al editar propiedades o portadas de ficheros crudos (`.syx`, `.mid`, `.wav`, `.json`, `.bnk`) sin convertirlos aún a `.abdbank`.

---

## 4. Contrato Host <-> WebUI (`hostInfo` + `banksFs.*`)

En el arranque, `PluginWrapper` emite `hostInfo` con `{ modelId, compatibleModels, banksRootDir, supportsNativeFs, capabilities }`. El servicio `BanksWorkspaceService` expone en el puente (`window.__ABD_BRIDGE__.banksFs`) las acciones RPC:

| Método RPC | Argumentos principales | Comportamiento |
|---|---|---|
| `banksFs.getConfig` | `{}` | Devuelve `{ banksRootDir, defaultDir, exists, configured }` |
| `banksFs.pickBanksRootDir` | `{}` | Abre selector nativo de carpeta y actualiza `suite_config.json` |
| `banksFs.listTree` | `{ scopeModels?, includeUnclassified? }` | Lista recursiva ligera con flags `hasLibraryMeta` y `hasSidecarMeta` |
| `banksFs.readFile` | `{ relPath, encoding }` | Lectura segura (`base64`/`utf8`) validando `canonical` dentro de `<SuiteWorkspaceRoot>` |
| `banksFs.writeFileAtomic` | `{ relPath, content, encoding }` | Crea padres y escribe `.tmp` -> rename atómico |
| `banksFs.moveItem` | `{ fromRelPath, toRelPath, overwrite? }` | Mueve archivo y sidecars `.meta.json`/`.webp` asociados |
| `banksFs.deleteItem` | `{ relPath }` | Elimina archivo (y sidecars opcionales) dentro del workspace |

---

## 5. Cableado en C++ (`PluginWrapper`)

1. **Servicio de workspace:** `Code/PluginWrapper/BanksWorkspaceService.h` gestiona `suite_config.json`, validación anti path-traversal y despacho RPC `banksFs.*` en `ChocWebViewHost`.
2. **Sembrado Disk-First (`BanksWorkspaceSeeder`):** en `Code/PluginWrapper/BanksWorkspaceSeeder.h`, cada plugin con bancos de fábrica define `#ifdef <TARGET>_HAS_WORKSPACE_SEEDER` e invoca `ensureModelWorkspace(modelFolder, seeds)` al iniciar pasando `FactoryBankSeed { filename, embeddedData, embeddedSize }` reales (o sidecars presentes en `FactoryBanks/<Modelo>/`). Tanto `mountBankFromFile()` como `IPluginEngine::mountBankMemory()` (WASM) y `UnifiedBankModal` (`getBankPresets(bank)`) deben parsear y montar realmente el banco seleccionado (prohibidos stubs que solo fijan `bankMounted_ = true`). Los archivos semilla se copian a `ABDSynths/<Modelo>/Banks/Factory/` (o `<Marca>/<Modelo>/Banks/Factory/`) solo si faltan, dando prioridad a los datos embebidos en memoria frente a sidecars en disco.

---

## 6. Integración en WebUI

1. **Gate bloqueante obligatorio (`WorkspaceGateModal`):** al arrancar la WebUI nativa, llamar a `ensureWorkspaceGate({ storageDriver, locale, synthName, onReady })` (`Components/BankManager/workspaceGateModal.js`). Bloquea la operación hasta que exista un `banksRootDir` válido.
2. **Modal unificado (`UnifiedBankModal`):** abrir mediante `UnifiedBankModal` (`Components/BankManager/unifiedBankModal.js`) o `openUniversalBankManager({ storageDriver, hardwareContracts, bridge, ... })`:
   - Árbol adaptativo de 3 niveles (`Marca > Equipo > Banco`) con poda automática en modo embebido y divisor arrastrable (`sidebarSplitter.js`).
   - Búsqueda transversal de bancos y presets (`[data-el="preset-search"]`) sobre `index.cache.json` v2 con resaltado `<mark class="abd-ubm-hl">`.
   - **Previsualización flotante:** `bindHoverPreviewCard(view)` (`Components/BankManager/hoverPreviewCard.js`) muestra la ficha completa de banco o patch al pasar el ratón.
   - **Guardado de propiedades y portadas:** `createWorkspacePropertiesSaver({ storageDriver, defaultModelId, encodeCover, storeCoverDataUrl, onSaved })` (`Components/BankManager/workspacePropertiesSaver.js`) persiste `<banco>.meta.json` y almacena la portada WebP deduplicada en `_covers/`.
3. **Menú `File` (`SynthNavBar`):** conectar las acciones de abrir librería, guardar banco/preset, importar y cambiar carpeta de trabajo (`GlobalSettingsModal`) al mismo `storageDriver`.
4. **Detección MIDI Hardware:** en modo standalone hardware, usar `WebMidiService` y `WebMidiDiscovery` (`createHardwareMidiButton`) con los contratos inyectados.
