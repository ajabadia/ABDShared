# Sistema de Diseño Visual y UX: Guía General de la Suite ABDSynths

> **Tipo:** Estándar · **Alcance:** Toda la suite `ABDSynths` (`UnitKit v2`, `StandaloneSynthShell`, `WebFrame v2`, `THEME_FAMILIES`, `@abdsynths/midi-keyb`) · **Estado:** ✅ Vigente (`2026-12-21`)

Esta guía define el **estándar oficial de diseño visual, arquitectura de interfaz y experiencia de usuario (UI/UX)** para toda la suite de instrumentos, emuladores y herramientas de **ABDSynths**. Establece una identidad técnica común basada en sobriedad analítico-musical, tipografía de alta precisión, reducción de fatiga visual y ergonomía de estudio profesional.

---

## 1. Manifiesto y Filosofía de Diseño: "Técnica Refinada"

1. **Claridad sobre Densidad Desordenada**: cada módulo tiene contraste, escala y peso proporcional a su importancia en la cadena de audio.
2. **Cero Doble Modal (No Modal Stacking)**: jamás se superpone una ventana modal sobre otra; configuración secundaria, inspectores y diagnósticos se consolidan en cajones retráctiles (*drawers* vía `createBlockDrawer` / `Drawer`) o diálogos únicos (`WebFrame v2`).
3. **Semántica Estricta de Color (Portadores de Estado)**:
   - **Acento / Verde / Cian (`--color-accent`, `--color-success`)**: acciones principales y estados nominales.
   - **Ámbar (`--color-warning`)**: advertencias, clipping preventivo o modos sin sincronizar.
   - **Rojo (`--color-danger`)**: saturación ($\ge -0.5\text{ dBFS}$), desconexión o fallos de buffer.
   - **Azul técnico (`--color-info`)**: enrutamiento, curvas FFT/fase y metadatos.
4. **Política Estricta de Cero Emojis (`0` emojis en UI)**: usar exclusivamente iconos SVG monocromáticos `currentColor` ([`ICONS_GUIDE.md`](ICONS_GUIDE.md)).
5. **Arquitectura UI Dual con Paridad Multiplataforma**:
   - **Frontend WebUI (Vite + WebView2 / WebKit / WASM)**: DOM + Canvas acelerados, consumiendo `@abdsynths/shared` sin copiar módulos.
   - **Host Nativo `ABDShared::PluginWrapper` (`CLAP`/`VST3`/`AUv2`/`VST2`/`Standalone`, `ADR-010`)**: recursos empaquetados con `embed_resources.py` sobre `CHOC` WebView, sin dependencias JUCE ni bloqueos en el hilo de audio.

---

## 2. Sistema de Tokens Globales (Doble Tema Claro/Oscuro)

> **SSOT:** La cascada completa de tokens (Capa 1 `themes/*.css`, Capa 2 `tokens/base-core.css` + `themes-light.css`, Capa 3 `unit-kit.css` `@layer abd.kit.*`, `WebFrame`, `Scope`, `Keyboard`), valores oscuros/claros y contratos de contraste viven en [`STYLES_GUIDE.md`](STYLES_GUIDE.md) §1–§3.

---

## 3. Tipografía Técnico-Modernista

1. **Tipografía Principal de Interfaz (`Inter`)**: títulos de módulo `13px–16px` SemiBold/Bold, etiquetas `10px–11.5px` Medium/Regular, micro badges `9px–10px` Bold.
2. **Tipografía Numérica y de Telemetría (`JetBrains Mono`, `Roboto Mono`, `Consolas`)**: uso obligatorio de `font-variant-numeric: tabular-nums` en frecuencias, niveles (`dBFS`), latencias, valores MIDI y hexadecimales.

---

## 4. Arquitectura Espacial Estándar (`StandaloneSynthShell` `100vh` Responsive)

El layout **obligatorio por defecto** para todo sintetizador o instrumento de la suite es el shell responsive **`100vh` (`StandaloneSynthShell`)** en `Components/UnitKit/unitStandaloneShell.js`:

```text
+---------------------------------------------------------------------------------------------------+
| [SYNTH-NAVBAR] Brand | File  Edit  Tools  View  Help | Preset / CenterSlot | [Theme][Lang][Audio] |
+---------------------------------------------------------------------------------------------------+
| [TOP LCD BAR] Display universal (Program / Param / Edit / Status) + controles rápidos de banco    |
+---------------------------------------------------------------------------------------------------+
| LIENZO CENTRAL SCROLLABLE (UnitKit v2: UnitEngineShell / secciones modulares + BlockDrawer lateral)|
|   [ MÓDULO 1: OSC / MOTOR ]   [ MÓDULO 2: VCF / FILTRO ]   [ MÓDULO 3: ENV / LFO ]   [ MÓDULO 4 ]  |
+---------------------------------------------------------------------------------------------------+
| [MASTER STRIP + @abdsynths/midi-keyb] Teclado colapsable fijo abajo + mountKeyboardMasterStrip    |
|   (Octavas, Pitch/Mod, CompactStereoVu / StereoVuMeter, Panic, Volume)                            |
+---------------------------------------------------------------------------------------------------+
```

### 4.1. Composición obligatoria de `StandaloneSynthShell`
- **Cabecera (`SynthNavBar`)**: menús canónicos `File`, `Edit`, `Tools`, `View`, `Help`, `rightSlot` con `data-nav-priority`/`data-nav-pin`, `AboutDialog` y menú compacto `< 860px` ([`SYNTH_NAVBAR.md`](SYNTH_NAVBAR.md)).
- **Barra LCD superior**: `mountUniversalLcd` / `createLcdPanel` conectado a `DisplayStateBus` ([`LCD_GUIDE.md`](LCD_GUIDE.md)).
- **Centro scrollable (`UnitKit v2`)**: paneles declarativos (`UnitEngineShell` / `createManifestEnginePanel` / `mountKitSpecCell`) y cajones laterales (`createBlockDrawer`) para utilidades secundarias (ModMatrix, FX, MIDI Learn, Bank Manager).
- **Pie fijo (`@abdsynths/midi-keyb` + `mountKeyboardMasterStrip`)**: teclado virtual colapsable con altura explícita fija (sin `height: 100%` en cadenas flex) acompañado de la tira master (`mountKeyboardMasterStrip`) con medidor de salida **`CompactStereoVu`** / **`StereoVuMeter`** (`-60..0 dBFS`, clip `-0.5 dBFS`, `tabular-nums`), controles de octava/ruedas y Panic.

### 4.2. Uso acotado de `mountFitStage` (solo réplicas hardware 1:1 rígidas)
`mountFitStage` (`Components/fitStage.js`) **no** es el contenedor general de la suite: queda restringido exclusivamente a **réplicas visuales 1:1 rígidas de paneles hardware** (p. ej. chasis fotográficos con coordenadas fijas), o con `onlyShrink: true` cuando el diseño no puede hacer reflow por debajo de `stageWidth`/`stageHeight`. En cualquier instrumento nuevo o modernizado se usa `StandaloneSynthShell` responsive (`100vh`).

```javascript
import { mountFitStage } from '@abdsynths/shared/components';

// Solo para réplicas 1:1 de chasis rígido:
const cleanupFit = mountFitStage(stage, {
  width: 1200,
  height: 800,
  minScale: 0.5,
  maxScale: 2.5,
});
```

### 4.3. Controles declarativos y diálogos (`UnitKit v2` y `WebFrame v2`)
> **SSOT:** Variantes `xs`/`sm`/`md`/`lg`, `mountKitSpecCell`, política `0` overrides en multi-motor vs `registerUnitOverride` en standalone y contraste `.abd-kit-lcd` viven en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md); los diálogos `createModalDialog` (`mode: 'modal'|'modeless'`) en [`WEB_FRONTEND_FRAMEWORK.md`](WEB_FRONTEND_FRAMEWORK.md).

---

## 5. Referencias Documentales en `ABDShared/Docs/ui-ux/`

* [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md) — Estándar y API de `UnitKit v2`, `StandaloneSynthShell`, `UnitEngineShell`, `UnitFxShell` y `createBlockDrawer`.
* [`WEB_FRONTEND_FRAMEWORK.md`](WEB_FRONTEND_FRAMEWORK.md) — Marco `WebFrame v2` para diálogos modales arrastrables (`ModalDialog`), `Drawer` y pila de `z-index`.
* [`STYLES_GUIDE.md`](STYLES_GUIDE.md) — Especificación de tokens CSS, `@abdsynths/shared/rack-kit` y los 18 pares de temas (`36` archivos).
* [`ICONS_GUIDE.md`](ICONS_GUIDE.md) — Estándar geométrico y catálogo de iconos SVG monocromáticos.
* [`SYNTH_NAVBAR.md`](SYNTH_NAVBAR.md) — Especificación canónica de menús, atajos y `rightSlot` de `SynthNavBar`.
* [`ABOUT_DIALOG.md`](ABOUT_DIALOG.md) — Diálogo modal unificado de versión, créditos y actualizaciones.
* [`LCD_GUIDE.md`](LCD_GUIDE.md) — Guía del bus `DisplayStateBus` y `mountUniversalLcd`.
* [`COMPACT_STEREO_VU_INTEGRATION_GUIDE.md`](COMPACT_STEREO_VU_INTEGRATION_GUIDE.md) — Integración de `CompactStereoVu`.
* [`LIVE_SYSEX_INSPECTOR.md`](LIVE_SYSEX_INSPECTOR.md) — Inspector y depurador de tramas SysEx en tiempo real.
