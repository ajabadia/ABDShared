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

## Integración por producto
- **ABDPro008**: `orientation: 'horizontal'`, `slotCount: 4`, `collapsible: true`, `initialCollapsed: true`, montado encima del teclado. Menú **Herramientas**:
  1. `Mostrar / Ocultar Rack de Efectos (19'')` / `Show / Hide Effects Rack (19'')` (acción `toggleFxRack`; el botón LCD `FX` hace lo mismo).
  2. `Topología y Enrutado FX...` / `FX Topology & Routing...` (acción `openFxTopology`).
- **ABDMCX0X**: el chasis C++ `McxRackChassis` es un alias de `PolymorphicFxChassis` (8 bahías). Su WebUI conserva `McxRackColumn` como adaptador limpio (vertical, 8 bahías, mismos motores y faceplates compartidos) y ofrece `McxRackChassisPanelAdapter.ts` para montar el panel compartido vertical.
- Cuando un sinte corre embebido en `ABDMCX0X`, no monta ni activa su propio rack: los efectos pertenecen a `ABDMCX0X`.

## Límites
Cada archivo C++ `< 300` líneas; JS/TS/CSS `< 200` líneas; `main.js` de ABDPro008 `< 150` líneas; sin literales de color en CSS; sin JUCE en `ABDShared/Code/` ni en `ABDPro008/{dry,Source}/`.
