# Web Frontend Framework (`@abdsynths/shared/WebFrame`)

> **Tipo:** Guía de componente  
> **Alcance:** Marco de ventanas, barras superiores y cajones (`Components/WebFrame/`) en toda la suite `ABDSynths`  
> **Estado:** ✅ Vigente (`2026-11-28` — complementa a [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md), que rige las carcasas y controles internos de sintetizadores y efectos)

Guía canónica de arquitectura e integración de frontales web compartidos para todos los proyectos de la suite ABDSynths (`ABDMCX0X`, `ABDNeuModMakr`, `ABDAudioLab`, `ABDBankManager` y plugins VST3/Web).

---

## 1. Motivación y Principios DRY

Históricamente, cada diálogo modal y barra de navegación reinventaba:
1. **La sombra proyectada (`box-shadow`):** Se utilizaban valores duros como `rgba(0, 0, 0, 0.85)` que creaban manchones negros en temas claros.
2. **El botón de cierre (`close-btn`):** Coexistían `×` sueltas, botones rectangulares con borde, píldoras con texto `✕ Close` y SVGs de diferentes dimensiones.
3. **El apilamiento (`z-index`):** Conflictos entre la barra de menús desplegable, los drawers inferiores y las modales flotantes.

El módulo **WebFrame** consolida una base única y reutilizable bajo la estricta política de diseño:
* **100% tokens CSS `--color-*`** (0 valores `#hex` o `rgba` en componentes).
* **Archivos JS/CSS estrictamente `< 200` líneas**.
* **Accesibilidad estándar:** Atributos `role="dialog"`, `aria-modal="true"`, `aria-labelledby`, foco y cierre inmediato con tecla `Escape`.
* **Arrastre fluido por puntero:** Manejo unificado con `PointerEvent` (`attachDialogDrag`).
* **Elevación automática de profundidad:** `bringToFront` para que el último diálogo interactuado pase al frente de manera determinista.
* **Reparto limpio `WebFrame` vs `UnitKit`:** **`WebFrame`** aporta el marco exterior compartido (diálogos `ModalDialog`, barra `SynthNavBar` y cajones `Drawer`), mientras **`UnitKit`** (`@abdsynths/shared/components/unit-kit`) gobierna el interior de tarjetas, pestañas y controles de sintetizadores y efectos. Véase [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md).

---

## 1.1 Componentes Exportados (`@abdsynths/shared/components/webframe`)

```javascript
import {
  createModalDialog,
  MODAL_ICON_CLOSE,
  attachDialogDrag,
  bringToFront,
  createSynthNavBar,
  createDrawer,
} from '@abdsynths/shared/components/webframe';
import '@abdsynths/shared/components/webframe/modal-dialog.css';
```

- **`ModalDialog` (`createModalDialog`):** Diálogo flotante o modal sobre `<dialog>` nativo con cabecera estándar (`.abd-modal-head`), badge mono, subtítulo, acciones contextuales y botón de cierre universal de 26×26px con SVG monocromático.
- **`SynthNavBar` (`createSynthNavBar`):** Barra superior compartida con menús de aplicación, gestión de presets, marca/modelo y dock de transporte (especificación detallada en [`SYNTH_NAVBAR.md`](SYNTH_NAVBAR.md)).
- **`DialogDragCore` (`attachDialogDrag` / `bringToFront`):** Arrastre desacoplado por Pointer Events con *clamp* a los bordes del viewport y elevación automática de `z-index`.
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
import '@abdsynths/shared/components/webframe/modal-dialog.css';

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
| `actions` | `HTMLElement\|string` | `null` | Botones o controles adicionales en cabecera. |
| `content` | `HTMLElement\|string` | `null` | Nodo o HTML inyectado en el cuerpo de la modal. |
| `draggable` | `boolean` | `true` | Habilita arrastre con ratón/táctil desde la cabecera. |
| `modal` | `boolean` | `false` | `true` abre con backdrop modal (`showModal`); `false` modeless (`show`). |
| `backdropClose` | `boolean` | `false` | Si `true`, un clic en el backdrop exterior cierra la ventana. |
| `closeOnEsc` | `boolean` | `true` | Cierra la modal al pulsar Escape. |
| `width` / `maxWidth` | `number\|string` | auto | Anchura en píxeles o porcentaje CSS. |
| `onOpen` / `onClose` | `Function` | `null` | Callbacks de ciclo de vida. |

### B. Cabecera con Acciones Contextuales
Si la modal requiere controles en la barra de título (como `Q: 1B` o `BPM: LOCK` en Megamix):
```javascript
const actionsWrap = document.createElement('div');
actionsWrap.innerHTML = `
  <button type="button" class="my-action-btn">Q: 1B</button>
  <button type="button" class="my-action-btn">BPM: LOCK</button>
`;

const modal = createModalDialog({
  title: 'MEGAMIX LAUNCHER',
  actions: actionsWrap,
});
```
El framework insertará automáticamente el botón de cierre estándar `[✕]` (`26×26px`, centrado, SVG tokenizado) a la derecha de las acciones.

---

## 4. Estilos y Clases DRY Compartidas

En CSS no es necesario volver a maquetar bordes ni sombras. Las clases base son:
* `.abd-modal-dialog`: El contenedor `<dialog>` con `--modal-border`, `--modal-radius` y `--modal-shadow`.
* `.abd-modal-head`: Cabecera arrastrable con cursor táctil.
* `.abd-modal-badge`: Etiqueta monoespaciada para número de parte o categoría.
* `.abd-modal-title`: Título semántico H3 en negrita.
* `.abd-modal-close-btn`: Botón de cierre unificado (`26×26px`, hover acento).
* `.abd-modal-body`: Área de contenido con scroll vertical automático.

---

## 5. Pruebas Unitarias
El framework está cubierto al 100% por vitest en:
`ABDShared/Components/WebFrame/WebFrame.test.js`
