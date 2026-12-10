# GUIA DEL SISTEMA DE DISENO Y ESTILOS — ABDShared

> **Tipo:** Estándar  
> **Alcance:** Tokens CSS, paletas temáticas y contratos de estilo en toda la suite `ABDSynths`  
> **Estado:** ✅ Vigente (`2026-11-28` — alineado con `UnitKit` y capas `@layer abd.kit.*`)  
> **Propósito:** Especificación de tokens de diseño, paletas temáticas y contratos de estilo para toda la suite `ABDSynths`.

---

## 1. Arquitectura de Tokens en Cascada

El sistema de estilos utiliza un patron de cascada de 3 niveles:

1. Host Tokens (Sintetizador / Plugin, `themes/*.css`) — Define `--color-bg-base`, `--color-panel-bg`, `--color-accent`, `--kbd-*` (pares `<modelo>.css` + `<modelo>-light.css` de `THEME_FAMILIES`)
2. Global Shared Tokens (`Assets/styles/tokens.css` + `tokens/*.css`) — Provee la paleta base (`--color-*`, `--text-*`, `--space-*`, `--radius-*`, `--shadow-*`) y el bloque `[data-theme="light"]`
3. UnitKit, WebFrame & Component Tokens (`styles/components/unit-kit.css` con `@layer abd.kit.*`, `modal-dialog.css`, `scope.css`, `keyboard.css`) — Mapea variables internas de componente (`--scope-*`, `--kbd-*`, `--abd-*`) con fallback automático al Host

---

## 2. Tokens Globales Disponibles (`tokens/base-core.css` y `tokens/themes-light.css`)

Los valores reales de paleta oscuros (`:root`) y claros (`[data-theme="light"]`) se verifican contra [`Assets/styles/tokens/base-core.css`](../../Assets/styles/tokens/base-core.css) y [`Assets/styles/tokens/themes-light.css`](../../Assets/styles/tokens/themes-light.css) (**contraste WCAG `>= 4.5:1`** en textos principales, etiquetas muted y acentos de modo claro; `0 #hex`/`rgba` en componentes):

| Categoría / Token | Rol semántico | Oscuro (`:root`) | Claro (`[data-theme="light"]`) |
|---|---|---|---|
| `--color-bg-base` | Canvas, fondo principal | `#0a0e14` | `#e8ecf1` |
| `--color-panel-bg` | Cards, paneles, sidebars | `#0f1620` | `#f7f9fc` |
| `--color-panel-surface` | Paneles anidados, módulos | `#151f2e` | `#ffffff` |
| `--color-panel-surface-elevated` | Modals, popovers, tooltips | `#1c2a3d` | `#ffffff` |
| `--color-panel-border` / `-strong` / `-dim` | Bordes (defecto / foco / sutil) | `rgba(0,195,255, 0.2 / 0.45 / 0.1)` | `rgba(0,96,170, 0.28 / 0.55 / 0.14)` |
| `--color-accent` / `-hover` / `-active` / `-dim` | Acento interactivo | `#00c3ff` / `#38d3ff` / `#0099cc` / `0.15` | `#0069b8` / `#0080dc` / `#00528f` / `0.12` |
| `--color-text-main` / `-muted` / `-dim` | Jerarquía de texto | `#f0f7ff` / `#7e9bb5` / `#4a637a` | `#14202b` / `#47586a` / `#6d7f90` |
| `--color-success` | Nominal / OK / Sincronizado | `#00e676` | `#0a8f4c` |
| `--color-warning` | Advertencia / Clip preventivo | `#ffaa00` | `#b26a00` |
| `--color-danger` | Clipping (`>= -0.5 dBFS`) / Fallo | `#ff3344` | `#d92638` |
| `--color-lcd-bg` / `--color-lcd-text` | LCD autoiluminado (fijo) | `#102216` / `#44ff77` | `#102216` / `#44ff77` |

### Tipografía, Familias y Regla `tabular-nums`
- **Sans principal (`--font-sans`):** `'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif` (sin `@import` remoto en builds offline; cargas locales del host).
- **Mono / Telemetría (`--font-mono`, `--font-lcd`):** `'JetBrains Mono', 'Roboto Mono', 'Courier New', monospace`.
- **`font-variant-numeric: tabular-nums` obligatorio:** en lecturas numéricas dinámicas (frecuencias `Hz`/`kHz`, `dBFS`, `ms`, valores MIDI `CC`, direcciones hexadecimales y LCD) para evitar salto horizontal de cifras.

### Text Size Scale (8 niveles)
- `--text-2xs: 7px` | `--text-xs: 8px` | `--text-sm: 9px` | `--text-md: 10px`
- `--text-base: 11px` | `--text-lg: 12px` | `--text-xl: 13px` | `--text-2xl: 18px`

### Spacing (11 niveles), Transitions, Radii y Shadows
- **Spacing:** `--space-1` (`2px`) hasta `--space-20` (`40px`).
- **Transitions:** `--transition-fast: 0.15s ease`, `--transition-normal: 0.2s ease`, `--transition-slow: 0.35s ease`, `--transition-spring: 0.3s cubic-bezier(0.34, 1.56, 0.64, 1)`.
- **Radii:** `--radius-sm: 2px`, `--radius-md: 4px`, `--radius-lg: 8px`, `--radius-panel: 4px`, `--radius-chassis: 6px`.
- **Shadows:** `--shadow-elevation-1/2/3`, `--shadow-inset-bevel` (suavizadas con tinte `rgba(22, 40, 60, ...)` en `[data-theme="light"]`).

### Z-Index Scale (`WebFrame v2`)
Jerarquía canónica en [`WEB_FRONTEND_FRAMEWORK.md`](WEB_FRONTEND_FRAMEWORK.md) §2 (`Workspace 1..50` < `Drawers 50..100` < `Modals 10000..19999` < `SynthNavBar 100000..100003`).

### Layout Constants
- `--navbar-height: 44px` | `--module-header-height: 28px` | `--panel-gap: var(--space-4)`

---

## 3. Temas Predefinidos (`styles/themes/`, 11+ Familias Claro/Oscuro)

Cada instrumento aporta su pareja `<modelo>.css` (oscuro) y `<modelo>-light.css` (claro) mediante `data-theme` aplicado en `<html>` y `<body>` simultáneamente (`themeCatalog.js` -> `THEME_FAMILIES`: `ms2000`, `cz101`, `deepmind`, `juno`, `audiolab`, `virus-snow`, etc.; polaridad Dark/Light independiente de la familia).

Cada tema overridea: 4 bg, 3 bordes, accent+hover+active+dim, 3 text, LCD, 3 scrollbar y tokens `--kbd-*`. El principio de separación es **`Skin` cambia FORMA (`registerSkin`), `Theme` cambia COLOR (tokens CSS)**.

**Contrato de modo claro y pruebas:** `tokens/themes-light.css` solo define color y sombras (hereda tamaños, fuentes, radios y z-index de `:root`, vigilado bidireccionalmente por `tests/tokens.test.js`). El bloque `[data-theme="light"]` funciona tanto en `<html>` como en `<body>` porque `backgrounds.css` re-resuelve `--abd-bg-tint` sobre `[data-theme]`, y los LCD autoiluminados mantienen contraste oscuro fijo.

Nota (2026-09-05): los modulos (scope, keyboard) ya NO embeben paletas por tema en su CSS; conservan solo fallbacks canonicos en `:root`. El color por tema llega por esta cascada de temas + el adaptador del componente (`styles/components/scope.css`, `keyboard.css`), que el host debe cargar DESPUES del css del modulo para que el mapeo gane por orden de fuente.

---

## 4. Componentes Compartidos (styles/components/)

### 4.1 Panels & Layout (panels.css)

- .chassis: Contenedor principal tipo hardware, borde fuerte, elevacion
- .panel: Panel interior, flex column, padding y gap automatico
- .panel-row: Fila horizontal dentro de un panel
- .panel-elevated: Card elevada (modals, tooltips, popovers)
- .module: Modulo individual (flex, border, radius)
- .module-header: Cabecera de modulo, uppercase, border-bottom
- .module-header--accent: Variante con color accent
- .module-header--muted: Variante con color muted
- .panel-divider: Separador horizontal 1px

### 4.2 Buttons (buttons.css)

- .btn: Boton base
- .btn-xs / .btn-sm: Tamannos pequenos
- .btn-solid: Fondo solid accent
- .btn-outline: Borde accent, fondo transparente
- .btn-ghost: Sin borde, transparente
- .btn-glow: Con glow/box-shadow (patron CZ101)
- .btn-toggle: Boton toggle fullWidth
- .btn.active: Estado activo (cualquier variante)
- .btn-danger: Color danger (borde + hover)
- .led-btn: Boton LED estilo step sequencer
- .led-btn.active: LED encendido con glow

### 4.3 Controls (controls.css)

- .abd-select: Select dropdown tematico
- input[type="range"].abd-slider: Range slider tematico
- .param-val: Valor de parametro (fuente LCD)

### 4.4 Navbar (navbar.css)

- .navbar: Barra de navegacion principal con backdrop-filter
- .nav-left / .nav-right: Secciones izquierda/derecha
- .brand-title: Nombre del sintetizador
- .mode-selector: Contenedor de tabs segmentados
- .mode-tab: Tab individual del selector

### 4.5 LCD Display (lcd.css)

- .lcd-container: Contenedor LCD con phosphor glow
- .lcd-main: Padding y layout del contenido
- .lcd-line-1: Primera linea (titulo/grande)
- .lcd-line-2: Segunda linea (subtitulo/pequena)
- .lcd-nav-btn: Boton de navegacion LCD

### 4.6b Knob bipolar (widgets.css)

El knob de la familia acepta `bipolar: true`, y entonces el arco se llena desde el
centro del recorrido en vez de desde el extremo izquierdo.

- `.abd-knob__rest`: la marca del reposo, el punto que dice donde esta el cero. Solo
  existe en el DOM cuando el mando es bipolar (la skin `vector` la pinta), asi que no
  hay ninguna regla que la esconda. Va en el hueco entre la punta del puntero y el borde
  interior del arco: encima del arco desapareceria justo en el valor que la hace util.

El wrapper lleva `data-bipolar="true|false"` para que un tema o una skin propia (que no
sean la `vector`) puedan enterarse sin tener que preguntar al control.

Un knob bipolar **sigue siendo 0..1**: el puntero, el `aria-valuenow` y el gesto no
cambian. Lo que cambia es de donde crece el relleno. El `format` que lo muestre con
signo es del host, que es quien sabe el rango real. La interacción JS y especificación de geometría viven en [`CONTROLS_CATALOG_REFERENCE.md`](CONTROLS_CATALOG_REFERENCE.md).

### 4.6 Envelope (envelope.css)

La curva ADSR y su aguja. La misma hoja sirve para el **control** (con asas) y para la
**vista** de solo lectura, por eso las reglas del `svg` son de descendiente y no de clase:
quien las monte no necesita saber en que modo esta.

- .abd-envpad: contenedor del editor
- .abd-envpad--view: la variante de solo lectura (sin asas, sin captura)
- .abd-envpad__stage: el lienzo donde caen las coordenadas del gesto
- .abd-envpad__line / __area: el trazo y su relleno
- .abd-envpad__needle: la aguja de nivel (la que lee el needle-probe de NEURONiK)
- .abd-envpad__handle: las tres asas arrastrables
- .abd-envpad__values: la lectura de los cuatro tramos
- .abd-envpad__caption: el titulo de la curva

Dos cosas que el host tiene que respetar, y que se midieron:

- **El caption se monta siempre**, aunque este vacio. Un `span` sin texto mide 0, pero el
  `gap` de su contenedor flex-column no; si el consumidor lo quita "porque no tiene texto",
  el alto del `svg` baja 2 px y la referencia visual se aparta.
- **La vista se pinta en unidades reales**, no normalizadas: el host que pinte con 0..1
  dibujara una forma distinta sin que nada falle.

---

## 4b. Fondo tintable por tema (backgrounds.css)

> ✅ **Resuelto 2026-11-08 (ADR-005 P4).** Regla dura, sin excepciones: **sólo el tile se embebe**. Ver §4b.1.

El fondo generico de la suite NO lleva el color encima: una textura de grano gris acromatico
(media ~106, std ~24, R=G=B) modula el color que pone el tema. Un solo asset sirve para
antracita, rojo intenso, azules electricos, tierra o grises claros.

```html
<body class="abd-theme-bg"> ... </body>
```
```css
[data-theme="rojo"] { --abd-bg-tint: #b3121f; }
```

Mezcla por defecto `soft-light` (conserva tono y luminancia del tema); el tinte por defecto
es `--color-bg-base` del tema activo. Variante opt-in `.abd-theme-bg--full` usa el master
completo con `cover`.

### Ficheros y metricas (medidas sobre el master, L= luminancia)

| fichero | bytes | rol | PSNR | banding (escalones/MP) | costura repeat |
|---|---|---|---|---|---|
| `bg_neutral.png` | 2.81 MB | MASTER bit-exacto (1672x941) | — | 866 | n/a |
| `bg_neutral.webp` | 1.95 MB | variante FULL-BLEED (`--full`) | inf (lossless) | 866 | n/a |
| `bg_tile512.webp` | 341 KB | **TILE por defecto** (`repeat`) | inf (lossless) | **267** | **0.000** |

Como se fabrico el tile (script reproducible):
1. recorte 512x512 del master de mayor std (energia del grano; y=0, x=416 en el master actual);
2. bordes espejo-plumados de 64 px (izq<->der, top<->bottom): la costura del `repeat` queda con
   gradiente continuo;
3. recentrado de la media a 104.7 (la del master);
4. WebP **sin perdida** (pixel-exacto del tile: cero banding por construccion).

Por que NO lossy: la codificacion con perdida cuantiza el grano fino en mesetas — a q85 el
banding se multiplica x6 (5093/MP) y a q75 x23 (19729/MP). Con `quality=90` la costura del
tile tambien se degrada (0.31 relativa). El tile lossless es lo unico que cumple "cero
banding" con 5.6x menos bytes que el full-bleed.

Percepcion: el std del tile (14.95) replica el del master medido en ventanas de 512 px
(mediana 15.16, p10 13.30, p90 17.44) — el grano que ve el ojo dentro de un viewport no
cambia; solo desaparece la deriva de luminancia macro, imperceptible al modular un tinte.

Coste en binario de plugin (NEURONiK, asset embebido via BinaryData): 1.95 MB -> 0.34 MB
por instancia del fondo (~1.6 MB liberados por instancia). **Verificado sobre el binario
completo** (suma de los `BinaryData*.cpp` generados en build-reference): los fuentes
embebidos bajan de **8.1 MB a 2.69 MB (-5.4 MB, -67%)** con el tile como unico fondo del
dist; la variante `--full` sigue disponible como asset externo, no embebido.

### 4b.1 Regla de embeber (dura)

1. Al `BinaryData` del plugin **solo** entra `bg_tile512.webp`.
2. `bg_neutral.png` (master, 2,81 MB) y `bg_neutral.webp` (full-bleed, 1,95 MB)
   **no se embeben nunca**, ni como `background-image` ni como reserva de la
   variante `--full`. Si una skin quiere el full-bleed, lo carga como asset
   externo y el fallback del fondo tintable sigue siendo el tile.
3. El color no viaja en la textura: el tema aporta `--abd-bg-tint` y la textura
   gris `soft-light` lo modula. Una skin que pinte el color dentro del PNG
   vuelve a necesitar una textura por skin, que es justo el error medido arriba.
4. `--abd-bg-image` se puede sobreescribir por tema (otra textura), pero el
   asset que viaja en el binario sigue siendo uno solo.

La regla se comprueba sobre los `BinaryData*.cpp` generados, no sobre el `dist`:
el total embebido no puede volver a acercarse a los 8,1 MB.

---

## 5. Como Consumir los Estilos

> **Estandar vigente (`UnitKit` + `Core`):** Las apps consumidoras importan paquetes `@abdsynths/shared/*` (sin copiar `.css` localmente); las clases legacy de §4 (`panels.css`, `buttons.css`, `controls.css`) se conservan para retrocompatibilidad y los nuevos desarrollos usan `unit-kit.css` + `WebFrame v2`.

### Opcion A: Bundle ligero recomendado (`Core` + par de temas)
Importa únicamente los estilos compartidos esenciales (`tokens.css` + `panels`, `buttons`, `controls`, `widgets`, `navbar`, `modal-dialog`, `unit-kit`) en lugar de arrastrar las 18+ hojas de tema y 34 hojas de `@abdsynths/shared/styles`:
```css
@import '@abdsynths/shared/styles/core';
@import '@abdsynths/shared/themes/<modelo>.css';
@import '@abdsynths/shared/themes/<modelo>-light.css';
```

### Opcion B: Bundle completo (11+ familias y todas las hojas)
`@import '@abdsynths/shared/styles';`

### Opcion C: Hojas modulares en `ABDShared`
`@import '@abdsynths/shared/styles/tokens.css';`
`@import '@abdsynths/shared/styles/components/unit-kit.css';`
`@import '@abdsynths/shared/styles/components/backgrounds.css';` (usa `bg_tile512.webp` + `--abd-bg-lighting`)

---

## 6. Adaptadores de Componente (scope.css, keyboard.css)

> ✅ **Resuelto 2026-11-08 (ADR-005 P4/P5).** Encabezado reparado y prefijo decidido: ver §6.1.

Cada modulo (ABDScope, MidiKeyboard) tiene su CSS canonico (layout + fallbacks) y un adaptador en `styles/components/` que mapea SU token set completo a los tokens del host con fallback:

- `scope.css` — 16 tokens `--scope-*` mapeados a `--color-*`/`--font-*` donde existe equivalente; look propio (trace-r, spectrum, grid, header-bg) como constantes; alias `--scope-font-lcd: var(--scope-font, ...)`.
- `keyboard.css` — 21 tokens `--kbd-*` de color/fuente (teclas 3D ivory/white/black, FX colors, wheel, font). Estado runtime por tecla (`--kbd-pressure`, `--kbd-velocity`, `--kbd-pb-offset`, `--kbd-dirt-*`, `--kbd-mw-pressure`) NO es themable y no pertenece al adaptador.

Reglas del contrato:
1. El adaptador cubre el token set REAL del modulo (nada de subconjuntos).
2. Los fallbacks del adaptador reflejan los defaults canonicos del modulo (paridad standalone == cascada sin tokens).
3. El adaptador se carga DESPUES del css del modulo (gana por orden de fuente en `:root`).
4. Los hosts pueden overridear cualquier `--scope-*`/`--kbd-*` en su propia cascada.
5. `Assets/` solo aloja activos con >=2 consumidores.

### 6.1 Prefijo de tokens (decisión)

**No se migra a `--abd-*`.** La paleta de la suite sigue siendo `--color-*`, y el
prefijo `--abd-` queda **reservado para tokens de componente** (familia
`--abd-bg-*` de `backgrounds.css`, `--abd-keys-h` del teclado). Motivos:

- Migrar las 152 declaraciones `--color-*` de `tokens.css` y todos sus consumidores no
  aporta nada funcional: los tokens de la suite ya viven en su propio espacio y el
  host puede sobreescribirlos por cascada, que es el mecanismo previsto.
- Una migración "por partes" rompe a los consumidores vivos (synths, WebUI
  empaquetadas, skins) sin una ganancia que lo compense.
- El riesgo real de colisión es entre tokens de **componente** y del host; eso ya
  lo resuelven los prefijos por componente (`--scope-*`, `--kbd-*`, `--abd-bg-*`).

Regla, por tanto:

| Familia | Prefijo | Ejemplo |
|---|---|---|
| Paleta, tipografía, escala y geometría de la suite | `--color-*`, `--font-*`, `--text-*`, `--space-*`, `--radius-*`, `--shadow-*`, `--z-*` | `--color-accent`, `--text-md` |
| Token propio de un componente, no themable desde la paleta | `--<componente>-*` o `--abd-<componente>-*` | `--scope-trace`, `--kbd-key-mask`, `--abd-bg-tint` |

Un token nuevo elige familia por **quién lo consume**: si lo pinta la paleta del
tema es `--color-*`; si es un detalle interno del componente, lleva su prefijo y
no entra en `tokens.css`.

---

## 7. Demo

Para visualizar todos los componentes, abre demo/demo.html en un navegador.

---

## 8. UnitKit & Shells (Sintetizadores y Efectos)

La especificación completa de `UnitKit v2` (`unit-kit.css` con `@layer abd.kit.*`, shells, tallas de knob `xs..lg`, `@container` y overrides) vive en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md) (plan de adopción histórico en [`MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](../status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md)).


