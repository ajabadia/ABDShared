# PLAYBOOK MAESTRO DE EJECUCIÓN: Temas, Rescate de Activos, `UnitKit` y Migración de la Suite

> **🗄️ Histórico — superado por `Docs/ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md`** (2026-12-21).
> Playbook `T0.1..T3.6` 100 % cerrado (`2026-12-01`); las reglas viven en `ADR-008` y `UNIT_UI_KIT_AND_SHELL_GUIDE.md`. Se conserva sin mantenimiento en `_Deprecados/Docs/`. Cualquier corrección se aplica al documento vigente, nunca aquí.

> **Tipo:** Seguimiento (playbook operativo paso a paso, no normativo)  
> **Alcance:** Ordenación de temas/skins en `ABDShared`, rescate selectivo de `_Deprecados/ABDSharedAssets` y migración secuencial de motores (`ABDMCX0X`), faceplates FX y plugins standalone hacia `UnitKit`  
> **Estado (cierre: `2026-12-01`):** Completado — núcleo `UnitKit` (`Components/UnitKit/` + `unit-kit.css` + `WebFrame v2`) y tareas `T0.1`..`T3.6` / `T6.0`..`T6.5` ejecutados y cerrados (ver [status/README.md](README.md)).  
> **Norma canónica:** [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](../ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md), [`STYLES_GUIDE.md`](../ui-ux/STYLES_GUIDE.md) y [`SYNTH_ENGINE_INTEGRATION_GUIDE.md`](../integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md)

---

## 0. REGLAS INQUEBRANTABLES (Leer antes de ejecutar cualquier tarea)

Todo cambio realizado bajo este plan **DEBE** cumplir estas 6 reglas sin excepción:

1. **Límite estricto `< 200` líneas por archivo de código:** Ningún fichero `.js`, `.ts`, `.tsx` o `.css` creado o editado puede tener `>= 200` líneas. Si se acerca a 185 líneas, divídelo en submódulos con nombres únicos.
2. **Cero colores literales en componentes (`0 #hex`, `0 rgb/rgba`):** Los códigos `#hex` y `rgb()`/`rgba()` **solo** están permitidos en `ABDShared/Assets/styles/tokens/*.css` y `ABDShared/Assets/styles/themes/*.css`. En `unit-kit.css`, controles, paneles y faceplates usa únicamente variables CSS (`var(--color-*)`, `var(--abd-kit-*)`).
3. **Basenames `.js` únicos en `ABDShared/Components/`:** El test guardia `Components/q2-guard-test.test.js` falla si dos archivos `.js` en cualquier subdirectorio de `Components/` se llaman igual (salvo `index.js` y `*.test.js`). Verifica siempre antes de crear un fichero nuevo.
4. **Contraste seguro en modo claro (`ms2000-light`, `cz101-light`, etc.):** Nunca uses `--color-text-main` sobre `--color-lcd-bg`. Todo bloque tipo pantalla/LCD debe usar `.abd-kit-lcd` (`--color-lcd-bg` + `--color-lcd-text` + `--color-lcd-border`).
5. **Política de Identidad Visual aprobada:**
   - **En `ABDMCX0X` (Groovebox multipista):** `0` overrides activos (`skin: 'ms2000'` uniforme en los 16+ motores y 28 efectos; 4 tallas de knob `xs: 28`, `sm: 34`, `md: 38`, `lg: 48` con valor visible).
   - **En Plugins Standalone de hardware icónico (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`):** Conservar (o recrear/mejorar) su estética icónica de hardware usando `registerUnitOverride(unitId, { skin, knobSizes, components })` + su tema propio sobre el **mismo motor DRY de `UnitKit`**.
6. **Una sola tarea atómica por ejecución:** Ejecuta **únicamente** el ID de tarea que pida el usuario (ej. `T0.1` o `T1.1`), corre su comando de verificación exacto, marca `[x]` la casilla en este archivo **y en `ABDShared/ROADMAP.md` / `ABDMCX0X/ROADMAP.md`**, y detente para revisión.
7. **Mover, no duplicar al rescatar de `_Deprecados`:** Todo archivo rescatado desde `_Deprecados/` o `ABDSharedAssets/` hacia `ABDShared/` debe eliminarse de su ubicación origen una vez verificado en destino para no mantener copias duplicadas ni volver a auditarlo.

### Comando Rápido de Guardia (ejecutar tras cada edición en `ABDShared`)
```powershell
Set-Location "D:\desarrollos\ABDSynths\ABDShared"
npx vitest run Components/q2-guard-test.test.js tests/importsCase.test.js tests/unitKitAndShell.test.js
```

---

## 1. Diagnóstico de Temas, Skins y `_Deprecados/ABDSharedAssets`

### 1.1 Desórdenes detectados en `ABDShared` (Temas y Skins) y cómo ordenarlos sin romper nada
No hace falta romper rutas actuales: aplicaremos el patrón **paralelo limpio + alias retrocompatibles**:

1. **Bloque duplicado real:** `[data-theme="audiolab-light"]` está definido dos veces: en `Assets/styles/tokens/themes-light.css` (líneas 107–164) **y** en `Assets/styles/themes/audiolab-light.css` (53 líneas). Se deja **únicamente** en `Assets/styles/themes/audiolab-light.css`.
2. **Nomenclatura asimétrica Dark/Light en `Assets/styles/themes/`:**
   - La mayoría usa `<id>` = oscuro y `<id>-light` = claro (`ms2000`, `cz101`, `advanced`, `audiolab`, `mc303`, `dr5`), pero **`neuron` y `virus-snow` están invertidos** (`[data-theme="neuron"]` apunta a claro y `[data-theme="virus-snow"]` apunta a claro).
   - **Solución sin roturas:** Estandarizar en todos los archivos los selectores explícitos `[data-theme="<familia>-dark"]` y `[data-theme="<familia>-light"]` **manteniendo** los selectores antiguos (`[data-theme="ms2000"]`, `[data-theme="neuron"]`, `body.skin-*`) como alias en la misma regla CSS.
3. **Temas incompletos y sin pareja clara:**
   - `juno.css` (25L), `deepmind.css` (25L) y `microkorg.css` (25L) no definen `--color-bg-base-rgb`, `--color-text-main-rgb`, `--abd-bg-tint`, `--navbar-bg` ni `--color-stick-pad-*` (provocando que `--bg-tint-overlay` mezcle colores de `:root`), y carecen de versión `-light` (`juno-light.css`, `deepmind-light.css`, `microkorg-light.css`).
4. **Archivo monolítico de Skins (`Components/Controls/skins/index.js` = 565 líneas):**
   - Supera casi por 3x el límite de 200 líneas, usa `var(--white)` (inexistente en `tokens.css`, línea 419) y rutas relativas frágiles (`../../assets/junio/slider_slot.png` y `./assets/ST_Fader_58x107_128.png`) que fallan según desde dónde se empaquete la app.
   - **Solución:** Dividir en 4 módulos `< 200` líneas (`controlSkinRegistry.js`, `controlSkinVector.js`, `controlSkinMs2000.js`, `controlSkinJunio.js`) reexportados por `Controls/skins/index.js`, resolviendo los PNGs con `new URL('../../../Assets/assets/...', import.meta.url).href` y corrigiendo `var(--white)` por `var(--color-led-core)`.
5. **Carpeta fantasma `D:\desarrollos\ABDSynths\ABDSharedAssets`:**
   - Además de `_Deprecados\ABDSharedAssets`, quedó una carpeta residual `D:\desarrollos\ABDSynths\ABDSharedAssets` listada aún en `pnpm-workspace.yaml` (línea 19) que contiene **20 suites de tests unitarios y de accesibilidad valiosos** que nunca se copiaron a `ABDShared/tests/`. Tras rescatar esos tests, se retira de `pnpm-workspace.yaml` y se mueve a `_Deprecados`.

### 1.2 Triaje de `_Deprecados/ABDSharedAssets` y `ABDSharedAssets` (Qué Rescatar vs Qué Descartar)

| Elemento encontrado | Ubicación origen | Veredicto | Destino en `ABDShared` |
|---|---|---|---|
| **Especificación maestra de los 27 controles (`COMPONENTS.md`, 1.078L)** | `_Deprecados/ABDSharedAssets/COMPONENTS.md` | **RESCATAR** (documenta contratos exactos de `Knob`, `Slider`, `XYPad`, `EnvelopePad`, `LcdMachine`, `ModMatrix`, a11y). | `ABDShared/Docs/ui-ux/CONTROLS_CATALOG_REFERENCE.md` |
| **Galería interactiva en vivo (`demo.html` + `demo-controls.js`)** | `_Deprecados/ABDSharedAssets/demo/*` | **RESCATAR Y AMPLIAR** (`STYLES_GUIDE.md` aún apunta a `demo/demo.html`, hoy roto en `ABDShared`). | `ABDShared/demo/` (actualizando imports a `../Components/index.js` y añadiendo pestaña `UnitKit` + selector de todos los temas). |
| **20 Tests unitarios y de accesibilidad de controles base** | `D:/desarrollos/ABDSynths/ABDSharedAssets/tests/*` | **RESCATAR** (`accessibility`, `ariaInvariants`, `knobBipolar`, `knobModulation`, `envelopePad`, `drawer`, `effectLEDButton`, `lcdMachine/Panel/Screen`, `modMatrix`, `numberbox`, `segmented`, `themeSwitcher`, `tokens`, `wheel`, `xypad`, `fxTheme`). | `ABDShared/tests/` (ajustando rutas de import a `../Components/...` y dividiendo los `> 200` líneas si se editan). |
| **Arnés smoke de accesibilidad (`smoke/a11y-*`)** | `D:/desarrollos/ABDSynths/ABDSharedAssets/smoke/*` | **RESCATAR** | `ABDShared/tests/smoke-a11y/` |
| **ADR de contrato de modulación y doc Wire/Domain** | `_Deprecados/ABDSharedAssets/docs/adr/ADR-0001-*` y `_Deprecados/Docs/WIRE_DOMAIN_TRANSLATION.md` | **RESCATAR** | ADR ya rescatado en `ABDShared/Docs/decisions/ADR-009-2026-contrato-modulacion-abdeep.md`; el doc Wire/Domain **no está disponible en este repositorio** (vive fuera del árbol de `ABDShared`, en el `_Deprecados` del directorio padre) y su contenido vivo es `ABDShared/Docs/specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md` (CDD v2.0) |
| **27 Controles JS + Sprites `junio/` y `ms2000/` + Contratos JSON** | `_Deprecados/ABDSharedAssets/{components,assets,contracts}` | **YA ESTÁN EN `ABDShared`** (verificado; no copiar encima para no sobrescribir mejoras recientes). | Mantener versión viva en `ABDShared/{Components,Assets,Contracts}`. |
| **Scripts temporales `_*.py`, `_perf_*.mjs`, `.tgz` y copia `abdbank/`** | `_Deprecados/ABDSharedAssets/_*`, `abdbank/*` | **DESCARTAR / DEJAR EN `_Deprecados`** (parches puntuales antiguos y copia vieja de `ABDBankManager`). | No tocar. |

### 1.3 Catálogo de Controles YA presentes en `ABDShared/Components/` con Bajo Uso hoy pero Alta Utilidad para el Plan
*(Un modelo ejecutor NO debe reinventar ninguno de estos componentes; debe importarlos de `@abdsynths/shared/components` e integrarlos en `UnitKit`):*

1. **`Slider` (`orientation: 'vertical' | 'horizontal'`) y `FilmstripFader`** (`Components/Controls/Slider.js`, `FilmstripFader.js`) $\rightarrow$ Base de `mountKitFader` para `ABDJUNiO601`, `ABDEep`, EQs gráficos y mixers.
2. **`NumberBox`** (`Components/Controls/NumberBox.js`) $\rightarrow$ Base de `mountKitNumberBox` (`role="spinbutton"`, drag + botones `+/-`) para BPM, canal MIDI, nota raíz y transposición.
3. **`Switch`** (`Components/Controls/Switch.js` + `widgets/switch.css`) $\rightarrow$ Interruptor de palanca hardware con bisel y LED (`size: 44..56`). Ideal para overrides de sintes analógicos (`MinMg`, `Tb303`, `MS2000`).
4. **`EffectLEDButton`** (`Components/Controls/EffectLEDButton.js`) $\rightarrow$ Botón cuadrado estilo Roland/Juno con LED integrado (`orange`, `yellow`, `beige`, `patch-blue`, `grey`, `red`, `momentary`). Clave para conservar la estética icónica de `ABDJUNiO601` y pedales/racks Roland.
5. **`PeakLED`** (`Components/Controls/PeakLED.js`) $\rightarrow$ LED de saturación/clip con `trigger()` temporal (modo CSS puro sin PNG o modo sprite).
6. **`SevenSegmentDisplay`** (`Components/LcdDisplay/SevenSegmentDisplay.js`) $\rightarrow$ Display LED de 7 segmentos (`A11` en Juno, `microKORG`, samplers Akai/E-mu).
7. **`LcdMachine` + `LcdPanel` + `LcdScreen`** (`Components/LcdDisplay/*`) $\rightarrow$ Máquina de menús de 2 líneas + cruceta de cursores lista para `CZ-101`, `MS2000`, `Emax` y `S950`.
8. **`EnvelopePad` y `MultiStageShaperPad`** (`Components/Envelopes/EnvelopePad.js`, `Components/multiStageShaperPad.js`) $\rightarrow$ Editores interactivos ADSR y multipaso (4, 5, 6 y 8 etapas) con aguja de nivel en tiempo real.
9. **`XYPad` y `TrajectoryStick2D`** (`Components/Controls/XYPad.js`, `Components/trajectoryStick2D.js`) $\rightarrow$ Pads vectoriales 2D para `StructuredRompler`, `ABDNeural` y `ABDAxionikVS`.
10. **`StepButtonStrip` y `StepMatrix`** (`Components/Controls/stepButtonStrip.js`, `stepMatrix.js`) $\rightarrow$ Tira de 16 pasos estilo TR/MS2000 y tracker de `Mcs48`.

---

## 2. Plan de Ejecución Paso a Paso (Checklist Operativo)

### BLOQUE 0 — Ordenación de Temas, Rescate y Ampliación de `UnitKit` en `ABDShared`

#### [x] Tarea `T0.1` — Rescate limpio desde `_Deprecados/ABDSharedAssets` y cierre de `ABDSharedAssets` raíz
- **Leer primero:** `_Deprecados/ABDSharedAssets/COMPONENTS.md`, `_Deprecados/ABDSharedAssets/demo/demo.html`, `_Deprecados/ABDSharedAssets/demo/demo-controls.js`, `D:/desarrollos/ABDSynths/pnpm-workspace.yaml`.
- **Acciones exactas:**
  1. Copiar `_Deprecados/ABDSharedAssets/COMPONENTS.md` a `ABDShared/Docs/ui-ux/CONTROLS_CATALOG_REFERENCE.md` (añadiendo cabecera `Tipo`, `Alcance`, `Estado` conforme a `Docs/README.md`).
  2. Copiar `_Deprecados/ABDSharedAssets/docs/adr/ADR-0001-contrato-modulacion-abdeep.md` a `ABDShared/Docs/decisions/ADR-009-2026-contrato-modulacion-abdeep.md` (e indexarlo en `Docs/README.md` y `Docs/decisions/README.md`, ya que `ADR-008` quedó reservado para `UnitKit`).
  3. Copiar `_Deprecados/ABDSharedAssets/demo/demo.html` y `demo-controls.js` a `ABDShared/demo/`, actualizando en ambos las rutas `../components/` $\rightarrow$ `../Components/` y `../styles/` $\rightarrow$ `../Assets/styles/`, y `../assets/` $\rightarrow$ `../Assets/assets/` (dividiendo `demo-controls.js` en 3 ficheros `< 200` líneas: `demoBasicControls.js`, `demoSynthWidgets.js`, `demoUnitKitShowcase.js`).
  4. Copiar los tests puros de controles desde `D:/desarrollos/ABDSynths/ABDSharedAssets/tests/` (`knobBipolar.test.js` dividido en 2, `knobModulation.test.js`, `effectLEDButton.test.js`, `lcdMachine.test.js`, `lcdPanel.test.js`, `lcdScreen.test.js`, `numberbox.test.js`, `themeSwitcher.test.js`, `transitionNotices.test.js`, `wheel.test.js`) a `ABDShared/tests/`, actualizando sus imports relativos a exact-case `../Components/...`. *(Nota `2026-11-28`: `tokens.test.js` queda diferido a `T0.2` tras detectar tokens claros faltantes en `themes-light.css` — p. ej. `--color-scrim-rgb`, `--color-panel-bg-rgb`, `--color-stick-pad-*`, `--color-text-muted-rgb`, `--shadow-lg` — y la actualización de `:where([data-theme])` en `backgrounds.css`.)*
  5. Eliminar la línea `- ABDSharedAssets` de `D:/desarrollos/ABDSynths/pnpm-workspace.yaml` (verificando antes con `Select-String` que ningún `package.json` apunte por ruta física a `../ABDSharedAssets`).
- **Verificación:**
  ```powershell
  Set-Location "D:\desarrollos\ABDSynths\ABDShared"; npm test
  ```

#### [x] Tarea `T0.2` — Ordenar Temas CSS en `ABDShared/Assets/styles/themes/` + Test de Contrato de Temas
- **Leer primero:** `ABDShared/Assets/styles/tokens/themes-light.css`, `ABDShared/Assets/styles/index.css`, y todos los archivos en `ABDShared/Assets/styles/themes/*.css`.
- **Acciones exactas:**
  1. En `Assets/styles/tokens/themes-light.css`, eliminar el bloque duplicado `[data-theme="audiolab-light"]` (líneas 94–164), dejando allí solo `[data-theme="light"]`, completar los tokens faltantes respecto a `base-core.css` (`--color-scrim-rgb`, `--color-panel-bg-rgb`, `--color-panel-surface-rgb`, `--color-border-subtle*`, `--color-stick-pad-*`, `--color-text-muted-rgb`, `--color-danger-*`, `--color-update-*`, `--shadow-lg`) y rescatar `ABDSharedAssets/tests/tokens.test.js` (adaptado a `Assets/styles/tokens/base-core.css` + `:where([data-theme])`). Mantener `Assets/styles/themes/audiolab-light.css` como única fuente de `audiolab-light`.
  2. Completar en `juno.css`, `deepmind.css` y `microkorg.css` los tokens obligatorios que les faltan (`--color-bg-base-rgb`, `--color-text-main-rgb`, `--abd-bg-tint`, `--navbar-bg`, `--color-success`, `--color-warning`, `--color-danger`, `--color-info`, `--color-stick-pad-*`).
  3. Crear los 3 temas claros faltantes (`< 70` líneas cada uno): `Assets/styles/themes/juno-light.css`, `deepmind-light.css`, `microkorg-light.css`, e importarlos en `Assets/styles/index.css`.
  4. Añadir selectores explícitos simétricos `[data-theme="<familia>-dark"]` y `[data-theme="<familia>-light"]` en todas las parejas de `Assets/styles/themes/*.css` **conservando** los selectores actuales (`[data-theme="ms2000"]`, `[data-theme="neuron"]`, `[data-theme="virus-snow"]`, `body.skin-*`) para compatibilidad 100%.
  5. Crear `ABDShared/Components/Theme/themeCatalog.js` (`< 120` líneas, basename único) exportando el catálogo SSOT de familias temáticas (`family`, `darkId`, `lightId`, `label`) para que `ThemeSwitcher` en cada app consuma una única fuente de verdad.
  6. Crear `ABDShared/tests/themeSystemContract.test.js` (`< 150` líneas) que lea cada archivo en `Assets/styles/themes/*.css` y verifique que todos declaran el conjunto mínimo obligatorio de tokens (`--color-bg-base`, `--color-bg-base-rgb`, `--color-panel-bg`, `--color-panel-surface`, `--color-accent`, `--color-accent-rgb`, `--color-text-main`, `--color-lcd-bg`, `--color-lcd-text`, `--color-lcd-border`).
- **Verificación:**
  ```powershell
  Set-Location "D:\desarrollos\ABDSynths\ABDShared"; npx vitest run tests/themeSystemContract.test.js
  ```

#### [x] Tarea `T0.3` — Modularizar `Controls/skins/index.js` (565L $\rightarrow$ 4 módulos `< 200` líneas) y arreglar bugs de rutas/tokens
- **Leer primero:** `ABDShared/Components/Controls/skins/index.js`, `ABDShared/Assets/styles/components/skins-junio.css`.
- **Acciones exactas:**
  1. Crear en `ABDShared/Components/Controls/skins/` (con basenames únicos en todo `Components/`!):
     - `controlSkinRegistry.js` (`CONTROL_KIND`, `registerSkin`, `getSkin`, `skinNames`, `applySkin`).
     - `controlSkinVector.js` (skin `'vector'`).
     - `controlSkinMs2000.js` (skin `'ms2000'`; en `slider`, hacer opcional `spriteUrl` sin forzar `./assets/ST_Fader...` roto cuando no se pasa sprite, cayendo limpiamente al thumb CSS tokenizado).
     - `controlSkinJunio.js` (skin `'junio'`; cambiar `var(--white)` por `var(--color-led-core, currentColor)` y resolver por defecto los PNGs de `Assets/assets/junio/` con `new URL('../../../Assets/assets/junio/...', import.meta.url).href`).
  2. Reducir `Controls/skins/index.js` a un barrel de `< 30` líneas que registre las 3 skins y reexporte la API pública idéntica.
- **Verificación:**
  ```powershell
  Set-Location "D:\desarrollos\ABDSynths\ABDShared"
  Get-ChildItem Components/Controls/skins/*.js | ForEach-Object { "$($_.Name): $((Get-Content $_.FullName | Measure-Object -Line).Lines)L" }
  npx vitest run Components/q2-guard-test.test.js Components/Controls/Controls.test.js tests/unitKitAndShell.test.js
  ```

#### [x] Tarea `T0.4` — Ampliar `UnitKit` con Faders Verticales, `NumberBox`, `Switch`/`LEDButton`, Acciones de Tarjeta y `showHeaderBar`
- **Leer primero:** `ABDShared/Components/UnitKit/*`, `ABDShared/Assets/styles/components/unit-kit.css`.
- **Acciones exactas (manteniendo TODOS los ficheros `< 200` líneas!):**
  1. Crear `ABDShared/Components/UnitKit/unitKitExtendedControls.js` (`< 180` líneas, basename único):
     - `mountKitFader(host, scope, bridge, spec, options)`: envuelve `Slider` con `orientation: options.orientation || spec.orientation || 'vertical'`, tallas semánticas (`sm: 88`, `md: 120`, `lg: 156`), celda `.abd-kit-cell--fader`, etiqueta superior `.abd-kit-label` y valor inferior `.abd-kit-val`.
     - `mountKitNumberBox(host, scope, bridge, spec, options)`: envuelve `NumberBox` conectado a `scope` y `safeSetBridgeParam`.
     - `mountKitHardwareSwitch(host, scope, bridge, spec, options)`: envuelve `Switch` o `EffectLEDButton` cuando una skin/override standalone lo solicite (o `spec.kind === 'hw-switch' | 'led-button'`).
  2. En `unitKitControls.js`, delegar `kind === 'fader'` / `'numberbox'` / `'hw-switch'` / `'led-button'` hacia `unitKitExtendedControls.js` y reexportarlos en `UnitKit/index.js` y `UnitKit/index.d.ts`.
  3. En `unitKitCards.js`, añadir soporte opcional en `createKitCard(host, { title, actions: [{ id, label, title, onClick }], collapsible: false })` para pintar botones `.btn.btn-xs.btn-outline` (`Edit`, `Random`) y botón de colapso `▾` sin repetir HTML en cada sinte.
  4. En `unitEngineShell.js`, soportar `config.showHeaderBar !== false`: cuando `showHeaderBar: false` (modo standalone bajo `SynthNavBar`, ej. `ABDMCS48SE`), no montar `EngineHeaderBar` para no duplicar cabeceras.
  5. En `unitKitParamMath.js` / `unitKitControls.js`, añadir resolución opcional de `spec.labelKey` mediante `@abdsynths/i18n` con fallback automático a `label` / `labelEs` (100 % retrocompatible, `< 200` líneas por fichero).
  6. Añadir `.abd-kit-cell--fader` en `unit-kit.css` (manteniendo `< 200` líneas y `0 #hex`/`rgb`) y añadir tests de estas piezas en `tests/unitKitExtended.test.js` (`< 160` líneas).
- **Verificación:**
  ```powershell
  Set-Location "D:\desarrollos\ABDSynths\ABDShared"
  npx vitest run tests/unitKitAndShell.test.js tests/unitKitExtended.test.js Components/q2-guard-test.test.js
  ```

#### [x] Tarea `T0.5` — Crear `StandaloneSynthShell` en `ABDShared/Components/UnitKit/unitStandaloneShell.js`
- **Leer primero:** `ABDShared/Docs/ui-ux/DESIGN_SYSTEM_GUIDE.md` (§4), `ABDMCS48SE/WebUI/src/main.js`, `ABDNeural/WebUI/src/app.js` (líneas 78–126 sobre `pagehide`).
- **Acciones exactas:**
  1. Crear `ABDShared/Components/UnitKit/unitStandaloneShell.js` (`< 180` líneas, basename único): monta la estructura estándar de plugin standalone (`SynthNavBar` + slot `topStrip` opcional + `mountFitStage` + `#synthStage` + `createDrawer` lateral reutilizable + slot inferior para `@abdsynths/midi-keyb` + limpieza idempotente en `window.addEventListener('pagehide', ...)`), exponiendo conmutación de tema Claro/Oscuro y un hook opcional `viewMode: 'hardware' | 'unified'` para conservar por defecto la estética hardware icónica o previsualizar el skin unificado de la suite.
  2. Reexportar `StandaloneSynthShell` en `UnitKit/index.js` e `index.d.ts` y cubrirlo en `tests/unitKitExtended.test.js`.
- **Verificación:**
  ```powershell
  Set-Location "D:\desarrollos\ABDSynths\ABDShared"; npx vitest run tests/unitKitExtended.test.js Components/q2-guard-test.test.js
  ```

---

### BLOQUE 1 — Migración Uno a Uno de los Motores de Sintetizador en `ABDMCX0X` (`0` Overrides, Skin `'ms2000'`)

> **Patrón mecánico idéntico para cada tarea `T1.1` .. `T1.13`:**
> 1. Leer el `*EnginePanel.js`, sus sub-vistas, su `*ParamSpecs.js` y su test `tests/*EnginePanel.test.js`.
> 2. Reemplazar el esqueleto manual (`EngineHeaderBar` + tabs HTML + `EnginePresetBrowser` + `toNorm`/`toRaw` locales) por `UnitEngineShell` (o `createManifestEnginePanel`), `createKitCard`, `createKitSubCard`, `createKitSubTabs`, `createKitLcdStrip`, `createKitStatusPill` y `mountKitSpecCell` de `Components/UnitKit/index.js`.
> 3. **No registrar ningún override** (`skin: 'ms2000'` por defecto, tallas `xs`/`sm`/`md`/`lg`). Conservar exactamente los mismos `key` de parámetros y `data-param-id` para no romper el bridge C++/WASM ni MIDI Learn.
> 4. Eliminar el `import './<motor>-panel.css'` (y borrar el fichero `<motor>-panel.css` si ningún otro archivo lo importa; si queda alguna regla única de layout muy específica como un pad o matriz, mover solo esas pocas líneas tokenizadas o sub-componente `< 200` líneas).
> 5. Ejecutar el test del motor en `ABDShared` + `npm run build` en `ABDMCX0X` y **parar para revisión visual del usuario**.

- [x] **`T1.1` — `TrDrumsEnginePanel`** (`tr808_synth`, `tr909_synth`, `tr_digital_synth`)
  - Ficheros: `ABDShared/Components/SynthEngines/TrDrums/TrDrumsEnginePanel.js`, eliminar `trDrums-panel.css`.
  - Test: `npx vitest run tests/synthEnginePanel.test.js tests/unitKitAndShell.test.js` + `Set-Location D:\desarrollos\ABDSynths\ABDMCX0X; npm run build`.
- [x] **`T1.2` — `EosEnginePanel`** (`eos_synth`)
  - Ficheros: `SynthEngines/Eos/EosEnginePanel.js`, usar `createKitLcdStrip` en `shell.stripEl` (arregla texto oscuro ilegible sobre LCD verde en `ms2000-light`), eliminar `eos-panel.css`.
  - Test: `npx vitest run tests/eosEnginePanel.test.js`.
- [x] **`T1.3` — `RolandS7xxEnginePanel`** (`roland_s7xx_synth`)
  - Ficheros: `SynthEngines/RolandS7xx/RolandS7xxEnginePanel.js`, usar `createKitLcdStrip` + `mountKitSpecCell` (`knob`, `select`, `toggle`), eliminar `rolandS7xx-panel.css`.
  - Test: `npx vitest run tests/rolandS7xxConversion.test.js tests/unitKitAndShell.test.js`.
- [x] **`T1.4` — `AkaiS56EnginePanel`** (`akai_s56_synth`)
  - Ficheros: `SynthEngines/AkaiS56/AkaiS56EnginePanel.js`, usar `createKitSubTabs` + `createKitStatusPill`, eliminar `akaiS56-panel.css`.
- [x] **`T1.5` — `AkaiZ48EnginePanel`** (`akai_z48_synth`)
  - Ficheros: `SynthEngines/AkaiZ48/AkaiZ48EnginePanel.js` + `akaiZ48PanelLayout.js`, corrige solapamiento de etiquetas largas gracias a `.abd-kit-label` con `ellipsis` + `title`, mantener los 132 controles y pestañas del test, eliminar `akaiZ48-panel.css`.
  - Test: `npx vitest run tests/akaiZ48EnginePanel.test.js` (ojo: mantener las aserciones de 132 controles del test!).
- [x] **`T1.6` — `AkaiS3000EnginePanel`** (`akai_s3k_synth`)
  - Ficheros: `SynthEngines/AkaiS3000/AkaiS3000EnginePanel.js`, sustituir `<input type="range">` crudos por `mountKitKnob` (`'ms2000'`) dentro de `UnitEngineShell` (gana pestaña `Presets`), eliminar `akaiS3000-panel.css`.
  - Test: `npx vitest run tests/akaiS3000EnginePanel.test.js`.
- [x] **`T1.7` — `AkaiS950EnginePanel`** (`akai_s950_synth`)
  - Ficheros: `SynthEngines/AkaiS950/AkaiS950EnginePanel.js`, envolver en `UnitEngineShell` + tarjetas `UnitKit`, eliminar `akaiS950-panel.css`.
- [x] **`T1.8` — `Tb303EnginePanel`** (`tb303_synth`)
  - Ficheros: `SynthEngines/Tb303/Tb303EnginePanel.js`, usar `mountKitSegmented` (ondas/drive) + `mountKitKnob` (`lg` en Cutoff/Reso, `md` resto) + `mountKitToggle`, eliminar `tb303-panel.css`.
  - Test: `npx vitest run tests/tb303EnginePanel.test.js`.
- [x] **`T1.9` — `MinMgEnginePanel`** (`minmg_synth`)
  - Ficheros: `SynthEngines/MinMg/MinMgEnginePanel.js` + simplificar/eliminar `minMgControls.js` y `minMg-panel.css`, usando `mountKitSegmented` (rango 6 pos + formas de onda) y `mountKitToggle` (switches de mixer y glide).
  - Test: `npx vitest run tests/minMgEnginePanel.test.js` (verificar que los selectores o interacciones del test siguen pasando al 100%).
- [x] **`T1.10` — `EmaxEnginePanel`** (`emax_synth`)
  - Ficheros: `SynthEngines/Emax/EmaxEnginePanel.js`, `emaxSynthStageView.js`, `emaxMenuView.js`; migrar etapa analógica a `UnitKit` y pantalla digital a `.abd-kit-lcd`, eliminar `emax-panel.css`.
  - Test: `npx vitest run tests/emaxEnginePanel.test.js`.
- [x] **`T1.11` — `La50EnginePanel`** (`la50_synth`, `cm32_synth`) (`2026-11-28`) — `La50EnginePanel` / `La50ToneView` / `La50EffectsView` sobre `UnitEngineShell` + `UnitKit` (`0` overrides, `'ms2000'`); eliminado `la50-panel.css`.
  - Ficheros: `SynthEngines/LinearArithmetic/La50EnginePanel.js`, `La50ToneView.js`, `La50EffectsView.js`; usar `UnitEngineShell`, `createKitCard`, `createKitSubCard` (envolventes 5 etapas con `size: 'xs'`) y `mountKitSpecCell`, eliminar `la50-panel.css`.
  - Test: `npx vitest run tests/la50EnginePanel.test.js tests/cm32EnginePanel.test.js`.
- [x] **`T1.12` — `StructuredRomplerPanel` y `GenericEnginePanel`** (`structured_rompler`, `jv880_synth` y fallback) (`2026-11-28`) — `StructuredRomplerPanel`, `romplerPartialsView`, `romplerModView`, `romplerDrumView` y `GenericEnginePanel` sobre `UnitEngineShell` + `UnitKit` (`0` overrides, `'ms2000'`); eliminados helpers legacy de `romplerParamSpecs.js`.
  - Ficheros: `SynthEngines/StructuredRompler/structuredRomplerPanel.js`, `romplerPartialsView.js`, `romplerModView.js`, `romplerDrumView.js`, `SynthEngines/genericEnginePanel.js`.
  - Test: `npx vitest run tests/synthEnginePanel.test.js tests/jv880EnginePanel.test.js`.
- [x] **`T1.13` — `Mcs48EnginePanel` (Validación Dual: `ABDMCX0X` + `ABDMCS48SE` Standalone)** (`2026-11-28`) — `Mcs48EnginePanel`, `mcs48VoiceView` y `mcs48MatrixView` sobre `UnitEngineShell` + `UnitKit` (`0` overrides, `'ms2000'`, `.abd-kit-lcd`), `showHeaderBar: false` en `ABDMCS48SE/WebUI/src/main.js`, y eliminados `mcs48-panel.css`, `mcs48-toolbar.css` y `mcs48ToolbarView.js`.
- [x] **`T1.14` — Barrido y Verificación de Código Muerto de Sintetizadores** (`2026-11-29`) — `0` hojas `*-panel.css` ni `new (Knob|Segmented|Toggle|Select)` en `Components/SynthEngines/`, adelgazado `synth-engine-panel.css` (`< 95L`), y suites completas de `ABDShared` + `ABDMCX0X` + builds (`ABDMCX0X` + `ABDMCS48SE`) en verde. Bloque 1 cerrado.

---

### BLOQUE 2 — Migración de los 28 Faceplates de Efectos a `UnitFxShell`

- [x] **`T2.1` — Familias Declarativas (21 algoritmos):** Migrados `RolandLa50FxFaceplates.js` (4), `RolandJvGsFxFaceplates.js` (3), `Ms2000FxFaceplates.js` (6), `NeuronFxFaceplates.js` (4) y `BoutiqueClonesFxFaceplates.js` (4) sobre `UnitFxShell` (`0` overrides, `'ms2000'`); consolidadas carpetas de carátulas en `Assets/{models,engines,fx/models}` y optimizadas `<= 512px`. (`2026-11-29`)
- [x] **`T2.2` — Faceplates Estándar sin Canvas Complejo:** Migrados `GenericFxFaceplate.js`, `ZitaReverbFaceplate.js`, `BbdChorusFaceplate.js`, `StereoDelayFaceplate.js`, `SaturationFaceplate.js` y `FlangerFaceplate.js` sobre `UnitFxShell` (`0` overrides, `'ms2000'`); corregido `dialog.abd-fx-modal-backdrop` (`height: fit-content; box-shadow: none`) en `fx-faceplates.css`. (`2026-11-29`)
- [x] **`T2.3` — Faceplates con Slot Visual (`mountVisual`):** Migrados `MidasEqFaceplate.js` (con `mountKitFader` vertical), `MoodFilterFaceplate.js`, `FairCompFaceplate.js` y `Re201Faceplate.js` (`TapeEchoVisual` en `mountVisual`, 10 knobs + mode dial + sync bar) sobre `UnitFxShell` (`0` overrides, `'ms2000'`); `tests/re201Faceplate.test.js` y `tests/fxFaceplates.test.js` en verde. (`2026-11-29`)
- [x] **`T2.4` — Limpieza de `fx-faceplates.css`** (`2026-11-29`) — Eliminados todos los `#hex`/`rgba` oscuros y 19 clases muertas de `Assets/styles/components/fx-faceplates.css` (`84` líneas, `0 #hex/rgb/rgba`). Bloque 2 cerrado.

---

### BLOQUE 3 — Adopción en Sintetizadores Standalone (Conservando Estética Icónica vía Skins/Overrides)

- [x] **`T3.1` — `ABDNeural` (`NEURONiK`):** (`2026-11-30`) — `WebUI/src/ui/controls.js` (`164` líneas), `buildCard`/`buildBaselineControl` en `panel.js` e import `unit-kit.css` en `app.js` migrados a `UnitKit` (`neuronik_standalone`, `skin: 'vector'`, `data-baseline-control` intacto), soporte `domId`/`note` en `unitKitControls.js` (`198L`) y `unitKitExtendedControls.js` (`158L`), y actualizado `ABDNeural/WebUI/pnpm-workspace.yaml`. Verificado: `ABDShared` `4/4` (`13/13`), `ABDNeural/WebUI` `39/40` (`655/656`, único fallo preexistente en `s950Calibration.test.js:66`) y `vite build` (`333` módulos).
- [x] **`T3.2` — `ABDMS2000`:** (`2026-11-30`) — Refactorizados `ABDKnob.js` (`109L`), `ABDSlider.js` (`73L`), `ABDSelect.js` (`96L`), `ABDSegmented.js` (`94L`), `ABDSwitch.js` (`61L`) y `ABDToggle.js` (`58L`) sobre `UnitKit` vía `unitKitBridge.js` (`45L`, `skin: 'ms2000'`) + import `unit-kit.css` en `app.js` + guarda `cell.dataset` en `UnitKit` (`unitKitControls.js` 198L, `unitKitExtendedControls.js` 158L), conservando `LcdProgrammer`, matriz microKORG, tira inferior de 16 pasos, `ABDFilmstripFader` y `ABDVerticalSlider`. Verificado: `ABDShared` `4/4` (`13/13`), `ABDMS2000` `4/4` (`18/18`) y `npm run bundle` (`419` módulos, `WebUI/dist`).
- [x] **`T3.3` — `ABDAxionikVS`:** (`2026-11-30`) — Conservado cockpit Hartmann de 3 filas, `<NUKE>`, temas `neuron-light`/`neuron-dark`, `TopLcdBar`, `TrajectoryStick2D` y `RotaryLedKnob`; creado adaptador `axionikUnitKit.ts` (`67L`, `axionik_standalone`, `skin: 'vector'`) e importado `unit-kit.css` en `main.ts`; migrados `FilterPanel.ts` (`86L`, `createKitCard` + `mountAxionikKnob`), `EnvelopeMasterPanel.ts` (`89L`, `createKitCard` + `mountAxionikKnob`), `BlenderPanel.ts` (4 knobs modulares) y el helper central de knobs de `EffectsDrawer.ts` sobre `UnitKit` + `UnitBindingScope`. Verificado: `19/19` archivos de test (`177/177` tests) y `vite build` (`358` módulos) en verde.
- [x] **`T3.4` — `ABDCZ101`:** (`2026-11-30`) — Conservados `LcdPanel`, `EnvelopeEditor` (`MultiStageShaperPad`), `BlockDrawer`, `ModMatrix`, orden de 11 `<link>` y `contracts/themes.js`; añadido `cz101UnitKit.js` (`42L`, `cz101_standalone` con par de temas `cz101` / `cz101-light`), importado `unit-kit.css` en `app.js`, sincronizado `live-sysex-inspector.css` y añadido `cz101-unitkit.test.js` (`53L`). Verificado: `52/52` archivos de test (`401/401` tests) y `npm run bundle` (`335` módulos) en verde.
- [x] **`T3.5` — `ABDEep` (DeepMind 12):** (`2026-11-30`) — Integrado `abdeep_unitkit.js` (`59L`, `abdeep_standalone`, `mountAbdeepFader` vertical + par de temas `deepmind`/`deepmind-light`) e importado `unit-kit.css` en `fit-stage.js` y `EXTRA_MODULE_ENTRIES` en `vite.build.config.js` con test `abdeepUnitKit.test.js` (`49L`); habilitado `AbyssMindEnginePanel.js` (`65L`, `abyssmind_synth` sobre `createManifestEnginePanel` en `ABDShared`, `0` overrides, exportado en `SynthEngines/index.js`). Nota: `ABDMCX0X/WebUI/src/ui/McxInstrumentRouteModalView.ts:84` filtra explícitamente `abyssmind_synth` en el selector hasta cablear DSP nativo. Verificado: `ABDShared` `4/4` (`13/13`), `ABDEep` `4/4` (`33/33`) + `npm run bundle` (`340` módulos) y `ABDMCX0X/WebUI` `npm run build` (`461` módulos).
- [x] **`T3.6` — `ABDJUNiO601` (Juno 6/60/106/Super SIX):** (`2026-11-30`) — Añadido `ABDJUNiO601` al workspace pnpm (`pnpm-workspace.yaml`), creado `ABDJUNiO601/package.json`, `Source/UI/WebUI/vite.config.js` (`18L`), entrada ESM `Source/UI/WebUI/junio-unitkit.js` (`80L`, `junio_standalone` con `skin: 'junio'`, `mountJunioFader`, `mountJunioLedButton`, `EffectLEDButton`, `SevenSegmentDisplay`, `juno`/`juno-light`) enlazada en `index.html`, y `Tests/junioUnitKit.test.js` (`62L`), conservando sus maderas/perfiles J6/J60/J106 y scripts CMake intactos. Verificado: `2/2` suites (`6/6` tests) y `vite build` (`301` módulos). **Bloque 3 cerrado (`T0.0`–`T3.6` completos).**

---

### BLOQUE 6 — Unificación de Modales y Diálogos sobre `WebFrame v2` (`T6.0`–`T6.5`)

- [x] **`T6.0`–`T6.5` — Estándar `WebFrame v2` y Migración Integral (`2026-12-01`):** Consolidado el marco modal único (`createModalDialog` + `dialogDragCore.js` + `modal-dialog.css`, modos `modal`/`modeless`, tallas `sm..xl`, slots `subbar`/`footer`, coordinador `Escape` LIFO, `@starting-style`, `popover="auto"` para pickers y soporte dual embebido/diálogo en `ChordModal` y `ControlSequencerModal`), retirado el trap manual de `AboutDialog`, limpiado CSS duplicado de `<dialog>` y verificadas las suites en `ABDShared`, `ABDMCX0X` y `ABDEep` (ver detalle en `ABDShared/ROADMAP.md` y `ABDMCX0X/ROADMAP.md`).
