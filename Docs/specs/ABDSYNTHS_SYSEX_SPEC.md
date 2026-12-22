# Protocolo SysEx Propietario ABDSynths (`F0 7D <modelId>`)

> **Tipo:** Especificación · **Alcance:** Protocolo de cable SysEx de la suite ABDSynths (`F0 7D <modelId>`) y codec 7→8 (`Code/HardwareDrivers/SysExCodec.h`) · **Estado:** ✅ Vigente (`2026-12-21`, sobrecargas `std::span` zero-alloc en `SysExCodec`)
>
> **Decisión relacionada:** [`ADR-004-2026-specs-cdd-wire-bipolar.md`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md).  
> **Layout específico de `ABDMS2000` (384 B v2 / v1):** [`MS2000_NATIVE_SYSEX_V2.md`](../projects/ABDMS2000/MS2000_NATIVE_SYSEX_V2.md).

---

## 1. Propósito del Protocolo (`0x7D`)

Los bloques nativos de los sintetizadores ABDSynths incluyen capacidades extendidas (multi-timbre, matrices de modulación, secuenciadores internos) que no caben en los volcados SysEx del hardware original. Emitir un bloque nativo con la cabecera del fabricante físico provocaría corrupción en equipos reales y en el parser del Bank Manager.

Por eso el formato propio viaja identificado como **fabricante ABDSynths (`0x7D`), modelo propio (`<modelId>`)**:

- **Fabricante `0x7D`**: reservado por la especificación MIDI 1.0 para uso **no comercial / educativo**. Si ABDSynths se comercializa, debe registrarse un ID de 3 bytes (p. ej. `00 20 xx`) y migrar las cabeceras.
- **Modelo `<modelId>`**: asignado por producto desde los contratos de `Code/BankManager/Contracts/` (p. ej. `0x0A` para `ABDMS2000`).

## 2. Tramas del cable

```
F0 7D <modelId> [comando] [payload 7→8] F7
```

| Bytes | Contenido |
|---|---|
| `F0` | Exclusive Status |
| `7D` | Fabricante ABDSynths (no comercial/educativo) |
| `<modelId>` | Identificador de modelo (ej. `0x0A` = ABD MS2000) |
| `[comando]` | Sub-status (tabla §2.1) |
| `[payload]` | Datos empaquetados 7→8 (§2.2) |
| `F7` | End of Exclusive |

### 2.1 Comandos (sub-status)

| Código | Nombre | Uso |
|---|---|---|
| **`0x40`** | **Program Data Dump** | Un preset nativo del modelo. |
| **`0x4C`** | **All Data Dump** | La memoria completa: N bloques nativos consecutivos. |
| `0x10` | Program Dump Request | Petición de un preset (5 B, sin payload). |
| `0x0E` | All Data Dump Request | Petición de la memoria completa (5 B, sin payload). |
| **`0x23`** | **Write Completed (ACK)** | Confirmación: el bloque de un `0x40`/`0x4C` quedó guardado (5 B, sin payload). |
| **`0x24`** | **Write Error (NACK)** | El bloque llegó pero no se pudo guardar (5 B, sin payload). |

### 2.1.1 Acuse de escritura (`0x23`/`0x24`)

```
F0 7D <modelId> 23 F7   // Write Completed
F0 7D <modelId> 24 F7   // Write Error
```

- **Cuándo sale:** el receptor de un `0x40`/`0x4C` contesta `0x23` si guardó el bloque o `0x24` si falló el desempaquetado o la validación de tamaño. Siempre **después** del dump, nunca dentro.
- **Nunca se contesta un acuse:** un `0x23`/`0x24` con payload se rechaza y no se interpreta como preset.

### 2.2 Empaquetado 7→8 (`Code/HardwareDrivers/SysExCodec.h`)

> **Zero-Allocation `std::span` (`ADR-004`):** `abd::hw::SysExCodec` mantiene las sobrecargas heredadas `std::vector<uint8_t>&` y ofrece sobrecargas `noexcept` sin asignaciones sobre `std::span<const uint8_t>` / `std::span<uint8_t>` (`pack8to7`, `unpack7to8`, `pack8to7Korg`, `unpack7to8Korg`, más `maxPackedSize` / `maxUnpackedSize`), verificadas con `RtAllocationGuard` en `ABDShared_P4Core_Tests`. Ver [`ADR-004`](../decisions/ADR-004-2026-specs-cdd-wire-bipolar.md).

El codec compartido (`Code/HardwareDrivers/SysExCodec.h`) soporta los dos órdenes de bits colectores usados en la familia:
- **Orden canónico (`pack8to7` / `unpack7to8`):** el bit `i` del byte colector es el MSB del byte `i` (usado por `F0 7D`, DeepMind y `Pro-800`).
- **Orden Korg (`pack8to7Korg` / `unpack7to8Korg`):** el bit `6-j` del byte colector es el MSB del byte `j` (usado por volcados reales de fábrica Korg MS2000 / microKORG).
- **Sin relleno obligatorio en el último grupo parcial:** `packedSize(n) = floor(n/7) * 8 + (n mod 7 != 0 ? 1 + (n mod 7) : 0)`.

---

## 3. Especificaciones de Modelo

- **ABDMS2000 (bloque nativo v2 de 384 B, v1 de 128 B y despacho dual con Korg `F0 42 3n 58`):** ver [`MS2000_NATIVE_SYSEX_V2.md`](../projects/ABDMS2000/MS2000_NATIVE_SYSEX_V2.md).
