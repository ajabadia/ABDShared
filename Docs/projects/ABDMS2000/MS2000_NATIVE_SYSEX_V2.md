# Formato Nativo SysEx v2 de `ABDMS2000` (`0x7D 0x0A`)

> **Tipo:** Proyecto (especificación de formato de producto) · **Alcance:** `ABDMS2000` (`modelId 0x0A`, contrato `abd-sm002`) · **Estado:** ✅ Referencia vigente (`2026-12-21`)  
> **Protocolo común de la suite:** [ABDSYNTHS_SYSEX_SPEC.md](../../specs/ABDSYNTHS_SYSEX_SPEC.md).

Este documento recoge la memoria nativa de `ABDMS2000` y su coexistencia con el formato físico Korg MS2000, extraídas del protocolo general `0x7D`.

---

## 1. El Bloque Nativo (`MS2000ProgramData`, 384 B v2)

Memoria interna del sintetizador `ABDMS2000` (no del hardware Korg). La codificación sigue el `ParameterRegistry` (`Contracts/abd_sm002.json`): un byte por cada parámetro marcado `sysex != false` (253 bytes, último en `0x10A`).

| Offset | Bytes | Contenido |
|---|---:|---|
| `0x000` | 12 | **Nombre del programa** (ASCII, relleno con espacios) |
| `0x00C` | 1 | Byte de voz empaquetado (`voiceMode`, `unisonDetune`, `portamentoTime`, `portamentoOn`) |
| `0x00D` | 1 | Reservado |
| `0x00E` | 253 | **Parámetros** en su `sysexOffset` (`0x00E + offset`: Timbre 1 y 2, velocidades, escala/split y Mod Sequencer) |
| `0x10B` | 117 | Reservado (hasta `0x17F`) |

| Versión | Tamaño desempaquetado | Contenido |
|---|---:|---|
| `v1` | `128 B` (trama `152 B`) | Solo Timbre 1 + voz (lectura retrocompatible; el resto carga valores por defecto). |
| **`v2`** | **`384 B` (trama `444 B`)** | Timbre 1 y 2, velocidades, escala/split/reparto de voces y los `3×16` pasos por timbre. |

---

## 2. Dos Formatos, Nunca Mezclados (`F0 42 3n 58` vs `F0 7D 0A`)

| Aspecto | MS2000 real (Korg) | Preset nativo (`ABDMS2000`) |
|---|---|---|
| Cabecera | `F0 42 3n 58` | `F0 7D 0A` |
| Programa desempaquetado | `254 B` (`2×108` timbre + global) | `384 B` v2 (o `128 B` v1) |
| Trama dump | `297 B` (`…40` + `291` + `F7`) | `444 B` (`…40` + `439` + `F7`) |
| Qué modela | Vocabulario del hardware | Todo el motor (`Timbre 2`, velocidades, extras) |

Reglas de despacho en `ABDMS2000/Source/MIDI/SysExManager.cpp`:
1. **`F0 7D 0A`** se reconoce **antes** que Korg: desempaqueta bloques de `384 B` (o `128 B` v1).
2. **`F0 42 3n 58`**:
   - `0x40` de `254 B`: programa real aplicado con el mapa de hardware, preservando bytes `unmodelled()` para devolverlos intactos al equipo.
   - `0x4C`: All Data Dump (`N` programas de `254 B`, desempaquetado como flujo único).
   - `0x10` / `0x0E`: peticiones contestadas con la misma cabecera que preguntó (`F0 7D 0A` vs `F0 42 3n 58`).
   - `0x23` / `0x24`: acuse `WriteCompleted` / `WriteError` (nunca se contesta).

> **Regla de oro:** el preset propio nunca lleva cabecera Korg y el volcado del equipo nunca lleva cabecera `0x7D`.

---

## 3. Contrato en `ABDShared` y Rutas de Referencia

- **Contrato Bank Manager:** `ABDShared/Code/BankManager/Contracts/Models/korg-ms2000.ts` (`abd-sm002`, `sysexManufacturerId: [0x7D]`, `sysexModelId: { offset: 2, values: [0x0A] }`).
- **Codec C++ compartido:** `ABDShared/Code/HardwareDrivers/SysExCodec.{h,cpp}` (`pack8to7` / `unpack7to8`).
- **Implementación de producto:** `ABDMS2000/Source/MIDI/ABDSynthsSysEx.h`, `ABDMS2000/Source/MIDI/SysExManager.cpp`, `ABDMS2000/Source/MIDI/MS2000ProgramData.h`.
- **Pendiente de hardware:** verificar frente a un Korg MS2000 físico la aceptación de volcados `0x0E` convertidos desde memoria nativa cuando no se recibió un `0x4C` previo.
