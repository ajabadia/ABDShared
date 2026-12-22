# SynthNavBar — Guía de Componente y Patrón Canónico

> **Tipo:** Guía de componente · **Alcance:** Barra superior canónica de menús, atajos, `rightSlot` y menú compacto responsive (`ABDShared/Components/SynthNavBar/`, `@abdsynths/shared/components`) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Propósito

**`SynthNavBar`** es la barra superior de menús universal para todos los sintetizadores y utilidades de la suite **ABDSynths**. Provee paridad funcional con los comandos del host nativo (`ABDShared::PluginWrapper` y `StandaloneSynthShell`) dentro de WebUI, con firma canónica `brand: { title, subtitle }`, `responsive: true` por defecto (`compactMenuBreakpoint: 860`) y coordinación `Escape` LIFO con [`WebFrame v2`](WEB_FRONTEND_FRAMEWORK.md).

---

## 2. Características Principales

1. **Menús en cascada y scrubbing**: soporte declarativo para menús principales y submenús de 2 niveles (`submenu`), checkmarks reactivos vía `activeValues()` y badges de atajos (`shortcut`).
2. **Ranuras modulares**:
   - `centerSlot`: selector de preset activo, categoría o número de programa.
   - `rightSlot`: controles rápidos del HUD con `data-nav-priority="1..6"` y `data-nav-pin` para el overflow `.nav-overflow-menu` (`...`) vía `attachNavRightOverflow`.
3. **Auto-conexión con `AboutDialog`**: `about` y `checkForUpdates` invocan automáticamente `AboutDialog` (desactivable con `aboutDialog: false`).
4. **Canal MIDI global (Ch 1..16) y Diagnóstico 440 Hz**: submenú de 16 ítems con la misma `action` (`value: 1..16`) y toggle único de tono de referencia **440,0 Hz** (`'engine' | 'host' | 'device'`).
5. **Foco, ARIA y `Escape`**:
   - `role="menuitemcheckbox"` + `aria-checked`, `aria-disabled="true"` y `aria-labelledby` en `.nav-dropdown`.
   - Navegación por teclado (`ArrowDown`/`ArrowUp`/`Home`/`End`, `ArrowRight`/`ArrowLeft`, `Enter`/`Space`, `Escape` con retorno al trigger).
   - Los atajos globales (`enableGlobalShortcuts`) ignoran el foco en `input`, `textarea`, `select` y `contenteditable`.
6. **Internacionalización (`setLocale` / `setMenus`)**: etiquetas `label` / `labelEs` o `i18nKey`; `setLocale('es' | 'en')` y `setMenus(newMenus)` reconstruyen la barra en vivo.
7. **Regla de 2 niveles para multi-formato**: cuando haya más de una variante en **Importar** o **Exportar** (`.syx`, `.abdbank`, `.mid`, `.wav`), agrupar en `submenu` de 2 niveles (`Import >`, `Export >`), prefiriendo un comando inteligente unificado junto a `FileDropRouter.js`.

---

## 3. Patrón Canónico Unificado de Menús (Orden Fijo)

Todo sintetizador de la suite debe seguir el orden fijo **`File`**, **`Edit`**, **`Tools`** (si aplica), **`View`**, **`Help`**:

```text
File (Archivo)
  ├─ New Patch / Init Patch (Ctrl+N)
  ├─ Open... / Load Preset (Ctrl+O)
  ├─ Save... (Ctrl+S)              [submenú si >1 destino]
  ├─ Save As... (Ctrl+Shift+S)
  ├─ Import >                      [submenú 2 niveles si >1 formato]
  │    ├─ Smart Import (auto-detecta formato)
  │    └─ .syx / .abdbank / .mid / .wav ...
  ├─ Export >                      [submenú 2 niveles si >1 formato]
  │    └─ .syx / .abdbank / .mid / .wav ...
  ├─ Unified Bank Manager...
  ├─ Separator
  └─ Panic / All Notes Off (Ctrl+Q / Esc)

Edit (Edición)
  ├─ Undo (Ctrl+Z) / Redo (Ctrl+Y)
  ├─ Compare A/B (Ctrl+Shift+B)
  ├─ Randomize
  ├─ MIDI Learn (Ctrl+M / Ctrl+L)
  ├─ Separator
  └─ Settings... / Audio & MIDI Settings... (Ctrl+,)

Tools (Herramientas) — condicional según capacidades del sinte
  ├─ Hardware >                    [solo si tiene hardware MIDI externo]
  │    ├─ Detect Hardware
  │    ├─ MIDI Bulks > (Send/Receive .syx)
  │    └─ Device Modes > (Sound Module / Groovebox / etc.)
  ├─ Arpeggiator / Sequencer / Piano Roll / 16 Pads / Chord Memory
  ├─ Diagnostic Probe 440 Hz
  └─ Live SysEx Inspector

View (Vista)
  ├─ Zoom > (100/125/150)
  ├─ Color Theme > [familias de THEME_FAMILIES]
  ├─ Color Mode > (Dark / Light)
  ├─ Language > (ES / EN)
  ├─ Toggle Keyboard
  └─ Oscilloscope / Spectrum (si aplica)

Help (Ayuda)
  ├─ Manual / Documentation (F1)
  ├─ Check for Updates...
  ├─ Separator
  └─ About...
```

---

## 4. Entradas Obligatorias y Condicionales

### 4.1 Entradas obligatorias (todos los sintes)

| Menú | Entrada | Atajo | Notas |
|---|---|---|---|
| `File` | `New Patch` / `Init Patch` | `Ctrl+N` | Inicializa parche por defecto |
| `File` | `Open...` / `Load Preset` | `Ctrl+O` | Carga parche o banco |
| `File` | `Save...` | `Ctrl+S` | Guarda parche actual |
| `File` | `Save As...` | `Ctrl+Shift+S` | Guarda con nuevo nombre |
| `File` | `Panic / All Notes Off` | `Ctrl+Q` / `Esc` | Corta todas las notas |
| `Edit` | `Undo` | `Ctrl+Z` | Historial (`createHistoryManager`) |
| `Edit` | `Redo` | `Ctrl+Y` | Rehacer (`createHistoryManager`) |
| `Edit` | `Settings...` / `Audio & MIDI Settings...` | `Ctrl+,` | `GlobalSettingsModal` |
| `View` | `Color Mode >` (Dark/Light) | — | Polaridad de UI |
| `View` | `Language >` (ES/EN) | — | Cambio de idioma en vivo |
| `Help` | `About...` / `Check for Updates...` | — | Diálogo `AboutDialog` |

### 4.2 Entradas condicionales destacadas

| Capacidad | Entrada y Menú | Condición |
|---|---|---|
| Hardware MIDI externo | `Tools > Hardware >` (`Detect Hardware`, `MIDI Bulks >`, `Device Modes >`) | Solo si el modelo soporta hardware MIDI externo |
| Bank Manager | `File > Unified Bank Manager...` | Si gestiona bancos (`UnifiedBankModal`) |
| SysEx / Scope | `Tools > Live SysEx Inspector`, `View > Oscilloscope` | Solo si el motor los implementa |
| Secuenciador / Pads / Arp | `Tools > Piano Roll / 16 Pads / Arpeggiator` | Según capacidades del instrumento |

---

## 5. Controles Rápidos (`rightSlot`) y Overflow

En `rightSlot`, cada control declara `data-nav-priority="1..6"` (números mayores se ocultan antes en `.nav-overflow-menu`) o `data-nav-pin` (siempre visible):

| Control | Atributo | Condición |
|---|---|---|
| Voces (`0/16 V`) | `data-nav-priority="1"` | Motor polifónico |
| `Lang ES/EN` | `data-nav-priority="2"` | Siempre (`I18n`) |
| `Undo` / `Redo` | `data-nav-priority="2"` / `"3"` | Siempre (`createHistoryManager` + `NAV_UNDO_SVG`/`NAV_REDO_SVG`) |
| `Theme / Color Mode`, `MIDI Route`, `HW Mode` | `data-nav-priority="3"` | Según capacidades |
| `CompactStereoVu`, `MidiActivityLed` | `data-nav-priority="4"` | Si tiene medidor / MIDI |
| `HW Scan`, `WASM / Audio pill` | `data-nav-priority="5"` / `"6"` | Según entorno |
| `Audio ON/OFF`, `Panic`, `A/B Compare` | `data-nav-pin` | Siempre visibles |

---

## 6. Helpers Canónicos y Ejemplo de Uso

Exportados desde `@abdsynths/shared/components` (`Components/SynthNavBar/index.js`):
- `NAV_UNDO_SVG`, `NAV_REDO_SVG`: iconos SVG estándar de deshacer/rehacer.
- `buildStandardViewMenu({ toggleKeyboard, extraItems })`: `Color Theme >`, `Color Mode >`, `Language >`, `Toggle Keyboard`.
- `buildStandardHelpMenu({ aboutLabel, aboutLabelEs, includeUpdates, extraItems })`: `Check for Updates...` + `About...`.
- `buildStandardHardwareSubmenu({ deviceLabel, bulkEnabled, deviceModes })`: submenú `Tools > Hardware >`.
- `iconHtml`: propiedad opcional en cualquier ítem de menú para anteponer un icono SVG inline.

```javascript
import {
  createSynthNavBar,
  createHistoryManager,
  NAV_UNDO_SVG,
  NAV_REDO_SVG,
  buildStandardViewMenu,
  buildStandardHelpMenu,
} from '@abdsynths/shared/components';

const history = createHistoryManager({ onApply: (snap) => host.applySnapshot(snap) });

const navBar = createSynthNavBar({
  container: document.getElementById('navbar-container'),
  brand: { title: 'ABD PRO-800', subtitle: '8-Voice Polyphonic' },
  menus: [
    {
      name: 'File',
      items: [
        { label: 'New Patch', action: 'newPatch', shortcut: 'Ctrl+N' },
        { label: 'Save...', action: 'savePatch', shortcut: 'Ctrl+S' },
        { label: 'Panic', action: 'panic', shortcut: 'Ctrl+Q' },
      ],
    },
    {
      name: 'Edit',
      items: [
        { label: 'Undo', action: 'undo', shortcut: 'Ctrl+Z', iconHtml: NAV_UNDO_SVG },
        { label: 'Redo', action: 'redo', shortcut: 'Ctrl+Y', iconHtml: NAV_REDO_SVG },
        { label: 'Settings...', action: 'settings', shortcut: 'Ctrl+,' },
      ],
    },
    buildStandardViewMenu({ toggleKeyboard: true }),
    buildStandardHelpMenu({ aboutLabel: 'About ABD PRO-800...', includeUpdates: true }),
  ],
  activeValues: () => ({ colorMode: state.themeMode, lang: state.locale }),
  actions: {
    undo: () => history.undo(),
    redo: () => history.redo(),
    panic: () => host.allNotesOff(),
    settings: () => host.openSettings(),
  },
});
```

---

## 7. Las 10 Reglas de Oro

1. **Un solo componente canónico**: usar siempre `createSynthNavBar` de `@abdsynths/shared/components`.
2. **Orden fijo de menús**: `File`, `Edit`, [`Tools`], `View`, `Help` (`Tools` siempre antes que `View`).
3. **Submenús de 2 niveles para multi-formato**: `Import >` y `Export >` nunca planos si hay `> 1` variante.
4. **Importador inteligente unificado**: preferir un `Import...` auto-detectable conectado a `FileDropRouter`.
5. **i18n nativo**: cada ítem con `label` + `labelEs` o `i18nKey` y soporte de `setLocale()`.
6. **Checkmarks reactivos**: pasar `activeValues` como función para evaluar estado en cada apertura.
7. **Responsive por defecto**: `compactMenuBreakpoint: 860` y `data-nav-priority`/`data-nav-pin` en `rightSlot`.
8. **HW Route `INT/EXT/A+B`**: patrón unificado para sintes con hardware MIDI externo.
9. **Diagnóstico `440,0 Hz` único**: un solo punto de sonda activo a la vez.
10. **Pánico global**: `Panic (All Notes Off)` siempre visible y accesible.
