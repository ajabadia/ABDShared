# Guía de Iconografía Monocromática — ABDShared

> **Tipo:** Estándar · **Alcance:** Iconografía vectorial monocromática (`Assets/icons/*.svg`, `@abdsynths/shared/icons/*`) y glifos JS (`Components/Icons/`, `Components/icons.js`) en toda la suite ABDSynths · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Regla de Oro: Cero Emojis (Zero Emojis Policy)

- **Prohibición total:** Nunca utilizar emojis Unicode en botones, menús, controles, estados o telemetría de la interfaz.
- **Razón técnica:** Los emojis varían según el sistema operativo, no heredan `currentColor` CSS y degradan en escalados HiDPI.
- **Solución obligatoria:** Usar iconos SVG monocromáticos que hereden `currentColor` y tokens de diseño (`--color-accent`, `--text-muted`).

---

## 2. Especificación Técnica de los Iconos (`Assets/icons/*.svg`)

Todos los archivos SVG en `Assets/icons/` cumplen este estándar geométrico:

```xml
<svg xmlns="http://www.w3.org/2000/svg"
     viewBox="0 0 24 24"
     width="16"
     height="16"
     fill="none"
     stroke="currentColor"
     stroke-width="2"
     stroke-linecap="round"
     stroke-linejoin="round">
  <!-- Trazos geométricos limpios -->
</svg>
```

| Parámetro | Valor Estándar | Razón |
|---|---|---|
| `viewBox` | `0 0 24 24` | Cuadrícula simétrica universal |
| `stroke` | `currentColor` | Se tiñe con el color del texto/botón contenedor |
| `fill` | `none` (o `currentColor` en glifos rellenos) | Renderizado limpio y adaptable a temas claro/oscuro |
| `stroke-width` | `2` (o `1.5` en tamaños compactos) | Proporción visual equilibrada |

---

## 3. Formas de Consumo en WebUI

### 3.1 Importación desde `@abdsynths/shared` (recomendado)
- **Assets SVG brutos:** `@abdsynths/shared/icons/<nombre>.svg` (mapeado a `./Assets/icons/*` en `package.json`).
- **Módulos JS compartidos:**
  - `Components/Icons/Icons.js` (`@abdsynths/shared/components` o `@abdsynths/shared/components/Icons/Icons.js`): exporta `WAVE_ICONS`, `FILTER_ICONS` y `FLAG_ICONS`.
  - `Components/Icons/Waveforms.js`: exporta `WAVEFORM_GLYPHS`, `WAVEFORM_NAMES` y `waveformName(index)`.
  - `Components/icons.js`: exporta `CONTROL_ICONS` (iconos inline estándar para `MidiLearn`, `CopilotShell` y controles compartidos).

### 3.2 Máscara CSS (`mask-image`) o SVG Inline
- **SVG Inline:** permite heredar `:hover` / `:active` directamente sin DOM adicional.
- **Máscara CSS:** útil para botones de solo icono o pseudo-elementos usando `mask: url('@abdsynths/shared/icons/freeze.svg') no-repeat center / contain;`.

---

## 4. Catálogo Completo de SVGs en `ABDShared/Assets/icons/` (61 archivos)

| Categoría | Archivos `.svg` |
|---|---|
| **Acciones y Edición (`12`)** | `check.svg`, `close.svg`, `copy.svg`, `edit.svg`, `plus.svg`, `redo.svg`, `repair.svg`, `reset.svg`, `scissors.svg`, `search.svg`, `trash.svg`, `undo.svg` |
| **Navegación y UI (`10`)** | `chevron-down.svg`, `chevron-right.svg`, `chevron-up.svg`, `eye.svg`, `folder.svg`, `grid.svg`, `layers.svg`, `list.svg`, `lock.svg`, `settings.svg` |
| **Transporte, Audio y Hardware (`16`)** | `bypass.svg`, `camera.svg`, `drum.svg`, `freeze.svg`, `mic.svg`, `oscilloscope.svg`, `pause.svg`, `piano.svg`, `play.svg`, `plug.svg`, `record.svg`, `spectrum.svg`, `stop.svg`, `volume-off.svg`, `volume-on.svg`, `wave.svg` |
| **Estado, Sistema y Temas (`13`)** | `ai.svg`, `alert.svg`, `bell.svg`, `cpu.svg`, `database.svg`, `flag-en.svg`, `flag-es.svg`, `moon.svg`, `palette.svg`, `sparkle.svg`, `sun.svg`, `terminal.svg`, `zap.svg` |
| **Parámetros Numerados (`10`)** | `param0.svg`, `param1.svg`, `param2.svg`, `param3.svg`, `param4.svg`, `param5.svg`, `param6.svg`, `param7.svg`, `param8.svg`, `param9.svg` |

*(Total verificado en disco: `12 + 10 + 16 + 13 + 10 = 61` archivos SVG).*

---

## 5. Cómo Añadir Nuevos Iconos

1. Diseñar o exportar en cuadrícula **24×24 px**.
2. Limpiar atributos embebidos (`style="..."`, `class="..."`, colores fijos `#000`/`#fff`).
3. Asegurar `stroke="currentColor"` y `fill="none"`.
4. Guardar en `ABDShared/Assets/icons/<nombre-en-ingles>.svg` en `kebab-case`.
5. Si el icono se usa en componentes JS compartidos, añadirlo a `Components/Icons/Icons.js` o `Components/icons.js` evitando duplicar SVG inline ad-hoc en repositorios de sintetizadores.

---

## Documentos Relacionados

- [Guía del Sistema de Diseño y Estilos](STYLES_GUIDE.md)
- [Catálogo de Controles Base](CONTROLS_CATALOG_REFERENCE.md)
- [Interfaces Visuales UnitKit v3](../factory/05_INTERFACES_VISUALES_UNITKIT_V3.md)
