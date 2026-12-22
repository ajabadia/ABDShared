# Especificación SysEx y CC — Roland AIRA Modular

> **Tipo:** Especificación · **Alcance:** Protocolo USB MIDI SysEx (`RQ1`/`DT1`) y CC para la serie Roland AIRA Modular (`Bitrazer`, `Demora`, `Torcido`, `Scooper`) · **Estado:** ✅ Vigente (`2026-12-21`)
>
> **Protocolos de captura y excitación de `ABDAudioLab`:** [`HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md`](../../projects/ABDAudioLab/HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md).

### 1.1 Identificadores de Modelo (Model IDs)
* **Bitrazer**: `0x15`
* **Demora**: `0x16`
* **Torcido**: `0x17`
* **Scooper**: `0x18`

### 1.2 Estructura de Mensajes SysEx Roland

#### A. Data Request 1 (`RQ1` — Petición de Volcado)
Permite solicitar el volcado del estado de parámetros o módulos del hardware:
```
F0 41 10 00 00 00 [ModelID] 11 aa bb cc dd ss tt uu vv [Checksum] F7
```
* `aa bb cc dd`: Dirección de memoria base (4 bytes).
* `ss tt uu vv`: Tamaño de bloque solicitado (4 bytes).
* `Checksum`: `(128 - (sum(aa..vv) % 128)) & 0x7F`.

#### B. Data Set 1 (`DT1` — Escritura de Parámetros)
Permite modificar parámetros, cargar submódulos o conectar cables virtuales:
```
F0 41 10 00 00 00 [ModelID] 12 aa bb cc dd [Data...] [Checksum] F7
```
* `aa bb cc dd`: Dirección de memoria de destino (4 bytes).
* `Data`: Bytes de configuración a escribir.
* `Checksum`: `(128 - (sum(aa..data) % 128)) & 0x7F`.

### 1.3 Mapa de Direcciones de Memoria y Validación Normativa de Checksum (RX)

**Regla normativa de recepción (RX):** Todo mensaje `RQ1` (`0x11`) o `DT1` (`0x12`) recibido debe validar el checksum Roland `(128 - (sum(bytes_datos) % 128)) & 0x7F` **antes** de modificar el estado o el motor. Cualquier trama con checksum inválido o longitud truncada debe descartarse de forma silenciosa registrando el error en telemetría.

| Dirección Hex | Descripción | Rango / Valores |
|---|---|---|
| `10 00 00 01` .. `08` | Parámetros del Módulo Principal (Main Module) | `0..127` (LPF/HPF, Bypass, Sample Rate, Cutoff, etc.) |
| `10 10 00 00` | Submódulo Slot 1: Tipo | `00H` (Empty) a `1FH` (Catálogo de 31 submódulos) |
| `10 10 00 01` .. `04` | Submódulo Slot 1: Parámetros 1 a 4 | `0..127` |
| `10 10 00 05` .. `09` | Submódulo Slot 2: Tipo y Parámetros 1 a 4 | — |
| `10 10 00 0A` .. `0E` | Submódulo Slot 3: Tipo y Parámetros 1 a 4 | — |
| `10 10 00 0F` .. `13` | Submódulo Slot 4: Tipo y Parámetros 1 a 4 | — |
| `10 10 00 14` .. `18` | Submódulo Slot 5: Tipo y Parámetros 1 a 4 | — |
| `10 10 00 19` .. `1D` | Submódulo Slot 6: Tipo y Parámetros 1 a 4 | — |
| `10 20 [ss] [dd]` | **Ruteo de Cable Virtual**: Conecta fuente `ss` con destino `dd` | `0` = Desconectar, `1` = Conectar |
| `10 21 00 00` .. `1D` | Atenuación / Condición de Cable Virtual | `0..127` |

#### Tabla de Fuentes (`ss`) y Destinos (`dd`) para Cables Virtuales:
* **Fuentes (`ss`)**:
  * `0x00`: Input 1 | `0x01`: Input 2
  * `0x02`..`0x07`: GRF Knobs 1 a 6
  * `0x08`..`0x09`: Main Module Output 1 y 2
  * `0x0A`..`0x15`: Submódulos 1 a 6 (Salidas 1 y 2 de cada slot)
* **Destinos (`dd`)**:
  * `0x00`: Output 1 | `0x01`: Output 2
  * `0x02`..`0x09`: Main Module Inputs 1 a 8
  * `0x0A`..`0x21`: Submódulos 1 a 6 (Entradas 1 a 4 de cada slot)

### 1.4 Mapeo MIDI Continuous Controller (CC)
* Perillas físicas **GRF 1 a 6**: Mapeadas a los controladores estándar **CC 11 a 16** (Canal MIDI 1 por defecto).

---

## 2. Protocolos Generales de Captura y Excitación (`ABDAudioLab`)

Los protocolos genéricos de control MIDI CC, operador manual Eurorack, respaldo por audio FSK y secuencias de excitación de fase 20 viven en [`HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md`](../../projects/ABDAudioLab/HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS.md).
