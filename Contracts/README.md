# @abdsynths/contracts

Contratos normativos de datos, esquemas JSON, especificaciones SysEx y perfiles de hardware para toda la suite **ABDSynths**.

- **Fuente Única de Verdad (SSOT):** Centraliza todos los parámetros, tablas de modulación, límites de bytes y esquemas de validación.
- **Cero dependencias:** No requiere C++, JUCE, DOM ni librerías externas.
- **Ligero:** ~60 KB comprimido (~440 KB desempaquetado).
- **Consumo universal:** Funciona con Node.js, navegadores, validadores CLI y suites de tests.

---

## Instalación

### En el Monorepo ABDSynths (`pnpm workspace`)
```json
{
  "dependencies": {
    "@abdsynths/contracts": "workspace:*"
  }
}
```

### Como dependencia Git autónoma desde GitHub
```json
{
  "dependencies": {
    "@abdsynths/contracts": "github:ajabadia/ABDShared#path:Contracts"
  }
}
```

### Desde GitHub Packages (npm registry)
```json
{
  "dependencies": {
    "@abdsynths/contracts": "^1.0.0"
  }
}
```

---

## Uso Rápido

### Carga dinámica de contratos y esquemas
```javascript
import { listContracts, listSchemas, getContract } from '@abdsynths/contracts';

// 1. Listar todos los modelos disponibles
const allModels = listContracts();
// ['casio_cz101.json', 'korg_ms2000.json', 'roland_juno106.json', ...]

// 2. Obtener la especificación de un sintetizador
const ms2000 = getContract('korg_ms2000');
console.log(ms2000.displayName, ms2000.midiIdentification, ms2000.hardwareSpecs);

// 3. Obtener un esquema JSON de validación
const hwProfileSchema = getContract('hardware_profile.schema.json');
```

### Importación estática directa por subruta (JSON ESM)
```javascript
import cz101Spec from '@abdsynths/contracts/casio_cz101.json' with { type: 'json' };
```

---

## Estructura Estándar de un Contrato de Equipo (`hardware_profile.schema.json` v2.0)

Cada equipo hardware (o softsynth emulado) se define de forma autocontenida y aséptica en su propio archivo `<fabricante>_<modelo>.json` (y su `ModelContract` en TypeScript en `Code/BankManager/Contracts/Models/`):

- **Identidad y presentación:** `id` (`snake_case`), `aliases` (`kebab-case`, p. ej. `korg-ms2000`), `displayName`, `brand`, `brandLogo`, `modelImage`, `isSoftsynth`.
- **Identificación MIDI / SysEx (`midiIdentification`):** `manufacturer`, `manufacturerIdHex` (soporta IDs de 1 byte o extendidos de 3 bytes `00 XX YY`), `modelIdHex`, `sysexHeaderHex`, `autoDetectSysEx`, `portNameMatches`.
- **Gestión de Bancos y Transporte (`bankManagement`):**
  - `bankCapacity`, `banksCount`, `programsPerBank`, `patchDataSize`, `patchNameMaxLength`, `addressingFormat` (`LETTER_NUMBER`, `NUMBER`, `BANK_PATCH`, `PRESET_ONLY`).
  - `categories`, `defaultCategory`, `compatibleModels`.
  - `sysexProtocol`: `manufacturerIdHex`, `modelIdByteHex`, `dumpCommandHex`, `requestCommandHex`, `checksumAlgorithm`, `encoding`, `modelIdOffset`, `midiDefaultChannel`, `midiDefaultDeviceIdHex`, `portNameMatches`.
  - En `ModelContract`: `transport.hardware.memoryTargets` (bancos destino del hardware físico, evitando hardcodear `A..H` en la UI) y `transport.software.systems` (`['native', 'sysex']` para modos avanzados).
- **Ficha Técnica (`hardwareSpecs`):** `year`, `type`, `synthesis`, `polyphony`, `voices`, `oscillators`, `keyboard`, `display`, `midi`, `audio`, `connections`, `effects`, `arpeggiator`, `sequencer`, `modMatrix`, `dimensions`, `weight`, `power`, `firmware`, `links` y `notes`. Vive **dentro del contrato de cada equipo** (sin catálogos globales monolíticos).
- **Regla de asépsis por instrumento:** Cada sintetizador embebido (`ABDEep`, `ABDMS2000`, `ABDCZ101`, `ABDJUNiO601`, `ABDModular`) **compila e importa únicamente sus propios contratos y los de su familia compatible**. Solo `ABDBankManager` Standalone y `ABDAudioLab` cargan el catálogo completo (`allModelContracts`).

---

## Verificación y Tests
```bash
npm test
```
