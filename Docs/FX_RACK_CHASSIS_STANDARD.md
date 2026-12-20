# Estándar Unificado de Rack FX 19"

El Armario Rack 19" polimórfico vive en `ABDShared` y es el estándar aséptico de toda la suite.

## Motor C++ (`ABDShared/Code/DspEffects/`)
- `PolymorphicFxSlot.h`: catálogo de motores `PolymorphicFxEngine` (0..30, 90..94) y mapeo `algoId` -> motor.
- `PolymorphicFxChassis.{h,cpp}`, `PolymorphicFxChassisParams.cpp`, `PolymorphicFxChassisProcess.cpp`, `PolymorphicFxChassisJson.cpp`.
- Constructor `PolymorphicFxChassis(int slotCount = 8)` con `slotCount` de 1 a 8.
- Topologías `Parallel`, `Cascade`, `Hybrid`, `Serial`, `ParallelPairs`, más `MasterSafetyLimiter`.
- Si todas las bahías están vacías o en bypass, `processBlock` no toca el buffer (passthrough bit-exacto, 0% CPU).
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
- `+ BAHÍA N: AÑADIR EFECTO` abre `FxPickerModal` compartido con el catálogo completo de 56 algoritmos.
- `► FACEPLATE` (o la miniatura) abre el faceplate 19" flotante del efecto.
- `TOPOLOGÍA` abre `MultiBusFxRackModal` conectado a `getRackSlots`, `getSendTargets` y `onOpenFaceplate` (`enableSidechainConfig: false` en sintes monotímbricos).
- CSS tokenizado en `fxRackChassisPanel.css`, sin colores literales.

## Regla de Disposición Estándar (4 vs. 8 bahías)
- **Solo si el instrumento utiliza Rack FX 19''** (opcional según arquitectura del sinte):
  - **4 slots (`slotCount: 4`)**: `orientation: 'horizontal'`, `collapsible: true`, montado **encima del teclado**.
  - **Hasta 8 slots (`slotCount: 8`)**: `orientation: 'vertical'`, montado **a la derecha** del panel principal (como en `ABDMCX0X`).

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
- Cuando un sinte corre embebido en `ABDMCX0X`, no monta ni activa su propio rack: los envíos pertenecen a `ABDMCX0X` y los FX internos del sinte (si los tiene) se editan en sus bloques/drawer.

## Límites
Cada archivo C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; `main.js` de ABDPro008 `< 150` líneas; sin literales de color en CSS; sin JUCE en `ABDShared/Code/` ni en `ABDPro008/{dry,Source}/`.
