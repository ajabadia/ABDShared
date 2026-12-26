# Interfaces Visuales (`UnitKit v3`) y Utilidades Transversales

> **Tipo:** Estándar de Arquitectura Visual y Host · **Alcance:** `UnitKit v3`, esqueumorfismo progresivo y utilidades transversales de `Synth Factory v3` · **Estado:** ✅ Vigente (`2026-12-22`)

Define cómo se construye cualquier frontal WebUI de la suite en `Synth Factory v3` sin clonar código de infraestructura y sin hacer que todos los instrumentos parezcan clones visuales. Complementa a [UNIT_UI_KIT_AND_SHELL_GUIDE.md](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) y [02_CONTRATO_UNICO_Y_MANIFIESTO.md](02_CONTRATO_UNICO_Y_MANIFIESTO.md).

---

## 1. El Marco Exterior y Utilidades Transversales (*Host Chrome*)

Ningún sintetizador cablea a mano la barra superior, el visor LCD, el gestor de bancos ni los modales de performance o diagnóstico. `mountStandaloneSynthApp(rootEl, { manifest, createBridge, createPanel, ... })` los instancia **una sola vez** desde `@abdsynths/shared/standalone-host` y `synth.manifest.json` activa o configura las capacidades declaradas por el instrumento (`tools`, `fxRack`, `lcd`, `keyboard`, `performanceDeck`).

| Utilidad Transversal | Módulo SSOT en `ABDShared` | Función y Activación Declarativa |
|---|---|---|
| **Barra superior e historial** | `SynthNavBar` + `HistoryManager` (`Undo/Redo`) + `Compare A/B` | Navegación fija, pines `data-nav-pin`, deshacer/rehacer y comparación de buffer A/B |
| **Visor LCD unificado** | `TopLcdBar` + `DisplayStateBus` (`P0..P4`) + `mountUniversalLcd` | Anti-eco y estilos `strip`, `character`, `oled` o `seven-segment` |
| **Gestor de bancos** | `UnifiedBankModal` + `WorkspaceGateModal` | Estándar `ADR-011` Zero-Iframe, 100 % Disk-First sobre `WORKING FOLDER` |
| **Ajustes y temas** | `GlobalSettingsModal` + `ThemeManager` + `i18n` | 20 familias Claro/Oscuro, idioma `ES`/`EN` y configuración audio/MIDI standalone |
| **Performance y macros** | `PerformanceDeck` | Macros y escenas `.abdperf.json` alimentadas directamente por `CDD v2.0` |
| **Herramientas MIDI** | `GrooveArpeggiatorModal`, `StandaloneArpRunner`, `PianoRollModal`, `MpcPadModal`, `ChordModal`, `ControlSequencerModal`, `MidiFaceplates` | Activadas por flags `tools` del manifiesto; comparten transport y reloj MIDI |
| **Rack FX y LFO global** | `PolymorphicFxChassis` / `MultiBusFxRackModal` + `GlobalLfoModal` | Chasis 19" de 4 u 8 bahías (95 algoritmos) y modulación global |
| **Telemetría y captura** | `LiveSysExInspector` (`dock`/`popout`), `MidiMonitor`, `DiagnosticProbe` (440 Hz), `@abdsynths/scope`, `MiniWaveScope`, `CompactStereoVu`, `RecordWavModal` | Inspección de bytes en vivo, sonda de audio, osciloscopio y grabación WAV |
| **Servicios y teclado** | `MidiLearn`, `FileDropRouter`, `NoticeService`, `AboutDialog` + `AutoUpdater`, `@abdsynths/midi-keyb` + `mountKeyboardMasterStrip` + `CompactTransportBar` | Arrastrar `.abdbank`/`.abdpreset`/`.syx`/`.mid`, aprendizaje MIDI y tira inferior |

### Consumo por los 3 Arquetipos

| Arquetipo | Cómo consume el Marco Exterior |
|---|---|
| **`dedicated_synth`** | 100 % automático vía `mountStandaloneSynthApp(rootEl, manifest)` |
| **`workstation_host` (`ABDMCX0X`)** | Barra de transporte multipista, `ToneDrawer` inline por pista y BankManager por pista/proyecto sobre los mismos bloques |
| **`modular_lab` (`ABDModular`)** | Reutiliza `PluginWrapper`, `SynthNavBar`, `MultiBusFxRackModal` y `UnifiedBankModal` rodeando su lienzo dinámico de cables |

### 1.1 Contrato Canónico de `SynthNavBar` (5 Menús + HUD Derecho)

Para eliminar divergencias entre instrumentos (etiquetas dispares o atajos distintos como `Ctrl+M` vs `Ctrl+L`), toda barra superior standalone consume `buildCanonicalSynthMenus()` (`Components/SynthNavBar/canonicalSynthMenus.js`) y `createCanonicalSynthHud()` (`Components/SynthNavBar/canonicalSynthHud.js`):

- **5 Menús Invariantes:** `File / Archivo` (`Ctrl+N`, Import/Export `.syx`, `Ctrl+B` Bank Manager, Backup, Factory Reset), `Edit / Edición` (`Ctrl+Z`/`Ctrl+Y` Undo/Redo, `Ctrl+Shift+B` Compare A/B, `Ctrl+Shift+R` Randomize, `Ctrl+M` MIDI Learn, `Ctrl+Q` Panic), `Tools / Herramientas` (submenú Hardware + herramientas activadas por `manifest.tools` + `Ctrl+,` Audio/MIDI Settings), `View / Vista` (`buildStandardViewMenu`) y `Help / Ayuda` (`buildStandardHelpMenu`).
- **Acciones de serie vs `extraActions`:** `mountStandaloneSynthApp` resuelve internamente `initPatch`, `panic`, `undo`/`redo`, `compare`, `randomize`, `tabFx`/`openFxTopology`, `openUnifiedBankManager`, `openArpeggiator`, `openPianoRoll`, `openMpcPads`, `openMidiEffects`, `openMidiLearn`, `openMidiMonitor`, `diagnosticProbe`, `audioMidiSettings`, `scanHardware`, temas, idioma y teclado. Las acciones específicas o aún opt-in (`importSyx`, `exportSyx`, `openWorkspaceBackup`, `factoryReset`, `openChordMemory`, `perfDeck`, `openScope`, `openRecordWav`) deben cablearse explícitamente en `extraActions`. *(Nota de claves `tools`: `canonicalSynthMenus.js` lee `chordMemory`, `perfDeck` y `sysexInspector`, mientras `synth_manifest.schema.json` define `chordModal`, `performanceDeck` y `liveSysExInspector`.)*
- **`i18n` de 2 capas:** todo sintetizador real importa `SHARED_ES`, `SHARED_EN` y `deepMergeLocales` / `createSynthI18n` desde `@abdsynths/shared/i18n` (prohibido mantener un diccionario plano de 15 claves fuera del humo efímero de `synth:new`).
- **HUD Derecho Canónico (`data-nav-priority` 1..9):** `VOICES` (`1`), `MIDI LED` (`2`), `INT / EXT / A+B` (`3`, normalizado a `'int'|'ext'|'both'`), `CompactStereoVu` (`4`), `HW` (`5`), `MIDI` (`5`), `WASM` (`6`), `Undo/Redo` (`7`), `Theme` (`8`) y `Locale` (`9`).

---

## 2. Jerarquía `UnitKit v3` (`Capas > Bloques > Elementos > Variaciones`)

El objetivo de `UnitKit v3` es el **esqueumorfismo progresivo**: transmitir presencia física, relieve y carácter de hardware propio en cada instrumento, manteniendo tokens CSS puros (`0 #hex`, `0` PNGs rígidos de pantalla completa) e iluminación cenital coherente.

```text
Capa 1: Chasis y Materialidad (chassis, laterales, tornillería, serigrafía, luz cenital)
  └── Capa 2: Bloques, Filas y Subagrupaciones (order, rows, subgroups, tier basic/expanded)
        └── Capa 3: Elementos del Catálogo Unificado (mountKitSpecCell + paramId -> CDD v2.0)
              └── Capa 4: Herencia de Variaciones (Default Suite -> Sinte -> Bloque -> Elemento)
```

### Capa 1 — Chasis y Materialidad (`chassis`)

- **Superficie base:** `metal-brushed`, `anodized-dark`, `powder-coated`, `polycarbonate`.
- **Laterales opcionales:** `wood-walnut`, `wood-rosewood`, `rack-ears`, `none`.
- **Acabado:** serigrafía vectorial, biseles, tornillería y sombra cenital común gobernada por tokens `--abd-surface-*` y `--abd-shadow-*`.

### Capa 2 — Bloques, Filas y Subagrupaciones (`blocks`)

- Cada bloque define su orden declarativo en la rejilla responsive, sus filas (`rows`) y sus subagrupaciones (`subgroups`) con encuadre visual (`silkscreen`, `recessed`, `well`).
- Separación declarativa de complejidad mediante `tier`:
  - `tier: "basic"`: visible siempre en el frontal principal.
  - `tier: "expanded"`: alojado automáticamente en `createBlockDrawer` (Standalone) o en el `ToneDrawer` inline (`ABDMCX0X`).

### Capa 3 — Catálogo Unificado de Elementos (`kind`)

Convergencia de los 42 controles de `Components/Controls/` dentro de `mountKitSpecCell`, eliminando widgets duplicados entre `Controls/` y `UnitKit/`:

- **Rotativos y deslizantes:** `knob`, `slider`.
- **Discretos y selección:** `toggle`, `select`, `button-strip`, `step-strip`.
- **Visualizadores y superficies:** `led`, `vu`, `lcd`, `adsr`, `xy-pad`, `mod-matrix`, `wave-preview`.

### Capa 4 — Herencia de Variaciones en 4 Niveles

La apariencia concreta de cada control se resuelve en cascada de menor a mayor especificidad:

1. **Default Suite:** estilo y escala base del sistema (`md`).
2. **Sinte (`manifest.uiDefaults`):** variante y escala por defecto del instrumento completo.
3. **Bloque (`block.skin`):** sobreescritura por sección (por ejemplo, sección de filtro frente a sección digital).
4. **Elemento (`control.variant`):** detalle fino del control (`junio`, `roland-alpha`, `moog-fluted`, `chicken-head`, `encoder-endless`, `fader-led`, `rocker-switch`), escala (`sm`, `md`, `lg`) y acento cromático por token de tema.

### Vínculo Puro `paramId` con `CDD v2.0`

Queda prohibido mantener archivos `*ParamSpecs.js` paralelos con etiquetas o rangos repetidos. Cada elemento declara únicamente `paramId` (más su disposición visual y variante opcional) y resuelve etiqueta, rango, curva/LUT, unidades, `SymBipolar`, valor por defecto y tooltip directamente desde `<modelo>_parameter_spec.json`.

---

## 3. Las 3 Modalidades de Superficie Central

| Modalidad | Cuándo se usa | Comportamiento |
|---|---|---|
| **`unitkit_blocks`** | Estándar de la suite para sintes nuevos y modernizados | Rejilla declarativa de bloques `UnitKit v3` con chasis y variantes hardware |
| **`console_multipage`** | Samplers y romplers multipágina (`ABDRS760`, etc.) | `SamplerConsoleShell` con pestañas de edición, mapeo y zonas PCM |
| **`hardware_replica_1to1`** | Réplicas fotográficas o espaciales 1:1 en `WebUI/src/custom/` | `mountFitStage` aislado en `custom/`, conservando el Marco Exterior y el vínculo `paramId` |

---

## 4. Escaparate Web (`abd-tools ui:gallery`) y Paridad de las 20 Familias de Tema

- **Implementación `UnitKit v3`:** `Components/UnitKit/unitKitV3Contract.js` (`mountUnitKitV3Surface`, `resolveCddControlSpec`, `resolveVariationCascade`), `unitKitVisualCells.js` (unificación de `step-strip`, `led`, `vu`, `lcd`, `adsr`, `xy-pad`, `mod-matrix`) y `Assets/styles/components/unit-kit-v3.css` (`0 #hex`, `0 rgb()`).
- **Escaparate interactivo (`abd-tools ui:gallery`):** implementado en `Scripts/webui/serve_ui_gallery.mjs` + `demo/gallery.{html,css,js}` para inspeccionar y validar en vivo cada combinación `kind x variant x chassis x 20 temas (Claro/Oscuro)` conectada por `paramId` puro a `Contracts/roland_d50_parameter_spec.json` (`--check` offline disponible para CI).
- **Paridad de 20 familias de temas:** completada en `Assets/styles/index.css` (incluyendo `s760-dark.css` y `s760-light.css`) y certificada por `tests/themeSystemContract.test.js` y `tests/bloque5SuiteAudit.test.js` (`20` familias, `40` hojas CSS).
