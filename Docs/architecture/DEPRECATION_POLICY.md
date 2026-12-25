# Política de Deprecación (Deprecation Policy) — ABDShared

> **Tipo:** Política · **Alcance:** Toda la suite `ABDSynths` y `ABDShared` · **Estado:** ✅ Vigente (`2026-12-25`)

Este documento define la política oficial para marcar y retirar funciones, módulos o arquitecturas obsoletas en la suite **ABD Synths**.

---

## 1. Principio Fundamental
* Ninguna API o componente se elimina sin haber pasado previamente por un ciclo completo de deprecación.
* Todo elemento deprecado debe indicar explícitamente la alternativa recomendada y la versión programada para su remoción.

---

## 2. Patrones de Código

### C++ (`[[deprecated]]`)
```cpp
[[deprecated("Use abd::synth::OscPolyBlep en lugar de la implementación legacy. Se eliminará en v2.0.0")]]
void legacyOscillatorFunction() {
    // Mantener funcionalidad para compatibilidad hacia atrás
}
```

### JavaScript / ES Modules (`console.warn`)
```javascript
export function legacyUiHelper() {
    console.warn(
        '[ABDShared Deprecation] legacyUiHelper() está deprecado. ',
        'Usa createLiveSysExInspector() en su lugar. Se eliminará en la siguiente versión mayor.'
    );
    return newReplacementHelper();
}
```

---

## 3. Ciclo de Vida de Deprecación
1. **Fase de Anuncio (Minor version X.Y.0):**
   * El elemento se marca con `[[deprecated]]` en C++ o `console.warn` en JS.
   * La documentación oficial y el `ROADMAP.md` se actualizan reflejando el estado.
2. **Fase de Transición (X.Y.1 a X.Z.0):**
   * El elemento sigue funcionando al 100% para evitar romper plugins en producción.
   * Los nuevos sintetizadores tienen prohibido invocar APIs deprecadas.
3. **Fase de Eliminación (Major version X+1.0.0):**
   * El código obsoleto se retira por completo del repositorio.

---

## 4. Registro de Elementos en Deprecación Activa

| Elemento | Ubicación Anterior | Sustituto Oficial | Estado / Retirada |
|---|---|---|---|
| **`ABDScope` (Repo Raíz)** | `ABDSynths/ABDScope` | `ABDShared/Code/Scope/` y `ABDShared/Components/Scope/` | **Completado.** Archivado en `_Deprecados/ABDScope`. Directorio raíz eliminado. |
| **`ABDSharedCode`** | `ABDSynths/ABDSharedCode` | `ABDShared/Code/` | **Completado.** Consolidado en `ABDShared/Code/`. |
| **`ABDSharedAssets`** | `ABDSynths/ABDSharedAssets` | `ABDShared/Assets/` y `ABDShared/Contracts/` | **Completado.** Consolidado en `ABDShared/Assets/` y `Contracts/`. |
| **`convertSysExToCutoffHz`** | Global | `conversion::normToCutoffHz` | **Retirado.** |
| **`_Deprecados/Code_JUCE/*`** (`AudioComparator`, `LcdDisplay` C++, `ScopeWebAssets`, `StudioTopologyAssets`, `MidiKeyboardCpp`, `HardwareMidiPickerAssets`, `ABDBankManagerCore`, `Pro800Midi`) | `ABDShared/Code/*` | `Code/AudioAnalytics/`, `Components/LcdDisplay/`, `Components/Scope/`, `Code/MidiKeyboard/`, `Code/HardwareMidiDetect/`, `Code/BankManager/`, `Code/SynthEngines/Pro008/` | **Archivado (`2026-12-09`).** Prohibido referenciarlos como targets activos. |
| **`iframe` `bankwebui://`** | `ABDBankManager` embebido por `iframe` | `UnifiedBankModal` + `BanksWorkspaceService` (`ADR-011`) | **Deprecado (`2026-12-11`, [`ADR-011`](../decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md)).** Sustituido por modal nativo en el mismo DOM. |
| **JUCE (`juce_*`, `APVTS`, `juce_add_plugin`, `juce_add_binary_data`, `juce::WebBrowserComponent`)** | `CMakeLists.txt` raíz de plugins y cabeceras legacy | [`ABDShared::PluginWrapper`](PLUGIN_WRAPPER_DRY_STANDARD.md) (`CLAP` + `clap-wrapper` + `CHOC` + `miniaudio` + `libremidi` + `embed_resources.py`) y `FlatParamStore` / `IPluginEngine` | **Erradicado (`2026-12-25`, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)).** `0` dependencias JUCE en el `20/20` de instrumentos y hosts (`suite:audit = 0`). |
| **`Code/WebView2Bridge/`** | `ABDShared/Code/WebView2Bridge/` | `Code/PluginWrapper/ChocWebViewHost.cpp` (`window.__ABD_BRIDGE__` + shim `__JUCE__`) | **Retirado (`2026-12-25`, [`ADR-010`](../decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md)).** Sustituido íntegramente por `ChocWebViewHost`. |

> **Estado de la documentación (2026-11-10):** toda la documentación del repositorio usa ya las rutas actuales (`Code/`, `Assets/`, `Contracts/`, `Components/`). Los nombres anteriores a la unificación (`ABDSharedCode`, `ABDSharedAssets`) solo sobreviven en esta tabla, en las actas (`Docs/decisions/`), en los changelogs y en el informe de evaluación de la fusión.

---

## 5. Compatibilidad de estado en el DAW: parámetros retirados y capa de alias

Eliminar un parámetro del registro (`FlatParamStore` / `ParamDescriptor[]`) **rompe el *recall* de las canciones ya guardadas**. El DAW guarda el estado con las claves de la versión instalada y lo relee con la nueva versión.

### 5.1. Reglas

1. **Un ID/clave retirado no se reutiliza jamás con otro significado.** Reciclar `filter.cutoff` para `filter.drive` convierte proyectos antiguos en otro sonido sin error visible.
2. **Todo ID retirado deja una entrada de alias** (`oldId -> newId`, o `oldId -> valor por defecto`) en una tabla versionada del proyecto (`ParameterAliases.gen.h`).
3. **`IPluginEngine::deserializeStateJson()` migra antes de aplicar.** Se lee `schemaVersion` del JSON vía `<choc/text/choc_JSON.h>`; si es anterior, se aplica la tabla de alias y se escriben las claves nuevas antes de actualizar `FlatParamStore`. Si es superior, se ignoran claves desconocidas con aviso estructurado sin fallar.
4. **La tabla de alias es código generado (`kStableClapIds` FNV-1a + `aliases` en `State Envelope v2` con `domain: "physical"` vía `CddParamTranslator.h`) y se valida automáticamente en `Tier1Gate`.** Vive junto al registro de parámetros y tiene su propio test sobre el corpus de estados.

```cpp
// Orden correcto en IPluginEngine::deserializeStateJson(std::string_view json)
const auto root = choc::json::parse(json);
if (!root.isObject()) return false; // estado corrupto: mantener el actual

const int version = root.hasObjectMember("schemaVersion")
    ? root["schemaVersion"].getWithDefault<int>(1) : 1;
auto migrated = (version < kCurrentSchemaVersion)
    ? migrateStateJson(root, version) : root; // aplica alias y defaults
return applyValidatedParams(migrated);       // sanitiza std::isfinite + clamp
```

### 5.2. Verificación obligatoria

- **Corpus de estados reales:** `tests/state/v<schemaVersion>/*.json`, con al menos un estado por versión publicada.
- **Test de parámetro retirado y estado futuro:** un JSON con ID eliminado o `schemaVersion` superior carga sin excepción, conservando valores válidos.
- **Gate de PR:** retirar un parámetro sin entrada de alias rompe el test del corpus.
