# Legacy WebUI Modules (`_Deprecados/WebUI_Legacy`)

> **Fecha de archivo:** `2026-12-09`
> **Motivo:** Módulos huérfanos sin consumidores reales en los 14 repositorios activos ni en la suite de pruebas tras la consolidación en `UnitKit v2`, `WebFrame v2` y `GlobalSettingsModal`.

| Archivo archivado | Ubicación original | Motivo | Sustituto canónico |
|---|---|---|---|
| `FxTheme.js` y `fxTheme_root_duplicate.js` | `Components/Theme/FxTheme.js` y `Components/fxTheme.js` | Registro JS redundante con `#hex` literales sin consumidores; el estilado por familia se resuelve en CSS | `Assets/styles/components/fx.css` + `UnitFxShell` (`UnitKit v2`) |
| `enhanceRangeInputs.js` | `Utils/enhanceRangeInputs.js` | Auto-skin heredado de `<input type="range">` hacia `FilmstripFader` PNG sin consumidores | `mountKitSlider` / `mountKitFader` (`Components/UnitKit/`) |
| `cruceAira.js` | `Utils/cruceAira.js` | Script puntual de cruce para `roland_aira_submodules.json` sin invocadores ni script CLI asociado | `Contracts/` + `ABDAudioLab` (`HardwareContractQuarantine`) |
| `hardwareRoutingDiagram.js` | `Components/hardwareRoutingDiagram.js` | Diagrama SVG estático con `#hex` literales, texto fijo en español e interpolaciones sin escapar en `innerHTML`; sin consumidores en `ABDAudioLab` ni en ningún test | `StudioTopology` / UI de topología de `ABDAudioLab` |
