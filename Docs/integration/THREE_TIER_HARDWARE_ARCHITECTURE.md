# Arquitectura Hardware en Tres Niveles (`Three-Tier Hardware Architecture`)

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`Contracts/*.json`, `Code/HardwareDrivers/`, `Code/SynthCore/NrpnCodec.h`, `Code/HardwareMidiDetect/`, `ABDAudioLab`, `ABDBankManager`) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Arquitectura en Tres Niveles (0 % JUCE)

Para garantizar **cero duplicación** entre sintetizadores virtuales, el gestor unificado de bancos (`ABDBankManager`) y el laboratorio autónomo de perfilado (`ABDAudioLab`), la suite estructura la comunicación con hardware en tres niveles desacoplados:

```text
NIVEL 0 — Fuente Única de la Verdad (ABDShared/Contracts/*.json)
  • hardware_profile.schema.json + <modelo>.json + <modelo>_parameter_spec.json
  • Identidad MIDI (Universal Identity Inquiry), bankManagement, funciones analíticas
          │
          ▼
NIVEL 1 — Drivers y Detección C++20 Headless (ABDShared/Code/)
  • Code/HardwareDrivers/: HardwareMidiTransport.h, SysExCodec.h, CasioNibbleCodec.h,
                           MidiLearnCore.h, RoutingValidator.h
  • Code/SynthCore/NrpnCodec.h (codificación/decodificación NRPN 14-bit)
  • Code/HardwareMidiDetect/: HardwareContract.h, MidiHardwareBackend.h,
                              LibreMidiHardwareBackend.h
          │
          ▼
NIVEL 2 — Hidratación y Fachadas de Aplicación
  • HardwareProfileHydrator (hidratación runtime sin tablas hardcodeadas)
  • Fachadas WebUI / ABDAudioLab / ABDBankManager (WebMidiService + WebMidiDiscovery)
```

---

## 2. Nivel 0: Contratos JSON Canónicos (`ABDShared/Contracts/`)

Cada modelo de hardware se describe mediante `ABDShared/Contracts/<hardware_id>.json` validado contra `hardware_profile.schema.json`:

- **`identity`:** `manufacturerId`, `familyId`, `modelId`, `usbPortPatterns` para emparejar puertos MIDI sin SysEx.
- **`communication`:** `midiChannel`, `sysexDeviceId`, `dt1AddressBase`.
- **`bankManagement`:** `bankCapacity`, `banksCount`, `programsPerBank`, `patchDataSize`, `patchNameMaxLength`, `categories`, `addressingFormat`, `compatibleModels` y `sysexProtocol` (`manufacturerIdHex`, `dumpCommandHex`, `requestCommandHex`, `checksumAlgorithm`, `encoding`).
- **`functions` y `controls`:** bloques analíticos (`SpectrumFilter`, `TimeDynamic`, `WaveShaper`, `WienerHammerstein`) y límites útiles (`minNormalized`, `maxNormalized`, `midiCc`).

---

## 3. Nivel 1: Drivers, Codecs y Detección (`Code/`)

### 3.1 `Code/HardwareDrivers/`
- **`HardwareMidiTransport.h`:** abstracción pura C++20 de transporte MIDI sin dependencias JUCE.
- **`SysExCodec.h`:** empaquetado/desempaquetado universal 7-to-8 bit (Korg, Roland, Yamaha) y utilidades de trama SysEx.
- **`CasioNibbleCodec.h`:** codificación/decodificación nibble para volcados Casio CZ.
- **`MidiLearnCore.h`:** núcleo de aprendizaje MIDI CC/NRPN reutilizable.
- **`RoutingValidator.h`:** validación topológica de ruteo modular (bloqueo de bucles directos y validación de `typeId` permitidos).

### 3.2 `Code/SynthCore/NrpnCodec.h`
- Máquina de estados bidireccional para secuencias NRPN de 14 bits (CC 99/98 MSB/LSB + CC 6/38 Data Entry MSB/LSB).

### 3.3 `Code/HardwareMidiDetect/`
- **`HardwareContract.h`:** representación C++ de los criterios de identidad de `Contracts/*.json`.
- **`MidiHardwareBackend.h` / `LibreMidiHardwareBackend.h`:** detección reactiva multiplataforma sobre `libremidi` mediante *Universal Identity Inquiry* (`F0 7E <deviceId> 06 01 F7` -> `06 02`) y fallback por `usbPortPatterns`.

---

## 4. Nivel 2: `HardwareProfileHydrator` y Fachadas WebUI

- **`HardwareProfileHydrator`:** hidrata en runtime los contratos `Contracts/*.json` para `ABDAudioLab`, `ABDMCX0X` y los instrumentos standalone sin código específico por modelo.
- **WebUI (`WebMidiService` + `WebMidiDiscovery`):** expone detección y envío/recepción MIDI hardware en navegador y `PluginWrapper` consumiendo los mismos contratos.

---

## 5. Integración de un Nuevo Dispositivo Hardware

1. **Crear Contrato JSON:** añadir `ABDShared/Contracts/<nuevo_dispositivo>.json` y validarlo contra `hardware_profile.schema.json` (`ABDAudioLab_Cli contract validate`).
2. **Verificar Detección y Codec:** comprobar la identificación en `Code/HardwareMidiDetect/` (Universal Identity Inquiry o `usbPortPatterns`) y, si usa un empaquetado SysEx estándar, reutilizar `SysExCodec.h` / `CasioNibbleCodec.h` / `NrpnCodec.h`.
3. **Reglas de desacoplamiento en perfilado:**
   - Cero lógica específica de modelo en `ABDAudioLab` o `PluginWrapper`; toda la semántica proviene del contrato.
   - Respetar `settlingTimeMs` tras cambios de parámetro o volcados SysEx antes de capturar audio.
   - Auditar determinismo (*DeterministicAfterReset* vs *Stochastic*) antes de calibrar LUTs.

---

## Documentos Relacionados

- [Control Hardware Bidireccional por Contrato](../factory/06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md)
- [Guía de Integración de Motores ISoundEngine](SYNTH_ENGINE_INTEGRATION_GUIDE.md)
- [Especificación SysEx ABDSynths](../specs/ABDSYNTHS_SYSEX_SPEC.md)
