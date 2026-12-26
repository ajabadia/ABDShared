# Arquitectura de Bancos, Curación (`_pending/`) y `WORKING FOLDER`

> **Tipo:** Estándar arquitectónico · **Alcance:** Gestión de bancos, flujo de curación y distribución escalable a samplers (`100+ GB`) · **Estado:** ✅ Vigente (`2026-12-22`)

Establece cómo conviven el directorio de trabajo del usuario (`WORKING FOLDER`), los bancos pendientes de curación y las semillas de fábrica a medida que la suite incorpora samplers pesados. Amplía [WORKSPACE_DISK_FIRST_STANDARD.md](../architecture/WORKSPACE_DISK_FIRST_STANDARD.md) y [BANK_MANAGER_INTEGRATION.md](../integration/BANK_MANAGER_INTEGRATION.md).

---

## 1. Principio Clave: `WORKING FOLDER` NO es un Repositorio Git

Convertir `<SuiteWorkspaceRoot>` (`WORKING FOLDER`) en un repositorio Git o Git-LFS es un antipatrón por cuatro motivos técnicos:
1. **Límites y tamaño en disco:** al llegar a librerías de samplers (Akai, E-mu, Roland S-7xx), el contenido alcanzará decenas o cientos de GB. Git duplica los objetos en `.git/objects/` y supera los límites de plataforma (`100 MB` por archivo / cuotas LFS).
2. **Estado vivo de ejecución:** `_meta/`, `Banks/User/` y `_covers/` cambian cada vez que el usuario guarda un preset o edita una carátula, dejando el repositorio perpetuamente sucio.
3. **Mezcla de ciclo de vida:** mezcla volcados sin curar con semillas oficiales versionadas de lanzamiento.
4. **Respaldo sencillo sin Git:** el usuario puede respaldar su `WORKING FOLDER` con herramientas de sincronización incremental (NAS, nube o `rclone`) sin penalización de `.git`.

---

## 2. Taxonomía Dual, Curación (`_pending/`) y Estructura de `<SuiteWorkspaceRoot>`

`<SuiteWorkspaceRoot>` (`WORKING FOLDER`) separa claramente los bancos de marca original, los bancos propios de `ABDSynths` y la bandeja de curación **`_pending/`**:

```text
<SuiteWorkspaceRoot>/                # NUNCA es un repo Git
├── _pending/                        # Bancos sin curar (.syx, .abdbank, .iso, .wav)
│   └── <Marca>/<Modelo>/            # Invisibles para los sintes en directo
├── _inbox/                          # Drop-in rápido desde herramientas/UI
├── _originals/                      # CAS inmutable por SHA-256
├── _covers/                         # Carátulas WebP deduplicadas
├── _meta/                           # Índices y caché local
├── <MarcaOriginal>/                 # Roland/, Access Music/, Behringer/, Korg/, E-mu/...
│   └── <ModeloOriginal>/            # D-50/, JV-880/, Virus B C/, Pro-800/...
│       └── Banks/                   # Bancos fieles del hardware original
│           ├── Factory/             # ROMs / expansiones de fábrica (<Nombre grupo>/ opcional)
│           └── User/                # Bancos o carpetas <Nombre grupo>/ con presets sueltos
└── ABDSynths/<Producto>/            # ABDRD50/, ABDModular/, ABDEep/, ABDMCX0X/...
    └── Banks/                       # Bancos propios ABD o con extensiones ABD (FX, macros)
        ├── Factory/                 # Semillas curadas sembradas automáticamente
        └── User/                    # Bancos o <Nombre grupo>/ propios del usuario
```

- **Convivencia multi-formato (con y sin archivo contenedor):** bajo `Banks/Factory/`, `Banks/User/` y `Banks/User/<Nombre grupo>/` conviven `.abdbank` estructurados, volcados multipreset (`.syx`, `.json`, `.mid`, `.wav` FSK, `.exb`/`.iso`) y **directorios sin archivo banco contenedor** llenos de presets o instrumentos sueltos (`.syx` individuales, `.abdpreset`, `.json`, `.pch`/`.axp`/`.pd`), tratados por el navegador como colecciones virtuales.
- **Bancos de marca original (`<MarcaOriginal>/<ModeloOriginal>/`):** alojan los bancos originales para el hardware clásico. Se comparten sin duplicación entre el hardware físico (vía `ABDBankManager`) y el sintetizador `ABDSynths` compatible mediante `scopeModels` en su manifiesto.
- **Bancos propios ABD (`ABDSynths/<Producto>/`):** alojan los bancos exclusivos de instrumentos originales `ABDSynths` (`ABDModular`, `ABDEep`, etc.) o bancos con extensiones propias fuera de la especificación del hardware original.
- **Aislamiento en tiempo real:** los sintetizadores (`BanksWorkspaceService`) escanean las carpetas activas declaradas en `scopeModels`, ignorando `_pending/` (`includePending: false`) para mantener tiempos `< 1,5 s` y no exponer volcados sin curar.
- **Curación explícita:** `ABDBankManager` explora `_pending/` (donde también convergen los candidatos históricos de `ABDMCX0X/WebUI/public/banks/PENDING/`) y promueve atómicamente hacia `<MarcaOriginal>/<ModeloOriginal>/Banks/` o `ABDSynths/<Producto>/Banks/`.

---

## 2.1 Graduación desde el Rompler Base de `ABDMCX0X` (Regla de Exclusividad)

`ABDMCX0X` incluye un motor **`structured_rompler`** base pensado para dar salida a instrumentos muestreados que todavía no tienen sintetizador dedicado. Cuando un instrumento se gradúa a su propio motor o compatible, su banco **deja de estar disponible en el rompler básico**:

| Estado del Instrumento | `compatibleEngines` del `.abdbank` | Disponibilidad en `ABDMCX0X` |
|---|---|---|
| **Huérfano (sin sinte propio)** (`SC-55`, `JD-800`, `Kawai K1`, `GMega`, `RM1x`, `RY-30`, `DMX`, `RZ-1`) | `["structured_rompler"]` | Disponible en el navegador del rompler básico |
| **Graduado a motor dedicado o compatible** (`ABDRD50`, `ABDRD110`, `ABDRMT32`, `ABDRD70`, `ABDRJV880`, `ABDRU220`, `ABDRMC303`, `ABDRS760`, `ABDEMLTR-I`, `Emax`, `EOS`) | Solo el motor dedicado (ej. `["la50_synth"]`, `["jv880_synth"]`, `["emax_synth"]`) | **Excluido de `structured_rompler`:** solo aparece al seleccionar su motor real en la pista |

- Queda prohibido mantener `["structured_rompler", "<motor_dedicado>"]` simultáneamente: evita duplicar el mismo banco entre una reproducción genérica degradada y su motor fiel.
- Conforme cada instrumento se gradúa, sus bancos salen de `ABDMCX0X/WebUI/public/banks/` hacia `WORKING FOLDER/<MarcaOriginal>/<ModeloOriginal>/` y quedan indexados en `ABDFactoryBanks`.

---

## 3. Distribución de Semillas Curadas en 2 Niveles (0 Bancos en Repos de Código)

**Regla estricta:** ningún repositorio de código de sintetizador (`ABDRD50`, `ABDJUNiO601`, etc.) contiene bancos `.abdbank` reales trackeados en Git.

| Nivel | Tamaño | Dónde vive | Cómo llega al usuario y al desarrollo |
|---|---|---|---|
| **Nivel 1 (Ligeros)** | `< 2 MB` (VA, FM, SysEx, LA-50) | Repositorio único **`ABDFactoryBanks`** | Embebido vía `FactoryBankSeed { filename, embeddedData, embeddedSize }` (`BanksWorkspaceSeeder.h`) o hidratado directo |
| **Nivel 2 (Pesados)** | `>= 2 MB` hasta `100+ GB` (Romplers PCM, Samplers) | Almacén binario externo / Releases indexado por `factory_banks_catalog.json` (`SHA-256`, tamaño, URL) | Instalador en `FactoryBanks/<Modelo>/` o comando `abd-tools banks:hydrate` hacia `WORKING FOLDER` |
| **Fixtures de CI** | `< 50 KB` | `<RepoSinte>/Tests/fixtures/` (sintéticos) | Generados *clean-room* (tonos de prueba mínimos) para ejecutar `DrySmoke` y `WasmParity` en segundos y 100 % offline |

- **Regla anti-simulación para sintes VA sin muestras:** un sinte VA puro que no carga ondas PCM no debe fabricar archivos `.abdbank` con `formatId: "abd_structured_rompler"` y un WAV mudo falso ni dejar `mountBankFromFile()` como no-op (`bankMounted_ = true` sin leer el archivo). O bien declara `banks.mode: "presets"` (`supportsBankArchives = false`) para operar con presets internos + import/export de parches individuales, o bien implementa un parser real de bancos de parches tanto en `mountBankFromFile()` como en `IPluginEngine::mountBankMemory()` (WASM) y `UnifiedBankModal` (`getBankPresets(bank)`).

---

## 4. Beneficios Directos

- **Repositorios de código ultraligeros:** clonar un sintetizador tarda segundos incluso cuando su librería de sampler pese `40 GB`.
- **Cero contaminación cruzada:** evita repetir el fallo de tener `Roland_D50.abdbank` replicado en repositorios ajenos.
- **Crecimiento ordenado:** puedes acumular todos tus bancos pendientes de revisar dentro de `WORKING FOLDER/_pending/` sin afectar ni a Git ni al rendimiento diario de los plugins.
