# Guía Técnica y de Integración: `UnitKit v2`, `StandaloneSynthShell`, `UnitEngineShell` y `UnitFxShell` (`ABDShared`)

> **Tipo:** Estándar · **Alcance:** Todos los motores de síntesis embebidos (`Components/SynthEngines/`), faceplates de efectos (`Components/FxFaceplates/`) y sintetizadores standalone de la suite `ABDSynths` · **Estado:** ✅ Vigente (`2026-12-21`)
>
> **Estándar dual-host relacionado:** [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](../architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) · **Playbook histórico archivado:** [`../../_Deprecados/Docs/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](../../_Deprecados/Docs/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md).

---

## 1. Filosofía y Principios de Arquitectura (DRY)

1. **Una sola fuente de verdad visual:** Cambiar el skin por defecto (`'ms2000'`), la escala de tamaños de knobs (`xs`/`sm`/`md`/`lg`), el radio de las tarjetas o la tipografía de etiquetas en `UnitKit` actualiza automáticamente **todos** los sintetizadores y efectos sin editar fichero por fichero.
2. **Cero literales de color (`0 #hex`, `0 rgb/rgba`):** `Assets/styles/components/unit-kit.css` consume exclusivamente variables semánticas (`--color-*`, `--space-*`, `--radius-*`, `--text-*`), garantizando compatibilidad nativa tanto en temas oscuros (`ms2000`, `deepmind`, `audiolab`) como en temas claros (`ms2000-light`, `cz101-light`).
3. **Separación estricta de superficies temáticas vs LCD:** Dentro de `.abd-kit-lcd` jamás se usa `--color-text-main` (que en temas claros pasa a tinta oscura); siempre se emparejan `--color-lcd-bg`, `--color-lcd-text` y `--color-lcd-border`.
4. **Capas de cascada explícitas (`@layer`):** Permite que en el futuro un motor concreto especialice tokens o subcomponentes en `@layer abd.kit.overrides` o vía `registerUnitOverride()` sin usar `!important` ni duplicar hojas CSS.
5. **Preparado para unidades modulares / terceros (Plugin-Ready):** Soporta manifiestos 100% declarativos (`createManifestEnginePanel`, `createKitFxFaceplate`), bloqueo de valores no finitos (`safeSetBridgeParam` impide `NaN`/`Infinity` hacia C++/WASM) y fronteras de captura de errores UI (`runUnitBoundary`).
6. **Límites de tamaño, unicidad, selección y disciplina embebida:**
   - Todo fichero `.js`, `.ts`, `.d.ts`, `.css` y JSON de contrato nuevo es estrictamente **`< 200` líneas** (`main.ts`/`main.js` **`< 150` líneas**). El tope histórico `< 300` líneas de controles base antiguos es excepción legada, no un techo para código nuevo.
   - Todo basename `.js` bajo `Components/` debe ser **único en toda la carpeta** (vigilado por `Components/q2-guard-test.test.js`).
   - **Cero hojas `<motor>-panel.css` redundantes** para tarjetas o rejillas estándar: CSS auxiliar solo si existe un lienzo vectorial genuinamente único.
   - **Prohibiciones en paneles embebidos (`UnitEngineShell`):** prohibido usar `<input type="range">` crudo como superficie principal, prohibido incrustar teclados virtuales (`midi-keyb`) o captura de audio dentro del panel embebido.
   - **Selección de texto:** aplicar `user-select: none; -webkit-user-select: none;` en toda la superficie del instrumento (chasis, controles, cables) y restaurar `user-select: text` solo en `<input>`, `<textarea>` y `[contenteditable="true"]`.

### 1.1 Los 4 Arquetipos de Carcasa en la Suite

| Arquetipo | Ejemplos | Carcasa / Layout Obligatorio | Política de Skin y Overrides |
|---|---|---|---|
| **1. Motor Embebido** | Motores de `ABDMCX0X` | `UnitEngineShell` / `createManifestEnginePanel` | **`0` overrides activos** (`skin: 'ms2000'`, 4 tallas `xs..lg`, `.abd-kit-val`, `0` CSS duplicado). |
| **2. Sinte Standalone** | `ABDMikroVius`, `ABDEep`, `ABDMS2000`, `ABDJUNiO601`, `ABDCZ101` | `StandaloneSynthShell`: layout **`100vh` responsive** por defecto (`SynthNavBar` + LCD + centro scrollable + `@abdsynths/midi-keyb` abajo + `Drawer`); `mountFitStage` solo en réplicas 1:1 rígidas. Si reutiliza `*EnginePanel`, pasa `showHeaderBar: false`. | `registerUnitOverride(...)` + `@abdsynths/shared/themes/<modelo>.css` conservando estética hardware. |
| **3. Efecto de Rack** | `MultiBusFxRack` / `FxFaceplateModal` | `UnitFxShell` / `createKitFxFaceplate` | `skin: 'ms2000'`, knobs `lg` (`48 px`), `Segmented` de modo. |
| **4. Estación / Utilidad** | `ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager` | Tokens globales + `WebFrame v2` + `Scope` + controles `UnitKit` | Sin `UnitEngineShell`; tablas/flujos propios sobre tokens y modales `WebFrame v2`. |

---

## 2. Estructura Completa de Ficheros en `ABDShared/Components/UnitKit/` (26 archivos)

| Fichero | Responsabilidad |
|---|---|
| `Assets/styles/components/unit-kit.css` | Hoja CSS unificada con `@layer` (`tokens`, `shell`, `cards`, `controls`, `overrides`), `@container` queries, pestañas WAI-ARIA de fila única, celdas con truncado seguro y LCD/pills. |
| `unitStandaloneShell.js` | **`StandaloneSynthShell`**: layout `100vh` responsive por defecto (`SynthNavBar` + Top LCD + centro scrollable `UnitKit` + pie fijo `@abdsynths/midi-keyb` + `mountKeyboardMasterStrip`). |
| `unitBlockDrawer.js` / `unitBlockDrawer.test.js` | **`createBlockDrawer`**: cajón lateral derecho para renderizar bloques `UnitKit v2` (`basic` + `expanded`) sincronizados bidireccionalmente con la tarjeta principal. |
| `unitKeyboardMasterStrip.js` | **`mountKeyboardMasterStrip`**: tira master inferior con controles de octava, Pitch/Mod, Panic y medidor estéreo (`CompactStereoVu` / `StereoVuMeter`). |
| `unitEngineShell.js` / `unitEngineShellLcd.js` / `unitEngineShellTabs.js` | `UnitEngineShell` + `createManifestEnginePanel`: cabecera `EngineHeaderBar`, pestañas WAI-ARIA + slot auxiliar, tira LCD y sincronización con el bridge. |
| `unitFxShell.js` | `UnitFxShell` + `createKitFxFaceplate`: carcasa unificada para efectos del rack usando las mismas tarjetas y celdas que los sintetizadores. |
| `unitKitRegistry.js` | Configuración canónica (`getUnitKitDefaults`, `configureUnitKitDefaults`) y overrides por `unitId` (`registerUnitOverride`, `resolveUnitContext`). |
| `unitKitParamMath.js` | Normalización lineal/logarítmica (`kitSpecToNorm`, `kitNormToRaw`), redondeo simétrico, `formatKitValue` y `safeSetBridgeParam`. |
| `unitBindingScope.js` | `UnitBindingScope` (`sync()`, modulación en vivo, `destroy()`) + frontera de error `runUnitBoundary`. |
| `unitKitCards.js` | Constructores DOM: `createKitCard`, `createKitSubCard`, `createKitSubTabs`, `createKitStatusPill`, `createKitLcdStrip`. |
| `unitKitControls.js` / `unitKitDiscreteControls.js` | Montadores declarativos `mountKitKnob`, `mountKitToggle`, `mountKitSelect`, `mountKitSegmented`, `mountKitSlider`, `mountKitFader`, `mountKitSpecCell` y `mountKitManifestSections`. |
| `unitKitHardwareControls.js` / `unitKitRockerSwitch.js` | Controles de estética hardware (`LedLadder`, conmutador rocker `unitKitRockerSwitch`). |
| `unitKitExtendedControls.js` / `unitKitControlSeq.js` / `unitKitBitmask.js` | Controles extendidos (`TrajectoryStick2D`, `MultiStageShaperPad`, `SpectrumPlotter`, secuenciador de control y `Bitmask`). |
| `unitKitBlocks.js` / `unitKitBlockLayout.js` | Bloques declarativos `UnitKit v2` (`mountKitBlock`, `resolveBlocksForLayout`, `mountKitBlockGroup`, `mountKitBlockSubTabs`). |
| `unitKitMetrology.js` | Indicadores de metrología (`mountKitVoiceLeds`, `mountKitTrafficCounters`) y enlace LCD seguro (`bindDisplayBusToLcd`). |
| `unitKitTooltip.js` / `signalProbeTooltip.js` | Tooltips accesibles de controles y sonda de señal en tiempo real (`SignalProbeTooltip`). |
| `index.js` / `index.d.ts` | Barrel público exportado en `@abdsynths/shared/components` y `@abdsynths/shared/components/unit-kit`. |

---

## 3. Catálogo Canónico de Variantes y Controles

### 3.1 Skin y Tamaños Estándar de Knobs
Todos los motores y efectos comparten por defecto `skin: 'ms2000'` y lectura numérica inferior activa (`showKnobValue: true`), con **4 tallas semánticas únicas**:

| Variante | Píxeles por defecto | Uso recomendado |
|---|---|---|
| `'xs'` | `28 px` | Matrices densas, envolventes multipaso (5–8 etapas) o mezcladores compactos por parcial. |
| `'sm'` | `34 px` | Secciones secundarias densas (LFOs auxiliares, envíos por voz). |
| `'md'` | `38 px` | **Tamaño estándar por defecto** en tarjetas de sintetizadores. |
| `'lg'` | `48 px` | Mandos protagonistas (Cutoff principal, Master Volume) y estándar por defecto en `UnitFxShell`. |

### 3.2 Primitivas de Control (`mountKitSpecCell`)
`mountKitSpecCell(host, scope, bridge, spec, options)` elige automáticamente el control canónico según el `spec` (o `spec.kind`):
- **`'knob'`** (`mountKitKnob`): Soporta `min`, `max`, `step`, `intStep`, `log`, `bipolar`, `signed`, `unit`, `size: 'xs'|'sm'|'md'|'lg'`, `wireToEngine`/`engineToWire`, gestos de automatización (`beginGesture`/`endGesture`) y atributo `data-param-id` para MIDI Learn.
- **`'toggle'` / `'switch'`** (`mountKitToggle`): Botón conmutador accesible (`Toggle`) para parámetros binarios (`0`/`1`), sustituyendo checkboxes crudos o botones ad-hoc.
- **`'select'`** (`mountKitSelect`): Desplegable `Select` para listas discretas de `> 4` opciones (formas PCM, curvas, rutas de matriz, modelos de filtro).
- **`'segmented'`** (`mountKitSegmented`): Tira `Segmented` (`standard`, `led` o con glifos SVG) para `2–4` opciones mutuamente excluyentes (forma de onda, modo TVF, modo de efecto).
- **`'slider'`** (`mountKitSlider`): Deslizador lineal `Slider` con lectura `.abd-kit-val` tabular.

### 3.3 Contenedores y Navegación (`unitKitCards.js`)
- **`createKitCard(host, { id, title, hasHeaderActions })`**: Tarjeta estándar `.abd-kit-card` con cabecera `.abd-kit-card-head` y rejilla flexible `.abd-kit-controls`.
- **`createKitSubCard(host, { id, title })`**: Sub-bloque anidado `.abd-kit-subcard` (por ejemplo, envolvente dentro de una tarjeta de parcial).
- **`createKitSubTabs(host, { tabs, activeId, onChange })`**: Sub-pestañas accesibles con navegación por teclado (`ArrowLeft`/`ArrowRight`/`Home`/`End`), p. ej. `Partials 1-2` / `Partials 3-4` o páginas de sampler.
- **`createKitStatusPill(host, { label, value, hasLed, lit })`**: Píldora compacta con LED reactivo para telemetría (voces activas, polifonía, banco cargado).
- **`createKitLcdStrip(host, { lines })`**: Tira informativa estilo LCD segura en modo claro y oscuro.

### 3.4 Taxonomía Semántica y Bloques `UnitKit v2` (`unitKitBlocks.js`, `unitKitBlockLayout.js`)

En `UnitKit v2`, los specs de un sintetizador declaran **intención semántica (`role`)** en lugar de acoplarse a un widget visual concreto. De ese modo, el mismo bloque SSOT se renderiza con knobs `'ms2000'` y expansión inline en `ABDMCX0X`, o con faders verticales `vector` y cajón lateral en `ABDEep`:

| Rol (`spec.role`) | Significado semántico | Control por defecto (`ABDMCX0X`) | Override típico (`ABDEep`) |
|---|---|---|---|
| `'continuous'` | Parámetro continuo (`min`, `max`, `log`, `unit`, `bipolar`) | `'knob'` | `'fader'` (`mountKitFader` vertical) |
| `'boolean'` / `'toggle'` | Estado binario ON/OFF | `'toggle'` | `'hw-switch'` (`Switch`) |
| `'choice'` | Selector corto mutuamente excluyente (`<= 4` opciones) | `'segmented'` | `'segmented'` |
| `'select'` / `'discrete'` | Lista discreta (`> 4` opciones o catálogo) | `'select'` | `'select'` |
| `'meter'` | Lectura o LED de actividad/metrología | `'status-pill'` | `'status-pill'` |
| `'display'` | Superficie de texto/estado (`universalLcd`) | `'lcd'` | `'oled'` |
| `'action'` | Disparador puntual sin estado persistente | `'button'` | `'button'` |

1. **Bloques con sub-instancias (`instances`):** Un bloque lógico (p. ej. `osc` con `osc1`/`osc2`, `lfo` con `lfo1`/`lfo2`, o `env` con `env1`/`env2`/`env3`) declara sus instancias, controles comunes (`sharedBasic`, `sharedExpanded`) y reglas dinámicas (`when`, `whenMode`).
2. **Modos de disposición (`instanceLayout`):** `'switcher'` monta un selector interno compacto dentro de la tarjeta (por defecto en `AbyssMind` / `ABDEep`); `'split'` expande cada instancia en tarjeta separada (`resolveBlocksForLayout`). Para futuros sintes multipágina, `mountKitBlockSubTabs` agrupa bloques bajo sub-pestañas WAI-ARIA.
3. **Expansión inline vs cajón lateral (`expandMode`):** El botón de detalle del bloque usa el icono SVG de dos estados `Sliders / Ajuste fino` (`data-icon-state="closed"|"open"`). Con `expandMode: 'inline'`, despliega `.abd-kit-block-expanded` dentro de la tarjeta; con `expandMode: 'drawer'`, invoca `onBlockExpand` / `onOpenDrawer(blockSpec, api, instance)` para abrir el cajón deslizante lateral derecho del host (`createDrawer`), que en versión standalone **debe renderizar tanto los controles normales (`basic` + `sharedBasic`) como los expandidos (`expanded` + `sharedExpanded`)** sincronizados bidireccionalmente con la tarjeta principal y el DSP.
4. **Proyección por host (`registerUnitOverride`):** Cada producto declara su proyección mediante `controlMap`, `expandedControlMap`, `skin`, `expandMode`, `instanceLayout`, `knobSizes` y `faderSizes`.

```js
// Host standalone icónico (ABDEep/WebUI/js/abdeep_unitkit.js)
registerUnitOverride('abdeep_standalone', {
  skin: 'vector',
  expandMode: 'drawer',
  instanceLayout: 'switcher',
  controlMap: {
    continuous: 'fader',
    boolean: 'hw-switch',
    choice: 'segmented',
    select: 'select',
  },
  faderSizes: { sm: 88, md: 120, lg: 156 },
});
```

### 3.5 Metrología compartida (`unitKitMetrology.js`)

- **`mountKitVoiceLeds(host, { count, ledClass, label })`**: Monta una tira de LEDs de actividad polifónica (p. ej. `12` voces en `AbyssMind`) con `.setStates(boolArray)` y `.clear()`.
- **`mountKitTrafficCounters(host, { showNrpn })`**: Contadores tabulares `TX B`, `RX B` y `NRPN` con `.update({ txBytes, rxBytes, nrpnCount })` y `.reset()`.
- **`bindDisplayBusToLcd(bus, targetEl, { variant: 'compact' | 'oled' })`**: Conector sin `innerHTML` (XSS-safe) entre `DisplayStateBus` y un elemento DOM existente.

---

## 4. Guía de Integración Paso a Paso

### 4.1 Opción A — Sintetizador 100% Declarativo (Recomendado / Ideal para Terceros)
Cuando un sintetizador se compone de pestañas, tarjetas y controles estándar, **no requiere ni una línea de DOM manual ni fichero CSS propio**:

```js
import { createManifestEnginePanel } from '@abdsynths/shared/components/unit-kit';

export const createMySynthPanel = createManifestEnginePanel({
  engineTypeId: 'my_synth',
  tabs: [
    {
      id: 'voice',
      label: 'Voice & Filter',
      labelEs: 'Voz y Filtro',
      sections: [
        {
          id: 'filter',
          title: 'ZDF Filter',
          titleEs: 'Filtro ZDF',
          params: [
            { key: 'cutoff', label: 'Cutoff', labelEs: 'Corte', min: 20, max: 20000, log: true, unit: 'Hz', size: 'lg', defaultValue: 2400 },
            { key: 'reso', label: 'Resonance', labelEs: 'Resonancia', min: 0, max: 100, intStep: true, unit: '%', defaultValue: 20 },
            { key: 'mode', label: 'Mode', labelEs: 'Modo', kind: 'segmented', choices: ['LPF', 'BPF', 'HPF'], defaultValue: 0 },
          ],
        },
      ],
    },
  ],
});
```

### 4.2 Opción B — Sintetizador con Sub-vistas Especializadas (`UnitEngineShell`)
Para motores con matrices de modulación, selectores de ondas ROM o tiras LCD reactivas:

```js
import {
  UnitEngineShell, createKitCard, createKitLcdStrip, mountKitSpecCell,
} from '@abdsynths/shared/components/unit-kit';

export class CustomSynthEnginePanel {
  constructor(container, bridge, options = {}) {
    this.lcd = null;
    this.shell = new UnitEngineShell(container, bridge, {
      ...options,
      engineTypeId: 'custom_synth',
      tabs: [
        { id: 'tone', label: 'Tone', labelEs: 'Tono' },
        { id: 'matrix', label: 'Matrix', labelEs: 'Matriz' },
      ],
      onBuild: (sh) => {
        this.lcd = createKitLcdStrip(sh.stripEl, { lines: ['READY', '32 VOICES'] });
        const card = createKitCard(sh.getPane('tone'), { id: 'osc', title: 'Oscillator' });
        for (const spec of MY_OSC_SPECS) {
          mountKitSpecCell(card.bodyEl, sh.scope, bridge, spec, { locale: sh.locale, context: sh.context });
        }
      },
      onSync: (state) => {
        this.lcd?.setLine(0, `CUTOFF: ${Math.round(state.cutoff ?? 1000)} HZ`);
      },
    });
    this.el = this.shell.el;
    this.shell.syncFromBridge();
  }

  syncFromBridge() { this.shell.syncFromBridge(); }
  setLocale(loc) { this.shell.setLocale(loc); }
  destroy() { this.shell.destroy(); }
}
```

### 4.3 Integración de Faceplates de Efectos (`UnitFxShell`)
```js
import { createKitFxFaceplate } from '@abdsynths/shared/components/unit-kit';

export const createChorusFxFaceplate = createKitFxFaceplate({
  algoId: 'bbd_chorus',
  title: 'BBD Stereo Chorus',
  subtitle: 'Bucket Brigade',
  modeKey: 'mode',
  modes: [['MODE I', 0], ['MODE II', 1], ['I + II', 2]],
  params: [
    { key: 'rate', label: 'Rate', labelEs: 'Velocidad', min: 0.1, max: 10, unit: 'Hz', defaultValue: 0.8 },
    { key: 'depth', label: 'Depth', labelEs: 'Profundidad', min: 0, max: 100, intStep: true, unit: '%', defaultValue: 65 },
    { key: 'mix', label: 'Mix', labelEs: 'Mezcla', min: 0, max: 100, intStep: true, unit: '%', defaultValue: 50 },
  ],
});
```

---

## 5. Política de Identidad Visual y Sistema de Overrides por Arquetipo

> **Política oficial de la suite (`2026-11-28`, alineada con `WebFrame v2` el `2026-12-01`):**
> - **En hosts multimotor (`ABDMCX0X`):** **`0` overrides activos** (`skin: 'ms2000'` uniforme en los 16+ motores de síntesis y los 28+ faceplates de efectos) para mantener cohesión absoluta de estudio. Cuando un panel de `Components/SynthEngines/` se reutiliza dentro de un standalone bajo `SynthNavBar` (p. ej. `ABDMCS48SE`), se pasa `showHeaderBar: false` a `UnitEngineShell`.
> - **En plugins Standalone de hardware icónico (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`):** Se conserva (o recrea/mejora) su estética icónica de hardware (maderas, faders verticales `mountKitFader`, `EffectLEDButton`, `SevenSegmentDisplay`, paletas dedicadas) activando `registerUnitOverride(unitId, ...)` + `@abdsynths/shared/themes/<modelo>.css` sobre `StandaloneSynthShell` y el **mismo motor DRY de `UnitKit`**.
> - **En estaciones científicas y utilidades (`ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager`):** Consumen la Capa 1 de tokens + `WebFrame v2` (`createModalDialog`, `SynthNavBar`, `Drawer`) + controles puntuales de `UnitKit`, sin forzar `UnitEngineShell`.
> - **Reparto `UnitKit` vs. `WebFrame v2`:** las shells de `UnitKit` gobiernan el interior de síntesis/efectos; toda ventana o modal exterior de la suite se envuelve con `WebFrame v2` según [`WEB_FRONTEND_FRAMEWORK.md`](WEB_FRONTEND_FRAMEWORK.md) §1 y §3.1 (sin CSS de `<dialog>` por componente).

Existen 3 niveles limpios de personalización sin duplicar controles ni usar `!important`:

1. **Cambio Global Instantáneo (toda la suite a la vez):**
   ```js
   configureUnitKitDefaults({ skin: 'ms2000', knobSizes: { xs: 28, sm: 34, md: 38, lg: 48 } });
   ```
2. **Override de Tokens CSS por Motor (sin `!important`):**
   ```css
   @layer abd.kit.overrides {
     .abd-kit-surface[data-engine="tb303_synth"] {
       --abd-kit-accent: var(--color-accent-hover);
       --abd-kit-knob-lg: 52px;
     }
   }
   ```
3. **Override de Skin o Clase de Componente por Unidad (`registerUnitOverride`):**
   ```js
   registerUnitOverride('minmg_synth', {
     skin: 'moog-vintage',
     knobSizes: { md: 42, lg: 54 },
     components: { toggle: RockerSwitchControl }, // Mismo contrato { setValue, getValue, destroy }
   });
   ```

---

## 6. Arquitectura Compositiva para Unidades Nuestras y de Terceros ("ABD Unit Framework")

Los motores de síntesis y efectos (propios o aportados por terceros vía GitHub/PR revisado) **no son monolitos aislados programados desde cero**, sino **composiciones ligeras sobre dos kits canónicos simétricos que viven en `ABDShared`**:

1. **Doble Kit Compositivo DRY (`DSP Kit` + `UI UnitKit`):**
   - **Kit DSP Base (`ABDShared/Code/{SynthCore, DspCore, LutDSP, DspEffects}`):** Osciladores (`OscillatorFamily`, `OscPolyBlep`, `OscVcoMinMg`, `DspProphetOscillator`, `DspCz1`), filtros ZDF/analógicos (`DspFilterFamily`, `MoogLadderVCF`, `JunoVCF_ZDF`, `KorgMS20VCF`, `DspTb303DiodeLadder`, `AnalogLutFilterModule`), envolventes y VCAs (`ADSREnvelope`, `EnvelopeAnalog`, `Envelope5Stage`), LFOs (`LFO`, `LfoAnalog`), `ModMatrix`, `DriftEngine`, `VoiceAllocator` y primitivas FX (`JunoBBD`, `DspFdnReverb`, `MultiHeadEcho`, `MasterSafetyLimiter`).
   - **Kit UI Base (`ABDShared/Components/UnitKit`):** `UnitEngineShell`, `UnitFxShell`, knobs `'ms2000'` (`xs`/`sm`/`md`/`lg`), `Toggle`, `Select`, `Segmented`, tarjetas y LCDs temáticos.
   - **Flujo de mejoras aguas arriba (*Upstream DRY*):** La base es siempre de `ABDShared`. Un tercero ensambla su motor combinando nuestros bloques y solo escribe la topología de voz/ruteo específica (~150–300 líneas) + su `manifest.js`. Si propone una mejora a un filtro, VCA o control existente, pasa revisión técnica contra los tests de `SynthCore`/`DspCore`/`UnitKit` y, al aprobarse, mejora automáticamente todos los motores de la suite sin duplicar código ni inflar el binario `.wasm`/VST3.
2. **Desacoplo del Host sin Pérdida de Rendimiento:**
   - El Core (`McxEngineRegistry` / `McxRackChassis`) consume solo `ISoundEngine*` / `IFxProcessor*` mediante factorías e **instanciación bajo demanda por pista (*Lazy Per-Part Allocation*)**, evitando pre-reservar `64 × N` motores en RAM al arrancar.
   - En WebUI, `enginePanelRegistry` y `fxFaceplateRegistry` cargan cada manifiesto con `() => import(...)` diferido (*code-splitting*).
3. **Defensa en Profundidad contra Cuelgues e Incompatibilidades (3 Barreras):**
   - **Barrera 1 — Seguridad por Construcción + Certificación CI (*ABD Unit Validator*):** Al reutilizar osciladores, filtros, envolventes y `VoiceAllocator` ya verificados de `ABDShared`, se elimina el 90% del riesgo de filtros inestables o fugas. El CI compila la unidad con cabeceras acotadas (solo `ABDShared` público, sin acceso a disco/red/hilos ni internos del host), ejecuta **ASan + UBSan**, *fuzzing* de parámetros/MIDI, verifica **0 llamadas a `malloc`/`new` en `renderBlock()`** y exige cumplir el presupuesto máximo de CPU por voz.
   - **Barrera 2 — Fusible en Tiempo Real en el Hilo de Audio (*RT Circuit Breaker*):** El Core fuerza `FTZ/DAZ` (antidenormales), cronometra `renderBlock()` y escanea la salida con SIMD; si detecta `NaN`, `Infinity`, amplitud explosiva (`|x| > 16.0f`) o exceso reiterado de presupuesto de tiempo, silencia y hace *auto-bypass* **solo de ese slot** (`faulted = true`) sin colgar el AudioWorklet ni el DAW.
   - **Barrera 3 — Aislamiento UI en `UnitKit` (ya activo hoy):** Manifiestos declarativos sin JS/CSS arbitrario, `safeSetBridgeParam` (bloquea `NaN`/`Infinity` hacia C++) y `runUnitBoundary` (aísla cualquier excepción JS dentro de la pestaña del motor).

