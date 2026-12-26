# Generación Compartida de Registros de Parámetros (`REGISTRY_CODEGEN`)

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`ABDShared/Scripts/registry/`, C++20 y WebUI) · **Estado:** ✅ Vigente (`2026-12-25`)

> **SSOT de contratos relacionados:** [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md).

## 1. Propósito

Unifica en un único motor compartido (`Scripts/registry/registry_core.mjs` y `cli.mjs`) la validación de esquemas JSON de parámetros y la emisión determinista de:

- Cabecera C++20 (`ParamSpec`, `kParamLaws` para `CddParamTranslator.h`, `kStableClapIds` FNV-1a y `resolveAliasIndex` para `State Envelope v2`) sin dependencias JUCE (`--cpp`).
- Módulo ESM `PARAMETERS_SPEC` y `PARAM_LOOKUP` para WebUI (`--js`).

## 2. Reglas del esquema JSON de entrada

El objeto JSON raíz debe exponer `"parameters": [...]`. Cada entrada requiere:

- `id` (único), `name`, `min`, `max`, `default`, `type` (`continuous`, `integer`, `choice`, `boolean`, o alias `bool`).
- `choices` con al menos 2 elementos cuando `type === "choice"`.
- `cc` único entre parámetros con CC asignado (`>= 0`).
- Descriptores opcionales validados: `curve`, `wire`, `wireCodec`, `smoothing`, `group`, `sysex` (`false` excluye de offset secuencial SysEx).

## 3. Invocación desde un sintetizador consumidor

Generar archivos (solo escribe en disco si hay cambios reales):

```bash
node ../ABDShared/Scripts/registry/cli.mjs \
  --input ../ABDShared/Contracts/<modelo>_parameter_spec.json \
  --cpp Source/Generated/ParameterRegistry.gen.h \
  --js WebUI/src/contracts/registry.gen.js \
  --namespace ABDMikroVius::Registry
```

Validar en CI o pre-commit que los archivos generados no tienen deriva:

```bash
node ../ABDShared/Scripts/registry/cli.mjs \
  --input ../ABDShared/Contracts/<modelo>_parameter_spec.json \
  --cpp Source/Generated/ParameterRegistry.gen.h \
  --js WebUI/src/contracts/registry.gen.js \
  --namespace ABDMikroVius::Registry \
  --check
```

Si falta algún archivo o difiere byte a byte respecto al esquema JSON, el CLI termina con código de salida `1`.

## 4. Invariantes de IDs y slots (auditoría transversal `2026-12-21`)

El `--check` valida forma y deriva, pero no semántica. Estas reglas se verifican en revisión y con tests nativos (`<Synth>DrySmoke.cpp`):

1. **Ningún ID muerto.** Todo `id` del registro debe llegar a un campo real del motor (`setParamByKey` + `getParamByKey` devuelven `true` y el valor persiste) **y** producir un cambio medible en el audio renderizado al variar `min` vs `max` (test de sensibilidad DSP en `Tests/`, sin campos de `Patch` ignorados). Caso real: `*_p1_penvVelo` / `*_p1_penvTimeKf` en `ABDRD110` y `ABDRMT32` no existían en `La50ParamCodec` y se ignoraban en silencio.
   Asimismo, las leyes de curva declaradas en JSON (`curve`, `lutId`) deben coincidir exactamente con `*Curves.h` y evaluarse vía `CddParamTranslator.h` (`kParamLaws`), sin `switch (idx)` manuales ni curvas `"Exp"` aproximadas cuando el DSP usa tramos o tablas.
2. **Ámbito igual al del motor.** Un parámetro por *partial* solo si el motor lo tiene por *partial*. Si el motor lo tiene por tono (p. ej. `pitchEnv.veloMode`, `pitchEnv.timeKf`), el ID es por tono (`u_pitchEnv_veloMode`) con el rango del motor.
3. **IDs neutrales y sin marca cruzada.** Un sinte no usa prefijos de otro modelo (`mt32*` en `ABDRD110`). Los sintes hermanos que comparten motor (`ABDRD110` / `ABDRMT32`) exponen **las mismas claves** para los mismos campos.
4. **Capa de alias cuando el campo del motor tiene otro nombre.** La traducción vive en el repo consumidor y en dos espejos idénticos: `kEngineSuffixAliases` en `Source/Plugin/<Synth>ParamBridge.h` (C++) y `WebUI/src/bridge/<synth>ParamKeys.js` (JS, estado del bridge + mapa de índices WASM). El motor compartido no se renombra por un sinte.
5. **Estabilidad de índices.** Nunca reordenar ni borrar parámetros publicados (la automatización CLAP/VST3 va por índice). Un slot obsoleto se convierte en `*_reservedN`: flags `kParamHidden | kParamReadOnly` en el adapter, `hidden: true` en el esquema y rango con `min < max` (nunca `min == max`, que provoca división por cero al normalizar).
6. **Paridad con el contrato CDD.** `ABDShared/Contracts/<modelo>_parameter_spec.json` es la fuente única de verdad (`<modelo>_parameter_spec.json`), sin esquemas JSON locales duplicados, y cada modelo tiene su propio alias en `parameterSpecCatalog.js` (no apunta al spec de un hermano).
7. **Un solo generador.** Prohibidos los generadores paralelos (`Scripts/gen_<synth>_registry.mjs`): el esquema se edita a mano o por script y los artefactos salen solo de `cli.mjs`.
