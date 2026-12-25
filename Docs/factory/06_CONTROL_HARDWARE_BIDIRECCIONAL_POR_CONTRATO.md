# Control Bidireccional `Hardware <-> Sintetizador` Gobernado por Contratos

> **Tipo:** Estándar de Arquitectura MIDI y Hardware · **Alcance:** Sincronización bidireccional en tiempo real y volcados entre hardware físico y plugins/standalones · **Estado:** ✅ Vigente (`2026-12-22`)

Define cómo un único puente transversal gobernado por contratos JSON reemplaza el código MIDI/SysEx específico de cada sintetizador, ampliando [THREE_TIER_HARDWARE_ARCHITECTURE.md](../integration/THREE_TIER_HARDWARE_ARCHITECTURE.md) y [02_CONTRATO_UNICO_Y_MANIFIESTO.md](02_CONTRATO_UNICO_Y_MANIFIESTO.md).

---

## 1. Principio Cero-Código por Modelo

Aunque la suite ya cuenta con perfiles ricos en `ABDShared/Contracts/` (`<modelo>.json` + `<modelo>_parameter_spec.json`), hoy muchos sintes siguen manteniendo adaptadores locales escritos a mano (`*HardwareDiscovery.js`, `*HardwareMidiOut.js`, `*MidiRouter.h`, `*SysExEngine.cpp`).

En `Synth Factory v3`, **un único motor transversal** (`UniversalHardwareBridge` en `PluginWrapper` C++20 + runtime WebMIDI/Bridge) lee ambos contratos JSON y ejecuta toda la comunicación bidireccional `Hardware <-> Sintetizador` sin código de protocolo específico dentro del repositorio del instrumento.

```mermaid
flowchart LR
    HW["Hardware Físico (MIDI In/Out)"] <-->|"RX / TX (CC, NRPN, SysEx)"| BRIDGE["UniversalHardwareBridge (Guard Anti-Eco + Throttle DIN-5)"]
    CONTRACT["<modelo>.json + <modelo>_parameter_spec.json"] -->|"Identidad, binaryPacking, Lut, realtimeSync"| BRIDGE
    BRIDGE <-->|"SPSC lock-free + CLAP Param Gestures"| DSP["FlatParamStore + Engine DSP + DAW"]
    BRIDGE <-->|"Estado sincronizado"| UI["WebUI (UnitKit v3 + SynthNavBar HW LINK)"]
```

---

## 2. Los 4 Flujos Bidireccionales Gobernados por el Contrato

| Flujo | Qué lee del contrato | Comportamiento estándar |
|---|---|---|
| **1. Descubrimiento (`midiIdentification`)** | `manufacturerIdHex`, `familyIdHex`, `modelIdHex`, `portNameMatches`, `midiDefaultDeviceIdHex` | Ejecuta *Universal Identity Inquiry* (`F0 7E 7F 06 01 F7`) con respaldo por nombre de puerto y seguimiento de `deviceId` / canal MIDI |
| **2. Tiempo Real `Sinte/DAW -> Hardware` (`TX`)** | `cc`, `nrpnMsb`/`nrpnLsb`, `binaryPacking`, `curve`/`lutId`, `wireZeroCenter`, `realtimeSync` | Traduce el valor con `CDD v2.0` (`evalDomainToWire`), compone bits compartidos cuando varios `Bit` comparten `byteOffset` y emite `CC`, `NRPN` o `SysEx` con *coalescing* y *rate-limiting* (`paramThrottleMs`) para proteger UART DIN-5 (`31,25 kbps`) |
| **3. Tiempo Real `Hardware -> Sinte/DAW` (`RX`)** | `cc`, `nrpnMsb`/`nrpnLsb`, `binaryPacking`, `sysexProtocol`, `wireZeroCenter` | Decodifica `CC`, `NRPN` o `SysEx` entrante, aplica `evalWireToDomain`, actualiza `FlatParamStore` sin bloquear audio (cola SPSC), refresca la WebUI y emite gestos de parámetro al DAW para grabar automatización desde el hardware |
| **4. Edit Buffer y Bancos (`Fetch <-> Push`)** | `bankManagement.sysexProtocol` (`encoding`, `checksumAlgorithm`, `editBufferAddressHex`, `bankBaseAddressHex`, `interMessageDelayMs`) | Lectura (`RQ1` / `requestCommandHex`) y volcado (`DT1` / `dumpCommandHex`) usando los codecs compartidos (`RAW_7BIT`, `7_TO_8_BIT`, `NIBBLE_LOW_FIRST`, `NIBBLE_HIGH_FIRST`) y checksums (`ROLAND_7BIT`, `SUM_7BIT`, `NONE`) |

---

## 3. Supresión Anti-Eco (`Loopback Guard`) y Modos `HW LINK`

Para evitar bucles MIDI infinitos cuando el hardware tiene *Local Control On* o *Soft Thru* activo, el puente aplica una ventana de supresión anti-eco por parámetro (`echoSuppressionWindowMs`, `80 ms` por defecto):

- Todo cambio recibido por **`RX`** actualiza el DSP, la UI y la automatización DAW, pero **bloquea su reemisión por `TX`** hacia el mismo puerto hardware durante esa ventana.
- Todo cambio originado en la **UI o el DAW** se marca como origen host y se emite por **`TX`** respetando `paramThrottleMs` (fusionando ráfagas rápidas de un mismo control en su último valor).

El selector estándar `HW LINK` en `SynthNavBar` ofrece cuatro modos declarativos sin programación adicional:

| Modo | Comportamiento |
|---|---|
| **`Off`** | Sin tráfico MIDI hacia/desde hardware emparejado |
| **`RX Only`** | El hardware real controla al sintetizador software y graba automatización en el DAW |
| **`TX Only`** | El sintetizador software actúa como programador/controlador del hardware (estilo PG-1000 / PG-800) |
| **`Mirror Bidirectional`** | Sincronización bidireccional completa en tiempo real + acciones *Pull from HW* y *Push Edit Buffer* |

---

## 4. Ampliación del Esquema (`realtimeSync` en `hardware_profile.schema.json`)

En Fase `F2.3`, `hardware_profile.schema.json` incorpora el bloque opcional `realtimeSync` para gobernar cada modelo sin código ad-hoc:

```json
"realtimeSync": {
  "txProtocol": "SYSEX_ADDRESSED",
  "rxEnabled": true,
  "addressEncoding": "ROLAND_3BYTE_7BIT",
  "paramThrottleMs": 12,
  "echoSuppressionWindowMs": 80,
  "localControlOffSysExHex": "F0 41 00 14 12 01 00 00 00 7F F7"
}
```

- **`txProtocol`:** `CC`, `NRPN_14BIT`, `SYSEX_ADDRESSED` o `SYSEX_PARAM_CHANGE`.
- **`addressEncoding`:** `ROLAND_3BYTE_7BIT`, `LINEAR_2BYTE` o `DIRECT_OFFSET`.
- **`paramThrottleMs` y `echoSuppressionWindowMs`:** ajustan la cadencia DIN-5 y la ventana anti-eco según el firmware de cada máquina.
