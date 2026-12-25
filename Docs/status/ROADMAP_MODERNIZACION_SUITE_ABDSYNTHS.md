# Estado Maestro de la Suite ABDSynths y Backlog Vivo

> **Tipo:** Seguimiento y estado maestro de flota · **Alcance:** Toda la suite `ABDSynths` (`ABDShared`, 18 sintes dedicados, 2 hosts, 4 herramientas y 3 repositorios de plataforma) · **Estado:** ✅ Vigente (`2026-12-25`) — alineado con [`01_ROADMAP_SYNTH_FACTORY.md`](../factory/01_ROADMAP_SYNTH_FACTORY.md) (`F0–F6`) y [`12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md`](../factory/12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md) (`T1–T6`)

---

## 1. Resumen Ejecutivo Certificado (`2026-12-25`)

- **Zero-JUCE 100 % (`20/20` instrumentos y hosts + herramientas):** `0` dependencias `juce_*`, `0` targets JUCE en CMake raíz, `0` CRT dinámico (`62/62` binarios PE en `/MT` verificados por `abd-tools binary:deps`).
- **`Tier1Gate` (`18/18` sintes dedicados al `18/18`):** `CLAP Strictness-10`, `RtAllocationGuard` (`0` asignaciones RT), `State Envelope v2` (`domain: "physical"` + `clapId` FNV-1a estable), `GoldenAudioRegression` y benchmark CPU `< 65 %` a `48 kHz / 64 samples`.
- **Auditoría determinista (`suite:audit --scope suite --min-severity medium`):** `23` repositorios, **`0` hallazgos**.
- **Web Hub (`http://127.0.0.1:5300/` + `/admin/`):** `26/26` aplicaciones verificadas en Chromium real con `0` errores de consola, `0` HTTP `404` y `0` imágenes rotas.
- **WASM (`wasm:stamp --all --check`):** los `14` binarios AudioWorklet estampados y alineados con `ABDShared`.

---

## 2. Clasificación Vigente de Toda la Flota

### 2.1 Sintes Nivel Oro — *Thin-Shell* `SynthFactory.cmake` + `Tier1Gate` (`12/20`)

| Grupo | Repositorios | Estándar aplicado |
|---|---|---|
| **Flota Roland Oro (8)** | `ABDRD50` (referencia maestra), `ABDRD110`, `ABDRD70`, `ABDRJV880`, `ABDRMC303`, `ABDRMT32`, `ABDRS760`, `ABDRU220` | `SynthFactory.cmake` + `AudioPatchMailbox` + `mountStandaloneSynthApp` + `universalSynthWorklet.js` + `State Envelope v2` + `Tier1Gate` `18/18` |
| **Ligeros y VA Oro (4)** | `ABDPro008`, `ABDEMLTR-I`, `ABDMikroVius`, `ABDMCS48SE` | `SynthFactory.cmake` + `createSynthViteConfig` + `Tier1Gate` `18/18` (`ABDMCS48SE` sobre `ABDShared::Mcs48Synth`) |

### 2.2 Sintes Clásicos Certificados (`6/20`)

`ABDAxionikVS`, `ABDCZ101`, `ABDEep`, `ABDJUNiO601`, `ABDMS2000`, `ABDNeural`:

- `0 %` JUCE, `dry/CMakeLists.txt` unificado sobre `SynthFactory.cmake`, `Tier1Gate` `18/18` (`rtAllocs = 0`), `UnifiedBankModal` Zero-Iframe, `20` familias de tema (`40` hojas L/D), `I18n` ES/EN, `HistoryManager`, `GlobalSettingsModal`, `NoticeService` y `suite:audit = 0`.
- `ABDJUNiO601` enlaza el decodificador C++20/WASM de cinta FSK (`ABDShared/Code/TapeTools/JunoTapeDecoder.h`) desde el botón `TAPE (.WAV)` y `#modal-smartImport`.
- Sus frontales artesanales se conservan intactos.

### 2.3 Hosts Especializados Certificados (`2/20`)

- **`ABDMCX0X` (`workstation_host`):** `0 %` JUCE, `27` motores `ISoundEngine`, `McxBankGraduationPolicy` aislando bancos graduados fuera de `structured_rompler`, `/MT`, `Web Hub` `0` errores.
- **`ABDModular` (`modular_lab`):** `0 %` JUCE, `234+` manifiestos, `UnitRackShell`/`PortSocket`, módulo `fx_rack_io` de 8 bahías sobre `PolymorphicFxChassis` (`Loop` + `Multibus` 4 envíos/retornos), `/MT`, `Web Hub` `0` errores.

### 2.4 Herramientas, Plataforma de Distribución y Archivados

- **Herramientas de suite:** `ABDAudioLab` (`/MT` en `ABDAudioLab_DryApp.exe`), `ABDBankManager` (WebUI standalone Zero-Iframe `/MT` con `MidiMonitorModal`, `NoticeService`, `GlobalSettingsModal`), `ABDNeuModMakr` (PWA Vite/TS).
- **Plataforma de distribución y operaciones:** `ABDShared` (`web:hub` + `/admin/`), `ABDFactoryBanks` (`light/` + catálogo SHA-256), `ABDSynthsWeb` (`web:sync` declarativo), `ABDSynths-releases` (`index.json` + 23 fichas + `publish-release.mjs`), `ABDPluginManager v1.0.0` (instalador desktop C++20 + CHOC estilo TUS).
- **Archivado:** `ABDOmegaUnified` deprecado mediante `DEPRECATED.md` y trasladado a `_deprecated/ABDOmegaUnified`.

---

## 3. Cimientos Transversales Cerrados en `ABDShared` (`F0–F6` + `T1–T6`)

- **Audio y PluginWrapper:** `CLAP` + `clap-wrapper` (`VST3`/`AUv2`/`VST2`) + `CHOC` + `miniaudio` + `libremidi`, *sub-block splitting* *sample-accurate*, `AudioPatchMailbox`, `ParamTextCodec` (`value_to_text`/`text_to_value`), `StandaloneSynthTelemetry` (`std::to_chars`, pausa en GUI oculta), `StandaloneSynthRpc` (19 métodos) y `MidiMonitorRingBuffer.h` + `Components/MidiMonitor/`.
- **Contratos y Estado DAW:** `suite_products.json`, `CDD v2.0` (`<modelo>_parameter_spec.json`), `CddParamTranslator.h`, `State Envelope v2` (`domain: "physical"` + `clapId` FNV-1a + `aliases`), `MidiTranslationEngine.ts`, `realtimeSync` hardware bidireccional.
- **UI/UX:** `UnitKit v2` + `UnitKit v3` (`createManifestEnginePanel`), `WebFrame v2`, `SynthNavBar` responsive + menú 2 niveles, `LcdDisplay` (`P0..P4`), `ModMatrix v2`, `UnifiedBankModal` Zero-Iframe + `WORKING FOLDER/_pending/`, `20` familias de tema (`40` hojas), `ui:gallery`.
- **Tooling y CI/CD:** `abd-tools.mjs`, `suite:audit` (`audit_rules_catalog.json`), `synth:doctor`, `synth:new`, `synth:verify-new`, `synth:snapshot`, `synth:package`, `binary:deps`, `wasm:stamp`, `ci:bootstrap` (`sdk-pins.json`), `ci:sync-workflows`, `reusable-synth-ci.yml`, `reusable-synth-release.yml`, `synth-factory-gate.yml`.

---

## 4. Backlog Vivo (Únicos Frentes Abiertos)

| Prioridad | Frente | Descripción | Referencia |
|---|---|---|---|
| **1. Alta** | **Despliegue CI/Release Multi-OS (`0 €`)** | Cerrar verde en Windows/macOS/Linux del piloto `ABDRD50` (`reusable-synth-ci.yml`) y propagar workflows con `abd-tools ci:sync-workflows --all` al resto de la flota | [`PLUGINVAL_Y_CONVENCIONES_CI.md`](../architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) |
| **2. Media** | **Módulos CV y motores `DspEffects` en `ABDModular`** | Evaluar qué motores del Grupo A (`DspMoodFilter`, `DspNeuronSilverFilter`, `DspVirusPhaser`, `DspStereoDelay`, etc.) pasan a módulos Eurorack con CV | [`PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md`](PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md) |
| **3. Baja** | **Convergencia opcional de fachadas clásicas** | Unificar progresivamente fachadas DSP internas de los 6 clásicos (`ABDAxionikVS`, `ABDCZ101`, `ABDEep`, `ABDJUNiO601`, `ABDMS2000`, `ABDNeural`) solo cuando reciban cambios funcionales | [`09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md`](../factory/09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) |
