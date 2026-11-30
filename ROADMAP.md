# Roadmap de `ABDShared` — Infraestructura Transversal y Unificación UI (`UnitKit` + Dual-Kit)

> **Tipo:** Seguimiento (plan maestro del repositorio `ABDShared`)  
> **Alcance:** Suite `ABDSynths` (`ABDMCX0X`, `ABDOmegaUnified`, `ABDAudioLab`, `ABDAxionikVS`, `ABDBankManager`, `ABDCZ101`, `ABDEep`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDMS2000`, `ABDNeuModMakr`, `ABDNeural`)  
> **Estado (`2026-11-30`):** Unificación `UnitKit` **completa** — Bloques 0, 1, 2 y 3 (`T0.0`..`T3.6`) cerrados y verificados  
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
