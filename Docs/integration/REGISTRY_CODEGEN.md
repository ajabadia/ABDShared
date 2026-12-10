# Generacion Compartida de Registros de Parametros (`REGISTRY_CODEGEN`)

> **Tipo:** integracion y codegen · **Propietario:** `ABDShared/Scripts/registry/` · **Estado:** Vigente (`P4-05`).

## 1. Proposito

Unifica en un unico motor compartido (`Scripts/registry/registry_core.mjs` y `cli.mjs`) la validacion de esquemas JSON de parametros y la emision determinista de:

- Cabecera C++20 `ParamSpec` sin dependencias JUCE (`--cpp`).
- Modulo ESM `PARAMETERS_SPEC` y `PARAM_LOOKUP` para WebUI (`--js`).

## 2. Reglas del esquema JSON de entrada

El objeto JSON raiz debe exponer `"parameters": [...]`. Cada entrada requiere:

- `id` (unico), `name`, `min`, `max`, `default`, `type` (`continuous`, `integer`, `choice`, `boolean`, o alias `bool`).
- `choices` con al menos 2 elementos cuando `type === "choice"`.
- `cc` unico entre parametros con CC asignado (`>= 0`).
- Descriptores opcionales validados: `curve`, `wire`, `wireCodec`, `smoothing`, `group`, `sysex` (`false` excluye de offset secuencial SysEx).

## 3. Invocacion desde un sintetizador consumidor

Generar archivos (solo escribe en disco si hay cambios reales):

```bash
node ../ABDShared/Scripts/registry/cli.mjs \
  --input Source/State/parameters_schema.json \
  --cpp Source/Generated/ParameterRegistry.gen.h \
  --js WebUI/src/contracts/registry.gen.js \
  --namespace ABDMikroVius::Registry
```

Validar en CI o pre-commit que los archivos generados no tienen deriva:

```bash
node ../ABDShared/Scripts/registry/cli.mjs \
  --input Source/State/parameters_schema.json \
  --cpp Source/Generated/ParameterRegistry.gen.h \
  --js WebUI/src/contracts/registry.gen.js \
  --namespace ABDMikroVius::Registry \
  --check
```

Si falta algun archivo o difiere byte a byte respecto al esquema JSON, el CLI termina con codigo de salida `1`.
