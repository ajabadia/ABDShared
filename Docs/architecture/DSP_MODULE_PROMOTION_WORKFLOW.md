# Checklist Canónico de Promoción a `ABDShared` (`DspCore` / `SynthCore` / `DspEffects`)

> **Tipo:** Procedimiento · **Alcance:** Promoción de módulos DSP hacia `ABDShared` (`DspCore`, `SynthCore`, `DspEffects`) · **Estado:** ✅ Vigente (`2026-12-25`)

Protocolo paso a paso para promover bloques DSP desde un sintetizador donante hacia `Code/DspCore/` (`INTERFACE`, `abd::dsp`), `Code/SynthCore/` (`STATIC`, `abd::synth`) o `Code/DspEffects/` (`INTERFACE`, `abd::dsp`/`abd::fx`) en C++20 puro (0 % JUCE, sin GUI ni dependencias de SO).

---

## Resumen del Flujo de Trabajo

```
[1. Auditoría & Extracción] ──▶ [2. Registro CMake] ──▶ [3. Shim en Donante]
             │                                                  │
             ▼                                                  ▼
[4. Matriz de Adopción]     ──▶ [5. Validación Suites]──▶ [6. Documentación]
```

---

## Fase 1: Auditoría de Superficie y Extracción Canónica

- [ ] **1.1. Inspección del archivo donante:**
  - Identificar la clase DSP original (ej. `Source/DSP/MiModulo.h` y `.cpp`).
  - Separar la **lógica algorítmica matemática** de la **política del sintetizador** (parámetros de panel, presets, tipos de framework).
- [ ] **1.2. Crear cabecera e implementación según destino:**
  - **Filtro / primitiva header-only (`DspCore`):** `Code/DspCore/MiModulo.h` (`namespace abd::dsp`).
  - **Efecto / procesador (`DspEffects`):** `Code/DspEffects/MiEfecto.h` (`namespace abd::dsp`).
  - **Bloque de síntesis con `.cpp` (`SynthCore`):** `Code/SynthCore/MiModulo.h` + `.cpp` (`namespace abd::synth`).
- [ ] **1.3. Purga estricta de dependencias (100% C++20 agnóstico):**
  - [ ] Eliminar cualquier `#include <JuceHeader.h>` o cabeceras `juce_*`.
  - [ ] Reemplazar `juce::AudioBuffer<float>` por punteros crudos (`float*`, `const float*`) o referencias a arrays de tamaño fijo.
  - [ ] Reemplazar `juce::MidiBuffer` por callbacks de orden superior con plantillas:
    ```cpp
    template <typename EventConsumer>
    void generate(int numSamples, EventConsumer&& consume);
    ```
  - [ ] Reemplazar constantes de JUCE por `<cmath>`, `<numbers>` y `<algorithm>` (`std::clamp`, `std::numbers::pi_v<float>`).
- [ ] **1.4. Garantías de Tiempo Real (RT-Safety & Determinismo):**
  - [ ] **Zero-alloc en el lazo de audio:** Prohibido `new`, `malloc`, `std::vector`, `std::string` en `render()`, `nextSample()` o `generate()`. Usar arrays estáticos o tamaños de plantilla fijos.
  - [ ] **Determinismo:** Si el módulo requiere pseudoaleatoriedad, prohibido `std::rand()` o `std::random_device`. Usar `abd::synth::Arpeggiator::FastRng` (Xorshift32) o equivalente interno determinista.
  - [ ] **Sin excepciones ni bloqueos:** Prohibido `std::mutex` o lanzar excepciones en el hilo de audio.

---

## Fase 2: Registro en el Build System (`Code/CMakeLists.txt`)

- [ ] **2.1. Registrar fuentes según el tipo de target:**
  - **`ABDShared_DspCore` (`INTERFACE`) o `ABDShared_DspEffects` (`INTERFACE`):** añadir cabeceras a `target_sources(... INTERFACE ...)`.
  - **`ABDShared_SynthCore` (`STATIC`):** añadir `.cpp` a `add_library(ABDShared_SynthCore STATIC ...)` y cabeceras públicas a `target_sources(ABDShared_SynthCore PUBLIC ...)`.
- [ ] **2.2. Verificar enlace downstream:**
  - Enlazar `ABDShared::DspCore`, `ABDShared::SynthCore` o `ABDShared::DspEffects` desde `Code/SynthEngines/<Modelo>/` o el target del plugin.

---

## Fase 3: Adaptación en `ISoundEngine` / `PluginWrapper`

- [ ] **3.1. Consumo directo o adaptador fino en `ISoundEngine` / `IPluginEngine`:**
  - Eliminar la copia local en el donante y consumir `abd::synth::MiModulo` / `abd::dsp::MiModulo` directamente desde `ISoundEngine` (`Code/SynthEngines/<Modelo>/`) o `PluginAdapter` (`dry/Source/`).
  - Si un producto legacy requiere compatibilidad temporal de firma, mantener únicamente un shim mínimo en el donante usando `using abd::synth::MiModulo::MiModulo;` sin duplicar lógica.
- [ ] **3.2. Alojamiento por valor:**
  - Instanciar por valor dentro de la voz o motor (evitar `std::unique_ptr` PIMPL en heap cuando no sea polimórfico).

---

## Fase 4: Matriz de Adopción por Sintetizador de la Suite

Documentar el consumo en los motores y hosts activos (`PluginWrapper`, `ISoundEngine`, `WASM`):

| Consumidor | Entorno / Runtime | Perfil de Consumo | Mapeo de Parámetros |
|---|---|---|---|
| **Motores en `Code/SynthEngines/`** (`AbyssMind`, `LinearArithmetic`, `Mc303`, `Pro008`, etc.) | C++20 puro (`ISoundEngine` + `PluginWrapper`) | Consumo directo `abd::synth` / `abd::dsp` | `FlatParamStore` / `ParamDescriptor[]` |
| **`ABDMCX0X` (Host multi-motor)** | C++20 puro (`ISoundEngine`) | Vía `McxEngineRegistry` | `TrackModRouter` + `semanticRole` |
| **WASM / AudioWorklet** | Emscripten (`WasmPluginBridge`) | Consumo directo sin shims | Bucle `Float32` determinista |
| **Thin-Shells y Clásicos `SynthFactory.cmake`** | C++20 `PluginWrapper` (`20/20` Zero-JUCE) | Consumo directo o `AudioPatchMailbox` | `FlatParamStore` + `CddParamTranslator.h` (`State Envelope v2`) |

---

## Fase 5: Doble Validación y Batería de Pruebas

- [ ] **5.1. Compilación estricta sin advertencias:**
  - Compilar con advertencias elevadas (`/W4` en MSVC, `-Wall -Wextra` en Clang/GCC).
  - Validar compatibilidad estricta con estándar C++20.
- [ ] **5.2. Suite nativa de pruebas compartida:**
  - Ejecutar la batería de tests de `SynthCore`:
    ```bash
    ctest --test-dir build --output-on-failure -R ABDShared_SynthCore_Tests
    ```
- [ ] **5.3. Suite completa del sintetizador donante:**
  - Ejecutar la suite nativa del plugin consumidor (ej. en ABDEep):
    - Tests de osciladores, voces y motor de síntesis.
    - Tests de equivalencia bit a bit (cero ULP de desviación sonora).
    - Tests de exportación y contratos.

---

## Fase 6: Documentación y Registro Canónico

- [ ] **6.1. Registrar en `MODULE_CATALOG.md` y `PIEZAS_ESTANDAR_ABDSHARED.md`:**
  - Añadir el módulo en [`MODULE_CATALOG.md`](MODULE_CATALOG.md) §1 y [`PIEZAS_ESTANDAR_ABDSHARED.md`](../integration/PIEZAS_ESTANDAR_ABDSHARED.md).
- [ ] **6.2. Documentación técnica DSP (si aplica):**
  - Si el componente introduce topologías, curvas o algoritmos complejos, documentarlo en `Docs/dsp/` y enlazarlo desde [`INTEGRATION_GUIDE.md`](../integration/INTEGRATION_GUIDE.md).
- [ ] **6.3. Commit atómico:**
  - Registrar los cambios con Conventional Commits (`feat(SynthCore): ...`, `feat(DspCore): ...`, `docs(dsp): ...`).

---

## Fase 7: Promoción automatizada (propuesta, 2026-11-07)

El checklist anterior es manual y por eso se salta. Lo automatizable hoy, sin inventar infraestructura:

1. **Gate mecánico de las reglas de extracción.** Job de CI sobre todo PR que toque `ABDShared/Code/SynthCore/**`:
   - `grep` de prohibidos en los ficheros añadidos: `JuceHeader.h`, `juce::`, `std::string`, `std::vector`, `new `.
   - `static_assert(std::is_trivially_copyable_v<...>)` obligatorio si el módulo expone un payload de cola.
   - Compilación del target con `/W4` y `-Wall -Wextra -Werror`.
2. **Suite compartida más las suites de los consumidores afectados.** `ctest -R ABDShared_SynthCore_Tests` y, para cada consumidor que enlace el módulo, su suite nativa en la matriz de CI. Un cambio de `SynthCore` que rompe `ABDMS2000` debe fallar en el PR de `ABDShared`, no tres semanas después.
3. **Comparación de sonido, no de binario.** La build no es reproducible byte a byte, así que se renderiza un bloque de referencia con el donante antes y después del shim y se comparan muestras con tolerancia 0 ULP. Es el test de equivalencia de la Fase 5, ejecutado automáticamente en cada PR.
4. **PR generado (segunda etapa).** Solo cuando 1–3 estén estables: un script extrae el módulo del donante a una rama, aplica el shim y abre el PR con el resultado de los gates adjunto. La revisión humana sigue siendo obligatoria: el script no decide si el timbre cambió.
