# Architecture Decision Records (ADR) & Actas de Gobierno

> **Tipo:** Índice · **Alcance:** Registro inmutable de decisiones de arquitectura y gobierno técnico de la suite ABDSynths · **Estado:** ✅ Vigente (`2026-12-22`)

Este directorio constituye el **registro inmutable de decisiones de arquitectura y gobierno técnico** de la suite **ABDSynths**. 

A diferencia de los documentos vivos (`architecture/`, `integration/`, `specs/`, `ui-ux/`, que describen el estándar presente sin ruido histórico), los ADRs capturan el contexto, la auditoría, los dilemas evaluados, las propuestas aceptadas y los motivos de las alternativas rechazadas en una fecha concreta. El índice general de `Docs/` está en [`../README.md`](../README.md).

---

## Índice de Decisiones de Arquitectura (ADRs)

| ADR | Fecha | Dominio | Título y Resumen | Estado |
|---|:---:|:---:|---|:---:|
| [ADR-001](ADR-001-2026-arquitectura-modernizacion.md) | 2026-11-07 | Arquitectura | **Modernización y Estándares Globales 2026:** Adopción de RCU para presets, payloads SPSC *trivially copyable*, paridad nativo/WASM (DspSources.cmake), hibernación sin lector. Rechazo de microfrontends y rampas SIMD en bloque. | ✅ Adoptado |
| [ADR-002](ADR-002-2026-dsp-filtros-oversampling.md) | 2026-11-07 | DSP | **Revisión y Estándares de Procesamiento de Señal:** Confirmación de filtros TPT/ZDF y Newton-Raphson; adopción de sobremuestreo polifásico para saturación OTA; resolución implícita para K35; rechazo de falsos positivos en filtros bilineales y drift determinista. | ✅ Adoptado |
| [ADR-003](ADR-003-2026-integration-puente-telemetria.md) | 2026-11-07 | Integración | **Arquitectura de Doble Canal y Telemetría:** Desacoplamiento entre canal asíncrono JSON tipado y telemetría lock-free SPSC con ArrayBuffer binario; aislamiento de caché WebView2 (UserDataFolder); adopción de `beginChangeGesture`/endChangeGesture en WebUI. | ✅ Adoptado |
| [ADR-004](ADR-004-2026-specs-cdd-wire-bipolar.md) | 2026-11-07 | Especificaciones | **Diccionario Común de Datos (CDD v2.0) y Traducción de Dominios:** Deprecación de fórmulas lineales (raw+64)/127; adopción de SymBipolar con centro matemático exacto en 0.5 y tablas LUT de ROMs de hardware; validación estricta de volcados SysEx. | ✅ Adoptado |
| [ADR-005](ADR-005-2026-ui-ux-design-tokens.md) | 2026-11-07 | UI/UX | **Sistema de Diseño Visual, Tokens CSS e Inspección:** Adopción de mountFitStage como contenedor raíz obligatorio para HiDPI/Retina; ranuras normativas en SynthNavBar (MIDI Ch, Audio Device, Diagnóstico 440 Hz); contrato de solo lectura en LiveSysExInspector. | ✅ Adoptado y ejecutado |
| [ADR-006](ADR-006-2026-ui-ux-critica-auditoria-externa.md) | 2026-11-08 | UI/UX | **Juicio crítico de la auditoría externa de UI/UX:** DOM para displays alfanuméricos y Canvas solo para mapas de bits; relay selectivo de teclas al DAW desde `overlayFocus`; textura por pseudo-capa en vez de `background-blend-mode`; coalescencia en `requestAnimationFrame` y virtualización por umbral en el inspector; `mountFitStage` como norma. | ✅ Aceptado y clasificado |
| [ADR-007](ADR-007-2026-perfil-lfo-j6-j60.md) | 2026-11-13 | DSP | **Perfil LFO del Juno-6/60:** un solo LFO global para los tres modelos y un perfil de datos (`JunoLfoProfile.h`: `rateHz`, `delaySeconds`, `delayTauSeconds`) en vez de un motor nuevo; tabla de 11 puntos medidos sobre hardware (KR-106) y retardo RC propio, con el LFO por voz eliminado. Queda pendiente la medida propia del 60. | ✅ Adoptado |
| [ADR-008](ADR-008-2026-ui-ux-unitkit-shells-y-arquitectura-compositiva.md) | 2026-11-28 | UI/UX y Arquitectura | **Adopción de `UnitKit`, Política de Identidad por Arquetipo y Dual-Kit Compositivo:** kit UI declarativo DRY (`'ms2000'`, 4 tallas `xs..lg`, `@layer`), `0` overrides en `ABDMCX0X` vs estética icónica en standalone vía `registerUnitOverride`, y composición C++/WebUI con 3 barreras de seguridad. | ✅ Adoptado |
| [ADR-009](ADR-009-2026-contrato-modulacion-abdeep.md) | 2026-10-06 | Especificaciones | **Etiquetas honestas `Dest N` en contrato `abdeep` (rescatado `2026-11-28` de `ABDSharedAssets/ADR-0001`):** unifica `73-128` como `Dest 73..128` y mantiene `Fx 1 Level` en `129`. | ✅ Adoptado |
| [ADR-010](ADR-010-2026-deprecacion-juce-clap-wrapper-choc.md) | 2026-12-08 | Arquitectura | **Deprecación Oficial de JUCE y Adopción de `CLAP` + `clap-wrapper` + `CHOC`:** retirada de `juce_*`/`APVTS`/`WebView2Bridge`, adopción de `ABDShared::PluginWrapper` (`CLAP` + `clap-wrapper` VST3/AUv2 + `Vst2Wrapper`), Standalone propio (`miniaudio` + `libremidi`) y `CHOC` para WebView + `choc::json`. | ✅ Adoptado |
| [ADR-011](ADR-011-2026-bank-manager-unificado-y-workspace-bancos.md) | 2026-12-09 | Arquitectura y UX | **Bank Manager Unificado Zero-Iframe y Workspace Compartido:** motor headless único (31 modelos), UI única en `ABDShared` (`Components/bank/` + `Components/BankManager/`), carpeta compartida `banksRootDir` (`suite_config.json`), drop-in pasivo, clasificación visual con creación automática de carpetas, etiquetas `tags[]`, portadas `cover.webp` sin JSON manual y `Format Importer Registry` para cintas FSK (`ABDJUNiO601`). | ✅ Adoptado |
| [ADR-012](ADR-012-2026-arquitectura-declarativa-synth-factory-y-bancos.md) | 2026-12-22 | Arquitectura y Bancos | **Arquitectura Declarativa `Synth Factory v3`, Runtime Standalone y Gestión Escalable de Bancos:** Frontera de Oro (Contrato JSON + *Voice Blueprint* C++20 LEGO + Runtime único en `ABDShared`), catálogo `suite_products.json` anti-colisiones, `WORKING FOLDER` con `_pending/` fuera de Git, semillas en 2 niveles (`ABDFactoryBanks` + catálogo `SHA-256`) y `abd-tools synth:new` / `synth:doctor`. | ✅ Adoptado |

---

## Estado de los veredictos

Un ADR no se reescribe, pero sus veredictos envejecen. Cuando un documento auditado se corrige después del acta, la corrección se anota **dentro del ADR**, en una sección `Estado (AAAA-MM-DD)` al final, sin tocar la tabla original:

* **ADR-003 §2.6 — `WASM_DSP_BUILD_GUIDE.md`:** el 🔴 «obsoleto» describía la versión anterior; la guía ya prohíbe copiar JUCE y exige `DspSources.cmake`. Queda pendiente el gate de paridad (P2/P3). Ver «Estado 2026-11-10» al final del acta.
* **ADR-004 §1, fila 2 — `COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`:** el veredicto 🔴 «obsoleto» se refiere al documento **v1.0**, hoy archivado como `_Deprecados/Docs/WIRE_DOMAIN_TRANSLATION.md`. El archivo actual es **CDD v2.0** y está vigente. Ver «Estado 2026-11-10» al final del acta.

Regla: si un veredicto deja de ser cierto, no se borra ni se reescribe la tabla; se fecha el cambio de estado y se enlaza el documento que lo demuestra.

---

## Directrices para Nuevos ADRs

1. **Inmutabilidad:** Una vez aceptado y fechado, un ADR no se reescribe. Si una decisión cambia en el futuro, se redacta un nuevo ADR que *supera* (*supersedes*) al anterior.
2. **Formato Estándar:** Cada ADR debe incluir:
   - **Contexto:** Problema o auditoría que motivó la evaluación.
   - **Decisión:** Qué se adopta explícitamente y dónde queda implementado.
   - **Alternativas Rechazadas:** Qué no se adopta y fundamentación técnica objetiva.
   - **Consecuencias:** Impacto en el código fuente, pruebas de regresión y dependencias.
3. **Cabecera:** `Estado`, `Fecha` y `Ámbito`. Si el acta juzga documentos, la tabla de veredictos debe nombrarlos con su ruta real en el repositorio, no con el nombre que use la auditoría externa.
4. **Cierre del ciclo:** un ADR con acciones pendientes (P1…Pn) no está «ejecutado»; su estado es «Adoptado». La fila de estado de cada acción se añade al final cuando se aplica, como hace ADR-005 §4.
