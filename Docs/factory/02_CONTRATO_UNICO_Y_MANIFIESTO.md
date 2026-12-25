# Especificación del Contrato Único y Manifiesto de Sintetizador

> **Tipo:** Especificación arquitectónica · **Alcance:** Contratos declarativos de producto, parámetros, LUTs, MIDI y UI en `Synth Factory v3` · **Estado:** ✅ Vigente (`2026-12-22`)

Define los tres archivos declarativos que describen un sintetizador sin duplicar información entre repositorios. Amplía [COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) y [REGISTRY_CODEGEN.md](../integration/REGISTRY_CODEGEN.md).

---

## 1. Los Tres Documentos Declarativos (SSOT)

| Archivo | Ubicación | Qué define | Consumidores |
|---|---|---|---|
| `suite_products.json` | `ABDShared/Contracts/` | Identidad global de cada producto (`productId`, `vst3Tuid`, `auSubtype`, `shortBadge`, `devPort`, `bundleId`) | CMake, Vite, `abd-tools`, `Contracts.test.js` |
| `<modelo>_parameter_spec.json` + `<modelo>.json` | `ABDShared/Contracts/` | Parámetros `CDD v2.0`, curvas/LUTs, `semanticRole`, CC, NRPN y `binaryPacking` SysEx | `registry/cli.mjs`, `MidiTranslationEngine`, `ABDAudioLab`, `MidiMonitor` |
| `synth.manifest.json` | Raíz de `<RepoSinte>/` | Qué motor monta, qué paneles/bloques usa, efectos de rack, herramientas activas y hooks `custom/` | `mountStandaloneSynthApp`, `createSynthViteConfig`, `abd-tools` |

---

## 2. Catálogo Global Anti-Colisiones (`suite_products.json`)

Evita repetir los fallos detectados en auditoría (TUIDs de 16 hex o puertos duplicados entre hermanos):

```json
{
  "schemaVersion": "1.0.0",
  "products": [
    {
      "productId": "abdrd50",
      "repo": "ABDRD50",
      "engineTypeId": "la50_synth",
      "bundleId": "com.abdsynths.abdrd50",
      "vst3Tuid": "414244535244353053594E5448303031",
      "auSubtype": "RD50",
      "shortBadge": "RD50",
      "devPort": 5355
    }
  ]
}
```

**Reglas validadas en CI (`Contracts.test.js`):**
- `vst3Tuid`: exactamente 32 caracteres hexadecimales `[0-9A-Fa-f]{32}`, único en toda la suite.
- `auSubtype` (4 chars), `shortBadge` (`<= 4` chars), `bundleId` y `devPort` (`5300..5999`): estrictamente únicos.

---

## 3. Parámetros SSOT Sin Duplicados (`<modelo>_parameter_spec.json`)

En lugar de mantener esquemas JSON locales sincronizados a mano (ya retirados en la flota Oro), `Scripts/registry/cli.mjs` consume directamente el diccionario `CDD v2.0` en `ABDShared/Contracts/` y emite `kParamLaws` junto a `kStableClapIds` (FNV-1a 31-bit) y tabla de `aliases` para `State Envelope v2`:

- Cuando el rango de host/UI coincide con el rango wire (`min`, `max`, `default`), no se añade nada extra.
- Cuando el rango de host/UI difiere del wire (p. ej. `afterBend`: wire `0..24` con centro `12`, host `-12..+12` semitonos), el parámetro declara `hostMin`, `hostMax` y `hostDefault` junto a `domainMin`, `domainMax` y `wireZeroCenter`.
- **Curvas y LUTs:** cada parámetro declara `curve` (`Linear`, `Exp`, `Pow`, `SymBipolar`, `PiecewiseLinear`, `Lut`). Si usa `Lut`, enlaza mediante `lutId` a `Contracts/lut_tables.json` (resuelto por `LutDSP` en C++ y `lutRegistry.js` en WebUI).
- **Transporte MIDI:** `cc`, `nrpnMsb`/`nrpnLsb` y `binaryPacking` (`byteOffset`, `byteSize`, `bitShift`, `bitMask`, `encoding`) alimentan tanto al router MIDI C++ como a `MidiTranslationEngine` y `ABDBankManager`.

---

## 3.1 Capa Aséptica Centralizada (`Wire <-> Normalized <-> Domain <-> Host`)

El motor DSP habla **exclusivamente en unidades físicas reales** (`Hz`, `ms`, `s`, `dB`, `st`, `cents`), nunca en bytes MIDI (`0..127`) ni normalizados (`0..1`). La traducción vive **centralizada en `ABDShared`**, nunca duplicada por sintetizador:

- **Contrato (`<modelo>_parameter_spec.json`):** declara las leyes matemáticas (`curve`, `curveP0`, `curveP1`, `lutId`, `wireZeroCenter`, `domainMin`/`domainMax`, `hostMin`/`hostMax`).
- **Generador único (`Scripts/registry/cli.mjs`):** emite en el sinte solo datos puros (`kParameters` + `kParamLaws` en `ParameterRegistry.gen.h`, y `PARAMETERS_SPEC` en `registry.gen.js`).
- **Traductores únicos centralizados:** `Code/SynthCore/CddParamTranslator.h` (`noexcept`, `0` heap, trivialmente copiable) en C++20 y `Contracts/MidiTranslationEngine.ts` en WebUI/JS evalúan `wireToDomain`, `domainToWire`, `hostToDomain` y `domainToHost` usando `kParamLaws` y `lutRegistry`.

---

## 3.2 Matrices de Modulación No Lineales (`*_modulation_matrix.json` v1.1)

Cuando un sintetizador posee matriz de modulación, su contrato `<modelo>_modulation_matrix.json` (esquema `modulation_matrix.schema.json` v1.1) modela explícitamente el cableado **no lineal**:

- **Curvas por ruta (`ModCurveShaper.h`):** `linear`, `exponential` ($x\cdot|x|$, $C^1$), `logarithmic`, `s_curve` (Hermite cúbica), `rectify`, `unipolar_pos` y `stepped_12`.
- **Modulación de 2.º orden (`viaSource`):** un cable puede modular la intensidad de otro cable (`applyModCurve(src, curve) * via * amount`) sin asignaciones en audio.
- **Modos de combinación en destino (`combineMode`):** `additive`, `multiplicative`, `replace` (envolventes que sustituyen el factor base) y `exponential_octaves`.

---

## 4. Manifiesto del Producto (`synth.manifest.json`)

Archivo ligero en la raíz del repositorio del sintetizador (~40 líneas) que configura todo el *Standalone Host Runtime*:

```json
{
  "schemaVersion": "1.0.0",
  "productId": "abdrd50",
  "brand": { "title": "ABDRD50", "subtitle": "ROLAND D-50 LINEAR ARITHMETIC" },
  "theme": { "defaultFamily": "d50", "defaultPolarity": "dark" },
  "engine": {
    "typeId": "la50_synth",
    "contractId": "roland_d50",
    "parameterSpecId": "roland_d50_parameter_spec",
    "panelExport": "createLa50EnginePanel",
    "drawerSkin": "pg1000"
  },
  "banks": {
    "mode": "abdbank",
    "abdModelFolder": "ABDRD50",
    "brandFolder": "Roland/D-50",
    "graduatesFromBaseRompler": true,
    "factoryBankId": "Roland_D50.abdbank",
    "fixturePath": "Tests/fixtures/Roland_D50.abdbank"
  },
  "fxRack": ["roland_tone_eq", "roland_multi_chorus", "roland_boss_reverb"],
  "hardwareBridge": {
    "contractId": "roland_d50",
    "defaultMode": "mirror"
  },
  "tools": {
    "arpeggiator": true,
    "chordModal": true,
    "mpcPads": true,
    "pianoRoll": true,
    "midiLearn": true
  },
  "custom": {
    "cppHooks": "Source/Custom/D50CustomHooks.h",
    "webEntry": "WebUI/src/custom/d50CustomHooks.js"
  }
}
```

---

## 5. Modos de Desarrollo (`shared-engine` vs `incubate`)

1. **`shared-engine`:** el motor C++ y el panel `UnitKit v2` ya viven en `ABDShared/Code/SynthEngines/` y `ABDShared/Components/SynthEngines/`. El repo del producto es un *Thin-Shell* puro.
2. **`incubate`:** para un instrumento inédito, el generador crea `Source/Engine/` y `WebUI/src/panel/` locales usando piezas LEGO de `ABDShared`. Una vez maduro y certificado, ambas carpetas se promueven a `ABDShared` para habilitarlo también en `ABDMCX0X` sin reescribir ni el contrato ni la UI.
