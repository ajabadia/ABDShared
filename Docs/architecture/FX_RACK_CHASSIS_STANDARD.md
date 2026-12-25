# Estándar Unificado de Rack FX 19"

> **Tipo:** Estándar · **Alcance:** Toda la suite `ABDSynths` (sintes standalone y host `ABDMCX0X`) · **Estado:** ✅ Vigente (`2026-12-21`)  
> **Catálogo y faceplates:** [FX_FACEPLATES_AND_MODAL_INTEGRATION.md](../integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) y [EFECTOS_CATALOGO_EMULACION.md](../dsp/EFECTOS_CATALOGO_EMULACION.md).

El Armario Rack 19" polimórfico vive en `ABDShared` y es el estándar aséptico de toda la suite.

## Motor C++ (`ABDShared/Code/DspEffects/`)
- `PolymorphicFxSlot.h`: catálogo de motores `PolymorphicFxEngine` (0..30, 90..94) y mapeo `algoId` -> motor.
- `PolymorphicFxChassis.{h,cpp}`, `PolymorphicFxChassisParams.cpp`, `PolymorphicFxChassisProcess.cpp`, `PolymorphicFxChassisJson.cpp`.
- Constructor `PolymorphicFxChassis(int slotCount = 8)` con `slotCount` de 1 a 8.
- Topologías `Parallel`, `Cascade`, `Hybrid`, `Serial`, `ParallelPairs`, más `MasterSafetyLimiter`.
- Si todas las bahías están vacías o en bypass, no se procesa ninguna bahía y la señal pasa directa; si `limiterEnabled` está activo, `MasterSafetyLimiter` se aplica igualmente (igual en Loop y Multibus). Con el limitador apagado el passthrough es bit-exacto.
- Estado completo (bahías, algoritmos, parámetros, mutes, topología, limiter) en JSON (`toJsonString` / `fromJsonString` o `serializeJson` / `deserializeJson`). Nunca en SysEx.

## Componente WebUI (`ABDShared/Components/MultiBusFxRack/FxRackChassisPanel.js`)
Opciones principales:
- `orientation`: `'horizontal' | 'vertical'`.
- `slotCount`: `4` (sintes monotímbricos como Pro008) u `8` (ABDMCX0X).
- `collapsible`: `boolean`; en horizontal `initialCollapsed` es `true` por defecto.
- `collapsedLabel`: por defecto `'EFFECTS RACK'`.
- `lockedSlots`: `boolean` (`false` por defecto); si es `true`, fija los efectos de las bahías ocultando los botones de eliminar (`✕`) y enrutado por bahía.
- `showTopology`: `boolean` (`true` por defecto); si es `false`, oculta el botón `TOPOLOGÍA` cuando la topología es fija.
- Callbacks: `onOpenTopology`, `onOpenFaceplate(bayIdx)`, `onPickEffect(bayIdx, chosen)`, `onRemoveEffect(bayIdx)`, `onToggleBypass(bayIdx, bypass)`, `onChangeSendTarget(bayIdx, target)`.

Comportamiento:
- `+ BAHÍA N: AÑADIR EFECTO` abre `FxPickerModal` compartido con el catálogo universal de 95 algoritmos en `multiBusFxRegistry.js` (56 algoritmos base heredados de `ABDEep` + extensiones Roland, Korg, Akai, Virus, Neuron y WDF).
- `► FACEPLATE` (o la miniatura) abre el faceplate 19" flotante del efecto.
- `TOPOLOGÍA` abre `MultiBusFxRackModal` conectado a `getRackSlots`, `getSendTargets` y `onOpenFaceplate` (`enableSidechainConfig: false` en sintes monotímbricos).
- CSS tokenizado en `fxRackChassisPanel.css`, sin colores literales.

## Regla de Disposición Estándar (4 vs. 8 bahías)
- **Solo si el instrumento utiliza Rack FX 19''** (opcional según arquitectura del sinte):
  - **4 slots (`slotCount: 4`)**: `orientation: 'horizontal'`, `collapsible: true`, montado **encima del teclado**.
  - **Hasta 8 slots (`slotCount: 8`)**: `orientation: 'vertical'`, montado **a la derecha** del panel principal (como en `ABDMCX0X`).
- **Excepción ABDModular (`fx_rack_io`)**: 8 bahías en **horizontal** (`orientation: 'horizontal'`), `collapsible: true`, `initialCollapsed: true`, montado **encima del teclado** (debajo del parche, como en `ABDRMC303`). No cumple la regla de 8 bahías en vertical. Es la única excepción y solo aplica a `fx_rack_io`.

## Excepción ABDModular — `fx_rack_io`
- **Qué es:** un rack FX externo para el patch. El módulo solo conecta el patch con el rack y no procesa audio por su cuenta. Usa `PolymorphicFxChassis` (8 bahías, 5 topologías, JSON, `MasterSafetyLimiter`).
- **Módulo:** `fx_rack_io`, familia `fx`, 16 HP, 16 jacks de audio, sin CV, perfil `desktop_only` (no va a Axoloti ni Ksoloti). Una sola instancia por patch: si hay dos, solo se conecta la primera.
- **Panel:** `FxRackChassisPanel` con `orientation: 'horizontal'`, `slotCount: 8`, `collapsible: true`, `initialCollapsed: true`, etiqueta `EFFECTS RACK`. Reutiliza `FxPickerModal`. No crear un panel nuevo.
- **Modos:** Loop (estéreo `in_l/in_r` -> `processStereo()` -> `out_l/out_r`, 8 bahías con topología) y Multibus (4 envíos mono `send_1..4` -> bahías 1..4 con `processSlot()` -> retornos estéreo `ret_1l/1r..ret_4l/4r` + dry -> limitador). En Multibus las bahías 5 a 8 duermen y el selector de topología se ve bloqueado.
- **Guardado:** el estado del chasis vive en el JSON del patch `.abdmod`, en la clave de primer nivel `fxRack`, junto a `rack`, `cables` y `macros`. Sin el módulo no se ve el rack. Al quitar el módulo se borra el rack.
- **Diseño de referencia:** [`PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md`](../status/PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md), sección 8.

## Topologías en Loop (`processStereo()`, 8 bahías)

Fija el comportamiento de `PolymorphicFxChassis::processStereo()`, que es el que usa `fx_rack_io` cuando `mode` es Loop (0). No cambia el formato del patch: `chassis.topology` sigue siendo un número de `0` a `4` y las bahías siguen siendo `idx` de `0` a `7` (en la UI, B1..B8).

Reglas comunes:
- El proceso es estéreo y por parejas L/R con el mismo recorrido. El bloque se trocea en tramos de hasta 256 muestras (`kMaxChunk`); los efectos conservan su estado entre tramos. La salida sustituye al buffer de entrada.
- Una bahía está **viva** solo si tiene motor distinto de `Bypass` y `bypass` está a 0. Las bahías vacías o en bypass se saltan: no procesan ni actualizan estado.
- Si no hay ninguna bahía viva, `processStereo()` no recorre bahías: deja la señal directa y aplica el limitador si `limiterEnabled` está activo, igual que Multibus (con el limitador apagado el passthrough es bit-exacto). Si el `bypass` del módulo `fx_rack_io` está activo en Loop, el módulo devuelve la entrada directamente. El parámetro `dry` del módulo y los envíos/retornos no intervienen en Loop; la mezcla dry/wet es la de cada bahía (`slot.mix`).
- El campo `chain` de una bahía no cambia el recorrido en Loop: lo fija la topología.
- **Combinación en paralelo:** para un conjunto de ramas sobre la señal de entrada de la etapa (`in`), cada rama con al menos una bahía viva se procesa desde `in` y aporta su diferencia `rama(in) - in`. La salida es `in + (1/N) * suma(diferencias)`, donde `N` es el número de ramas vivas. Si una rama tiene varias bahías, se recorren en serie dentro de la rama. Si ninguna rama está viva, la etapa devuelve `in`. Con una sola rama viva, la salida de la etapa coincide con la salida de esa rama.
- Al final del bloque completo, si `limiterEnabled` está activo, `MasterSafetyLimiter` procesa la salida una sola vez, también cuando no hay bahías vivas. El limitador no forma parte del recorrido de las bahías.

En la tabla, `→` es serie (la salida alimenta la siguiente bahía) y `||` es combinación en paralelo según la regla anterior. El orden de las bahías es siempre B1 a B8 (`idx` 0 a 7).

| `topology` | Nombre | Recorrido de las 8 bahías | Detalle exacto |
|---:|---|---|---|
| `0` | `Parallel` | `B1 || B2 || B3 || B4 || B5 || B6 || B7 || B8` | Ocho ramas independientes sobre la entrada. Cada bahía viva procesa la entrada original; `N` es el número de bahías vivas (cada rama tiene una sola bahía). Las bahías vacías o en bypass no cuentan en `N`. |
| `1` | `Cascade` | `(B1 || B2) → (B3 || B4) → (B5 || B6) → (B7 || B8)` | Cuatro etapas en serie. En cada etapa, las dos bahías de la pareja se combinan en paralelo sobre la salida de la etapa anterior. Si una pareja no tiene bahías vivas, su etapa devuelve la entrada de esa etapa sin cambios. La salida es la de la cuarta pareja. |
| `2` | `Hybrid` | `(B1 || B2 || B3 || B4) → B5 → B6 → B7 → B8` | Primero se combinan en paralelo B1 a B4 sobre la entrada (`N` = número de bahías vivas entre B1 y B4). Después B5, B6, B7 y B8 se encadenan en serie sobre el resultado de ese bloque; las que estén vacías o en bypass se saltan. |
| `3` | `Serial` | `B1 → B2 → B3 → B4 → B5 → B6 → B7 → B8` | Cadena completa en orden. Cada bahía viva procesa el resultado de la anterior; una bahía saltada deja pasar la señal sin cambios. La salida es la de la última bahía viva. |
| `4` | `ParallelPairs` | `(B1 → B2) || (B3 → B4) || (B5 → B6) || (B7 → B8)` | Cuatro ramas independientes sobre la entrada original. Cada rama recorre su pareja en serie (B1→B2, B3→B4, B5→B6, B7→B8) y se combina en paralelo con las demás. Una pareja cuenta en `N` si al menos una de sus dos bahías está viva; si ambas están vacías o en bypass, la pareja no cuenta. |

## Dos Modelos de Integración FX (Canónicos Internos vs. Rack Añadido / Multi-Bus)
1. **Efectos Canónicos Internos (`ABDRMC303`, `ABDRD50`):**
   - `orientation: 'horizontal'`, `slotCount: 3`, `lockedSlots: true`, `showTopology: false`.
   - Los efectos son parte fija del motor DSP interno del hardware original: no se añaden ni quitan algoritmos y su enrutamiento propio (p. ej. `Output Mode` 0..3 del D-50) vive en el faceplate del efecto y en el bloque maestro del synth, no en `MultiBusFxRackModal`.
   - **Sin pestaña FX redundante:** los controles rápidos van en los bloques de la pestaña principal (`Síntesis LA` / `Tone`) y los controles completos en los faceplates del Rack FX (usando `skin: 'pg1000'` con faders verticales cuando corresponda a la estética hardware, como en las 4 faceplates Roland LA-50).
   - **Embebido en `ABDMCX0X`:** los efectos internos del motor corren **por libre dentro de la pista** antes de entrar al mezclador y a los envíos del Rack 19'' global de `ABDMCX0X`; por ello `ABDMCX0X` no monta el rack inferior del sinte.
2. **Rack Añadido / Multi-Bus Libre (`ABDPro008`, `ABDMCX0X`):**
   - `lockedSlots: false`, `showTopology: true`, `onOpenTopology` -> `MultiBusFxRackModal`, bahías libres con `FxPickerModal` (para sintes sin FX hardware propios o envíos globales de mesa).

## Integración por producto
- **ABDPro008**: `orientation: 'horizontal'`, `slotCount: 4`, `collapsible: true`, `initialCollapsed: true`, `lockedSlots: false`, `showTopology: true`, montado encima del teclado. Menú **Herramientas**:
  1. `Mostrar / Ocultar Rack de Efectos (19'')` / `Show / Hide Effects Rack (19'')` (acción `toggleFxRack`; el botón LCD `FX` hace lo mismo).
  2. `Topología y Enrutado FX...` / `FX Topology & Routing...` (acción `openFxTopology`).
- **ABDRMC303**: `orientation: 'horizontal'`, `slotCount: 3`, `collapsible: true`, `initialCollapsed: true`, `lockedSlots: true`, `showTopology: false` (`roland_jv_reverb`, `roland_jv_chorus`, `roland_gs_delay`), sin pestaña FX aparte.
- **ABDRD50**: `orientation: 'horizontal'`, `slotCount: 3`, `collapsible: true`, `initialCollapsed: true`, `lockedSlots: true`, `showTopology: true` con `onOpenTopology` -> `MultiBusFxRackModal` (`inputMode: 'single'`, `enableSidechainConfig: false`) sincronizado con `outputMode`, faceplates con `skin: 'pg1000'` (`roland_tone_eq`, `roland_multi_chorus`, `roland_boss_reverb` / `roland_mt32_reverb`), botón LCD `FX` alterna el rack y sin pestaña FX redundante.
- **ABDMCX0X**: el chasis C++ `McxRackChassis` es un alias de `PolymorphicFxChassis` (8 bahías). Su WebUI conserva `McxRackColumn` como adaptador limpio (vertical, 8 bahías, mismos motores y faceplates compartidos) y ofrece `McxRackChassisPanelAdapter.ts` para montar el panel compartido vertical.
- **ABDModular**: módulo `fx_rack_io` con el rack externo de 8 bahías en horizontal, colapsado encima del teclado (`EFFECTS RACK`). Es la excepción a la regla de 8 bahías en vertical; ver "Excepción ABDModular".
- Cuando un sinte corre embebido en `ABDMCX0X`, no monta ni activa su propio rack: los envíos pertenecen a `ABDMCX0X` y los FX internos del sinte (si los tiene) se editan en sus bloques/drawer.

## Límites
Cada archivo C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; punto de entrada `main.js` de sinte `< 150` líneas; `0` literales de color (`#hex`/`rgb`/`rgba`) en CSS; `0 %` JUCE en `ABDShared/Code/` ni en nuevos targets `{dry,Source}/`.
