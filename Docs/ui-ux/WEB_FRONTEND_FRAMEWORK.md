# Web Frontend Framework (`@abdsynths/shared/components/webframe`)

> **Tipo:** Estándar · **Alcance:** Marco de ventanas, barras superiores y cajones (`Components/WebFrame/`) en toda la suite `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-21`)

Guía canónica de arquitectura e integración de frontales web compartidos para todos los proyectos de la suite ABDSynths (`ABDMCX0X`, `ABDNeuModMakr`, `ABDAudioLab`, `ABDBankManager` y plugins VST3/Web).

---

## 1. Motivación y Principios DRY

Históricamente, cada diálogo modal y barra de navegación reinventaba:
1. **La sombra proyectada (`box-shadow`):** Se utilizaban valores duros como `rgba(0, 0, 0, 0.85)` que creaban manchones negros en temas claros.
2. **El botón de cierre (`close-btn`):** Coexistían `×` sueltas, botones rectangulares con borde, píldoras con texto `✕ Close` y SVGs de diferentes dimensiones.
3. **El apilamiento (`z-index`):** Conflictos entre la barra de menús desplegable, los drawers inferiores y las modales flotantes.

El módulo **WebFrame** consolida una base única y reutilizable bajo la estricta política de diseño:
* **100 % tokens CSS `--color-*`** (`0 #hex`/`rgba` en componentes; véase [`STYLES_GUIDE.md`](STYLES_GUIDE.md)).
* **Archivos JS/CSS estrictamente `< 200` líneas** (véase [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md) §1).
* **Semántica nativa HTML5/ARIA (2026):** Uso de `<dialog>` nativo con `aria-labelledby` apuntando a `<h2 class="abd-modal-title">`. Prohibido añadir `role="dialog"` o `aria-modal="true"` manualmente (y prohibido `aria-modal="true"` en ventanas *modeless* abiertas con `.show()`).
* **Coordinador global `Escape` LIFO y `z-index` único (`__abdFloatingZCounter`):** En ventanas *modeless* (`registerFloatingDialog`), pulsar `Escape` cierra **exclusivamente la ventana superior activa** (respetando `[popover]:popover-open` o `dialog:modal`), sin cerrar múltiples ventanas a la vez.
* **Arrastre fluido por puntero y re-centrado:** Manejo unificado con `PointerEvent` (`attachDialogDrag`), *clamp* al viewport (`minVisible = 80px`, `top >= 0`) y doble clic en cabecera para re-centrar.
* **Animación top-layer y contención de scroll:** Entrada/salida suave con `@starting-style` + `transition-behavior: allow-discrete` fuera del *shorthand* `transition`, respetando `prefers-reduced-motion` y `overscroll-behavior: contain` en `dialog:modal` / `::backdrop`.
* **Reparto limpio `WebFrame v2` vs `UnitKit`:** **`WebFrame v2`** aporta el marco exterior compartido (`ModalDialog`, `SynthNavBar`, `Drawer`), mientras **`UnitKit`** (`@abdsynths/shared/components/unit-kit`) gobierna el interior (`.abd-kit-card`, `.abd-kit-tablist`, `.abd-kit-btn` y controles). Véase [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md).

---

## 1.1 Componentes Exportados (`@abdsynths/shared/components/webframe`)

```javascript
import {
  createModalDialog,
  MODAL_ICON_CLOSE,
  attachDialogDrag,
  attachDialogResize,
  bringToFront,
  registerFloatingDialog,
  createSynthNavBar,
  createDrawer,
} from '@abdsynths/shared/components/webframe';
// Nota: @abdsynths/shared/styles/core ya incluye modal-dialog.css
```

- **`ModalDialog` (`createModalDialog`):** Diálogo flotante o modal sobre `<dialog>` nativo con cabecera estándar (`.abd-modal-head`), badge mono, subtítulo, acciones contextuales y botón de cierre universal de 26×26px con SVG monocromático (`closeLabel` configurable para i18n).
- **`SynthNavBar` (`createSynthNavBar`):** Barra superior compartida con menús de aplicación, gestión de presets, marca/modelo y dock de transporte (especificación detallada en [`SYNTH_NAVBAR.md`](SYNTH_NAVBAR.md)).
- **`DialogDragCore` & `DialogResizeCore` (`attachDialogDrag`, `attachDialogResize`, `bringToFront`, `registerFloatingDialog`):** Arrastre y redimensionado (`resizable`) desacoplados por Pointer Events con *clamp* al viewport, elevación de `z-index` y registro en la pila LIFO de `Escape` (`registerFloatingDialog`).
- **`Drawer` (`createDrawer`):** Cajón deslizante modeless acoplado al workspace.

---

## 2. Escala de Apilamiento (Z-Index Canonical Stack)

Para evitar que los menús desplegables queden cortados por drawers o ventanas flotantes, la jerarquía se estandariza en:

| Nivel | Rango Z-Index | Uso |
| :--- | :--- | :--- |
| **Workspace / Panels** | `1..50` | Rejillas, mixers, consolas, drawers de canal |
| **Drawers Modeless** | `50..100` | Drawers deslizantes acoplados al workspace |
| **Modales Flotantes** | `10000..19999` | Diálogos arrastrables flotantes (`bringToFront`) |
| **Navbar Host & Bar** | `100000` | Barra de navegación superior fija |
| **Nav Left / Triggers** | `100001` | Contenedores de botones de menú |
| **Dropdown Menus** | `100002` | Menús desplegables (`.nav-dropdown`, `.menu-dropdown`) |
| **Cascades / Submenus** | `100003` | Submenús en cascada |

---

## 3. Uso de `createModalDialog`

### A. Creación Básica y Opciones (`ModalDialogOptions`)
```javascript
import { createModalDialog } from '@abdsynths/shared/components/webframe';
// modal-dialog.css ya viene incluido en @abdsynths/shared/styles/core

const modal = createModalDialog({
  id: 'my-studio-tool',
  title: 'MOTOR DE GROOVE & SHUFFLE',
  badge: 'P01', // Opcional (ej: P01, EXPORT, FX)
  subtitle: '64 Bandas · FFT 2048',
  width: 520,
  draggable: true,
  closeOnEsc: true,
  content: '<div class="my-content">Controles aquí...</div>',
  onClose: () => console.log('Cerrado'),
});

// Métodos disponibles:
modal.open();
modal.close();
modal.toggle();
modal.setTitle('NUEVO TÍTULO');
modal.setBadge('LIVE');
modal.setSubtitle('120 BPM');
modal.setContent(document.createElement('div'));
modal.destroy();
```

| Opción | Tipo | Defecto | Descripción |
|---|---|---|---|
| `id` | `string` | auto | Identificador DOM y prefijo ARIA. |
| `className` | `string` | `''` | Clases CSS adicionales. |
| `title` | `string` | `''` | Título en mayúsculas (Sans 12px 800). |
| `badge` | `string` | `''` | Etiqueta mono izquierda (ej. `P01`, `DSP`, `CHORD`). |
| `subtitle` | `string` | `''` | Subtítulo mono descriptivo a la derecha del título. |
| `actions` | `HTMLElement\|string` | `null` | Botones o controles adicionales en cabecera (`.abd-kit-btn`, máx. 1–2). |
| `subbar` | `HTMLElement\|string` | `null` | Barra secundaria de 34px (`.abd-kit-tablist` izquierda + aux derecha). |
| `content` | `HTMLElement\|string` | `null` | Nodo o HTML inyectado en el cuerpo de la modal (`.abd-modal-body`). |
| `footer` | `HTMLElement\|string` | `null` | Pie de acción opcional (`.abd-modal-foot`), reservado a `mode: 'modal'`. |
| `size` | `'sm'\|'md'\|'lg'\|'xl'` | `auto` | Talla canónica (`420px`, `660px`, `880px`, `1100px`). |
| `mode` | `'modeless'\|'modal'` | `'modeless'` | `'modal'` abre bloqueante (`showModal()` + top-layer + `inert`); `'modeless'` abre flotante (`show()`). |
| `closedby` | `'any'\|'closerequest'\|'none'` | `'closerequest'` | Descarte en `mode: 'modal'` (`'any'` añade light-dismiss con fallback de puntero). |
| `draggable` | `boolean` | `true` | Habilita arrastre con ratón/táctil desde cabecera y doble clic para centrar. |
| `resizable` | `boolean` | `false` | Habilita redimensionado por bordes/esquinas vía `dialogResizeCore.js` (`attachDialogResize`). |
| `closeLabel` | `string` | `'Close'` | Etiqueta accesible (`aria-label`) del botón de cierre. |
| `closeOnEsc` | `boolean` | `true` | Cierra la modal al pulsar Escape (LIFO vía `registerFloatingDialog` en `modeless`). |
| `width` / `maxWidth` | `number\|string` | `auto` | Override explícito solo si no aplica `size`. |
| `onOpen` / `onClose` | `Function` | `null` | Callbacks de ciclo de vida (`onClose(returnValue)` limpia `dialog.returnValue`). |

### B. Cabecera con Acciones Contextuales
Si la modal requiere controles en la barra de título (como `Q: 1B` o `BPM: LOCK` en Megamix):
```javascript
const actionsWrap = document.createElement('div');
actionsWrap.innerHTML = `
  <button type="button" class="abd-kit-btn">Q: 1B</button>
  <button type="button" class="abd-kit-btn">BPM: LOCK</button>
`;

const modal = createModalDialog({
  title: 'MEGAMIX LAUNCHER',
  size: 'lg',
  mode: 'modeless',
  actions: actionsWrap,
});
```
El framework insertará automáticamente el botón de cierre estándar `[✕]` (`26×26px`, centrado, SVG tokenizado) a la derecha de las acciones. Prohibido renderizar cabeceras o cierres `'X'` propios dentro de `.abd-modal-body`.

---

## 3.1 Estándar de Modales de la Suite (Lenguaje Visual 2026)

1. **Tres primitivas nativas estrictas:**
   * **Bloqueante transaccional (`mode: 'modal'`):** Guardar, Renombrar, Exportar, Ajustes Globales, Confirmaciones y About. Usa `showModal()`, `closedby`, `autofocus` en el campo/botón primario, `<form method="dialog">` y `.abd-modal-foot`.
   * **Flotante de estación (`mode: 'modeless'`):** Sintetizadores, Ajustes de Parte, Piano Roll, Arpegiador, Pads, Acordes, Groove, Rack FX, LFOs, Performance, MIDI Learn, SysEx. Usa `.show()` (**sin** `aria-modal`), permite tocar y mezclar en paralelo, aplica cambios en tiempo real (**sin** `.abd-modal-foot`) y participa en la pila LIFO de `Escape`.
   * **Menús, Pickers y Previews (`popover="auto"`):** `FxPicker`, `PerformanceParamPicker`, `McxMixerPopovers` y `CoverPopup` usan Popover API nativa con light-dismiss automático.
2. **Anatomía fija de 4 zonas:**
   * **Zona 1 `.abd-modal-head` (`36px`):** `[BADGE]` + `<h2 class="abd-modal-title">` + `.abd-modal-sub` + acciones + cierre SVG `26×26px`.
   * **Zona 2 `.abd-modal-subbar` (`34px`, opcional):** `.abd-kit-tablist` en una sola fila (sin *wrap*, indicador `[aria-selected="true"]::after` de `2px`, `focusgroup="tablist nomemory"`, y estilos de caja solo en `.abd-kit-pane-body`, nunca en `[role="tabpanel"][hidden="until-found"]`).
   * **Zona 3 `.abd-modal-body`:** tarjetas `.abd-kit-card`, cuadrículas CSS Grid uniformes (`2×2` / `4×4`, sin `flex-wrap` irregular) y botones `.abd-kit-btn` (`30px`).
   * **Zona 4 `.abd-modal-foot` (solo `mode: 'modal'`):** botones de confirmación/cancelación con `<form method="dialog">`.
3. **Coherencia de idioma (`es` / `en`):** 100 % de las etiquetas y avisos de UI siguen el idioma activo del host (`t(...)`), manteniendo el inglés solo en tecnicismos universales de audio conforme a [`I18N_MULTI_LANGUAGE_STANDARD.md`](../architecture/I18N_MULTI_LANGUAGE_STANDARD.md).

---

## 4. Estilos y Clases DRY Compartidas

En CSS no es necesario volver a maquetar bordes ni sombras. Las clases base son:
* `.abd-modal-dialog` y `.abd-modal--sm | --md | --lg | --xl`: El contenedor `<dialog>` y sus 4 tallas (`420 / 660 / 880 / 1100 px`).
* `.abd-modal-head`, `.abd-modal-subbar`, `.abd-modal-body`, `.abd-modal-foot`: Las 4 zonas estructurales.
* `.abd-modal-badge`, `.abd-modal-title`, `.abd-modal-sub`, `.abd-modal-close-btn`: Tipografía y cierre unificado (`26×26px`).
* `.abd-kit-btn` (`.is-active`, `.is-primary`): Botón unificado (`30px`, mono 10px 800) compartido entre cabecera, barra y cuerpo.

---

## 5. Pruebas Unitarias
El framework está cubierto al 100% por vitest en:
`ABDShared/Components/WebFrame/WebFrame.test.js`
