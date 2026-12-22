# Diccionario de Datos Común y Guía de Integración Universal (`v2.0`) — Suite ABDSynths

> **Tipo:** Especificación · **Alcance:** `ABDShared/Contracts/` (`CDD v2.0`) y generación de registros C++/JS · **Estado:** ✅ Vigente (`2026-12-21`)

- **Esquema Normativo**: [`Contracts/parameter_dictionary.schema.json`](../../Contracts/parameter_dictionary.schema.json)
- **Motor de Traducción TypeScript**: [`Contracts/MidiTranslationEngine.ts`](../../Contracts/MidiTranslationEngine.ts)
- **Especificación de Voz de Sampler**: [`Contracts/sampler_voice_parameter_spec.json`](../../Contracts/sampler_voice_parameter_spec.json)
- **Tablas LUT de Firmware**: [`Contracts/lut_tables.json`](../../Contracts/lut_tables.json) + [`Contracts/lutRegistry.js`](../../Contracts/lutRegistry.js)
- **Contrato de Matriz de Modulación**: [`Contracts/modulation_matrix.schema.json`](../../Contracts/modulation_matrix.schema.json)
- **Catálogo *browser-safe*:** [`Contracts/parameterSpecCatalog.js`](../../Contracts/parameterSpecCatalog.js) (`@abdsynths/shared/contracts/parameter-catalog`)
- **Acta y Decisión Wire/Bipolar:** [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md)

---

## 1. Propósito, Alcance y Regla RT-Safety

Establecer un **Diccionario de Datos Común (Single Source of Truth — SSOT)** para todos los instrumentos de **ABDSynths** (sintetizadores analógicos/VA fijos, sintetizadores bitímbricos/vectoriales, herramientas de modelado neuronal y samplers multi-zona), de modo que:

1. **Controles en Pantalla (WebUI)**: Knobs, Sliders, Segmented Controls, XY Pads y Pantallas LCD consuman exactamente los mismos descriptores (`min`, `max`, `default`, `unit`, `choices`, `curve`) sin hardcodear rangos ni etiquetas.
2. **Transporte MIDI y Empaquetado Binario (`Wire`)**: CC (7 bits), NRPN (14 bits), SysEx y offsets de memoria de parche (`.syx`, `.akp`, `.xpm`, `SndDat`) se traduzcan de forma declarativa y reversible.
3. **Unidades Físicas del Motor DSP (`Domain`)**: Los motores C++ y WebAssembly trabajen siempre en unidades físicas reales (`Hz`, `s`, `ms`, `dB`, `st`, `cents`, `BPM`, `%`, `pan`) mediante la misma matemática invertible (`normalized <-> physical <-> wire`).
4. **Mapeo Transversal entre Sintetizadores y Samplers (`semanticRole`)**: Un preset, conversor de formato (`ABDNeuModMakr` / `ConvertWithMoss`) o perfilador de hardware (`ABDAudioLab`) pueda mapear parámetros equivalentes entre arquitecturas distintas (p. ej. `FilterCutoff`, `AmpEnvAttack`, `ZoneRootKey`).
5. **Regla normativa RT-Safety (`ADR-004`):** El enrutado en tiempo real se realiza exclusivamente por índice numérico (`size_t` / `uint32_t`). Queda **prohibido** ejecutar búsquedas por cadena de texto (`findByParamId`) en el hilo de audio; todo descriptor generado debe cumplir `static_assert(std::is_trivially_copyable_v<ParamDescriptor>)`.

---

## 2. Las 3 Topologías Soportadas por el Diccionario Común

No todos los instrumentos tienen la misma estructura de datos. El campo `"topology"` distingue tres modelos sin forzar un sampler dinámico dentro de un vector SysEx fijo:

### 2.1 `topology: "fixed"` (Sintetizadores Monotímbricos: `ABDEep`, `ABDJUNiO601`, `ABDPro008`, `ABDNeural`)
- Todos los parámetros tienen `scope: "global"` (o por voz interna transparente al usuario).
- El estado de un preset es un vector plano de $N$ valores indexados por `id` o índice `0..N-1`.

### 2.2 `topology: "multi_part"` (Sintetizadores Bitímbricos / Multilínea: `ABDMS2000`, `ABDCZ101`, `ABDAxionikVS`)
- Combina parámetros `scope: "global"` con bloques repetidos `scope: "part"` declarados en `parts[]`:
  - **`ABDMS2000`**: `Timbre 1` (`idPrefix: ""`) y `Timbre 2` (`idPrefix: "t2"`).
  - **`ABDCZ101`**: `Line 1` (`OSC1_*`) y `Line 2` (`OSC2_*`).
  - **`ABDAxionikVS`**: `Resynator 1` (`R1*`), `Resynator 2` (`R2*`), `Silver` (`Silver*`).
- Los generadores (`registry_generator.js`) pueden expandir automáticamente las partes a una lista plana para `FlatParamStore` / `ClapPluginInstance` (con agrupación jerárquica vía `Code/PluginWrapper/ParamGrouping.h`) manteniendo una única definición de rangos y curvas DSP.

### 2.3 `topology: "hierarchical_sampler"` (Samplers Multi-Zona y Conversores: `ABDNeuModMakr`, Akai S950/MPC, Futuro Sampler ABDSynths)
- Un instrumento de sampler combina un **Grafo Estructural Variable** (`Program -> Group[1..G] -> Zone[1..Z] -> Loop[0..L] + AudioPool`) con el **Diccionario de Parámetros de Voz** ([`Contracts/sampler_voice_parameter_spec.json`](../../Contracts/sampler_voice_parameter_spec.json)):
  1. **Nivel 1 — Parámetros de Síntesis y Articulación (`ParameterEntry`)**:
     - Cada `Program` (`scope: "global"`), `Group` (`scope: "group"`), `Zone` (`scope: "zone"`) y `Loop` (`scope: "loop"`) utiliza los descriptores de `sampler_voice_parameter_spec.json` (`filterCutoffHz`, `filterResonance`, `ampEnvAttackSec..ReleaseSec`, `lfo1RateHz`, `zoneRootKey`, `zoneGainDb`, `zonePan`, `zoneTuneCents`, etc.).
     - Las leyes de conversión de cada formato de sampler (p. ej. el tiempo de envolvente de Akai MPC $t = 0{,}001 \cdot 100000^v = 0{,}001 \cdot e^{11{,}512925 \cdot v}$, los *timecents* de SF2 o el cutoff de MPC) son instancias directas de las curvas `'Exp'`, `'Pow'` y `'Linear'` de `MidiTranslationEngine`.
  2. **Nivel 2 — Matriz de Modulación ([`modulation_matrix.schema.json`](../../Contracts/modulation_matrix.schema.json))**:
     - Las rutas de modulación por grupo/programa (Velocity, Keytrack, ModWheel, Aftertouch, LFO, Envolventes, ejes X/Y de pad MPCe $\rightarrow$ `modDestId`) usan el contrato estándar de matriz de modulación de `ABDShared`.
  3. **Nivel 3 — Punteros de Muestra y Estructura (`UniversalSamplerInstrument`)**:
     - Los datos no paramétricos (nombres de archivo `.wav`, offsets de muestra en frames de 32 bits `sampleStart`, `sampleEnd`, `loopStart`, `loopEnd`, secuencias Round-Robin) viven en los nodos estructurales `UniversalZone` y `UniversalLoop`.

---

## 4. Matemáticas Canónicas de Conversión (`Wire <-> Normalized <-> Domain`)

Todo motor C++ (`Conversion.gen.h` / `ParameterEngineBridge.h`) y TypeScript (`MidiTranslationEngine.ts`) debe cumplir las siguientes identidades exactas:

### 4.1 Curva Exponencial (`curve: "Exp"`)
$$y = p_0 \cdot e^{x \cdot p_1}, \qquad x = \frac{\ln(y / p_0)}{p_1}$$
Donde para un rango físico $[D_{\min}, D_{\max}]$ con $D_{\min} > 0$:
$$p_0 = D_{\min}, \qquad p_1 = \ln\!\left(\frac{D_{\max}}{D_{\min}}\right)$$
*Ejemplo real (Envolvente Akai MPC / Sampler Universal)*: $D_{\min} = 0{,}001\text{ s}$, $D_{\max} = 100\text{ s}$ $\implies p_0 = 0{,}001$, $p_1 = \ln(100000) = 11{,}512925$.

### 4.2 Curva Potencial (`curve: "Pow"`)
$$y = D_{\min} + (D_{\max} - D_{\min}) \cdot x^{p_1}, \qquad x = \left(\frac{y - D_{\min}}{D_{\max} - D_{\min}}\right)^{1/p_1}$$

### 4.3 Curva Bipolar Simétrica Centrada en Cero Hardware (`curve: "SymBipolar"`) y Continuidad $C^1$
Para parámetros bipolares con $D_{\min} = -D_{\max}$ y un centro entero $W_0$ (`wireZeroCenter`, p. ej. $W_0 = 64$ en `[0..127]` o $W_0 = 0$ en `[-64..+63]`):
$$y(w) = \begin{cases}
0, & w = W_0 \\[4pt]
D_{\max} \cdot \dfrac{w - W_0}{W_{\max} - W_0}, & w > W_0 \\[6pt]
-D_{\min} \cdot \dfrac{w - W_0}{W_0 - W_{\min}}, & w < W_0
\end{cases}$$
Esto garantiza que el centro físico del hardware (`64` en MIDI CC/SysEx o `0` en `SndDat`) produzca **exactamente `0.0f`** en el motor DSP sin deriva de coma flotante (`wireToDomain(64) == 0.0f` y `domainToWire(0.0f) == 64`).

**Curvas bipolares no lineales sin «codo» en el centro (continuidad $C^1$):** cuando un parámetro bipolar emplea funciones exponenciales o logarítmicas, un mapeo por tramos (una curva negativa y otra positiva unidas en `0.5`) es continuo en valor pero discontinuo en pendiente. Debe usarse una única función de transferencia $C^1$-continua en el centro (`x·|x|`, `sinh`, `tanh` o `sign(x)·f(|x|)` con $f(0)=0$ y $f'(0)$ finita) y verificarse con un test de barrido de `-1` a `+1` comprobando que la primera diferencia no presenta escalón en el centro.

**Capa obligatoria de 3 dominios (`Wire` / `Normalized` / `Domain`) y prohibición de números mágicos en DSP:** las clases DSP trabajan exclusivamente en unidades físicas naturales (prohibido dividir entre `127.0f` o `255.0f` dentro del motor), conectadas mediante las **6 funciones `noexcept` generadas (`Conversion.gen.h`)**: `wireToNormalized`, `normalizedToWire`, `normalizedToDomain`, `domainToNormalized`, `wireToDomain` y `domainToWire`.

---

### 4.4 Mapeo de Controladores Semánticos, Automatización DAW y Beneficios de Integración

Al implementar la especificación de parámetros canónica v2.0 (`parameter_dictionary.schema.json`) con `semanticRole` y `SymBipolar`, los sintetizadores y samplers de la suite adquieren tres ventajas directas:

1. **En el DAW (Cubase, Ableton, Logic, Reaper, Bitwig, Pro Tools)**:
   - **Centro muerto exacto en automatización**: Los 176+ parámetros con rango asimétrico (`[-64..+63]`, p. ej. pan, afinaciones finas, balance de osciladores/resynators) caen exactamente en `0` en el punto medio (`0.5` normalizado VST3/CLAP), eliminando desafinaciones o desfases al dibujar automatizaciones.
   - **Carpetas y Categorías de Automatización (`Code/PluginWrapper/ParamGrouping.h`)**: `ParamGroupRegistry` (`ParamGroupDescriptor`, `ParamGroupMember`) y `ClapPluginInstance` organizan los parámetros en grupos jerárquicos para VST3 `UnitInfo` y rutas de módulo CLAP derivados directamente de las categorías del diccionario, en lugar de desplegar listas planas.
2. **En Controladores Físicos y Teclados Maestros (MIDI Learn y Plantillas)**:
   - **Mapeo universal por `semanticRole`**: Asignar un knob de tu controlador a `FilterCutoff` funciona automáticamente en cualquier sintetizador o sampler de la familia sin remapear índices numéricos internos.
   - **NRPN de Alta Resolución (14-bit)**: Posibilidad de controlar filtros y parámetros críticos con 16.384 pasos sin efecto cremallera (*zipper noise*), utilizando los pares estándar `nrpnMsb / nrpnLsb`.
3. **En la Interfaz Web y Ecosistema Multi-Instrumento (`ABDNeuModMakr`)**:
   - **Iconografía e identificación clara**: Cajones de MIDI Learn muestran nombres canónicos e iconos de rol en lugar de abreviaturas crudas o críicas del firmware original.
   - **Roundtrip Rompler/Multisample coherente**: Cuando `ABDNeuModMakr` exporta un instrumento o modelo extendido con asignaciones de filtro o envolvente, el motor destino (`ABDAxionikVS` / sampler) las conecta automáticamente a sus parámetros DSP gracias a las claves canónicas compartidas.

### 4.5 Curva de Tabla de Firmware (`curve: "Lut"`)

Cuando el hardware resuelve un parámetro con una tabla grabada en su ROM, el contrato **no** aproxima esa tabla con una fórmula: el parámetro declara `curve: "Lut"` + `lutId`, y la tabla se resuelve en [`Contracts/lut_tables.json`](../../Contracts/lut_tables.json) mediante [`Contracts/lutRegistry.js`](../../Contracts/lutRegistry.js).

Para una tabla de $n$ entradas $T_0 \dots T_{n-1}$ en la unidad física declarada (`unit`), el índice normalizado es $k = x \cdot (n-1)$:
$$y(x) = T_{\lfloor k \rfloor} + \big(k - \lfloor k \rfloor\big)\left(T_{\lfloor k \rfloor + 1} - T_{\lfloor k \rfloor}\right), \qquad x = \text{tramo por bisección} + \text{despeje lineal}$$

Con $n = 128$ y un knob MIDI de 128 pasos, $x = \text{raw}/127$ cae **exactamente** sobre la entrada `raw`: el camino `Wire -> Domain` no interpola ni redondea.

Reglas normativas:

1. **`curveP0` / `curveP1` no aplican a `Lut`** y no deben declararse: una LUT no es un `Exp` disfrazado.
2. **`domainMin` / `domainMax` deben ser exactamente `T_0` y `T_{n-1}`.** Los extremos del dominio documentan la tabla; la guarda de paridad (`Contracts/lutTables.test.js`) lo verifica para todos los contratos.
3. **La tabla es la verdad.** Si el `lutId` falta o no existe, el motor lanza `LutNotFoundError` en lugar de degradar silenciosamente a `Linear`.
4. **Los valores se devuelven sin recortar** contra el dominio declarado: una tabla nunca se trunca por un `domainMax` obsoleto.
5. **Las tablas se generan desde la ROM**, no se teclean: `node Contracts/generators/ms2000_lfo_luts.mjs` las regenera y `--check` falla si divergen palabra a palabra del firmware.
6. **En mesetas** (valores repetidos por cuantización del DSP) la inversa es many-to-one y devuelve el inicio de la meseta.

*Ejemplo real (LFO del KORG MS2000)*, con $f = \text{inc}_{\text{Q23}} \times 48000 / 2^{24}$:

| `lutId` | Offset ROM | Recorrido |
|---|---|---|
| `ms2000_lfo1_hz` | `0x295E8` (`P:$0500`) | `0,0457763671875 Hz` (knob 0) → `36,609649658203125 Hz` (knob 127) |
| `ms2000_lfo2_hz` | `0x29BE8` (`P:$052A`) | `0,0457763671875 Hz` → `194,90432739257812 Hz` (idéntica a LFO1 hasta knob 114; diverge en 115) |

La tabla **no es exponencial ni lineal**: una `Exp` con los coeficientes que declaraba el spec (`0,035 · e^{7,5x}`, recortada a `20 Hz`) se desvía entre un −45 % y un +55 % del hardware a lo largo del recorrido (en el CC 64 daba `1,53 Hz` donde la ROM da `2,40 Hz`). De ahí que estos parámetros se declaren como `Lut` y no con coeficientes de curva.

---

## 5. Campos Extendidos de `ParameterEntry`, Generadores y Flujo de Integración

### 5.1 Campos de UI/Automatización, Bloque `"performanceDeck"` y Catálogo *Browser-Safe*
Cada `ParameterEntry` del contrato admite, además de los campos base:
- `shortName` *(opcional, máx. 10 caracteres)*: etiqueta compacta para celdas pequeñas y macros.
- `automatable` *(opcional, por defecto `true`)*: si es `false`, excluye el parámetro de menús `EDIT` y grabación de automatización/movimiento.
- `automationInterp` *(opcional: `'linear' | 'step'`)*: interpolación por defecto (`'linear'` para continuos/bipolares, `'step'` para discretos).

En la raíz del contrato, el bloque opcional **`"performanceDeck"`** asigna macros por defecto, `xyPad` y capas de stick (véase [`INTEGRACION_PERFORMANCE_DECK.md`](../integration/INTEGRACION_PERFORMANCE_DECK.md) §2.2 para esquema completo y fallback automático por `semanticRole`). Todo contrato v2.0 debe registrarse además en `Contracts/parameterSpecCatalog.js` (`@abdsynths/shared/contracts/parameter-catalog`), módulo sin `node:fs` que expone `getParameterSpec`, `resolveCanonicalSpecId`, `getGroupedParameters` y `getParameterAutomationInterp`.

### 5.2 Reglas del Generador de Registro y Artefactos
- IDs estables (`sysex: false` para parámetros virtuales), tipos normalizados (`bool` -> `boolean`), offsets SysEx secuenciales calculados automáticamente por el generador (prohibido fijar offsets a mano) y prohibición de lookup por cadena (`findByParamId`) en el hilo de audio (`static_assert(std::is_trivially_copyable_v<ParamDescriptor>)`). El generador aborta en build-time ante IDs, CCs u offsets duplicados.
- **Artefactos generados por proyecto:** `ParameterRegistry.gen.h`, `ParameterRegistry.gen.cpp` (`Source/State/`), `Conversion.gen.h`, `registry.gen.js` (`WebUI/src/contracts/`) y `parameter-registry.data.json` (`schemas/`).
- **Otros esquemas transversales (`ajv`):** `Contracts/schemas/{audio-ab-manifest,calibration-run,patch-sysex}.schema*.json`.

### 5.3 Flujo de Trabajo en 4 Pasos (The Golden Workflow)
1. **Validar / Declarar el Contrato en `ABDShared/Contracts/<modelo>_parameter_spec.json`:** añadir `"$schema": "./parameter_dictionary.schema.json"`, `"schemaVersion": "2.0.0"`, `"id"`, `"displayName"`, `"topology"`, `domainMin`/`domainMax`/`unit`, `curve`, `semanticRole` y (opcional) `"performanceDeck"`.
2. **Sincronizar Artefactos (`npm run generate` / `npm run check:registry`):** regenerar las tablas C++ y JS y verificar sincronía en CI.
3. **Conectar UI Declarativa (`UnitKit`):** añadir la entrada en `<model>ParamSpecs.js` / manifiesto `UnitKit` para que `mountKitSpecCell` resuelva widget, unidades, `data-param-id` y gestos.
4. **Ejecutar Gate de Round-Trip (`Contracts.test.js` + `ParamConversionUnitTests`):** verificar `wireToDomain(domainToWire(raw)) == raw` en extremos, centro `wireZeroCenter`, barrido $C^1$ y ausencia de `NaN`/`Inf`.

---

## 6. Núcleo Universal de Sampler (`@abdsynths/shared/formats/sampler`)

Ubicado en `ABDShared/Code/SamplerFormats/` y expuesto mediante `@abdsynths/shared/formats/sampler`:
- **`UniversalSamplerModel.ts`**: Conecta la especificación `Contracts/sampler_voice_parameter_spec.json` y `MidiTranslationEngine.ts` con el modelo jerárquico de 3 niveles (`UniversalSamplerInstrument`, `UniversalSamplerGroup`, `UniversalSamplerModRoute`, `ExtendedRegion` y `FormatCapabilities`).
- **Puntos de entrada unificados**:
  - `parseUniversalSamplerInstrument(filename, buffer, siblingFiles, ...)`: Lee cualquier formato soportado (`.sf2`, `.sfz`, `.dspreset`, `.nki`, `.ncw`, `.vstpreset`, `.multisample`, `.xpm`, `.xpn`, `.xty`, `.xtd`, `.rx2`, `.ot`, cadenas `.wav`/`.aiff`) y devuelve un `UniversalSamplerInstrument` con su `audioPool` y diccionario de parámetros físicos/normalizados.
  - `exportUniversalSamplerInstrument(instrument, options)`: Exporta un `UniversalSamplerInstrument` a cualquiera de los formatos de salida registrados, evaluando previamente la fidelidad mediante `evaluateFormatFidelity(instrument, formatId)`.
- **Codecs y Lectores/Escritores incluidos sin dependencias del DOM**:
  - `SamplerTypes.ts`, `SamplerUtils.ts`, `ExtendedAdapter.ts`
  - `SliceFileParser.ts` (chunks RIFF `cue `, Akai MPC `"atem"`, AIFF `MARK`, Octatrack `.ot`, ReCycle `.rx2`), `DwopDecompressor.ts` (REX2 DWOP)
  - `Sf2Parser.ts` + `soundfont2Writer.ts`, `SfzParser.ts`, `DecentSamplerParser.ts`, `KontaktParser.ts` (K1–K8 + decodificador NCW), `MpcXpmFormat.ts` (MPC 1.x/2.x XML + MPC 3 JSON + `.xpn`), `sampleChainWriter.ts`, `rawSamplerParsers.ts`, `RawSamplerExporter.ts`, `rawSamplerPreflight.ts`.

