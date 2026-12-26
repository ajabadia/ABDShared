# Documentación técnica de ABDShared

> **Tipo:** Índice maestro · **Alcance:** Infraestructura transversal de la suite `ABDSynths` (`ABDShared`, 18 sintes dedicados `ABDAxionikVS`, `ABDCZ101`, `ABDEep`, `ABDEMLTR-I`, `ABDJUNiO601`, `ABDMCS48SE`, `ABDMikroVius`, `ABDMS2000`, `ABDNeural`, `ABDPro008`, `ABDRD50`, `ABDRD70`, `ABDRD110`, `ABDRJV880`, `ABDRMC303`, `ABDRMT32`, `ABDRS760`, `ABDRU220`, 2 hosts `ABDMCX0X`/`ABDModular`, 4 herramientas `ABDAudioLab`/`ABDBankManager`/`ABDNeuModMakr`/`ABDPluginManager` y plataforma `ABDFactoryBanks`/`ABDSynthsWeb`/`ABDSynths-releases`) · **Estado:** ✅ Vigente (`2026-12-25`)
>
> **Entrada rápida para LLMs / Agentes:** empieza por [`00_LLM_ROUTER.md`](00_LLM_ROUTER.md) (invariantes vigentes `0 % JUCE` / `Disk-First`, mapa de enrutamiento por tarea y lista negra de patrones deprecados).  
> **Navegación en Obsidian:** abre `ABDShared/Docs` como Vault en Obsidian y entra por [`00_MAPA_DOCUMENTACION_OBSIDIAN.md`](00_MAPA_DOCUMENTACION_OBSIDIAN.md) o por [`00_GRAFO_ARQUITECTURA.canvas`](00_GRAFO_ARQUITECTURA.canvas).

---

## 1. Organización

```text
Docs/
├── 00_LLM_ROUTER.md                  Entrada rápida y enrutador de tareas para LLMs
├── 00_MAPA_DOCUMENTACION_OBSIDIAN.md Mapa MOC con wikilinks para Obsidian
├── 00_GRAFO_ARQUITECTURA.canvas      Grafo visual interactivo
├── architecture/                     Normas de ingeniería, estándares y checklist maestro
├── factory/                          Synth Factory v3: arquitectura declarativa, LEGO DSP y bancos
├── dsp/                              Guías de modelado DSP, LutDSP y catálogo de efectos
├── integration/                      Procedimientos de integración de cada módulo compartido
├── specs/                            Protocolos, contratos CDD y especificaciones SysEx (incluye hardware/)
├── ui-ux/                            Sistema de diseño, UnitKit v2, WebFrame v2 y controles
├── decisions/                        ADRs: registro inmutable de decisiones fechadas
├── projects/                         Documentación específica de un producto concreto
├── status/                           Seguimiento activo de trabajo (planes vivos)
├── templates/                        Plantillas base (`build.bat.template`)
└── README.md                         Este índice maestro
```

| Carpeta | Sí va | No va |
|---|---|---|
| `architecture/` | Reglas que aplican a toda la suite | Planes de un producto, estado de una migración |
| `factory/` | Arquitectura declarativa `Synth Factory v3` (contrato único, LEGO DSP, runtime y bancos) | Implementación concreta de un único producto |
| `dsp/` | Cómo se modela un circuito o algoritmo (`DspCore`, `SynthCore`, `LutDSP`, `DspEffects`) | Parámetros de calibración de un instrumento concreto |
| `integration/` | Procedimiento para conectar un módulo en un producto | Decisiones históricas de por qué se eligió ese diseño (eso es un ADR) |
| `specs/` | Estructura de tramas, esquemas `CDD v2.0`, dominios de datos | Implementación interna de un motor |
| `ui-ux/` | Tokens, componentes, `UnitKit v2`, `WebFrame v2`, ergonomía, accesibilidad | Capturas de estado de un proyecto |
| `decisions/` | Contexto, decisión, alternativas rechazadas, fecha (inmutable) | Texto normativo vivo o snippets sin acta |
| `projects/` | Arquitectura, investigación y protocolos de un producto concreto | Cualquier regla que deba cumplir otro producto |
| `status/` | Seguimiento vivo de trabajo abierto | Normas, contratos o planes ya cerrados |

---

## 2. Tipos de documento

Cada documento declara en su cabecera **Tipo**, **Alcance** y **Estado**:

| Tipo | Qué responde | Dónde vive | ¿Se reescribe? |
|---|---|---|---|
| **Estándar / norma** | «Esto se hace así en toda la suite» | `architecture/`, `specs/`, `ui-ux/` | Sí: describe el presente, no la historia |
| **Procedimiento** | «Estos son los pasos para integrar o promover algo» | `integration/`, `architecture/` | Sí |
| **Especificación / protocolo** | «Estos son los bytes, campos y dominios» | `specs/` | Sí, versionando el cambio |
| **Referencia** | «Este es el catálogo o inventario verificado» | `dsp/`, `architecture/`, `ui-ux/` | Sí, contra el código |
| **Guía de componente** | «Este componente tiene esta API y este contrato» | `ui-ux/`, `integration/` | Sí |
| **Proyecto** | «Este producto funciona así» | `projects/<producto>/` | Sí, con el producto |
| **Seguimiento** | «Esto falta, esto está en curso» | `status/` | Sí; al cerrarse se archiva |
| **Acta / ADR** | «El día X decidimos esto y rechazamos aquello» | `decisions/` | **No.** Se supera con otro ADR o sección `Estado` |
| **Histórico** | «Esto rigió y ya no rige» | `_Deprecados/Docs/` | **No** |

**Leyenda de estado:** ✅ vigente · 🟡 vigente con deuda documentada · 📋 activo / en evolución · 🗄️ histórico.

---

## 3. Índice

### 3.0 `factory/` — arquitectura declarativa `Synth Factory v3` (13 documentos + canvas)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [factory/README.md](factory/README.md) | Arquitectura Maestra | ✅ | Visión general de `Synth Factory v3` y Frontera de Oro (`ADR-012`) |
| [01_ROADMAP_SYNTH_FACTORY.md](factory/01_ROADMAP_SYNTH_FACTORY.md) | Hoja de ruta | ✅ | Fases `F0–F6` completadas: reestructuración DRY, bancos y flota Nivel Oro |
| [02_CONTRATO_UNICO_Y_MANIFIESTO.md](factory/02_CONTRATO_UNICO_Y_MANIFIESTO.md) | Especificación | ✅ | `suite_products.json`, `<modelo>_parameter_spec.json` SSOT y `synth.manifest.json` |
| [03_CATALOGO_LEGO_DSP_Y_RUNTIME.md](factory/03_CATALOGO_LEGO_DSP_Y_RUNTIME.md) | Estándar | ✅ | Piezas LEGO DSP (`Voice Blueprint`), `StandaloneSynthAdapter`, Runtime WebUI/WASM y tests |
| [04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md](factory/04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md) | Estándar | ✅ | Taxonomía por marca, bandeja `_pending/`, graduación desde `ABDMCX0X` y semillas en 2 niveles |
| [05_INTERFACES_VISUALES_UNITKIT_V3.md](factory/05_INTERFACES_VISUALES_UNITKIT_V3.md) | Estándar | ✅ | Jerarquía `UnitKit v3` (`Capas > Bloques > Elementos > Variaciones`) y utilidades transversales |
| [06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md](factory/06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md) | Estándar | ✅ | Control bidireccional `Hardware <-> Sinte` (`TX`/`RX`, anti-eco y throttle DIN-5) por contrato |
| [07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md](factory/07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md) | Estándar | ✅ | Hub Web único (`web:hub`), `SynthFactory.cmake`, `wasm:stamp`, CI `0 €` y `Vitest`/`CTest` |
| [08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md](factory/08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md) | Gobernanza | ✅ | Auditor determinista por reglas (`suite:audit`) y snapshots ZIP locales (`synth:snapshot`) |
| [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](factory/09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) | Runbook | ✅ | Checklist operativo para creaciones `synth:new` y certificación `synth:certify` Zero-JUCE |
| [10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md](factory/10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md) | Arquitectura | ✅ | Consola web administrativa `http://127.0.0.1:5300/admin/` (docs Obsidian, auditor, snapshots, instalador) |
| [11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md](factory/11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md) | Arquitectura | ✅ | Portal `ABDSynthsWeb` (`web:sync`), `ABDSynths-releases` e instalador desktop `ABDPluginManager` |
| [12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md](factory/12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md) | Hoja de ruta | ✅ | Excelencia Tier-1 (`T1–T6`): tree-shaking, `State Envelope v2`, `Tier1Gate`, `binary:deps` |

### 3.1 `architecture/` — normas, patrones e inventario (16 documentos)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [CALIDAD_Y_ESTANDARES_VST3.md](architecture/CALIDAD_Y_ESTANDARES_VST3.md) | Estándar | ✅ | RT-Safety C++20, SPSC `trivially_copyable`, estabilidad numérica, bypass, NRPN y persistencia JSON sobre `PluginWrapper` |
| [COMPATIBILIDAD_LEGACY_VST2_VMACHINE.md](architecture/COMPATIBILIDAD_LEGACY_VST2_VMACHINE.md) | Estándar | ✅ | 32 bits, `/arch:IA32`, VST 2.4 (`Vst2Wrapper.cpp`) y despliegue en SM Pro Audio V-Machine |
| [DEPRECATION_POLICY.md](architecture/DEPRECATION_POLICY.md) | Política | ✅ | Ciclo de vida de APIs compartidas, registro de deprecaciones (`JUCE`, `iframe` BankManager) y migración de alias JSON |
| [DSP_MODULE_PROMOTION_WORKFLOW.md](architecture/DSP_MODULE_PROMOTION_WORKFLOW.md) | Procedimiento | ✅ | Promoción de algoritmos a `DspCore`, `SynthCore` o `DspEffects` en 6 fases |
| [FX_RACK_CHASSIS_STANDARD.md](architecture/FX_RACK_CHASSIS_STANDARD.md) | Estándar | ✅ | Armario Rack FX 19" (`PolymorphicFxChassis` + `FxRackChassisPanel`, 4 vs 8 bahías, internos vs multi-bus) |
| [GUIA_CREACION_SINTETIZADORES.md](architecture/GUIA_CREACION_SINTETIZADORES.md) | Blueprint | ✅ | Guía maestra `0 % JUCE` (`PluginWrapper`, `§4.8` Clean-Room, `§4.9` Embedded/RPi/MCU, `§6.6` MIDI, `§14` Kickoff, `Apéndice E`) |
| [I18N_MULTI_LANGUAGE_STANDARD.md](architecture/I18N_MULTI_LANGUAGE_STANDARD.md) | Estándar | ✅ | `i18n` en dos capas ES/EN y regla de no traducir acrónimos de síntesis |
| [MODULAR_PACKAGES_STANDARD.md](architecture/MODULAR_PACKAGES_STANDARD.md) | Estándar | ✅ | Subpaquetes `@abdsynths/*`, `workspace:*` y política Zero-Fork |
| [MODULE_CATALOG.md](architecture/MODULE_CATALOG.md) | Referencia | ✅ | Inventario vigente de `Code/`, `Components/`, `Contracts/`, `Assets/`, `Styles/`, `Utils/` y `Scripts/` |
| [PATRON_DUAL_ENGINE_SANCTUARY.md](architecture/PATRON_DUAL_ENGINE_SANCTUARY.md) | Patrón | ✅ | Motor clásico intocable + motor expandido, reglas RT y paridad nativa ↔ WASM |
| [PLUGIN_WRAPPER_DRY_STANDARD.md](architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) | Estándar | ✅ | Wrapper único `PluginWrapper` `0 % JUCE` (`CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper` + `CHOC` + `miniaudio`/`libremidi`) |
| [PLUGINVAL_Y_CONVENCIONES_CI.md](architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) | Criterio de CI | ✅ | `pluginval` strictness 10, gates CI `PluginWrapper` y convenciones de PR/merge |
| [SECURITY_STANDARDS.md](architecture/SECURITY_STANDARDS.md) | Estándar | ✅ | Seguridad app/web, frontera C++ (`ChocWebViewHost`), rutas canónicas y `SafeSampleLoader` |
| [SUITE_COMPLIANCE_CHECKLIST.md](architecture/SUITE_COMPLIANCE_CHECKLIST.md) | Estándar | ✅ | Checklist verificable de cumplimiento técnico transversal (`A..H`) |
| [SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md](architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) | Estándar | ✅ | Arquitectura en 4 capas, registro SSOT `<engine>Blocks.js`, `UNIFIED_COMMON_SPECS` y Dual-Host (`Standalone` vs `ABDMCX0X`) |
| [WORKSPACE_DISK_FIRST_STANDARD.md](architecture/WORKSPACE_DISK_FIRST_STANDARD.md) | Estándar | ✅ | Operación `100 % Disk-First` (`WORKING FOLDER`), `WorkspaceGateModal`, CAS y semillas `< 2 MB` vs `>= 2 MB` |

### 3.2 `dsp/` — modelado, algoritmos y catálogo DSP (10 documentos)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md](dsp/ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md) | Guía de diseño | 🟡 | TPT/ZDF, `MoogLadderVCF`, `KorgMS20VCF` (Newton-Raphson), `Tb303DiodeLadder`, `EmaxHChip` y enlaces a `DspCem3320`/`Prophet`/`CZ101` |
| [ARPEGGIATORS_GUIDE.md](dsp/ARPEGGIATORS_GUIDE.md) | Guía de diseño | ✅ | `Arpeggiator` (11 modos), `ArpeggiatorJuno` y `GrooveArpeggiator` (64 pasos, 64 patrones Virus, swing bipolar) |
| [CONTROL_SEQUENCER_INTEGRATION_GUIDE.md](dsp/CONTROL_SEQUENCER_INTEGRATION_GUIDE.md) | Guía de integración | ✅ | `abd::synth::ControlSequencer` (32 pasos, direcciones/moción, slew exponencial cacheado, interacción con `ModMatrixT`) |
| [DRIFT_ENGINE_GUIDE.md](dsp/DRIFT_ENGINE_GUIDE.md) | Guía de diseño | ✅ | Deriva térmica analógica (`DriftEngine`: Padé `[3/3]` `fastTanh`, `setSeed()` y `setSharedBoardDrift()`) |
| [EFECTOS_CATALOGO_EMULACION.md](dsp/EFECTOS_CATALOGO_EMULACION.md) | Referencia | ✅ | Catálogo completo de `Code/DspEffects/` (56 tipos base `1..56` + extensiones `58..95`) |
| [ENVELOPE_ANALOG_INTEGRATION_GUIDE.md](dsp/ENVELOPE_ANALOG_INTEGRATION_GUIDE.md) | Guía de integración | ✅ | `abd::synth::EnvelopeAnalog` y familia de envolventes `SynthCore`/`DspCore` |
| [JUNO_HPF_FILTER_GUIDE.md](dsp/JUNO_HPF_FILTER_GUIDE.md) | Guía de diseño | ✅ | HPF Juno de 4 posiciones y continuo (`JunoHPFContinuous` con suavizado ~5 ms + `snapCutoff()`) |
| [LFO_ANALOG_INTEGRATION_GUIDE.md](dsp/LFO_ANALOG_INTEGRATION_GUIDE.md) | Guía de integración | ✅ | `abd::synth::LfoAnalog` + módulos header-only `JunoLfoProfile.h` y `JunoDcoLfoDepth.h` |
| [LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md](dsp/LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md) | Referencia | ✅ | `ABDShared::LutDSP`: `FilterLut`, `LutEvaluatorSimd`, `VoiceDispersionModel` y modelos medidos |
| [MIDI_EFFECTS_GUIDE.md](dsp/MIDI_EFFECTS_GUIDE.md) | Referencia | ✅ | Procesadores `Code/SynthCore/MidiEffects/` (`MidiFxChain`, `MidiChaseDelay`, `MidiHumanizer`, etc.) |

### 3.3 `integration/` — cómo se integra (23 documentos)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [INTEGRATION_GUIDE.md](integration/INTEGRATION_GUIDE.md) | Índice maestro | ✅ | Punto de entrada: CMake `PluginWrapper`, WebUI `workspace:*`, componentes y contratos |
| [ABDAUDIOLAB_CLI_GUIDE.md](integration/ABDAUDIOLAB_CLI_GUIDE.md) | Guía de integración | ✅ | Calibración y verificación A/B automatizada con `ABDAudioLab_Cli.exe` (`0 % JUCE`) |
| [AUTO_UPDATER_RELEASES.md](integration/AUTO_UPDATER_RELEASES.md) | Guía | ✅ | `ABDShared::AutoUpdater` + `ABDSynths-releases` + SemVer y empaquetado de releases |
| [BANK_MANAGER_INTEGRATION.md](integration/BANK_MANAGER_INTEGRATION.md) | Guía | ✅ | Estándar `ADR-011` Zero-Iframe (`UnifiedBankModal`, `BanksWorkspaceService`, `BanksWorkspaceSeeder`, `banksFs.*`, CAS) |
| [BUILD_AND_PACKAGING_GUIDE.md](integration/BUILD_AND_PACKAGING_GUIDE.md) | Guía | ✅ | Firma/notarización macOS (`.pkg`) y empaquetado Windows WiX 4/5 (`.msi`) para `PluginWrapper` |
| [CLEAN_MACHINE_VERIFICATION_CHECKLIST.md](integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) | Plantilla + acta | ✅ | Reglas `S11.1..S11.12` y acta de verificación en equipo limpio Windows 11 (`PluginWrapper` + Disk-First) |
| [COVER_POPUP_INTEGRATION.md](integration/COVER_POPUP_INTEGRATION.md) | Guía de componente | ✅ | Hover preview y modal ampliado de carátulas y frontales 19'' (`CoverPopup`) |
| [DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md](integration/DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md) | Guía | ✅ | Sonda diagnóstica 440 Hz (`ABDShared::DiagnosticProbe` + modal WebUI) |
| [FX_FACEPLATES_AND_MODAL_INTEGRATION.md](integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) | Guía y catálogo | ✅ | Carátulas 19'' (`UnitFxShell` / `createKitFxFaceplate`), `FxPickerModal` (95 algoritmos) y `MultiBusFxRackModal` |
| [INTEGRACION_PERFORMANCE_DECK.md](integration/INTEGRACION_PERFORMANCE_DECK.md) | Guía de componente | ✅ | Superficie universal `PerformanceDeck` (`CDD v2.0`, `overlay`/`modeless`, `EDIT`/`LEARN`, `.abdperf.json`) |
| [KEYBED_WEBVIEW2_INTEGRATION.md](integration/KEYBED_WEBVIEW2_INTEGRATION.md) | Guía | ✅ | Teclado `@abdsynths/midi-keyb`, `setPlayableNotes` y `mountKeyboardMasterStrip` |
| [LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md](integration/LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md) | Guía | ✅ | Motor LA-32 (`la50_synth` / `cm32_synth` / `d110_synth`) y efectos Roland reutilizables |
| [MIDI_EFFECTS_CREATION_AND_INTEGRATION.md](integration/MIDI_EFFECTS_CREATION_AND_INTEGRATION.md) | Procedimiento | ✅ | `Components/MidiFaceplates/`, `UnitKit v2`, `StandaloneArpRunner` y cableado Dual-Host |
| [PARAMETER_GESTURES.md](integration/PARAMETER_GESTURES.md) | Contrato de suite | ✅ | Un arrastre = un gesto (`createGestureTracker` -> `WebViewBridgeClient` -> `CLAP_EVENT_PARAM_GESTURE_*`) |
| [PIEZAS_ESTANDAR_ABDSHARED.md](integration/PIEZAS_ESTANDAR_ABDSHARED.md) | Referencia | ✅ | Piezas estándar reutilizables (`OversampledOutput2x`, `DspCem3320Vcf`, `MicroTuning`, `MidiClockFollower`, `Base64Codec`, `createPatchHistory`) |
| [PLUGIN_WRAPPER_INTEGRATION_GUIDE.md](integration/PLUGIN_WRAPPER_INTEGRATION_GUIDE.md) | Procedimiento | ✅ | Migración paso a paso a `PluginWrapper` (`PluginEngineBase`, `abd_add_synth_plugin`, Disk-First) |
| [REGISTRY_CODEGEN.md](integration/REGISTRY_CODEGEN.md) | Procedimiento | ✅ | Generador único de registro (`Scripts/registry/cli.mjs` `--cpp` / `--js` / `--check`) |
| [SCOPE_INTEGRATION_GUIDE.md](integration/SCOPE_INTEGRATION_GUIDE.md) | Guía | ✅ | `ABDShared::ScopeCoreHeaders` (`ScopeTap::writeStereo`) + `@abdsynths/scope` sobre `PluginWrapper` |
| [SCRIPTS_AND_TOOLING_GUIDE.md](integration/SCRIPTS_AND_TOOLING_GUIDE.md) | Guía de integración | ✅ | Organización de `ABDShared/Scripts/`, lanzador `abd-tools` y referencia CLI/CI |
| [SYNTH_ENGINE_INTEGRATION_GUIDE.md](integration/SYNTH_ENGINE_INTEGRATION_GUIDE.md) | Procedimiento | ✅ | Checklist oficial de 4 capas asépticas y 10 pasos para motores `ISoundEngine` en `ABDMCX0X` + Standalone |
| [THREE_TIER_HARDWARE_ARCHITECTURE.md](integration/THREE_TIER_HARDWARE_ARCHITECTURE.md) | Guía | ✅ | Arquitectura 3 capas: `Contracts/*.json` -> `HardwareDrivers` / `LibreMidiHardwareBackend` -> WebUI |
| [WASM_DSP_BUILD_GUIDE.md](integration/WASM_DSP_BUILD_GUIDE.md) | Guía | ✅ | `abd_add_wasm_plugin` (`WasmWrapper.cmake`), `WasmPluginBridge.cpp`, `BaseWasmAudioBridge` y restricciones `AudioWorklet` |
| [WEBVIEW_BRIDGE_PROTOCOL.md](integration/WEBVIEW_BRIDGE_PROTOCOL.md) | Contrato | ✅ | Protocolo RPC vigente `ChocWebViewHost` (`window.__ABD_BRIDGE__` + `WebViewBridgeClient.js` + telemetría) |

### 3.4 `specs/` — protocolos y datos (6 documentos)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [ABD_STRUCTURED_ROMPLER_AND_ABDBANK_SPEC.md](specs/ABD_STRUCTURED_ROMPLER_AND_ABDBANK_SPEC.md) | Especificación | ✅ | Structured Rompler en 4 niveles, `.abdbank`, `.abdpreset` y herramientas `nmm_*` de `ABDNeuModMakr` |
| [ABDSYNTHS_SYSEX_SPEC.md](specs/ABDSYNTHS_SYSEX_SPEC.md) | Protocolo | ✅ | Protocolo SysEx propio (`F0 7D <modelId>`) y `SysExCodec` (incluye sobrecargas `std::span` zero-alloc) |
| [COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) | Estándar | ✅ | **CDD v2.0**: primitivas, `SymBipolar`, `wireZeroCenter`, LUTs, `ParamGrouping` y generador único |
| [hardware/JUNO-106_SYSEX_SPEC.md](specs/hardware/JUNO-106_SYSEX_SPEC.md) | Especificación | ✅ | Layout de 18 bytes (`SW1`/`SW2`), estado `PluginWrapper` y pacing de transmisión |
| [hardware/PRO-800_SYSEX_SPEC.md](specs/hardware/PRO-800_SYSEX_SPEC.md) | Referencia | 🟡 | Mapa de bytes del Behringer Pro-800, CC 0–123 y sanitización en `Pro008SoundEngine` / `behringerPro800Adapter` |
| [hardware/ROLAND_AIRA_MODULAR_SYSEX_SPEC.md](specs/hardware/ROLAND_AIRA_MODULAR_SYSEX_SPEC.md) | Protocolo | ✅ | RQ1/DT1, mapa de módulos y validación normativa de checksum RX |

### 3.5 `ui-ux/` — sistema de diseño y componentes (19 documentos)

| Documento | Tipo | Estado | Nota |
|---|---|---|---|
| [DESIGN_SYSTEM_GUIDE.md](ui-ux/DESIGN_SYSTEM_GUIDE.md) | Estándar | ✅ | Filosofía, layout `100vh` responsive por defecto (`StandaloneSynthShell`), `mountFitStage` acotado a réplicas 1:1 |
| [UNIT_UI_KIT_AND_SHELL_GUIDE.md](ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) | Estándar y guía | ✅ | `UnitKit v2` (`UnitEngineShell`, `UnitFxShell`, `StandaloneSynthShell`, `createBlockDrawer`, `mountKeyboardMasterStrip`, overrides) |
| [WEB_FRONTEND_FRAMEWORK.md](ui-ux/WEB_FRONTEND_FRAMEWORK.md) | Guía de componente | ✅ | `WebFrame v2` (`@abdsynths/shared/components/webframe`, `<dialog>`, LIFO `Escape`, `z-index`, `dialogResizeCore`) |
| [STYLES_GUIDE.md](ui-ux/STYLES_GUIDE.md) | Estándar | ✅ | Tokens CSS en cascada, 20 familias de tema (40 hojas), `@abdsynths/shared/rack-kit` y texturas |
| [CONTROLS_CATALOG_REFERENCE.md](ui-ux/CONTROLS_CATALOG_REFERENCE.md) | Referencia | ✅ | Catálogo de los 42 controles y visualizadores base (`Components/Controls/*`) |
| [ICONS_GUIDE.md](ui-ux/ICONS_GUIDE.md) | Estándar | ✅ | Regla cero emojis, `Components/Icons/` y catálogo de los 61 SVGs en `Assets/icons/` |
| [SYNTH_NAVBAR.md](ui-ux/SYNTH_NAVBAR.md) | Guía y estándar | ✅ | `SynthNavBar` (`brand: { title, subtitle }`, `Undo/Redo`, orden fijo de menús, `Tools > Hardware`, `data-nav-pin`) |
| [SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md](ui-ux/SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md) | Guía de componente | ✅ | `GlobalSettingsModal`, `ThemeManager`, `NoticeService`, `MpcPadModal`, `GrooveArpeggiatorModal`, `ControlSequencerModal`, `ChordModal`, `MidiMonitor`, `UnitRackShell` |
| [ABOUT_DIALOG.md](ui-ux/ABOUT_DIALOG.md) | Guía de componente | ✅ | Versión, build, `MODEL_ARTWORK_MAP` y `AutoUpdater` (`WinHTTP`/`curl` 4 s) |
| [LCD_GUIDE.md](ui-ux/LCD_GUIDE.md) | Estándar y guía | ✅ | `DisplayStateBus` (`P0..P4`, anti-eco), `mountUniversalLcd` (`strip`/`character`/`oled`/`seven-segment`) y `Lcd*Formatter.h` |
| [MOD_MATRIX_GUIDE.md](ui-ux/MOD_MATRIX_GUIDE.md) | Estándar y guía | ✅ | `ModMatrix v2` (`8/32` slots, `List / Graph` Bezier, `Compact`, `setLive`, `setSlotCount`) e integración `ModMatrixT` |
| [LIVE_SYSEX_INSPECTOR.md](ui-ux/LIVE_SYSEX_INSPECTOR.md) | Guía de componente | ✅ | Monitor y editor byte-a-byte del edit buffer (`popout`/`dock`/`togglePopout`, `registerFloatingDialog`) |
| [MINI_WAVE_SCOPE.md](ui-ux/MINI_WAVE_SCOPE.md) | Guía de componente | ✅ | Visor de onda de 128 muestras con resolución de tokens CSS |
| [STEP_MATRIX.md](ui-ux/STEP_MATRIX.md) | Guía de componente | ✅ | Matriz de pasos editable (vista tipo tracker; desambiguada de `StepButtonStrip` y `PianoRollModal`) |
| [COMPACT_STEREO_VU_INTEGRATION_GUIDE.md](ui-ux/COMPACT_STEREO_VU_INTEGRATION_GUIDE.md) | Guía de componente | ✅ | `compactStereoVu` sobre `AnalogStereoVuMeter` y `WebFrame v2` (`led`/`analog`) |
| [COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE.md](ui-ux/COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE.md) | Guía de componente | ✅ | `compactTransportBar` con `metronomeClicker` y `compact-transport-navbar.css` |
| [GLOBAL_LFO_MODAL_INTEGRATION_GUIDE.md](ui-ux/GLOBAL_LFO_MODAL_INTEGRATION_GUIDE.md) | Guía de componente | ✅ | `globalLfoModal` (`Components/GlobalLfo/`, `DspMultiBusFxRack.h`, `destroy()`) |
| [PIANO_ROLL_INTEGRATION_GUIDE.md](ui-ux/PIANO_ROLL_INTEGRATION_GUIDE.md) | Guía de componente | ✅ | `pianoRollModal` (`Components/PianoRoll/`, import/export MIDI, zoom, grabación, `setWavePeaks`) |
| [RECORD_WAV_MODAL_GUIDE.md](ui-ux/RECORD_WAV_MODAL_GUIDE.md) | Guía de componente | ✅ | `RecordWavModal` (`WebFrame v2`) + `createLiveRecordingSession` para grabación WAV en WASM |

### 3.6 `decisions/` — actas y ADR (inmutables)

Índice detallado en [`decisions/README.md`](decisions/README.md) (`ADR-001` .. `ADR-012`).

### 3.7 `projects/` — documentación de producto

Índice en [`projects/README.md`](projects/README.md): cubre `ABDAudioLab`, `ABDCZ101`, `ABDJUNiO601`, `ABDMCS48SE` (`MCS48_ENGINE_ARCHITECTURE.md`), `ABDMS2000` y `ABDNeural`.

### 3.8 `status/` — seguimiento activo de trabajo

Índice en [`status/README.md`](status/README.md): [`ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md) y [`PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md`](status/PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV.md).

---

## 4. Convenciones

1. **Cabecera obligatoria.** Todo documento empieza con su título (sin emojis) y un bloque `>` con `Tipo`, `Alcance` y `Estado` (y fecha ISO `AAAA-MM-DD`).
2. **Un documento, un propósito.** Si aparecen dos géneros (norma vs seguimiento), se separan.
3. **El estado va en el texto.** Si algo está pendiente o con deuda, se anota junto al punto afectado; si se retira por completo, se mueve a `_Deprecados/Docs/`.
4. **Las actas (`decisions/ADR-*`) no se reescriben.** Solo se actualiza su estado final con `Estado (AAAA-MM-DD)` o un nuevo ADR.
5. **Enlaces relativos dentro de `Docs/`** y rutas de código en texto plano. Prohibido `file:///…`, rutas absolutas `D:\…` y `[[wikilinks]]` fuera de `00_MAPA_DOCUMENTACION_OBSIDIAN.md`.
6. **Fechas en ISO (`AAAA-MM-DD`).**
7. **Tablas de referencia no se duplican.** Un catálogo vive en un solo documento; el resto lo enlaza.
8. **Nombres de archivo:** `MAYUSCULAS_CON_GUIONES.md` para documentos; `ADR-NNN-AAAA-tema.md` para actas.
9. **Repositorios fusionados:** el proyecto es `ABDShared` (`Code/`, `Assets/` con `Assets/styles/`, `Contracts/`, `Components/`, `Utils/`, `Scripts/`). Los antiguos repositorios previos a la fusión solo sobreviven en registros históricos.

### 4.1 Propietario único por dominio (SSOT)

| Dominio Normativo | Documento Propietario Único (SSOT) |
|---|---|
| **Router rápido para LLMs** | [`00_LLM_ROUTER.md`](00_LLM_ROUTER.md) |
| **Wrappers de Plugin sin JUCE (`IPluginEngine`, `CHOC`, `CLAP`, VST3/2, AUv2)** | [`PLUGIN_WRAPPER_DRY_STANDARD.md`](architecture/PLUGIN_WRAPPER_DRY_STANDARD.md) + [`ADR-010`](decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) |
| **Creación de Sintes, Dual-Host, Clean-Room y Embedded** | [`GUIA_CREACION_SINTETIZADORES.md`](architecture/GUIA_CREACION_SINTETIZADORES.md) + [`SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md`](architecture/SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD.md) |
| **DSP RT-Safety, Filtros, Efectos y LutDSP** | [`CALIDAD_Y_ESTANDARES_VST3.md`](architecture/CALIDAD_Y_ESTANDARES_VST3.md) + `dsp/` ([`LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md`](dsp/LUT_DSP_AND_VOICE_DISPERSION_GUIDE.md)) |
| **Rack FX 19" y Catálogo FX** | [`FX_RACK_CHASSIS_STANDARD.md`](architecture/FX_RACK_CHASSIS_STANDARD.md) + [`FX_FACEPLATES_AND_MODAL_INTEGRATION.md`](integration/FX_FACEPLATES_AND_MODAL_INTEGRATION.md) |
| **Workspace Disk-First y Bank Manager Zero-Iframe** | [`WORKSPACE_DISK_FIRST_STANDARD.md`](architecture/WORKSPACE_DISK_FIRST_STANDARD.md) + [`BANK_MANAGER_INTEGRATION.md`](integration/BANK_MANAGER_INTEGRATION.md) + [`ADR-011`](decisions/ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md) |
| **Contratos `CDD v2.0`, `SymBipolar`, Codegen y Gestos** | [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) + [`REGISTRY_CODEGEN.md`](integration/REGISTRY_CODEGEN.md) + [`PARAMETER_GESTURES.md`](integration/PARAMETER_GESTURES.md) |
| **`UnitKit v2 / v3`, Shells, Límites CSS/JS y Overrides** | [`UNIT_UI_KIT_AND_SHELL_GUIDE.md`](ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md) + [`ADR-008`](decisions/ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva.md) |
| **`WebFrame v2`, Primitivas `<dialog>`, NavBar y Modales** | [`WEB_FRONTEND_FRAMEWORK.md`](ui-ux/WEB_FRONTEND_FRAMEWORK.md) + [`SYNTH_NAVBAR.md`](ui-ux/SYNTH_NAVBAR.md) + [`SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md`](ui-ux/SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE.md) |
| **Tokens, Temas, Iconografía (`0 #hex`, `0` emojis) e `i18n`** | [`STYLES_GUIDE.md`](ui-ux/STYLES_GUIDE.md) + [`ICONS_GUIDE.md`](ui-ux/ICONS_GUIDE.md) + [`I18N_MULTI_LANGUAGE_STANDARD.md`](architecture/I18N_MULTI_LANGUAGE_STANDARD.md) |
| **Seguridad (`S1..S12`), QA (`pluginval` 10), Checklist y Equipo Limpio** | [`SECURITY_STANDARDS.md`](architecture/SECURITY_STANDARDS.md) + [`PLUGINVAL_Y_CONVENCIONES_CI.md`](architecture/PLUGINVAL_Y_CONVENCIONES_CI.md) + [`SUITE_COMPLIANCE_CHECKLIST.md`](architecture/SUITE_COMPLIANCE_CHECKLIST.md) + [`CLEAN_MACHINE_VERIFICATION_CHECKLIST.md`](integration/CLEAN_MACHINE_VERIFICATION_CHECKLIST.md) |

*(Skills asociadas: `abd-synth-creation-guide`, `abd-dsp-and-wasm`, `abd-audio-rt-and-disk-first`.)*

---

## 5. Documentos retirados

Los documentos superados se conservan sin mantenimiento en [`_Deprecados/Docs/README.md`](../_Deprecados/Docs/README.md) (con banner de sustitución y fila de inventario). Nunca quedan copias duplicadas dentro de `Docs/`.
