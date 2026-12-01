# Roadmap de `ABDShared` — Infraestructura Transversal y Unificación UI (`UnitKit` + Dual-Kit)

> **Tipo:** Seguimiento (plan maestro del repositorio `ABDShared`)  
> **Alcance:** Suite `ABDSynths` (`ABDMCX0X`, `ABDOmegaUnified`, `ABDAudioLab`, `ABDAxionikVS`, `ABDBankManager`, `ABDCZ101`, `ABDEep`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDMS2000`, `ABDNeuModMakr`, `ABDNeural`)  
> **Estado (`2026-12-01`):** Unificación `UnitKit` **completa** (Bloques 0–3, `T0.0`..`T3.6`) · **Bloque 4 (`T4.0`..`T4.6`) completado** · **Bloque 5 (`T5.1`..`T5.7`) en curso**  
> **Documentos de referencia:** [`Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md`](Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) · [`Docs/decisions/ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva.md`](Docs/decisions/ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva.md) · [`Docs/status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](Docs/status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md)

---

## Plan General y Decisiones Fijadas (`ADR-008`)

1. **Unificación DRY (`UnitKit` + Carcasas Canónicas):** Todo motor de sintetizador y faceplate FX converge sobre `@abdsynths/shared/components/unit-kit` (`UnitEngineShell`, `UnitFxShell`, `StandaloneSynthShell`, `createManifestEnginePanel`, `createKitFxFaceplate`, `mountKitSpecCell`) y `Assets/styles/components/unit-kit.css` (`@layer`, `0 #hex`/`rgb`, `< 200` líneas por fichero).
2. **Política de Identidad Visual:**
   - **`ABDMCX0X` (Groovebox multimotor):** `0` overrides (`skin: 'ms2000'` uniforme en los 16+ motores y 28+ faceplates FX; tallas `xs: 28`, `sm: 34`, `md: 38`, `lg: 48` con valor numérico visible).
   - **Plugins Standalone de hardware icónico (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`):** conservan y mejoran su estética física mediante `registerUnitOverride` + su pareja de temas Oscuro/Claro sobre `StandaloneSynthShell`.
3. **Arquitectura Dual-Kit Compositiva (Unidades propias y de terceros):** ensamblaje sobre `ABDShared::{SynthCore, DspCore, LutDSP, DspEffects}` + manifiestos `UnitKit`, con 3 barreras de seguridad (CI, *RT Circuit Breaker* y aislamiento UI).

---

## Progreso por Bloques (`T0.0` .. `T3.6`)

### Bloque 0 — Base, Ordenación de Temas, Rescate y Ampliación de `UnitKit`
- [x] **`T0.0`** — Núcleo `UnitKit` (`Components/UnitKit/`, `unit-kit.css`, `unitKitAndShell.test.js`), bundle ligero `Assets/styles/core.css`, exports `@abdsynths/shared/components/webframe` y `./styles/core` en `package.json`, `ADR-008`, consolidación de guías `WebFrame` y actualización de toda la documentación normativa en `Docs/`. (`2026-11-28`, `89/89` suites en verde al entregar `UnitKit`, `4/4` suites guardia tras `T0.0`)
- [x] **`T0.1`** — Rescate limpio desde `_Deprecados/ABDSharedAssets` (`CONTROLS_CATALOG_REFERENCE.md`, `ADR-009`, `demo/` interactivo con showcase `UnitKit`, y tests puros de controles en `tests/`) + cierre de `ABDSharedAssets` en `pnpm-workspace.yaml`.
- [x] **`T0.2`** — Ordenar temas CSS (`themes-light.css`, completar `juno`/`deepmind`/`microkorg`, crear `juno-light`/`deepmind-light`/`microkorg-light`, selectores `<familia>-dark`/`-light`, catálogo SSOT `themeCatalog.js`, `tokens.test.js` rescatado y `themeSystemContract.test.js`). (`2026-11-28`)
- [x] **`T0.3`** — Modularizar `Components/Controls/skins/index.js` (`565L` $\rightarrow$ 4 módulos `< 200` líneas: `controlSkinRegistry.js`, `controlSkinVector.js`, `controlSkinMs2000.js`, `controlSkinJunio.js`) y corregir `var(--white)` + rutas PNG relativas. (`2026-11-28`)
- [x] **`T0.4`** — Ampliar `UnitKit` (`unitKitExtendedControls.js`: `mountKitFader` vertical, `mountKitNumberBox`, `mountKitHardwareSwitch`, acciones/colapso en `createKitCard`, `showHeaderBar` en `UnitEngineShell`, `spec.labelKey` vía `@abdsynths/i18n`, `unit-kit.css` y `tests/unitKitExtended.test.js`). (`2026-11-28`)
- [x] **`T0.5`** — Crear `StandaloneSynthShell` (`Components/UnitKit/unitStandaloneShell.js`) con tema Claro/Oscuro (`themeCatalog.js`), `FitStage`, `Drawer`, limpieza idempotente `pagehide` y hook `viewMode: 'hardware' | 'unified'`. (`2026-11-28`)

### Bloque 1 — Migración Uno a Uno de Motores de Sintetizador en `ABDMCX0X` (`0` Overrides)
- [x] **`T1.1`** — `TrDrumsEnginePanel` (`tr808_synth`, `tr909_synth`, `tr_digital_synth`, migrado a `UnitEngineShell` + `mountKitManifestSections`, `0` overrides, eliminado `trDrums-panel.css`). (`2026-11-28`)
- [x] **`T1.2`** — `EosEnginePanel` (`eos_synth`, `.abd-kit-lcd` seguro en `-light`, `0` overrides, eliminado `eos-panel.css`). (`2026-11-28`)
- [x] **`T1.3`** — `RolandS7xxEnginePanel` (`roland_s7xx_synth`, `.abd-kit-lcd` + `mountKitSpecCell` para knobs/selects/toggle, `0` overrides, eliminado `rolandS7xx-panel.css`). (`2026-11-28`)
- [x] **`T1.4`** — `AkaiS56EnginePanel` (`akai_s56_synth`, `createKitCard` + `createKitSubCard` + `createKitStatusPill` + `mountKitSpecCell`, `0` overrides, eliminado `akaiS56-panel.css`). (`2026-11-28`)
- [x] **`T1.5`** — `AkaiZ48EnginePanel` (`akai_z48_synth`, `132` controles sobre `UnitEngineShell` + `createKitSubTabs` + `.abd-kit-mod-row`, truncado `.abd-kit-label` + `title`, eliminado `akaiZ48-panel.css`). (`2026-11-28`)
- [x] **`T1.6`** — `AkaiS3000EnginePanel` (`akai_s3k_synth`, migrado a `UnitEngineShell` + `createKitLcdStrip` + `mountKitManifestSections`, `0` overrides, eliminado `akaiS3000-panel.css`). (`2026-11-28`)
- [x] **`T1.7`** — `AkaiS950EnginePanel` (`akai_s950_synth`, migrado a `UnitEngineShell` + `createKitLcdStrip` + `mountKitManifestSections`, `0` overrides, eliminado `akaiS950-panel.css`). (`2026-11-28`)
- [x] **`T1.8`** — `Tb303EnginePanel` (`tb303_synth`, `mountKitSegmented` + `mountKitKnob` `lg`/`md` + `mountKitToggle`, `0` overrides, eliminado `tb303-panel.css`). (`2026-11-28`)
- [x] **`T1.9`** — `MinMgEnginePanel` (`minimoog_synth`, `mountKitSegmented` rangos/ondas + `mountKitToggle` + mixer canales + tira `extended`, eliminados `minMgControls.js` y `minMg-panel.css`). (`2026-11-28`)
- [x] **`T1.10`** — `EmaxEnginePanel` (`emax_synth`, `UnitEngineShell` + `emaxSynthStageView` + `emaxMenuView` sobre `UnitKit` y `.abd-kit-lcd`, eliminado `emax-panel.css`). (`2026-11-28`)
- [x] **`T1.11`** — `La50EnginePanel` (`la50_synth`, `cm32_synth`) (`2026-11-28`) — `UnitEngineShell` + `UnitKit` (`0` overrides, `'ms2000'`); eliminado `la50-panel.css`.
- [x] **`T1.12`** — `StructuredRomplerPanel` y `GenericEnginePanel` (`structured_rompler`, `jv880_synth` y fallback) (`2026-11-28`) — `UnitEngineShell` + `UnitKit` (`0` overrides, `'ms2000'`); limpieza en `romplerParamSpecs.js`.
- [x] **`T1.13`** — `Mcs48EnginePanel` (validación dual `ABDMCX0X` + `ABDMCS48SE` con `showHeaderBar: false`, `UnitEngineShell` + `UnitKit` + `.abd-kit-lcd`, eliminados `mcs48-panel.css`, `mcs48-toolbar.css` y `mcs48ToolbarView.js`). (`2026-11-28`)
- [x] **`T1.14`** — Barrido y eliminación de CSS/helpers muertos (`0` CSS locales en `SynthEngines/`, `synth-engine-panel.css` mínimo `< 95L`, suite completa en verde). (`2026-11-29`)

### Bloque 2 — Migración de los 28 Faceplates de Efectos a `UnitFxShell`
- [x] **`T2.1`** — Familias declarativas (`RolandLa50`, `RolandJvGs`, `Ms2000`, `Neuron`, `BoutiqueClones` — 21 algoritmos sobre `UnitFxShell`, carátulas consolidadas y optimizadas `<= 512px`) (`2026-11-29`)
- [x] **`T2.2`** — Faceplates estándar (`Generic`, `ZitaReverb`, `BbdChorus`, `StereoDelay`, `Saturation`, `Flanger` sobre `UnitFxShell` + fix `height: fit-content` modal FX) (`2026-11-29`)
- [x] **`T2.3`** — Faceplates con slot `mountVisual` (`MidasEq` con faders verticales, `MoodFilter`, `FairComp`, `Re201` con `TapeEchoVisual` sobre `UnitFxShell`, `0` overrides) (`2026-11-29`)
- [x] **`T2.4`** — Limpieza de `#hex`/`rgba` y clases muertas en [`Assets/styles/components/fx-faceplates.css`](Assets/styles/components/fx-faceplates.css) (`84L`, `0 #hex/rgb/rgba`; Bloque 2 cerrado según [`MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](Docs/status/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md)) (`2026-11-29`)

### Bloque 3 — Adopción en Sintetizadores Standalone (Conservando Estética Icónica vía Skins/Overrides)
- [x] **`T3.1`** — `ABDNeural` (`NEURONiK`) (`controls.js` 164L + `panel.js` + `unit-kit.css`, `39/40` suites / `655/656` tests — 1 preexistente en `s950Calibration.test.js` — y `vite build` en verde) (`2026-11-30`)
- [x] **`T3.2`** — `ABDMS2000` (wrappers `ABD*` migrados a `UnitKit` `skin: 'ms2000'` vía `unitKitBridge.js`, `unit-kit.css` en `app.js`, `4/4` suites / `18/18` tests y `npm run bundle` `419` módulos en verde) (`2026-11-30`)
- [x] **`T3.3`** — `ABDAxionikVS` (`axionikUnitKit.ts` 67L + `FilterPanel.ts` 86L + `EnvelopeMasterPanel.ts` 89L + `BlenderPanel.ts` + knobs `EffectsDrawer.ts` sobre `UnitKit`; `19/19` suites / `177/177` tests y `vite build` `358` módulos en verde) (`2026-11-30`)
- [x] **`T3.4`** — `ABDCZ101` (`cz101UnitKit.js` 42L + `unit-kit.css` + `cz101-unitkit.test.js` 53L + `live-sysex-inspector.css` sincronizado; `52/52` suites / `401/401` tests y `npm run bundle` `335` módulos en verde) (`2026-11-30`)
- [x] **`T3.5`** — `ABDEep` (`abdeep_unitkit.js` 59L + `unit-kit.css` en `fit-stage.js`/`vite.build.config.js` + `abdeepUnitKit.test.js` 49L; `AbyssMindEnginePanel.js` 65L para `abyssmind_synth` en `ABDShared`; `4/4` suites `ABDShared`, `4/4` suites `ABDEep`, `npm run bundle` y build `ABDMCX0X` en verde) (`2026-11-30`)
- [x] **`T3.6`** — `ABDJUNiO601` (`pnpm-workspace.yaml` + `package.json` + Vite `18L` + `junio-unitkit.js` `80L` con `skin: 'junio'`, faders verticales, `EffectLEDButton`, `SevenSegmentDisplay` y maderas J6/J60/J106 intactas; `2/2` suites / `6/6` tests y `vite build` `301` módulos en verde) (`2026-11-30`)

---

### Bloque 4 — Unificación Aséptica de Motores Transversales (`SynthCore` + Contratos por Hardware)

> **Principio rector:** Todo motor canónico en `ABDShared::SynthCore` debe ser **100 % aséptico** (agnóstico de dispositivo, sin tablas SysEx/NRPN ni nombres de sintes). Cada sintetizador (`ABDEep`, `ABDMS2000`, `ABDMCX0X`, etc.) aporta su **capa de contrato/adaptador** que traduce sus bytes SysEx/NRPN y restricciones de modo hardware vs. modo ampliado (`AbyssMind`, `MS2000+`, etc.).

- [x] **`T4.0` — Unificación de nomenclatura de motores (`ABD ...` vs. sin prefijo):** aplicar el criterio acordado en `getEngineDisplayName()` (C++ `ABDShared::SynthEngines`), `engineMetadata.js` y `McxEngineCatalogDefaults.ts`, y recompilar WASM + bundle `ABDMCX0X`. (`2026-11-30`)
- [x] **`T4.1` — Arpegiador canónico aséptico (`abd::synth::GrooveArpeggiator`):** (`2026-11-30`)
  - Añadidos los 4 motivos DeepMind 12 (`UpInv`, `DownInv`, `UpAlt`, `DownAlt`) y override opcional `setStepRateHz(float)` agnóstico (sin tablas NRPN).
  - Mantenido intacto el adaptador existente de `ABDMS2000` ([`ABDMS2000/Source/DSP/Sequencer/Arpeggiator.h`](../ABDMS2000/Source/DSP/Sequencer/Arpeggiator.h)).
  - Migrado [`ABDEep/Source/DSP/Arpeggiator.h`](../ABDEep/Source/DSP/Arpeggiator.h) a contrato hardware `DeepMindArpAdapter` sobre `GrooveArpeggiator` (NRPN `155–164`, 11 modos, `arp_pattern` 0–64 conectado en `SynthEngine_Parameters_Synth.cpp`, y corrección de timing sample-accurate sin retraso de bloque ni paso 0 recortado a la mitad). El antiguo `abd::synth::Arpeggiator` permanece como header de compatibilidad hasta completar `T4.2`.
- [x] **`T4.2` — Secuenciador de modulación aséptico (`abd::synth::ControlSequencer`):** (`2026-11-30`)
  - Desacoplado el núcleo con `setStepQuarters(float)` y `setStepRateHz(float)` agnósticos, `setStraightSwing(bool)`, direcciones (`Forward`, `Backward`, `Bounce`, `Random`), `SmoothLinear` / `Step` / `SlewExponential`, `OneShot` configurable y `advanceBlock(int)`.
  - Migrado [`ABDEep/Source/DSP/ControlSequencer.h`](../ABDEep/Source/DSP/ControlSequencer.h) a contrato hardware `DeepMindControlSeqAdapter` (tabla NRPN `117–154`, 16 divisores, 1–32 pasos bipolares).
  - Migrado [`ABDMS2000/Source/DSP/Sequencer/ModSequencer.h`](../ABDMS2000/Source/DSP/Sequencer/ModSequencer.h) y [`ModSequencer.cpp`](../ABDMS2000/Source/DSP/Sequencer/ModSequencer.cpp) para delegar sus 6 pistas (2 timbres × 3 filas A/B/C, 1–16 pasos) en `abd::synth::ControlSequencer`, conservando intacto su contrato hardware (`ModSeqDest` de 31 destinos, `KeySync`, bytes `52..107`).
- [x] **`T4.3` — Motor de acordes canónico aséptico (`abd::synth::ChordEngine`):** (`2026-11-30`)
  - Promovido `McxChordEngine` a [`ABDShared/Code/SynthCore/ChordEngine.h`](Code/SynthCore/ChordEngine.h) y [`ChordEngine.cpp`](Code/SynthCore/ChordEngine.cpp) (C++20 puro, RT-safe, aséptico), añadiendo `expandIntervals(...)` para intervalos libres y mapa por tecla `setKeyTriggerSlot` / `getKeyTriggerSlot`.
  - Convertido [`ABDMCX0X/Source/Sequencer/McxChordEngine.h`](../ABDMCX0X/Source/Sequencer/McxChordEngine.h) y [`McxChordEngine.cpp`](../ABDMCX0X/Source/Sequencer/McxChordEngine.cpp) en shim fino hacia `abd::synth::ChordEngine`.
  - Creado el contrato hardware [`ABDEep/Source/DSP/DeepMindChordAdapter.h`](../ABDEep/Source/DSP/DeepMindChordAdapter.h) (`Memory` / `Major`..`7th`, captura y acceso al motor ampliado para `AbyssMind`, listo también para `ABDMS2000`).
- [x] **`T4.4` — Completar paridad en `AbyssMindSoundEngine` (`ABDShared::AbyssMindSynth` / `ABDMCX0X`):** (`2026-11-30`)
  - Integrado el BBD Stereo Chorus puro (`abd::dsp::Chorus` de `ABDShared::DspEffects`) en `renderBlock`, matriz de modulación de 8 buses (`mod.<0..7>.{source,destination,depth}`), 12 presets de fábrica y cargador de SysEx DeepMind 12 (`loadDeepMindSysEx`) sin depender de JUCE.
- [x] **`T4.5` — Sistema declarativo de bloques `UnitKit` (`unitKitBlocks.js`) y paridad completa `AbyssMind` / `ABDEep`:** (`2026-11-30`)
  - Implementado el sistema declarativo de bloques expandibles en `UnitKit` (`unitKitBlocks.js` + `unitKitRegistry.js` + `unitKitControls.js` + `unit-kit.css`) con `controlMap`, `expandMode` (`inline`/`drawer`/`always`), condiciones reactivas `when` (`hide`/`disable`) y botón chevron SVG nativo.
  - Definidos los 11 bloques SSOT de `AbyssMind` (`abyssMindBlocks.js`: `osc1`, `osc2`, `vcf`, `hpf`, `vca`, `lfo1`, `lfo2`, `poly`, `env1`, `env2`, `env3`), enlazados 1:1 con `SynthVoiceParams` en `AbyssMindSoundEngine` y con el adaptador APVTS/faders de `ABDEep` (`abdeep_unitkit.js`, `abdeep_abyssmind_host.js`).
- [x] **`T4.6` — Librerías externas `.syx`/`.abdbank`, C++ SysEx SSOT y gestor universal `ABDBankManager`:** (`2026-11-30`)
  - Implementados `abyssMindSysexCodec.js`, `abyssMindSysexBankStore.js` y `dm12SyxHex` en `AbyssMindSoundEngine::deserializeStateJson()` como SSOT C++ de importación/exportación SysEx (291/242 bytes + 8 buses Mod Matrix).
  - Integrado `bankManagerEmbedLauncher.js` en `EnginePresetBrowser` para abrir el CRUD universal `ABDBankManager` desde cualquier motor con puente (`AbyssMind`, `LA-50`, `CM-32L`), y persistencia recursiva multi-motor en `<workingDirectory>/Banks/` (`McxLibraryService`, `McxHostBridge`).

---

### Bloque 5 — Adopción del Sistema de Bloques `UnitKit`, Integración Viva `ABDBankManager` y Consolidación de Suite

- [x] **`T5.1`** — Materialización de `ABDBankManager` (`WebUI/abdbank/root.html`, `sync:abdbank`) e hidratación automática de bancos SysEx desde `<workingDirectory>/Banks/` en `ABDMCX0X` (`McxNativeSysexBankHydrator.ts`). (`2026-11-30`)
- [x] **`T5.2`** — **(Parte 1)** Rediseño semántico `UnitKit v2` (taxonomía completa `continuous`/`boolean`/`choice`/`select`/`meter`/`display`/`action`, sub-instancias con `instanceLayout: 'switcher' | 'split'` e infraestructura de sub-pestañas lista para futuros sintes, icono SVG de 2 estados `Sliders / Ajuste fino`) + unificación 1:1 de los 7 bloques de síntesis de `AbyssMind` / `ABDEep` (`osc`, `vcf`, `vca`, `hpf`, `env`, `lfo`, `poly`). (`2026-12-01`)
- [x] **`T5.3`** — **(Parte 3a)** Base de `DisplayStateBus` (7 estados) e indicadores de metrología (`mountKitVoiceLeds`, `mountKitTrafficCounters`, `abdeep_display_host.js`). (`2026-12-01`)
- [x] **`T5.3b`** — **Estándar Universal de LCD en `ABDShared`:** deduplicación de `Components/lcd*.js` hacia `Components/LcdDisplay/`, arbitraje `P0..P4` con filtro anti-eco (`origin: 'user' | 'engine_echo'`) y bloqueo `P3` (`notice`), y `mountUniversalLcd` con las 4 presentaciones (`strip`, `character`, `oled`, `seven-segment`) integrado en `UnitKit` / `AbyssMind` / `ABDEep`. (`2026-12-01`)
- [x] **`T5.3c`** — **`ModMatrix v2` Unificada en `ABDShared` y C++ (`8/32` slots + Grafo Bezier):** refactor modular `< 200L` (`0 #hex`) en `Components/ModMatrix/` uniendo edición in-situ, conmutador `List / Graph` (Canvas Bezier interactivo y animado), paginación `B1..B4` (`8` hardware / `32` Pro), `Compact` y `setLive()`, más ampliación de `AbyssMindSoundEngine` a 32 buses sobre `abd::synth::ModMatrixT<32, true>`. (`2026-12-01`)
- [x] **`T5.3d`** — **Documentación Maestra del Kit, Estándares e Integración Dual en `ABDShared/Docs/`:** actualizar `UNIT_UI_KIT_AND_SHELL_GUIDE.md` y `LCD_GUIDE.md`, y crear `MOD_MATRIX_GUIDE.md` y `Docs/architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`. (`2026-12-01`)
- [x] **`T5.4`** — **(Parte 2)** Ampliación de los componentes generales de performance en `ABDShared` (`GrooveArpeggiatorModal` 32 pasos + 64 patrones, `ControlSequencerModal` 32 pasos bipolares DOM/Canvas, `ChordModal`) para cubrir al 100 % `ABDEep`. (`2026-12-01`)
- [x] **`T5.5`** — **Adaptación de la interfaz viva de `ABDEep` a los módulos canónicos de `ABDShared`:** migración de la superficie viva y modales de `ABDEep` sobre `UnitKit v2`, `SynthNavBar`, `mountUniversalLcd` (`oled`), `ModMatrix v2` y los modales compartidos (`GrooveArpeggiatorModal`, `ControlSequencerModal`, `ChordModal`) conservando su estética `deepmind` / `deepmind-light` (`2026-12-01`):
  - **Upgrades DRY en `ABDShared`:** `HardwareFader` (invariante a escala CSS en `FitStage`), `HardwareButtonToggle`, `attachUnitKitTooltip`, `unit-kit-controls.css`, `ModMatrix v2` (colores de tema por categoría y polaridad + `setSlotCount(8|32)` dinámico) y `GrooveArpeggiatorModal` (herencia de tema en vivo + gating declarativo clásico vs. extendido).
  - **Migración completa en `ABDEep`:** los **8 bloques principales** (`HPF`, `VCA`, `VCF`, `POLY`, `ARP/SEQ`, `LFO 1 & 2`, `OSCILLATORS`, `ENVELOPES`) y sus `<side-panel>` con gráficas vivas y tooltips NRPN/SysEx; tira inferior (`PORTA` + `@abdsynths/midi-keyb` + `VOLUME`); barra superior `SynthNavBar` + selector separado de **Claro/Oscuro + 10 familias de tema**; `Bank Manager` centrado en `FitStage` + guardado completo de `patch.params` en `AbyssMind Pro`; modales canónicos `ModMatrix v2`, `GrooveArpeggiatorModal`, `ControlSequencerModal` y `ChordModal`; limpieza de plantillas legadas y sombras uniformes en `PROGRAMMER`.
- [ ] **`T5.6`** — **Unificación y Paridad Completa de Motores y Performance en `ABDMCX0X` (en curso):**
  - [x] Helper DRY [`unitEngineShellLcd.js`](Components/UnitKit/unitEngineShellLcd.js) (`attachShellUniversalLcd` sobre `DisplayStateBus`) + clase `.abd-kit-shell-lcd` sin colisión con LCDs internos de motor. (`2026-12-01`)
  - [x] **Oleadas 1–4:** 13 motores migrados a bloques declarativos `UnitKit v2` + `mountUniversalLcd`; herencia de tema Claro/Oscuro en `MpcPadModal` y `PerformanceDeck`; `abyssMindExtraSpecs.js` (0 duplicación con `ABDEep`), `unitKitControlSeq.js` (`mountKitControlSequencer` en `AbyssMindEnginePanel`), `McxPolyChordRouter.ts` + `ChordModal` en `McxChordModal.ts` y contador global único `__abdFloatingZCounter`. (`2026-12-01`)
  - [ ] **Continuación `T5.6` (`ABDMCX0X`):** (1) 4 slots FX internos + routing `0..9` por instancia en `AbyssMindSoundEngine` + pestaña `FX` en `AbyssMindEnginePanel` (sin pisar el `MultiBusFxRack` global); (2) DSP `abd::synth::ControlSequencer` conectado en `AbyssMindSoundEngine` + decodificación de presets; (3) hidratación de presets hacia `Arp` y `Chord / PolyChord` por parte; (4) revisión del resto de motores de `ABDMCX0X` y recompilación WASM + binario nativo.
- [x] **`T5.6b`** — **Fidelidad FX inicial de presets `AbyssMind` en `ABDMCX0X` (a sustituir por FX internos en continuación de `T5.6`):** (`2026-12-01`)
  - Añadido [`abyssMindFxCodec.js`](Components/SynthEngines/AbyssMind/abyssMindFxCodec.js) (`decodeDeepMindFxRaw242`, `decodeDeepMindFxFromState`) decodificando `raw[165..222]` / `fx1..fx4` hacia algoritmos de `multiBusFxRegistry`.
  - Añadido [`McxAbyssMindFxSync.ts`](../ABDMCX0X/WebUI/src/app/McxAbyssMindFxSync.ts) + toggle **Lock Part FX** (`#mcx-btn-lock-part-fx`, `ps.lockPartFx`) montando los slots activos en bahías `4..7` en cadena (`4->5->6->7`) e insertando la Parte en `B5`, preservando envíos `0..3`.
- [ ] **`T5.6c`** — **Unificación completa de `ABDBankManager` en `ABDEep`:** añadir esquema hardware `behringer-deepmind12` (bancos `A..H` × 128 slots, `Fetch Bank` / `Dump to Synth`) y transporte de `patch.params` extendidos (`AbyssMind Pro`) en `ABDBankManager` antes de sustituir el Bank Manager propio de `ABDEep`.
- [ ] **`T5.7`** — Auditoría final de suite: límites `< 200L`, `0 #hex`/`rgb` en CSS, paridad Claro/Oscuro y smoke tests E2E.

---

### Bloque 6 — Unificación Integral de Modales, Herramientas y Lenguaje Visual (`WebFrame v2` + `UnitKit`, 2026)

> Especificación completa (auditoría de las 28 superficies flotantes, mejores prácticas 2026 `dialog` / `popover` / `focusgroup` / `@starting-style`, anatomía común de 4 zonas + 4 tallas `sm..xl`, y oleadas `T6.0`..`T6.5`) documentada en [`../ABDMCX0X/ROADMAP.md`](../ABDMCX0X/ROADMAP.md#bloque-6--unificaci%C3%B3n-integral-de-modales-herramientas-y-lenguaje-visual-webframe-v2--unitkit-2026).

- [x] **`T6.0`** — Núcleo `WebFrame v2` (`ModalDialog.js`, `dialogDragCore.js`, `modal-dialog.css` con `mode: 'modal' | 'modeless'`, tallas `sm..xl`, slots `subbar`/`footer`, coordinador LIFO `Escape`, `@starting-style` + `.abd-kit-btn`) y estándar documentado en [`Docs/ui-ux/WEB_FRONTEND_FRAMEWORK.md`](Docs/ui-ux/WEB_FRONTEND_FRAMEWORK.md). (`2026-12-01`)
- [x] **`T6.1`** — Unificación y depuración de `McxToneDrawer` (*Ajustes de Parte*) y `McxChordModal` sobre `WebFrame v2` + `.abd-kit-tablist`. (`2026-12-01`)
- [x] **`T6.2`** — Migración de herramientas de pista en `ABDShared` (`GrooveArpeggiatorModal`, `MpcPadModal`, `GrooveShuffleModal`, `PianoRollModal`). (`2026-12-01`)
- [x] **`T6.3`** — Migración de herramientas Master y Diagnóstico (`MultiBusFxRackModal`, `FxFaceplateModal`, `MidiFaceplateModal`, `GlobalLfoModal`, `PerformanceDeck`, `DiagnosticProbeModal`, `compactStereoVu`, `McxMidiLearnWiring`) + selectores `popover="auto"`. (`2026-12-01`)
- [ ] **`T6.4`** — Normalización de modales transaccionales (`mode: 'modal'` con `showModal()` y `<form method="dialog">`, incluido `AboutDialog`) y modales embebibles duales (`ChordModal`, `ControlSequencerModal`).
- [ ] **`T6.5`** — Limpieza de CSS de `<dialog>` duplicado, coherencia ES/EN, actualización cruzada de guías de Shells (`UNIT_UI_KIT_AND_SHELL_GUIDE.md` y corpus `ABDShared`) y verificación integral en `ABDShared`, `ABDMCX0X` y `ABDEep`.

---

### Bloque 7 — Verificación de Distribución Portable (`WebView2` estático + `BinaryData`)

> Norma: [`Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md`](Docs/architecture/CALIDAD_Y_ESTANDARES_VST3.md) §11 (`S11.1`..`S11.12`). Origen: prompt de portabilidad archivado en `_Deprecados/Docs/prompts/`.

- [ ] **`T7.0`** — Auditar `NEEDS_WEBVIEW2` + `*_WITH_STATIC_LINKING` en los targets reales (`ABDMS2000`, `ABDEep`, `ABDMCX0X`, `ABDJUNiO601`, `ABDCZ101`) y publicar `dumpbin /DEPENDENTS` sin `WebView2Loader.dll`.
- [ ] **`T7.1`** — Homogeneizar `withUserDataFolder` (`userApplicationDataDirectory` + `createDirectory()`), `withBackgroundColour` y `withStatusBarDisabled` en el componente compartido y en los editores locales.
- [ ] **`T7.2`** — Eliminar lecturas de `__FILE__`/disco anteriores a `BinaryData` en Release (`ABDJUNiO601/Source/UI/WebView/WebViewEditor.cpp:38-41` ya está señalado en `CALIDAD_Y_ESTANDARES_VST3.md` §2).
- [ ] **`T7.3`** — Script de gate de recursos (`S11.9`): referencias de `index.html`/CSS/imports contra el `BinaryData` compilado, con lista de 404 y comprobación de MIME.
- [ ] **`T7.4`** — Test de contrato de recursos que falle si un recurso deja de resolver o si reaparece `.replace("-", "_")` en la resolución.
- [ ] **`T7.5`** — Prueba en equipo limpio Windows 11 (`S11.11`) con acta fechada por plugin.
- [ ] **`T7.6`** — Gate de conteo de efectos: `migrados + locales == 56` entre `Docs/dsp/EFECTOS_CATALOGO_EMULACION.md` y `FXSlot::createEffect`.