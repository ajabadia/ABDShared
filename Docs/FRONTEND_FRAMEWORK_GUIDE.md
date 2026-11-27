# Guía del Framework Compartido de Frontales Web (`WebFrame`)
===================================================================

> **Ubicación:** `ABDShared/Components/WebFrame/`  
> **Estado:** Activo · Canon de diseño para toda la suite ABDSynths (`ABDMCX0X`, `ABDMS2000`, `ABDEep`, `ABDNeuModMakr`, etc.).

---

## 1. Filosofía y Objetivos (DRY)

El framework **`WebFrame`** unifica la arquitectura visual, el comportamiento y los contratos de componentes de interfaz web en toda la suite de sintetizadores y cajas de ritmos de ABDSynths:

1. **Cero redundancia (DRY):** Prohíbe reinventar contenedores modales, lógica de arrastre (*drag*), atajos de cierre, estilos de cabecera o botones de navegación en cada proyecto.
2. **100% Token-Driven:** No se permite ningún valor `#hex` o `rgba` cableado. Todo el diseño responde dinámicamente al sistema de tokens CSS (`--color-*`, `--space-*`, `--radius-*`, `--modal-*`).
3. **Jerarquía Tipográfica Unificada:**
   - **Título de Modal:** `font-family: var(--font-sans); font-size: 12px; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em;`
   - **Badge de Categoría/Pista:** `font-family: var(--font-mono); font-size: 9px; font-weight: 900; text-transform: uppercase; letter-spacing: 0.05em;`
   - **Subtítulo Auxiliar:** `font-family: var(--font-mono); font-size: 9.5px; font-weight: 600; color: var(--color-text-dim);`
4. **Accesibilidad y Ergonomía de Estudio:** Diálogos basados en el elemento nativo `<dialog>`, arrastre desacoplado por puntero (*mouse/touch*), cierre universal con tecla Escape, elevación automática (*z-index stack*) y botón de cierre estándar de 26×26px con SVG vectorial monocromático.

---

## 2. Componentes Principales

El módulo exporta sus componentes desde `ABDShared/Components/WebFrame/index.js`:

```javascript
import {
  createModalDialog,
  MODAL_ICON_CLOSE,
  attachDialogDrag,
  bringToFront,
  createSynthNavBar,
  createDrawer,
} from '@abdsynths/shared/components/webframe';
```

### 2.1. `ModalDialog` (`createModalDialog`)

Factoría universal de ventanas modales y diálogos flotantes arrastrables.

#### Anatomía Estándar
```
┌──────────────────────────────────────────────────────────────────┐
│ [BADGE]  TÍTULO DE LA VENTANA   Subtítulo informativo  [Btns] [X]│ <- .abd-modal-head (drag-handle)
├──────────────────────────────────────────────────────────────────┤
│                                                                  │
│                     Contenido Dinámico                           │ <- .abd-modal-body (scrollable)
│                                                                  │
└──────────────────────────────────────────────────────────────────┘
```

#### Opciones de Configuración (`ModalDialogOptions`)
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
| `backdropClose`| `boolean` | `false` | Si `true`, un clic en el backdrop exterior cierra la ventana. |
| `closeOnEsc` | `boolean` | `true` | Cierra la modal al pulsar Escape. |
| `width` / `maxWidth` | `number\|string` | auto | Anchura en píxeles o porcentaje CSS. |
| `onOpen` / `onClose` | `Function` | null | Callbacks de ciclo de vida. |

#### Ejemplo de Uso Canónico

```javascript
import { createModalDialog } from '@abdsynths/shared/components/webframe';

const myModal = createModalDialog({
  id: 'my-studio-tool',
  badge: 'DSP',
  title: 'ANALIZADOR ESPECTRAL DINÁMICO',
  subtitle: '64 Bandas · FFT 2048',
  width: 680,
  maxHeight: '80vh',
  content: '<div class="analyzer-canvas-mount"></div>',
  actions: '<button type="button" class="btn btn-xs btn-outline">Congelar</button>',
  onOpen: () => console.log('Herramienta abierta'),
  onClose: () => console.log('Herramienta cerrada'),
});

// Métodos disponibles
myModal.open();           // Muestra y trae al frente
myModal.close();          // Cierra limpiamente
myModal.toggle();         // Alterna apertura/cierre
myModal.setTitle('NUEVO TÍTULO');
myModal.setBadge('BUS A');
myModal.setSubtitle('120 BPM');
myModal.setContent(nuevoElemento);
myModal.destroy();        // Limpia listeners y retira del DOM
```

---

### 2.2. `SynthNavBar` (`createSynthNavBar`)

Barra superior estándar compartida para toda la suite de sintetizadores.
- **Marca y Modelo:** Logotipo vectorial y versión a la derecha o izquierda.
- **Gestión de Presets:** Display central con botones de navegación anterior/siguiente y buscador emergente.
- **Menús de Aplicación:** Integración nativa con menús de Archivo, Edición, Herramientas y Ayuda.
- **Dock de Transporte:** Espacio reservado para `CompactTransportBar` central u horizontal.

---

### 2.3. `DialogDragCore` (`attachDialogDrag` / `bringToFront`)

Motor ligero de arrastre desacoplado basado en punteros universales (*Pointer Events*):
- No usa coordenadas absolutas en estilos en línea destructivos; preserva la fluidez y centrado inicial.
- Ajuste seguro (*clamp*) a los márgenes de la ventana para evitar que la modal quede oculta fuera de la pantalla.
- Elevación automática de `z-index` al hacer clic en cualquier punto de la ventana.

---

## 3. Guía de Integración para Nuevas Herramientas

Cuando vayas a crear una nueva ventana, diálogo o herramienta de estudio en cualquier sinte:

1. **Importa `createModalDialog`** desde `@abdsynths/shared/components/webframe`.
2. **Importa los estilos estándar:**
   ```javascript
   import '@abdsynths/shared/components/webframe/modal-dialog.css';
   ```
3. **No maquetes una cabecera propia:** Usa siempre los parámetros `badge`, `title`, `subtitle` y `actions` de la factoría. Esto garantiza que todos los títulos mantengan exactamente el mismo tamaño (12px), la misma fuente (sans bold) y el mismo botón universal `[X]` de 26×26px.
4. **Conecta tu contenido en `content` o `myModal.body`**: La zona `.abd-modal-body` ya incluye scroll vertical automático, padding tokenizado (`var(--space-3)`) y color de texto heredado.
