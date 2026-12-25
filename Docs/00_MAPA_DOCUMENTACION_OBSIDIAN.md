---
title: Mapa Maestro de Documentación — ABDSynths (Obsidian MOC)
type: moc
tags:
  - abdsynths
  - abdshared
  - moc
  - obsidian
  - arquitectura
updated: 2026-12-22
---

# Mapa Maestro de Documentación (`ABDShared/Docs`)

> **Tipo:** Índice / Mapa MOC Obsidian · **Alcance:** Vault completo `ABDShared/Docs` · **Estado:** ✅ Vigente (`2026-12-22`)  
> **Entrada rápida para LLMs:** [[00_LLM_ROUTER|00_LLM_ROUTER (Invariantes y Enrutador por Tarea)]] · **Grafo visual:** [[00_GRAFO_ARQUITECTURA.canvas|00_GRAFO_ARQUITECTURA.canvas]].

---

## Arquitectura general de la documentación

```mermaid
flowchart LR
  D["decisions/ (ADRs)"] --> A["architecture/ (Normas y Blueprints)"]
  A --> I["integration/ (Procedimientos)"]
  A --> S["specs/ (Contratos y SysEx)"]
  A --> DSP["dsp/ (Modelado y Algoritmos)"]
  A --> UI["ui-ux/ (UnitKit v2 y Controles)"]
  I --> ST["status/ (Checklists y Roadmaps)"]
  DSP --> ST
  UI --> ST
  S --> ST
  ST --> P["projects/ (Productos Concretos)"]
```

---

## Rutas guiadas por flujo de trabajo (Workflows)

### 0. Synth Factory v3 (Arquitectura Declarativa 100% DRY y Bancos Escalables)
1. [[ADR-012-2026-arquitectura-declarativa-synth-factory-y-bancos|ADR-012: Synth Factory v3, Runtime Standalone y Bancos]]
2. [[factory/README|Synth Factory v3: Visión General y Frontera de Oro]] · [[factory/00_SYNTH_FACTORY.canvas|Canvas Visual Synth Factory]]
3. [[01_ROADMAP_SYNTH_FACTORY|Hoja de Ruta Maestra (Fases F0–F5)]]
4. [[02_CONTRATO_UNICO_Y_MANIFIESTO|Contrato Único SSOT y Manifiesto]] · [[03_CATALOGO_LEGO_DSP_Y_RUNTIME|Piezas LEGO DSP y Runtime]] · [[04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER|Bancos, _pending/ y WORKING FOLDER]]

### 1. Crear o modernizar un sintetizador (0% JUCE · Dual-Host)
1. [[00_LLM_ROUTER|00_LLM_ROUTER: Invariantes y Enrutador LLM]]
2. [[ADR-010-2026-deprecacion-juce-clap-wrapper-choc|ADR-010: Deprecación JUCE → PluginWrapper]] · [[ADR-001-2026-arquitectura-modernizacion|ADR-001: Arquitectura de Modernización]]
3. [[GUIA_CREACION_SINTETIZADORES|Guía Maestra de Creación de Sintetizadores]]
4. [[PLUGIN_WRAPPER_DRY_STANDARD|Estándar DRY de PluginWrapper]] → [[PLUGIN_WRAPPER_INTEGRATION_GUIDE|Guía de Integración PluginWrapper]]
5. [[SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD|Estándar Dual-Host (Standalone vs ABDMCX0X)]] → [[SYNTH_ENGINE_INTEGRATION_GUIDE|Integración de Motores en Host]]
6. [[PIEZAS_ESTANDAR_ABDSHARED|Catálogo de Piezas Estándar ABDShared]] · [[MODULE_CATALOG|Catálogo de Módulos]]
7. [[SUITE_COMPLIANCE_CHECKLIST|Checklist Maestro de Cumplimiento Técnico]]

### 2. Modelado y promoción DSP (`SynthCore` / `DspCore` / `LutDSP`)
- [[ADR-002-2026-dsp-filtros-oversampling|ADR-002: Filtros y Oversampling]] · [[ADR-007-2026-perfil-lfo-j6-j60|ADR-007: Perfil LFO J6/J60]]
- [[DSP_MODULE_PROMOTION_WORKFLOW|Workflow de Promoción DSP]] · [[PATRON_DUAL_ENGINE_SANCTUARY|Patrón Dual Engine Sanctuary]] · [[CALIDAD_Y_ESTANDARES_VST3|Calidad y RT-Safety]]
- [[ANALOG_FILTERS_DESIGN_AND_INTEGRATION|Filtros Analógicos]] · [[JUNO_HPF_FILTER_GUIDE|Juno HPF]] · [[LUT_DSP_AND_VOICE_DISPERSION_GUIDE|LutDSP y Dispersión de Voces]]
- [[ENVELOPE_ANALOG_INTEGRATION_GUIDE|Envolventes Analógicas]] · [[LFO_ANALOG_INTEGRATION_GUIDE|LFO Analógico]] · [[DRIFT_ENGINE_GUIDE|Drift Engine]]
- [[ARPEGGIATORS_GUIDE|Guía de Arpegiadores]] · [[CONTROL_SEQUENCER_INTEGRATION_GUIDE|Control Sequencer]] · [[MIDI_EFFECTS_GUIDE|Efectos MIDI (SynthCore)]]

### 3. Sistema de Diseño, `UnitKit v2`, Controles e `I18n`
- [[ADR-005-2026-ui-ux-design-tokens|ADR-005: Design Tokens]] · [[ADR-006-2026-ui-ux-critica-auditoria-externa|ADR-006: Crítica UI/UX]] · [[ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva|ADR-008: UnitKit Shells]]
- [[DESIGN_SYSTEM_GUIDE|Design System]] · [[STYLES_GUIDE|Guía de Estilos]] · [[WEB_FRONTEND_FRAMEWORK|Web Frontend Framework]] · [[UNIT_UI_KIT_AND_SHELL_GUIDE|UnitKit & Shell Guide]]
- [[CONTROLS_CATALOG_REFERENCE|Catálogo de Controles]] · [[SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE|Modales y Widgets Compartidos]] · [[ICONS_GUIDE|Iconos]] · [[I18N_MULTI_LANGUAGE_STANDARD|Estándar I18n ES/EN]]
- [[SYNTH_NAVBAR|SynthNavBar]] · [[ABOUT_DIALOG|AboutDialog]] · [[LCD_GUIDE|LCD]] · [[MOD_MATRIX_GUIDE|ModMatrix]] · [[PIANO_ROLL_INTEGRATION_GUIDE|PianoRoll]]
- [[COMPACT_STEREO_VU_INTEGRATION_GUIDE|CompactStereoVu]] · [[COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE|CompactTransportBar]] · [[GLOBAL_LFO_MODAL_INTEGRATION_GUIDE|GlobalLfoModal]]
- [[MINI_WAVE_SCOPE|MiniWaveScope]] · [[STEP_MATRIX|StepMatrix]] · [[RECORD_WAV_MODAL_GUIDE|RecordWavModal]] · [[LIVE_SYSEX_INSPECTOR|LiveSysExInspector]]
- [[KEYBED_WEBVIEW2_INTEGRATION|Keybed WebView2]] · [[SCOPE_INTEGRATION_GUIDE|Scope Integration]]

### 4. Efectos (`DspEffects`), Faceplates y Rack Multi-Bus
- [[EFECTOS_CATALOGO_EMULACION|Catálogo de Efectos]] · [[FX_RACK_CHASSIS_STANDARD|Estándar Rack FX 19'']]
- [[FX_FACEPLATES_AND_MODAL_INTEGRATION|Faceplates 19'' y Modales FX]] · [[MIDI_EFFECTS_CREATION_AND_INTEGRATION|Efectos MIDI (MidiFaceplates & Dual-Host)]] · [[COVER_POPUP_INTEGRATION|Cover Popup]]

### 5. Contratos, Parámetros, Bancos y SysEx
- [[ADR-003-2026-integration-puente-telemetria|ADR-003: Puente y Telemetría]] · [[ADR-004-2026-specs-cdd-wire-bipolar|ADR-004: CDD Wire Bipolar]] · [[ADR-009-2026-contrato-modulacion-abdeep|ADR-009: Contrato Modulación]] · [[ADR-011-2026-bank-manager-unificado-y-workspace-bancos|ADR-011: BankManager Unificado]]
- [[COMMON_DATA_DICTIONARY_AND_INTEGRATION|Common Data Dictionary (CDD)]] · [[REGISTRY_CODEGEN|Registry Codegen]] · [[PARAMETER_GESTURES|Parameter Gestures]]
- [[THREE_TIER_HARDWARE_ARCHITECTURE|Arquitectura Hardware 3 Capas]]
- [[BANK_MANAGER_INTEGRATION|Integración BankManager]] · [[PLAN_BANK_MANAGER_UNIFICADO|Plan BankManager Unificado]] · [[WORKSPACE_DISK_FIRST_STANDARD|Estándar Workspace Disk-First]] · [[INTEGRACION_PERFORMANCE_DECK|Performance Deck]]
- [[ABDSYNTHS_SYSEX_SPEC|ABDSynths SysEx Spec]] · [[ABD_STRUCTURED_ROMPLER_AND_ABDBANK_SPEC|Structured Rompler & .abdbank]]
- Hardware: [[PRO-800_SYSEX_SPEC|Pro-800 SysEx]] · [[JUNO-106_SYSEX_SPEC|Juno-106 SysEx]] · [[ROLAND_AIRA_MODULAR_SYSEX_SPEC|Roland AIRA SysEx]]

### 6. Build, WASM, Seguridad, Diagnóstico y Calidad
- [[BUILD_AND_PACKAGING_GUIDE|Build & Packaging]] · [[WASM_DSP_BUILD_GUIDE|WASM DSP Build]] · [[WEBVIEW_BRIDGE_PROTOCOL|WebView Bridge Protocol]]
- [[CALIDAD_Y_ESTANDARES_VST3|Calidad VST3]] · [[COMPATIBILIDAD_LEGACY_VST2_VMACHINE|Compatibilidad VST2 / V-Machine]] · [[PLUGINVAL_Y_CONVENCIONES_CI|Pluginval & CI]]
- [[DIAGNOSTIC_PROBE_INTEGRATION_GUIDE|Diagnostic Probe]] · [[ABDAUDIOLAB_CLI_GUIDE|Guía ABDAudioLab CLI]] · [[SECURITY_STANDARDS|Estándares de Seguridad]] · [[AUTO_UPDATER_RELEASES|Auto-Updater]] · [[CLEAN_MACHINE_VERIFICATION_CHECKLIST|Checklist Máquina Limpia]]

---

## Inventario completo por carpeta

<!-- AUTO-INVENTORY:START -->
### `Docs/` — 2 documentos
- [[00_LLM_ROUTER]]
- [[README|README]]

### `architecture/` — 16 documentos
- [[CALIDAD_Y_ESTANDARES_VST3]]
- [[COMPATIBILIDAD_LEGACY_VST2_VMACHINE]]
- [[DEPRECATION_POLICY]]
- [[DSP_MODULE_PROMOTION_WORKFLOW]]
- [[FX_RACK_CHASSIS_STANDARD]]
- [[GUIA_CREACION_SINTETIZADORES]]
- [[I18N_MULTI_LANGUAGE_STANDARD]]
- [[MODULAR_PACKAGES_STANDARD]]
- [[MODULE_CATALOG]]
- [[PATRON_DUAL_ENGINE_SANCTUARY]]
- [[PLUGIN_WRAPPER_DRY_STANDARD]]
- [[PLUGINVAL_Y_CONVENCIONES_CI]]
- [[SECURITY_STANDARDS]]
- [[SUITE_COMPLIANCE_CHECKLIST]]
- [[SYNTH_SUITE_KIT_AND_DUAL_HOST_STANDARD]]
- [[WORKSPACE_DISK_FIRST_STANDARD]]

### `decisions/` — 13 documentos
- [[ADR-001-2026-arquitectura-modernizacion]]
- [[ADR-002-2026-dsp-filtros-oversampling]]
- [[ADR-003-2026-integration-puente-telemetria]]
- [[ADR-004-2026-specs-cdd-wire-bipolar]]
- [[ADR-005-2026-ui-ux-design-tokens]]
- [[ADR-006-2026-ui-ux-critica-auditoria-externa]]
- [[ADR-007-2026-perfil-lfo-j6-j60]]
- [[ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva]]
- [[ADR-009-2026-contrato-modulacion-abdeep]]
- [[ADR-010-2026-deprecacion-juce-clap-wrapper-choc]]
- [[ADR-011-2026-bank-manager-unificado-y-workspace-bancos]]
- [[ADR-012-2026-arquitectura-declarativa-synth-factory-y-bancos]]
- [[decisions/README|decisions/README]]

### `dsp/` — 10 documentos
- [[ANALOG_FILTERS_DESIGN_AND_INTEGRATION]]
- [[ARPEGGIATORS_GUIDE]]
- [[CONTROL_SEQUENCER_INTEGRATION_GUIDE]]
- [[DRIFT_ENGINE_GUIDE]]
- [[EFECTOS_CATALOGO_EMULACION]]
- [[ENVELOPE_ANALOG_INTEGRATION_GUIDE]]
- [[JUNO_HPF_FILTER_GUIDE]]
- [[LFO_ANALOG_INTEGRATION_GUIDE]]
- [[LUT_DSP_AND_VOICE_DISPERSION_GUIDE]]
- [[MIDI_EFFECTS_GUIDE]]

### `factory/` — 13 documentos
- [[01_ROADMAP_SYNTH_FACTORY]]
- [[02_CONTRATO_UNICO_Y_MANIFIESTO]]
- [[03_CATALOGO_LEGO_DSP_Y_RUNTIME]]
- [[04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER]]
- [[05_INTERFACES_VISUALES_UNITKIT_V3]]
- [[06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO]]
- [[07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS]]
- [[08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES]]
- [[09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE]]
- [[10_CONSOLA_WEB_ADMINISTRATIVA_SUITE]]
- [[11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE]]
- [[12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA]]
- [[factory/README|factory/README]]

### `integration/` — 23 documentos
- [[ABDAUDIOLAB_CLI_GUIDE]]
- [[AUTO_UPDATER_RELEASES]]
- [[BANK_MANAGER_INTEGRATION]]
- [[BUILD_AND_PACKAGING_GUIDE]]
- [[CLEAN_MACHINE_VERIFICATION_CHECKLIST]]
- [[COVER_POPUP_INTEGRATION]]
- [[DIAGNOSTIC_PROBE_INTEGRATION_GUIDE]]
- [[FX_FACEPLATES_AND_MODAL_INTEGRATION]]
- [[INTEGRACION_PERFORMANCE_DECK]]
- [[INTEGRATION_GUIDE]]
- [[KEYBED_WEBVIEW2_INTEGRATION]]
- [[LINEAR_ARITHMETIC_ENGINE_INTEGRATION]]
- [[MIDI_EFFECTS_CREATION_AND_INTEGRATION]]
- [[PARAMETER_GESTURES]]
- [[PIEZAS_ESTANDAR_ABDSHARED]]
- [[PLUGIN_WRAPPER_INTEGRATION_GUIDE]]
- [[REGISTRY_CODEGEN]]
- [[SCOPE_INTEGRATION_GUIDE]]
- [[SCRIPTS_AND_TOOLING_GUIDE]]
- [[SYNTH_ENGINE_INTEGRATION_GUIDE]]
- [[THREE_TIER_HARDWARE_ARCHITECTURE]]
- [[WASM_DSP_BUILD_GUIDE]]
- [[WEBVIEW_BRIDGE_PROTOCOL]]

### `projects/` — 8 documentos
- [[HARDWARE_CAPTURE_AND_EXCITATION_PROTOCOLS]]
- [[CZ101_PD_SYSEX_REFERENCE]]
- [[ANALOG_MODELING_RESEARCH_KR106]]
- [[HARDWARE_CALIBRATION_REFERENCE]]
- [[HEADLESS_CORE_ARCHITECTURE]]
- [[MS2000_NATIVE_SYSEX_V2]]
- [[MZ950_REAPROVECHAMIENTO]]
- [[projects/README|projects/README]]

### `specs/` — 6 documentos
- [[ABD_STRUCTURED_ROMPLER_AND_ABDBANK_SPEC]]
- [[ABDSYNTHS_SYSEX_SPEC]]
- [[COMMON_DATA_DICTIONARY_AND_INTEGRATION]]
- [[JUNO-106_SYSEX_SPEC]]
- [[PRO-800_SYSEX_SPEC]]
- [[ROLAND_AIRA_MODULAR_SYSEX_SPEC]]

### `status/` — 5 documentos
- [[ESTUDIO_UX_NAVBAR_UTILIDADES_CONTRATOS_SUITE]]
- [[PENDIENTES_REVISION_MOTORES_DSPEFFECTS_Y_MODULOS_CV]]
- [[PLAN_BANK_MANAGER_UNIFICADO]]
- [[status/README|status/README]]
- [[ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS]]

### `ui-ux/` — 19 documentos
- [[ABOUT_DIALOG]]
- [[COMPACT_STEREO_VU_INTEGRATION_GUIDE]]
- [[COMPACT_TRANSPORT_BAR_INTEGRATION_GUIDE]]
- [[CONTROLS_CATALOG_REFERENCE]]
- [[DESIGN_SYSTEM_GUIDE]]
- [[GLOBAL_LFO_MODAL_INTEGRATION_GUIDE]]
- [[ICONS_GUIDE]]
- [[LCD_GUIDE]]
- [[LIVE_SYSEX_INSPECTOR]]
- [[MINI_WAVE_SCOPE]]
- [[MOD_MATRIX_GUIDE]]
- [[PIANO_ROLL_INTEGRATION_GUIDE]]
- [[RECORD_WAV_MODAL_GUIDE]]
- [[SHARED_MODALS_AND_PERFORMANCE_WIDGETS_GUIDE]]
- [[STEP_MATRIX]]
- [[STYLES_GUIDE]]
- [[SYNTH_NAVBAR]]
- [[UNIT_UI_KIT_AND_SHELL_GUIDE]]
- [[WEB_FRONTEND_FRAMEWORK]]
<!-- AUTO-INVENTORY:END -->

---

## Mantenimiento automático

Este mapa se mantiene sincronizado con `ABDShared/Scripts/docs/sync_obsidian_docs.py` (Python 3 stdlib):

- Resumen en consola (por defecto): `python ABDShared/Scripts/docs/sync_obsidian_docs.py --report`
- Regenerar bloques automáticos: `python ABDShared/Scripts/docs/sync_obsidian_docs.py --write`
- Validación CI (huérfanos, enlaces rotos y `.canvas`): `python ABDShared/Scripts/docs/sync_obsidian_docs.py --check`

<!-- AUTO-RELATIONS:START -->
## Relaciones detectadas (auto-generado)

| Carpeta | Documentos | Enlaces entrantes |
|---|---:|---:|
| `Docs/` | 2 | 4 |
| `architecture/` | 16 | 105 |
| `decisions/` | 13 | 47 |
| `dsp/` | 10 | 26 |
| `factory/` | 13 | 43 |
| `integration/` | 23 | 117 |
| `projects/` | 8 | 10 |
| `specs/` | 6 | 24 |
| `status/` | 5 | 17 |
| `ui-ux/` | 19 | 108 |

**Top 10 hubs (enlaces entrantes):**

- `ui-ux/UNIT_UI_KIT_AND_SHELL_GUIDE.md` (20)
- `ui-ux/WEB_FRONTEND_FRAMEWORK.md` (18)
- `architecture/PLUGIN_WRAPPER_DRY_STANDARD.md` (14)
- `architecture/WORKSPACE_DISK_FIRST_STANDARD.md` (14)
- `decisions/ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md` (14)
- `ui-ux/STYLES_GUIDE.md` (14)
- `specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md` (13)
- `integration/PIEZAS_ESTANDAR_ABDSHARED.md` (12)
- `architecture/CALIDAD_Y_ESTANDARES_VST3.md` (11)
- `integration/BANK_MANAGER_INTEGRATION.md` (11)
<!-- AUTO-RELATIONS:END -->
