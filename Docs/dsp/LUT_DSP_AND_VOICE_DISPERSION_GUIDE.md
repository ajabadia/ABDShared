# Guía de `LutDSP` y Dispersión Analógica de Voces

> **Tipo:** Referencia técnica DSP · **Alcance:** `ABDShared/Code/LutDSP/` (`ABDShared::LutDSP`, namespace `abd::lutdsp`) · **Estado:** ✅ Vigente (`2026-12-21`)

---

## 1. Propósito y Frontera Arquitectónica

`ABDShared::LutDSP` es un módulo **header-only** (`INTERFACE` en `ABDShared/Code/CMakeLists.txt`, dependiente de `ABDShared::DspCore`) dedicado a **filtros calibrados por tablas medidas en hardware** y **dispersión analógica de tolerancias entre voces**.

- **No confundir con curvas de parámetros:** las tablas de conversión de mando (`Contracts/lut_tables.json` / `Contracts/lutRegistry.js`) pertenecen al dominio de contratos (`CDD v2.0` — ver [COMMON_DATA_DICTIONARY_AND_INTEGRATION.md](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md) §4.5). `Code/LutDSP/` evalúa respuesta acústica y calibración de corte/resonancia en el hilo de audio.

---

## 2. Componentes Principales (`ABDShared/Code/LutDSP/`)

| Archivo | Símbolo principal | Función |
|---|---|---|
| `LutEvaluatorSimd.h` | `AbdBatchedPoint`, evaluador SIMD | Evalúa rejillas 2D `(cutoffPos, resonancePos)` exportadas por `ABDAudioLab` mediante interpolación bilineal alineada a 16 bytes. |
| `LutFilter.h` | `abd::lutdsp::FilterLut` | Miembro LUT de la familia de filtros (`DspCore/DspFilterFamily.h`): aplica el corte y la Q medidos sobre el núcleo TPT compartido, recorta contra Nyquist y expone `getRequestedCutoff()`, `getMeasuredCutoffHz()`, `getCutoff()`, `getMeasuredThdPercent()` y `getMeasuredDriftHz()`. Si `hasTable()` es `false`, degrada al comportamiento analítico de la familia. |
| `AnalogLutFilterModule.h` | `AnalogLutFilterModule` | Módulo envoltorio de filtro LUT listo para integrar en motores de voz. |
| `VoiceDispersionModel.h` | `abd::lutdsp::VoiceDispersionModel<NumVoices>` | Genera tolerancias estáticas deterministas por voz (`reseed(seed, ...)`: offset de corte VCF, Q, ganancia VCA, tracking por octava) mediante `std::mt19937` + distribución normal truncada `±2σ`, y deriva térmica lenta por bloques (`stepThermalDrift()`). |
| `VoiceAllocator.h` | `VoiceAllocator` | Asignador de voces ligero para pruebas y consumidores `LutDSP`. |
| `models/OfficialLutModels.h` | `lut_*` | Índice canónico de tablas medidas en hardware real (incluye pares `.h` + `.json`). |

---

## 3. Modelos Oficiales Incluidos (`Code/LutDSP/models/`)

1. `lut_behringer_pro800_cem3320_vcf.h` — Behringer Pro-800 (CEM3320 VCF)
2. `lut_casio_cz101_phase_distortion_resonant.h` — Casio CZ-101 (PD resonante)
3. `lut_korg_ms2000_dsp56362_vcf.h` — Korg MS2000 (DSP56362 VCF)
4. `lut_roland_juno106_ir3109_vcf.h` — Roland Juno-106 (IR3109 VCF)
5. `lut_roland_aira_bitrazer_filter.h` — Roland AIRA Bitrazer
6. `lut_manual_eurorack_vcf_diode_ladder.h` — Eurorack Diode Ladder manual
7. `lut_mock_va_synth_moog_ladder.h` — Modelo de referencia `8×4` para tests (`LutDSPTests.cpp`)

---

## 4. Consumo en CMake y Nota RT-Safety

```cmake
target_link_libraries(MiMotor PRIVATE ABDShared::DspCore ABDShared::LutDSP)
```

- **Determinismo RT-Safe de `VoiceDispersionModel::stepThermalDrift()`:** usa un generador Xorshift32 por instancia (`thermalRngState_`) inicializado en `reseed(seed)` sin llamadas a `std::rand()` ni entropía del sistema, por lo que es determinista bit a bit y seguro en WASM/`AudioWorklet`.
- **Relación con filtros analíticos:** véase [ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md](ANALOG_FILTERS_DESIGN_AND_INTEGRATION.md) y [ABDAUDIOLAB_CLI_GUIDE.md](../integration/ABDAUDIOLAB_CLI_GUIDE.md) para el flujo de medición que genera las tablas `.h`/`.json`.
