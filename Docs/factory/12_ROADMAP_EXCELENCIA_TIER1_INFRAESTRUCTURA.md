# Roadmap de Excelencia Tier-1 — Infraestructura `ABDShared` (`T1–T6`)

> **Tipo:** Hoja de ruta técnica de infraestructura · **Alcance:** Núcleo `ABDShared` (WebUI/IPC, `PluginWrapper`/`ClapPluginInstance`, persistencia CDD, verificación DSP, CI multiplataforma a coste 0 €) y despliegue ordenado a la flota · **Estado:** ✅ Completado (`T1–T6` cerrados; rollout CI multi-OS activo, `2026-12-25`)

Documento rector para llevar la fábrica de sintetizadores definida en [`01_ROADMAP_SYNTH_FACTORY.md`](01_ROADMAP_SYNTH_FACTORY.md) y [`ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](../status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) desde un 8/10 arquitectónico hacia un estándar de producción **Tier-1**, priorizando **cero desperdicio** y **cero retrabajo**.

---

## Principio Rector Anti-Desperdicio

1. **Primero la fábrica, luego la flota:** cerrar la infraestructura común en `ABDShared` antes de fabricar nuevos instrumentos o rematar/migrar los sintes pendientes uno por uno.
2. **Estudio pormenorizado previo:** cada bloque (`T1`–`T5`) arranca con un análisis detallado de impacto, métricas reales y diseño antes de editar código.
3. **Validación en 2 pilotos Nivel Oro:** todo cambio transversal se valida primero sobre `ABDRD50` (referencia histórica) y `ABDRMC303` (primer Nivel Oro con FX/arpegiador/drum) antes de propagarse.
4. **Aislamiento de lastres:** si un repositorio individual presenta deuda o particularidades heredadas que frenan un bloque, se aparca temporalmente sin detener el núcleo común.

---

## Bloque T1 — Adelgazamiento Radical WebUI, Tree-Shaking y Telemetría Binaria

**Problema medido (`2026-12-25`):** los bundles compilados de `WebUI/dist` en los 8 sintes Nivel Oro pesan **~2,6–2,9 MB JS** + **~335 KB CSS** por instrumento porque los barriles (`@abdsynths/shared/components`, `@abdsynths/shared/components/synth-engines` y `Assets/styles/index.css`) arrastran todos los motores y los 20 temas CSS en cada binario. Además, la telemetría (128 muestras de osciloscopio + picos VU) viaja por polling JSON/`std::ostringstream` con un divisor estático compartido entre instancias (`static int sTickDiv` en `ClapPluginInstance.cpp`).

- [x] **T1.1 Tree-shaking real en `ABDShared` (`2026-12-25`):** declarado `"sideEffects"` en `ABDShared/package.json` (`**/*.css` + registro `SynthEngines`) y sustituidos *barrel imports* monolíticos en `StandaloneHost`, los 8 sintes Nivel Oro (`ABDRD50`, `ABDRJV880`, `ABDRD70`, `ABDRS760`, `ABDRU220`, `ABDRD110`, `ABDRMT32`, `ABDRMC303`), `mc303Bridge.js`/`mc303MidiFx.js` y `d70FxRack.js`.
- [x] **T1.2 Carga diferida (`import()`) de modales pesados (`2026-12-25`):** `GrooveArpeggiatorModal`, `PianoRollModal`, `MpcPadModal`, `MidiFaceplateModal`, `MidiMonitorModal`, `GlobalSettingsModal`, `openHardwareMidiModal` y `open*UnifiedBankModal` separados en chunks bajo demanda (`ABDRMC303` `2.640 KB → 1.864,5 KB` `-29,4 %`, `ABDRD70` `2.625,7 KB → 1.912,7 KB` `-27,2 %`, `ABDRD50` `2.874,1 KB → 2.624,5 KB`; `ABDMCX0X` `44/44` Vitest en verde).
- [x] **T1.3 Telemetría rápida `std::to_chars` y pausa en ventana oculta (`2026-12-25`):** sustituido `std::ostringstream` por `std::to_chars` en `StandaloneSynthTelemetry.h` (añadido `isSilentIdle()`), corregido `sTickDiv` estático a estado por instancia y pausada la emisión cuando `guiVisible_` es `false` en `ClapPluginGui.cpp`.

---

## Bloque T2 — Evolución Tier-1 de `PluginWrapper` / `ClapPluginInstance`

- [x] **T2.1 *Sub-block splitting* *sample-accurate* (`2026-12-25`):** descompuesto `ClapPluginInstance` en 4 módulos `< 280` líneas (`ClapPluginInstance.cpp`, `ClapPluginAudio.cpp`, `ClapPluginParamsState.cpp`, `ClapPluginGui.cpp`), con partición al sample exacto para `NOTE_ON`/`NOTE_OFF`/`MIDI`/`SYSEX` y coalescencia mínima de 8 samples para automatización densa. — antes: fragmentar `ClapPluginInstance::process()` en los *sample offsets* exactos de eventos MIDI y automatización de parámetros (eliminando *jitter* cuantizado al tamaño de buffer).
- [x] **T2.2 Formateo DAW desde contrato (`value_to_text` / `text_to_value`, `2026-12-25`):** `unit`/`choices`/`choiceCount` en `ParamDescriptor` (`IPluginEngine.h`) + `ParamTextCodec.h` conectados en `PluginEngineBase.h` y `ClapPluginParamsState.cpp`. — antes: conectar `ClapPluginInstance::kParamsExt` a [`CddParamTranslator.h`](../../Code/SynthCore/CddParamTranslator.h) y al diccionario de [`02_CONTRATO_UNICO_Y_MANIFIESTO.md`](02_CONTRATO_UNICO_Y_MANIFIESTO.md) para mostrar unidades reales (`Hz`, `ms`, `dB`, `st`, `choices`) en los carriles del DAW.
- [x] **T2.3 Capacidades nativas CLAP y cola SysEx segura (`2026-12-25`):** `CLAP_PARAM_IS_MODULATABLE`, `CLAP_EVENT_PARAM_MOD` no destructivo, `CLAP_EVENT_NOTE_EXPRESSION`, `guiSysexQueue_` lock-free (`ABDShared_PluginWrapper_Tests.exe` `18/18`, `ABDRD50_DrySmoke.exe` `35/35`, `ABDRMC303_DrySmoke.exe` `16/16`, `suite:audit = 0`). — antes: exponer `CLAP_PARAM_IS_MODULATABLE` (y *per-note* / `CLAP_EVENT_NOTE_EXPRESSION` hacia `ModMatrix` donde aplique) y enrutar SysEx `> 16 B` en `enqueueRawMidi()` por una cola lock-free de bloques prealojados (sin llamada directa desde el hilo GUI).

---

## Bloque T3 — Persistencia DAW Determinista sobre la Capa Aséptica

La capa aséptica (`CddParamTranslator`) ya aísla los valores físicos de dominio (`Hz`, `ms`, `dB`) frente a cambios de curva, CC, NRPN o SysEx. Este bloque completa el 20 % restante para garantizar compatibilidad de proyectos DAW a largo plazo:

- [x] **T3.1 Sobre único `State Envelope v2` en dominio físico (`2026-12-25`):** estandarizado `serializeStateJson` / `deserializeStateJson` en `IPluginEngine.h` + `PluginBridgeJson.h` (`schemaVersion: 2`, `domain: "physical"`, traducción automática `normalized -> physical` y `migrateLegacyState`), verificado en `ABDShared_PluginWrapper_Tests` (`28/28`) y `ABDRMC303` / `ABDRD50`.
- [x] **T3.2 `clapId` entero inmutable y aliases declarativos (`2026-12-25`):** `clapId` FNV-1a 31-bit determinista, `"aliases"` y `"legacyDefault"` en `parameter_dictionary.schema.json` + `registry_cpp_emit.mjs` (`kStableClapIds`, `resolveAliasIndex`), validado con *fixtures* en `tier1StateAndWasm.test.js` (`3/3`) y `ABDRD50_Tier1Gate` / `ABDRMC303_Tier1Gate` (`18/18` round-trip byte-idéntico).

---

## Bloque T4 — Red de Seguridad DSP: Golden Audio, Validadores, Sanitizers y CPU

- [x] **T4.1 *Golden Audio Regression* (`2026-12-25`):** `GoldenAudioRegression.h` + `SynthTier1GateMain.cpp` + `abd_add_synth_tier1_gate` en `SynthFactory.cmake` con baselines verificados en `ABDRD50` (`rmsL=0.049900`) y `ABDRMC303` (`rmsL=0.030300`).
- [x] **T4.2 Validadores oficiales + Sanitizers (`2026-12-25`):** `ClapComplianceValidator.h` (`CLAP Strictness-10`: `18/18` en `ABDRD50` y `ABDRMC303`, `0` *RT heap allocations* bajo `RtAllocationGuard`), opción `ABDSHARED_ENABLE_SANITIZERS` (ASan + UBSan) y soporte `clap-validator` / `pluginval` en CI.
- [x] **T4.3 Presupuesto CPU y SIMD dirigido (`2026-12-25`):** benchmark *real-time* a `48 kHz / 64 samples` (acorde de 8 voces) integrado en `Tier1Gate`: `ABDRD50` `cpuMean=2.86%` (`p99=5.68%`, `rtAllocs=0`), `ABDRMC303` `cpuMean=7.26%` (`p99=10.76%`, `rtAllocs=0`) — ambos muy por debajo del umbral del `65 %` sin necesidad de vectorización SIMD adicional.

---

## Bloque T5 — Sincronía C++↔WASM, Dependencias y CI Multiplataforma a Coste 0 €

- [x] **T5.1 Trazabilidad `ABDShared` y frescura WASM (`2026-12-25`):** `wasm_freshness.mjs` + `abd-tools wasm:stamp --all --write / --check` verificando los **14 binarios WASM** (`0` fallos) y commit de `ABDShared`.
- [x] **T5.2 CI cruzado gratuito (Windows + Linux + macOS Universal) (`2026-12-25`):** `.github/workflows/reusable-synth-ci.yml` actualizado para `windows-latest`, `ubuntu-latest` (+ job `sanitize-linux` ASan/UBSan) y `macos-latest` Universal (`arm64;x86_64`, firma *ad-hoc* `-` a **coste 0 €**; firma comercial desactivada por defecto tras `codesign_enabled: false`).

---

## Bloque T6 — Despliegue Ordenado a la Flota (Cero Retrabajo)

Con `T1`–`T5` cerrados en `ABDShared` y validados en los 2 pilotos:

- [x] **T6.1 Rematar `ABDEep` y `ABDPro008` + `Tier1Gate` en flota Oro (`2026-12-25`):**
  - `ABDEep`: migrado a `SynthFactory.cmake`, compilado `build-dry/Release` (`Standalone`/`VST3`/`CLAP`), `ABDEep_DrySmokeTest` (`RMS=0.112067`), `ABDEep_Tier1Gate` (`18/18`, `cpuMean=19.79%`, `rtAllocs=0`, `golden_audio.json` `rmsL=0.065444`), empaquetado local (`synth:package --product abdeep`, `sha256=b2a7e2f85f3f`) + `web:sync`.
  - `ABDPro008`: migrado a `SynthFactory.cmake` + `createSynthViteConfig` + imports directos/lazy (`Vitest` `10/10` / `38/38`, `vite build` OK, `DrySmoke`/`SysEx`/`LfoRouting` `3/3`), optimización *block-constant* en `Pro008Voice`/`Pro008Engine` (`cpuMean` `69.42% → 55.30%`, `rtAllocs=0`, `Tier1Gate` `18/18`, `golden_audio.json` `rmsL=0.100486`).
  - Flota Roland Oro (`Tier1Gate` **8/8** al `18/18`): `ABDRD50` (`18/18`, `2.05%`, `rtAllocs=0`), `ABDRMC303` (`18/18`, `7.26%`, `rtAllocs=0`), `ABDRJV880` (`18/18`, `11.02%`, `rtAllocs=0`), `ABDRD70` (`18/18`, `21.41%`, `rtAllocs=0`), `ABDRU220` (`18/18`, `6.75%`, `rtAllocs=0`), `ABDRS760` (`18/18`, `3.59%`, `rtAllocs=0`, `DrySmoke` `19/19` con onda *fallback* en `S760PluginBootstrap.cpp`), `ABDRD110` (`18/18`, `0.91%`, `rtAllocs=0`, `DrySmoke` OK tras corregir `keyModeRaw = 1` en `decodeMt32Timbre246` y `patch.upper.name` en `La50ParamCodec.cpp`) y `ABDRMT32` (`18/18`, `0.71%`, `rtAllocs=0`, `DrySmoke` OK).
- [x] **T6.2 Subir los 3 ligeros a Nivel Oro Tier-1 (`2026-12-25`):**
  - `ABDEMLTR-I`: `SynthFactory.cmake` + `createSynthViteConfig` + imports directos (`Vitest` `4/4`, `Emulator1PluginAdapterTests` `7/7`, `Tier1Gate` `18/18`, `cpuMean=6.65%`, `rtAllocs=0`).
  - `ABDMikroVius`: `SynthFactory.cmake` + `createSynthViteConfig` + imports directos (`Vitest` `14/14` / `128/128`, `ctest` `2/2`, `Tier1Gate` `18/18`, `cpuMean=7.84%`, `rtAllocs=0`).
  - `ABDMCS48SE`: `SynthFactory.cmake` + `Tier1Gate` (`WebUI Vitest` `4/4` / `16/16`, `Tier1Gate` `18/18`, `cpuMean=0.69%`, `rtAllocs=0`).
- [x] **T6.3 Cierre de Fase 3 en Clásicos y CI (`2026-12-25`):**
  - Unificados los 5 `dry/CMakeLists.txt` clásicos restantes sobre `SynthFactory.cmake` (**18/18 sintes dedicados pasando `Tier1Gate` al `18/18` con `rtAllocs=0`**): `ABDAxionikVS` (`18/18`, `16.72%`, `rtAllocs=0`), `ABDCZ101` (`18/18`, `6.41%`, `rtAllocs=0`), `ABDJUNiO601` (`18/18`, `10.41%`, `rtAllocs=0` tras corregir `CalibrationSettings::getValue(std::string_view)`), `ABDMS2000` (`18/18`, `5.38%`, `rtAllocs=0`) y `ABDNeural` (`18/18`, `24.73%`, `rtAllocs=0` tras corregir `kFxParamKeys[4][12]` y `std::string_view` en `NeuronikParamCatalog.h`, `ctest` `3/3`).
  - Implementado `abd-tools binary:deps` (`audit/binary_deps_check.mjs`, **62** binarios PE de sintes/hosts analizados: `0` JUCE, `0` CRT dinámico y `0` DLLs de terceros), integrado en `reusable-synth-ci.yml`.
  - Actualizados `pluginval.yml` (`ABDEep`, `ABDNeural`, `ABDMS2000`) y `ABDAudioLab/.github/workflows/ci.yml` a `strictness-level: 10` Zero-JUCE; firma macOS en `ABDMS2000/build-pipeline.yml` bloqueante sin `|| true`; `ABDOmegaUnified/DEPRECATED.md` creado.

---

## Documentos Relacionados

- [Estado Maestro de la Suite](../status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md)
- [Hoja de Ruta Synth Factory v3](01_ROADMAP_SYNTH_FACTORY.md)
- [Convenciones de CI, `pluginval` y `Tier1Gate`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md)
