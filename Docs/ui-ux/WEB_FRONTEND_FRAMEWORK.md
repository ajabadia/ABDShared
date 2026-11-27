# Web Frontend Framework (`@abdsynths/shared/WebFrame`)

Guía canónica de arquitectura e integración de frontales web compartidos para todos los proyectos de la suite ABDSynths (ABDMCX0X, ABDNeuModMakr, ABDAudioLab y plugins VST3/Web).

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

### A. Creación Básica
```javascript
import { createModalDialog } from '@abdsynths/shared';
import '@abdsynths/shared/styles/components/modal-dialog.css';

const modal = createModalDialog({
  title: 'MOTOR DE GROOVE & SHUFFLE',
  badge: 'P01', // Opcional (ej: P01, EXPORT, FX)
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
modal.setContent(document.createElement('div'));
modal.destroy();
```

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
