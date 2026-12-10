# Sistema de Diseño Visual y UX: Guía General de la Suite ABDSynths

> **Tipo:** Estándar  
> **Alcance:** Toda la suite `ABDSynths` (`ABDMCX0X`, `ABDAudioLab`, `ABDMCS48SE`, `ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDJUNiO601`, `ABDAxionikVS`, `ABDNeural`, `ABDNeuModMakr`, `ABDBankManager`)  
> **Estado:** ✅ Vigente (`2026-11-28` — incorpora `UnitKit` y las carcasas `StandaloneSynthShell` / `UnitEngineShell` / `UnitFxShell`)

Esta guía define el **estándar oficial de diseño visual, arquitectura de interfaz y experiencia de usuario (UI/UX)** para toda la suite de instrumentos, emuladores y herramientas de **ABDSynths** (`ABDMCX0X`, `ABDAudioLab`, `ABDMCS48SE`, `ABDMS2000`, `ABDEep`, `ABDCZ101`, `ABDJUNiO601`, `ABDAxionikVS`, `ABDNeural`, `ABDNeuModMakr`, `ABDBankManager`).

Establece una identidad técnica común basada en sobriedad analítico-musical, tipografía de alta precisión, reducción de fatiga visual y ergonomía inspirada en el hardware de estudio profesional (*Audio Precision*, *Elektron*, *Teenage Engineering* y *Sonarworks SoundID Reference*).

---

## 1. Manifiesto y Filosofía de Diseño: "Técnica Refinada"

1. **Claridad sobre Densidad Desordenada**:
   - Los sintetizadores y estaciones de audio profesional suelen saturar al usuario con cientos de controles sin jerarquía. En la suite ABDSynths, cada módulo debe tener un nivel de contraste, escala y peso proporcional a su importancia en la cadena de audio.
2. **Cero Doble Modal (No Modal Stacking)**:
   - Jamás se superpone una ventana modal sobre otra. Toda configuración secundaria, inspectores de telemetría y diagnósticos se consolidan en cajones retráctiles (*drawers*), pestañas o diálogos únicos bloqueantes con desenfoque de fondo (*backdrop blur*).
3. **Semántica Estricta de Color (Portadores de Estado)**:
   - Los colores comunican estados del motor de audio y metrología, nunca adornos arbitrarios:
     - **Acento Activo / Verde Esmeralda / Cian (`--color-accent`, `--color-success`)**: Acciones principales, estados nominales (OK / Conectado / Reproduciendo / Calibrado).
     - **Ámbar / Naranja Cálido (`--color-warning`)**: Umbrales de advertencia, clipping preventivo, modos manuales o hardware sin sincronización.
     - **Rojo Carmesí Puro (`--color-danger`)**: Saturación digital/analógica ($\ge -0.5\text{ dBFS}$), desconexión de audio o fallos de buffer.
     - **Azul Técnico (`--color-info`)**: Enrutamiento de señal, curvas FFT/fase, telemetría y metadatos de patches.
     - **Fondos Neutrales Técnicos**: Tonos suaves de gris y antracita que previenen la fatiga ocular durante sesiones prolongadas.
4. **Política Estricta de Cero Emojis (Anti-Slop):** véase [`ICONS_GUIDE.md`](ICONS_GUIDE.md) (`0` emojis en UI; iconos `<svg>` monocromáticos `currentColor`).
5. **Arquitectura UI Dual con Paridad Multiplataforma:**
   - **Frontend WebUI (Vite + WebView2 / WebKit):** Canvas y DOM acelerado por hardware para una representación gráfica fluida (60 FPS), con consumo *zero-copy* de tokens compartidos desde `ABDShared`.
   - **Host Nativo `PluginWrapper` (`CLAP`/`VST3`/`AUv2`/`Standalone`, `ADR-010`) o legacy JUCE:** Puente libre de bloqueos (*zero-allocation* en el hilo de audio), comunicación asíncrona mediante JSON ligero y eventos atómicos.

---

## 2. Sistema de Tokens Globales (Doble Tema Claro/Oscuro)

> **SSOT:** la cascada completa de tokens (Capa 1 Host `themes/*.css`, Capa 2 `tokens/base-core.css` + `themes-light.css`, Capa 3 `unit-kit.css` `@layer abd.kit.*` / `WebFrame` / `Scope` / `Keyboard`), valores oscuros/claros exactos, familias tipográficas y contratos de contraste viven en [`STYLES_GUIDE.md`](STYLES_GUIDE.md) §1–§3.

---

## 3. Tipografía Técnico-Modernista

1. **Tipografía Principal de Interfaz**: **`Inter`**
   - Sans-serif neutra, geométrica y optimizada para pantallas de ordenador de alta y baja densidad.
   - **Títulos de Módulo / Sección**: `13px` – `16px`, SemiBold / Bold.
   - **Etiquetas de Parámetros**: `10px` – `11.5px`, Medium / Regular.
   - **Micro Badges / Chips**: `9px` – `10px`, Bold (con `letter-spacing: +0.6px` a `+1.0px`).
2. **Tipografía Numérica y de Telemetría**: **`JetBrains Mono`, `Roboto Mono` o `Consolas`**
   - **Obligatorio uso de `font-variant-numeric: tabular-nums`**:
     - Frecuencias (`440.0 Hz`, `12.5 kHz`), Niveles (`-18.2 dBFS`), Tiempos/Latencias (`5.2 ms`), Valores MIDI (`CC 74 = 127`), Direcciones de memoria (`0x0FFF`) y Códigos Hexadecimales.
   - Evita el baile o temblor visual de cifras en medidores y pantallas LCD durante la reproducción en vivo.

---

## 4. Arquitectura Espacial Estándar para Instrumentos Musicales

> ✅ **Resuelto 2026-11-08 (ADR-005 P1).** `mountFitStage` es el contenedor raíz **obligatorio** de todo instrumento, con sus cotas medidas en §4.0.

A diferencia de un software de metrología que opera como un asistente secuencial (wizard de pasos), un **sintetizador o instrumento musical** (`ABDMCS48SE`, `ABDMS2000`, `ABDEep`) debe organizar su espacio en cuatro áreas funcionales canónicas:

```
+---------------------------------------------------------------------------------------------------------+
| [SYNTH-NAVBAR] Logo • Nombre | File  Edit  View  Help | Preset: [ 01: Init Patch ▾ ] | [A/M Status] [🌓] |
+---------------------------------------------------------------------------------------+-----------------+
| LIENZO DE SÍNTESIS / MÓDULOS DE CONTROL                                               | SALIDA & VÚMETRO|
|                                                                                       |                 |
|  [ MÓDULO 1: MOTOR / OSC / ROM ]      [ MÓDULO 2: FILTRO / VCF ]                      |    -18.2 dBFS   |
|  • Frecuencia / Clock                  • Tipo / Cutoff / Resonancia                   |    [L]    [R]   |
|  • Forma de onda / Bus / ROM           • Tracking de teclado                          |    |..|   |..|  |
|                                                                                       |    |..|   |..|  |
|  [ MÓDULO 3: ENVOLVENTES ADSR ]       [ MÓDULO 4: CIRCUIT BEND / FX / MATRIZ ]        |    |..|   |..|  |
|  • Ataque, Decaimiento, Sostén        • Glitch, mutación, probabilidad, retardo       |    ● MASTER     |
+---------------------------------------------------------------------------------------+-----------------+
| [ VIRTUAL KEYBOARD DRAWER - Teclado de Piano Desplegable con Ctrl+K ]                                   |
+---------------------------------------------------------------------------------------------------------+
```

### 4.0. Contenedor Raíz de Escalado Proporcional (`mountFitStage`)

Todo instrumento **debe** montar su lienzo de diseño mediante `mountFitStage` (`ABDShared/Components/fitStage.js`). No es una utilidad opcional: es el contenedor raíz, y sin él la ventana del editor recorta el pie y la tira de teclado cuando el usuario la hace más baja que el diseño.

```javascript
import { mountFitStage } from '@abdsynths/shared/components';

const stage = document.getElementById('app-stage');
const cleanupFit = mountFitStage(stage, {
  width: 1200,          // Ancho de diseño de referencia del sintetizador
  height: 800,          // Alto de diseño de referencia
  minScale: 0.5,        // Escala mínima para pantallas compactas
  maxScale: 2.5,        // Escala máxima en monitores HiDPI
});
```

- **Aceleración por GPU:** El escalado se delega al hardware mediante `transform: scale(N)`, eliminando el lag visual y el jitter de reflow durante el redimensionamiento de la ventana en el DAW.
- **Transparencia en escala 1:1:** A escala `1.0` con margen `0`, `fitStage` elimina la propiedad `transform` para no atrapar elementos flotantes (`position: fixed`) en un bloque contenedor artificial.
- **Requisito de chasis:** La etiqueta `<body>` debe mantener `overflow: hidden` para evitar barras de desplazamiento fantasma generadas por la caja CSS no escalada.
- **Limpieza:** `mountFitStage` devuelve `() => void`; el consumidor debe llamarlo al desmontar para soltar el listener de `resize`.

#### Cotas (720p – 4K / Retina)

`computeFit` escala con `min(vw / dw, vh / dh)` y el resultado se **clampea** a `[minScale, maxScale]`; el eje que sobra se centra. Los topes son decisión del synth, no del paquete. Para un lienzo de referencia 1200×800 (los cuatro formatos caben enteros, sin scroll):

| Viewport (px CSS) | Escala resultante |
|---|---|
| 1280×720 (720p) | 0.90 |
| 1920×1080 | 1.35 |
| 2560×1440 | 1.80 |
| 3840×2160 (4K) | 2.70 |

- Con los topes por defecto (`0.25 … 3`) ninguno de los cuatro se recorta. Con los del ejemplo anterior (`0.5 … 2.5`) el 4K se queda en 2.5: **no recorta**, sólo deja un 7 % de pantalla sin usar. El `minScale` sólo recorta si supera la escala natural del formato más pequeño: en 720p esa escala es 0.90, así que un tope inferior por encima de 0.9 sí corta el lienzo.
- **Retina no necesita caso especial:** el cálculo se hace en px CSS, no en px físicos, así que un 1440×900 CSS a 2× da la misma escala (1.13) que un panel no Retina de igual tamaño CSS. Lo que sí exige Retina es que los activos sean vectoriales (iconos SVG, texto real) y que el LCD siga una webfont, no una rejilla de píxeles.
- **Páginas fluidas y caja natural (`onlyShrink`, `stageWidth`/`stageHeight`):** con `onlyShrink: true` no amplía por encima del diseño (retira `transform` para no atrapar `position: fixed` y permite reflow responsive por debajo). Pasar `stageWidth`/`stageHeight` declara la caja natural del stage cuando el CSS excede el diseño, centrando sobre la caja real escalada. *(En hosts sin bundler —CZ101/ABDEep— existe además test byte a byte de `sync_shared`; en proyectos workspace usar `@abdsynths/shared/components`).*

### 4.1. Barra Superior Universal (`SynthNavBar`)
- Provee paridad directa con los menús nativos del host (`File`, `Edit`, `View`, `Help`).
- Integra el selector de presets o parches en el centro (`centerSlot`).
- Aloja el botón de estado de hardware Audio/MIDI (`AudioMidiStatusPill`), campana de avisos y el selector de tema claro/oscuro en el extremo derecho (`rightSlot`).
- *Ver especificación completa en [SYNTH_NAVBAR.md](SYNTH_NAVBAR.md).*

### 4.2. Controles Declarativos y Carcasas (`UnitKit` y `WebFrame v2`)
> **SSOT:** las variantes `xs`/`sm`/`md`/`lg`, `mountKitSpecCell`, la política `0` overrides en multi-motor vs `registerUnitOverride` en standalone, y la regla de contraste `.abd-kit-lcd` viven en [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](UNIT_UI_KIT_AND_SHELL_GUIDE.md); el marco de diálogos `createModalDialog` (`mode: 'modal'|'modeless'`) en [`WEB_FRONTEND_FRAMEWORK.md`](WEB_FRONTEND_FRAMEWORK.md).

### 4.3. Monitorización de Salida (`VuMeter`)
- Ubicado en la sección derecha o panel master.
- Canales estéreo calibrados de `-60 dBFS` a `0 dBFS`.
- Barra con gradiente acústico internacional: Verde (nominal), Ámbar (advertencia $-12$ a $-3\text{ dBFS}$) y Rojo de saturación.
- LED de clip independiente en la cabecera del track que se enciende a $-0.5\text{ dBFS}$.
- Indicador numérico de pico (*Peak readout*) con formato monospace `tabular-nums`.

### 4.4. Teclado Virtual Desplegable (`VirtualKeyboardDrawer`)
- Cajón retráctil ubicado en la base de la ventana (atajo global `Ctrl+K`).
- Permite al usuario comprobar y diseñar sonido al instante sin depender de un teclado MIDI conectado físicamente.
- Conecta directamente por eventos JS/C++ con el procesador de notas del plugin.

---

## 5. Guía de Adopción e Implementación en Nuevos Proyectos (Piloto Exhaustivo en `ABDMCS48SE`)

Para adoptar este sistema de diseño en un proyecto existente (usando `ABDMCS48SE` como banco de pruebas y piloto de referencia), la integración no debe limitarse a importar CSS: debe abarcar la arquitectura visual, el cableado de componentes, la sincronización de telemetría y el cumplimiento de los contratos de tiempo real y WebView2.

Sigue esta lista de comprobación exhaustiva organizada por capas técnicas:

### 5.1. Arquitectura Espacial y Eliminación de Duplicidades (Layout Canónico)
- [ ] **Eliminación de la Doble Cabecera:**
  - En `WebUI/index.html`, eliminar el `<header class="topbar">` casero redundante.
  - Toda la funcionalidad de presets (nombre, lista desplegable, botones Guardar/Cargar), pánico y badges de estado de firmware/hash debe residir exclusivamente dentro de `createSynthNavBar`.
- [ ] **Lienzo de Síntesis en Dos Columnas Operativas (`main`):**
  - **Columna Izquierda (Motor & Controles):** Parámetros de salida (`Gain`, `Release`), Sliders de modulación y la **Matriz de Comandos** (8 filas de activación de nota, destino, probabilidad, retardo y mutación).
  - **Columna Derecha (Instrumento & Monitorización):** Panel de estado y registros del microprocesador en formato LCD retro, más la torre de medición master `VuMeter`.
- [ ] **Contenedor Base del Cajón de Teclado:**
  - Ubicar `<div id="virtualKeyboardDrawerMount"></div>` al final del `body`, preparado para el cajón deslizante activable con `Ctrl+K`.

### 5.2. Barra Superior Universal (`SynthNavBar`) y Presets
- [ ] **Configuración Completa de `createSynthNavBar` en `src/main.js`:**
  - `brand`: Título `BDMCS48SE`, subtítulo `MCS-48 Instrument`, badge de versión.
  - `centerSlot`: Inyección del selector de presets (`#preset-list`), campo de nombre editable (`#preset-name`) y botones compactos Guardar/Cargar con iconos vectoriales monocromáticos.
  - `menus`:
    - `File`: *Panic (All Notes Off)*, *Save Preset*, *Load Preset*, *Reset Machine*.
    - `View`: *Toggle Theme (Dark/Light)*, *Toggle Virtual Keyboard (Ctrl+K)*.
    - `Help`: *About BDMCS48SE...* (vinculado a `createAboutDialog`).
  - `rightSlot`: Botón selector de tema visual claro/oscuro y píldora de estado de firmware activo (`Loaded / Ready`).

### 5.3. Monitorización Master (`VuMeter`) y Telemetría
- [ ] **Instanciación y Mapeo de Niveles:**
  - Instanciar `new VuMeter(mountPoint, { channels: 2, orientation: 'vertical', minDb: -60, maxDb: 0 })` en la sección derecha del lienzo.
  - Conectar el evento de snapshot de estado a 20 Hz (`bdmcs48-state`) para actualizar las barras sin provocar *reflows* continuos en el DOM:
    ```javascript
    backend.addEventListener("bdmcs48-state", (json) => {
      const state = typeof json === "string" ? JSON.parse(json) : json;
      const level = state.engine?.level ?? 0;
      vuMeter.setLevels({ left: level * 0.95, right: level * 1.0 });
    });
    ```
  - Verificar que el indicador numérico de picos utilice tipografía monoespaciada `font-family: var(--font-mono)` con `font-variant-numeric: tabular-nums` para evitar oscilaciones de ancho de texto.

### 5.4. Pantalla de Diagnóstico Retro (`LCD_GUIDE.md`)
- [ ] **Evolución del Panel de Estado (`status`):**
  - Reemplazar la lista cruda `<dl class="status-grid">` por un contenedor con estilo de display fosforescente retro (`.lcd-container` / `.lcd-grid`).
  - Visualizar los registros clave de la CPU emulada (PC, A, PSW, Banco activo, Contador de ciclos) y las métricas de sincronización (Overruns, Underruns, Comandos activos) con tipografía digital segmentada o de terminal verde fósforo / ámbar.
  - Resaltar errores críticos o estados de fallo (`fault`) en color rojo de advertencia sin romper la disposición espacial.

### 5.5. Teclado Virtual Compartido (`@abdsynths/midi-keyb`) y Contratos WebView2
- [ ] **Cumplimiento del Contrato de Altura:**
  - Asignar una altura fija estricta (`height: 155px; min-height: 155px;`) al contenedor `#piano-keyboard-drawer` en `src/main.css`. Jamás usar `height: 100%` a través de cadenas flex, pues Microsoft WebView2 colapsa las teclas a fracción de píxel.
- [ ] **Configuración Segura de Opciones de Teclado:**
  - `numOctaves: 2` (o 3 según ancho de pantalla), `startNote: 48` (C3).
  - `fixedOctaves: true`: El rango de notas es gobernado por el plugin y no se reacomoda erráticamente al redimensionar.
  - `enableHold: false` y `enableRetrig: false`: Desactivados obligatoriamente para evitar notas colgadas infinitas en la CPU emulada.
  - `enableQwerty: true`: Ignorado automáticamente cuando el foco está en inputs o textareas.
  - Conectar los callbacks `onNoteOn`, `onNoteOff` y `onPanic` directamente a las funciones nativas `callNative('noteOn', ...)`, `callNative('noteOff', ...)` y `callNative('allNotesOff')`.

### 5.6. Auditoría Anti-Slop de Iconografía y Modales
- [ ] **Iconos vectoriales monocromáticos (`0` emojis):** seguir atributos exactos (`viewBox="0 0 24 24"`, `stroke="currentColor"`, `fill="none"`) en [`ICONS_GUIDE.md`](ICONS_GUIDE.md).
- [ ] **Diálogo About universal:** conectar `AboutDialog` según [`ABOUT_DIALOG.md`](ABOUT_DIALOG.md).

### 5.7. Build, Empaquetado y Verificación de Integridad
- [ ] **Empaquetado WebUI con Vite:**
  - Comprobar que `node Scripts/build_webui.js` genere `WebUI/dist` con nombres estables (`assets/index.js`, `assets/index.css`, sin hashes variables).
  - Verificar que CMake compile sin errores en modo embebido binario (`juce_add_binary_data`).
- [ ] **Ejecución de Pruebas Automatizadas:**
  - Ejecutar el test headless `PluginSmokeTest` para garantizar que la comunicación MIDI → processor → matriz → audio y el roundtrip de estado no presenten regresiones.
- [ ] **Preparación para el Gate DAW (`BDMCS48SE-DAW-01`):**
  - Validar apertura en Standalone localmente.
  - Ejecutar el protocolo de aceptación en REAPER (Windows) según las fases del roadmap.

---

## 6. Referencias Documentales en `ABDShared/Docs/ui-ux/`

Para especificaciones técnicas de bajo nivel sobre cada componente individual, consulta los documentos complementarios en este directorio:

* [UNIT_UI_KIT_AND_SHELL_GUIDE.md](UNIT_UI_KIT_AND_SHELL_GUIDE.md) — Estándar y API de `UnitKit`, `UnitEngineShell`, `UnitFxShell`, tallas de controles, política de *overrides* y arquitectura compositiva.
* [WEB_FRONTEND_FRAMEWORK.md](WEB_FRONTEND_FRAMEWORK.md) — Marco `WebFrame` para diálogos modales arrastrables (`ModalDialog`), `Drawer` y pila canónica de `z-index`.
* [STYLES_GUIDE.md](STYLES_GUIDE.md) — Especificación exhaustiva de tokens CSS, escalas de espaciado, elevaciones y temas por sintetizador.
* [ICONS_GUIDE.md](ICONS_GUIDE.md) — Estándar geométrico y catálogo de iconos vectoriales monocromáticos.
* [SYNTH_NAVBAR.md](SYNTH_NAVBAR.md) — API y opciones del componente de barra superior desktop.
* [ABOUT_DIALOG.md](ABOUT_DIALOG.md) — Diálogo modal unificado de información de versión, créditos y build.
* [LCD_GUIDE.md](LCD_GUIDE.md) — Guía del componente de display LCD fosforescente.
* [LIVE_SYSEX_INSPECTOR.md](LIVE_SYSEX_INSPECTOR.md) — Inspector y depurador de tramas SysEx en tiempo real.

