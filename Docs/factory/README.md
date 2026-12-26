# Synth Factory v3 — Visión General y Frontera de Oro

> **Tipo:** Arquitectura Maestra · **Alcance:** Nueva generación declarativa de la suite ABDSynths (`Synth Factory v3`) · **Estado:** ✅ Vigente (`2026-12-22`)

Documentación maestra de la evolución **100 % DRY** formalizada en [ADR-012](../decisions/ADR-012-2026-arquitectura-declarativa-synth-factory-y-bancos.md). Su objetivo es que crear y mantener un sintetizador consista únicamente en **declarar su contrato, ensamblar sus piezas LEGO DSP (creando solo las que falten) y añadir sus especialidades propias**, heredando automáticamente todo el host, la UI base, el audio web WASM y la certificación de calidad.

---

## 1. La Frontera de Oro (Qué va en cada capa)

Para alcanzar el 100 % de reutilización sin caer en un sistema rígido ni en un DSL JSON imposible de depurar, cada pieza tiene una frontera exacta:

| Capa | Dónde vive | Qué contiene | Por qué |
|---|---|---|---|
| **1. Contrato Único** | `ABDShared/Contracts/` + `synth.manifest.json` | Identidad, TUID/puerto, parámetros, curvas/LUTs, CC/NRPN/SysEx, bloques UI y `FxRack` | Datos puros verificables por esquema, sin esquemas JSON locales duplicados |
| **2. *Voice Blueprint* (DSP LEGO)** | `ABDShared/Code/SynthEngines/` (o `Source/Engine/` en incubación) | ~100 líneas C++20 cableando osciladores, filtros, envolventes y dispersión de `DspCore`/`SynthCore`/`LutDSP` | Mantiene velocidad nativa, SIMD, inlining y portabilidad MCU (`float32`, 0 heap) |
| **3. *Standalone Host Runtime*** | `ABDShared/Code/PluginWrapper/` + `Components/StandaloneHost/` | Adaptador lock-free `PluginEngineBase` + `AudioPatchMailbox`, `mountStandaloneSynthApp`, `Utils/wasm/universalSynthWorklet.js`, Vite/Vitest/CMake/CI y tests automáticos | Cero código de infraestructura copiado en repos de sintes; 0 deriva entre hermanos |
| **4. Especialidades (`custom/`)** | `<Repo>/Source/Custom/` + `<Repo>/WebUI/src/custom/` | Solo mecánicas únicas del instrumento (joystick 2D, cinta FSK, menús LCD propios) | Aíslan lo excepcional sin ensuciar el estándar de los demás |

---

## 1.1 Los 3 Arquetipos de Producto de la Suite

No todos los instrumentos son un sinte de parámetros fijos; la arquitectura reconoce tres arquetipos oficiales sin forzar moldes únicos:

| Arquetipo | Repositorios | Cómo usa `Synth Factory v3` |
|---|---|---|
| **1. Sintes Dedicados** | `ABDRD50`, `ABDRJV880`, `ABDRMC303`, `ABDPro008`, `ABDMikroVius`, `ABDEep`, `ABDJUNiO601`... | **100 % completo:** Contrato único + *Voice Blueprint* LEGO + *Standalone Host Runtime* automático (*Thin-Shell* `< 150` L) |
| **2. Workstation Multimotor** | `ABDMCX0X` | **Host consumidor:** monta los mismos `ISoundEngine` + `<engine>Blocks.js` + contratos con su mixer de 16 pistas, `ToneDrawer` inline y BankManager por pista/proyecto |
| **3. Laboratorio Modular** | `ABDModular` | **Cimientos + LEGO DSP:** comparte `PluginWrapper`, `MultiBusFxRack`, piezas `DspCore`, `suite_products.json` y `WORKING FOLDER/_pending/`, conservando su grafo dinámico y conversores `.pch`/`.axp`/`.pd` |

---

## 2. Flujo de Ensamblaje de un Sintetizador

```mermaid
flowchart TD
    PROD["suite_products.json (TUID, puerto, badge)"] --> MAN["synth.manifest.json"]
    SPEC["<modelo>_parameter_spec.json + <modelo>.json"] --> CLI["registry/cli.mjs (C++ + JS)"]
    MAN --> RT_CPP["PluginEngineBase + AudioPatchMailbox (C++20)"]
    MAN --> RT_WEB["mountStandaloneSynthApp + universalSynthWorklet.js"]
    CLI --> RT_CPP
    CLI --> RT_WEB
    LEGO["DspCore + SynthCore + LutDSP (Piezas LEGO)"] --> VOICE["Voice Blueprint (~100 L C++)"]
    VOICE --> RT_CPP
    CUSTOM["custom/ opcional (hooks C++/UI)"] -.-> RT_CPP
    CUSTOM -.-> RT_WEB
    RT_CPP --> CERT["CTest (5 gates) + pluginval 10 + CLAP/VST3/Standalone"]
    RT_WEB --> CERT_JS["Vitest (64+ tests) + WASM + Bundle"]
```

---

## 3. Mapa de Documentos de esta Carpeta

| Documento | Qué resuelve |
|---|---|
| [01_ROADMAP_SYNTH_FACTORY.md](01_ROADMAP_SYNTH_FACTORY.md) | Hoja de ruta ejecutada por fases (`F0–F6`) con criterios verificables de terminado |
| [02_CONTRATO_UNICO_Y_MANIFIESTO.md](02_CONTRATO_UNICO_Y_MANIFIESTO.md) | Formato del contrato único SSOT, `suite_products.json` y `synth.manifest.json` |
| [03_CATALOGO_LEGO_DSP_Y_RUNTIME.md](03_CATALOGO_LEGO_DSP_Y_RUNTIME.md) | Interfaz uniforme LEGO DSP, `StandaloneSynthAdapter`, Runtime WebUI/WASM y tests |
| [04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md](04_ARQUITECTURA_BANCOS_Y_WORKING_FOLDER.md) | Bandeja `_pending/`, curación, `WORKING FOLDER` fuera de Git y semillas en 2 niveles |
| [05_INTERFACES_VISUALES_UNITKIT_V3.md](05_INTERFACES_VISUALES_UNITKIT_V3.md) | Jerarquía `UnitKit v3` (`Capas > Bloques > Elementos > Variaciones`) y utilidades transversales |
| [06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md](06_CONTROL_HARDWARE_BIDIRECCIONAL_POR_CONTRATO.md) | Control bidireccional `Hardware <-> Sinte` (`TX`/`RX`, anti-eco y throttle DIN-5) gobernado por contrato |
| [07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md](07_BUILD_DEV_SERVER_Y_TESTING_UNIFICADOS.md) | Hub Web único, compilación multiplataforma, `SynthFactory.cmake` y estrategia `Vitest` |
| [08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md](08_AUDITOR_REGLAS_Y_SNAPSHOTS_LOCALES.md) | Motor declarativo de auditoría por reglas (`suite:audit`) y snapshots ZIP locales (`synth:snapshot`) |
| [09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md](09_CHECKLIST_CREACION_Y_MIGRACION_ZERO_JUCE.md) | Checklist operativo paso a paso para creaciones nuevas (`synth:new`), migraciones Zero-JUCE y gate `synth:certify` |
| [10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md](10_CONSOLA_WEB_ADMINISTRATIVA_SUITE.md) | Arquitectura implementada de la Consola Web Administrativa (`web:hub /admin/`) para docs, auditor y backups |
| [11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md](11_PORTAL_WEB_RELEASES_E_INSTALADOR_SUITE.md) | Portal `ABDSynthsWeb` (`web:sync`), `ABDSynths-releases` e instalador desktop `ABDPluginManager` |
| [12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md](12_ROADMAP_EXCELENCIA_TIER1_INFRAESTRUCTURA.md) | Roadmap de excelencia Tier-1 (`T1–T6`: tree-shaking, `State Envelope v2`, `Tier1Gate`, CI `0 €`) |
| [00_SYNTH_FACTORY.canvas](00_SYNTH_FACTORY.canvas) | Grafo visual Obsidian de dependencias entre ADR-012 y las piezas de la fábrica |

---

## 4. Relación con la Documentación Previa

Esta carpeta **no rompe** las guías normativas vigentes (`GUIA_CREACION_SINTETIZADORES.md`, `SUITE_COMPLIANCE_CHECKLIST.md`, `WORKSPACE_DISK_FIRST_STANDARD.md`). Las evoluciona progresivamente conforme se completen las fases de [01_ROADMAP_SYNTH_FACTORY.md](01_ROADMAP_SYNTH_FACTORY.md):
- Los sintes actuales siguen auditándose con [SUITE_COMPLIANCE_CHECKLIST.md](../architecture/SUITE_COMPLIANCE_CHECKLIST.md) y [ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md](../status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md).
- Cada fase completada de `Synth Factory v3` promueve piezas hacia `ABDShared` y reduce el código de los repositorios existentes a *Thin-Shells* mediante `abd-tools synth:doctor`.
