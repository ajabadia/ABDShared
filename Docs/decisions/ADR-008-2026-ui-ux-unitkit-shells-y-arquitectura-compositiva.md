# ADR-008: Adopción de `UnitKit`, Política de Identidad por Arquetipo y Arquitectura Dual-Kit Compositiva

> **Estado:** ✅ Adoptado  
> **Fecha:** `2026-11-28`  
> **Ámbito:** UI/UX de sintetizadores y efectos, carcasas WebUI (`UnitKit` / `WebFrame`) y arquitectura modular para unidades propias y de terceros en toda la suite `ABDSynths`

---

## 1. Contexto

Al auditar los 16+ motores embebibles de `ABDMCX0X`, los 28+ faceplates de efectos y los repositorios satélite (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`, `ABDMCS48SE`, `ABDNeural`, `ABDAxionikVS`, `ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager`, `ABDOmegaUnified`), se constató:

1. **Fragmentación visual y lógica:** cada motor y plugin replicaba su propia maquetación (`*-panel.css`), constructores DOM (`panelFactory.js`, wrappers `ABD*.js`), conversiones de rango y botones/knobs de estilos dispares.
2. **Riesgo de regresión al unificar sin matices:** unificar a la fuerza todos los plugins standalone bajo una única estética genérica destruiría el valor diferencial e identidad física de los instrumentos icónicos (`JUNiO-601`, `CZ-101`, `DeepMind`, `MS2000`).
3. **Evolución futura hacia unidades de terceros:** el ecosistema necesita poder incorporar nuevos motores de síntesis o efectos (propios o aportados mediante PR revisado) reutilizando los bloques C++/WebUI compartidos de `ABDShared`, evitando tanto monolitos gigantes como caídas de rendimiento o fallos en tiempo real.

---

## 2. Decisión

Se adoptan los siguientes tres pilares arquitectónicos de forma vinculante para la suite:

1. **Lenguaje declarativo único `UnitKit` (`ABDShared/Components/UnitKit/` + `Assets/styles/components/unit-kit.css`):**
   - Toda superficie de sintetizador o efecto se construye declarativamente sobre `UnitKit` (`createManifestEnginePanel`, `UnitEngineShell`, `UnitFxShell`, `createKitFxFaceplate`, `mountKitSpecCell`, `UnitBindingScope`), usando `@layer abd.kit.*` para evitar guerras de especificidad sin `!important`.
   - Configuración global por defecto: `skin: 'ms2000'`, lectura numérica visible (`showKnobValue: true`), 4 tallas semánticas de knob (`xs: 28`, `sm: 34`, `md: 38`, `lg: 48`), superficies digitales bajo `.abd-kit-lcd`, sanitizador finito `safeSetBridgeParam` y frontera `runUnitBoundary`.
   - Reglas estructurales estrictas: `< 200` líneas por archivo JS/TS/CSS, `0` literales `#hex`/`rgb` fuera de `tokens/` y `themes/`, y basenames únicos en `Components/`.

2. **Política de Identidad Visual por Arquetipo de Aplicación:**
   - **Host multimotor (`ABDMCX0X`):** **`0` overrides activos** (`skin: 'ms2000'` uniforme en todos los motores sobre `UnitEngineShell` y en todos los faceplates sobre `UnitFxShell`).
   - **Plugins Standalone de hardware icónico (`ABDJUNiO601`, `ABDCZ101`, `ABDEep`, `ABDMS2000`):** **conservan (o recrean/mejoran) su estética física icónica** activando `registerUnitOverride(unitId, { skin, knobSizes, components })` + su pareja de temas (`<modelo>.css` / `<modelo>-light.css`) sobre `StandaloneSynthShell` y el **mismo motor DRY de `UnitKit`**. Si reutilizan un panel compartido bajo `SynthNavBar` (como `ABDMCS48SE`), pasan `showHeaderBar: false`.
   - **Estaciones científicas y utilidades (`ABDAudioLab`, `ABDNeuModMakr`, `ABDBankManager`):** consumen la Capa 1 de tokens + `WebFrame` (`ModalDialog`, `SynthNavBar`, `Drawer`) + controles puntuales de `UnitKit`, sin forzar `UnitEngineShell`.

3. **Arquitectura Dual-Kit Compositiva (Unidades Propias y de Terceros):**
   - Los motores de síntesis y efectos no se escriben como monolitos aislados: ensamblan primero los bloques C++20 verificados de `ABDShared::{SynthCore, DspCore, LutDSP, DspEffects}` (`IsOscillator`, `IsFilterStage`, `ADSREnvelope`, `LFO`, `VoiceAllocator`, `ModMatrix`) junto con manifiestos `UnitKit`.
   - Las mejoras propuestas a los bloques base se evalúan contra las suites de `ABDShared` para beneficiar a toda la suite (*Upstream DRY*).
   - Protección en 3 barreras: (1) validación CI (`ASan`/`UBSan`, *zero-alloc* y presupuesto CPU), (2) fusible en tiempo real en el hilo de audio (*RT circuit breaker* por slot con *auto-bypass* ante `NaN`/`Infinity`/`|x| > 16.0f` o sobrecarga) y (3) aislamiento UI en `UnitKit` (`safeSetBridgeParam` + `runUnitBoundary`).

---

## 3. Alternativas Rechazadas

- **Mantener wrappers locales (`ABD*.js`) y `*-panel.css` por motor:** rechazado por duplicar mantenimiento, provocar desincronización visual/contrastes rotos en modo claro y dificultar cambios globales de UX.
- **Imponer una única estética plana a todos los plugins standalone:** rechazado porque degrada la identidad física de los sintetizadores clásicos (`JUNiO`, `CZ-101`, `DeepMind`, `MS2000`).
- **Cargar motores de terceros como plugins binarios opacos sin kit común:** rechazado para evitar explosión del tamaño binario/WASM, inconsistencias DSP y regresiones en el hilo de audio.

---

## 4. Consecuencias

- Las guías normativas de creación e integración (`GUIA_CREACION_SINTETIZADORES.md`, `INTEGRATION_GUIDE.md`, `SYNTH_ENGINE_INTEGRATION_GUIDE.md`, `FX_FACEPLATES_AND_MODAL_INTEGRATION.md`, `DESIGN_SYSTEM_GUIDE.md`, `UNIT_UI_KIT_AND_SHELL_GUIDE.md`) quedan alineadas con esta decisión.
- Los wrappers locales previos (`WEBUI_COMPONENT_WRAPPERS.md`) quedan formalmente marcados como superados desde `2026-11-28`.
- La migración secuencial de temas, rescate de `_Deprecados/ABDSharedAssets`, ampliación de `UnitKit`, motores de `ABDMCX0X`, faceplates FX y plugins standalone se ejecuta paso a paso según el seguimiento de [`../../_Deprecados/Docs/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md`](../../_Deprecados/Docs/MASTER_EXECUTION_PLAYBOOK_UNITKIT.md) (`T0.1`..`T3.6`).
