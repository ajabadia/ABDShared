# Guía de Uso y Referencia Metrológica — `ABDAudioLab_Cli`

> **Tipo:** Guía · **Alcance:** Toda la suite `ABDSynths` (`ABDAudioLab_Cli`, contratos y verificación metrología DSP) · **Estado:** ✅ Vigente (`2026-12-21`)

> **Binario canónico (0% JUCE):** `ABDAudioLab/build-dry/Release/ABDAudioLab_Cli.exe` *(o `ABDAudioLab_Cli_Dry.exe` cuando `ABDAudioLab_Cli.exe` está bloqueado por el servidor MCP)*  
> **Contratos SSOT:** `ABDShared/Contracts/<modelo>.json` y `ABDShared/Contracts/<modelo>_parameter_spec.json`  
> **Referencias relacionadas:** [`COMMON_DATA_DICTIONARY_AND_INTEGRATION.md`](../specs/COMMON_DATA_DICTIONARY_AND_INTEGRATION.md), [`CALIDAD_Y_ESTANDARES_VST3.md`](../architecture/CALIDAD_Y_ESTANDARES_VST3.md), [`PLUGIN_WRAPPER_DRY_STANDARD.md`](../architecture/PLUGIN_WRAPPER_DRY_STANDARD.md), [`DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md`](DIAGNOSTIC_PROBE_INTEGRATION_GUIDE.md), [`LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md`](LINEAR_ARITHMETIC_ENGINE_INTEGRATION.md)

---

## 1. Principio de Asepsia y Flujo Dirigido por Contratos

`ABDAudioLab_Cli` es **100% aséptico respecto al modelo de sintetizador**: no contiene nombres de productos, IDs de fabricante/modelo ni tamaños de parche hardcodeados en C++.

Cuando necesitas cargar bancos `.syx`, extraer un preset por índice (`--sysex-index N`) o aplicar máscaras de aislamiento de subsistemas (`--sysex-patch`), toda la información de protocolo y mapeo se lee dinámicamente desde `ABDShared/Contracts/`:

1. **Perfil de hardware (`<modelo>.json`):** define `bankManagement.patchDataSize` y `bankManagement.sysexProtocol` (`manufacturerIdHex`, `modelIdByteHex`, `dumpCommandHex`, `checksumAlgorithm`, `addressBytes`, `bankBaseAddressHex`, `editBufferAddressHex`, `patchStrideBytes`, `maxPayloadChunkBytes`).
2. **Diccionario de parámetros (`<modelo>_parameter_spec.json`):** define cada parámetro con `id`, `min`/`max` (wire), `domainMin`/`domainMax` y `binaryPacking` (`byteOffset`, `encoding: Unsigned|Bit`, `bitShift`, `bitMask`).
3. **Resolución simbólica en `--sysex-patch`:** gracias a ambos ficheros puedes escribir ediciones legibles por nombre de parámetro (p. ej. `--sysex-patch "reverbBalance=0,u_chorusBalance=0,u_p1_tvfCutoff=100"`) o por offset crudo (`"415=0,173=0"`), y el CLI recalcula automáticamente las direcciones del *Edit Buffer*, el chunking y el checksum (`ROLAND_7BIT`, `SUM_7BIT`, etc.).

> [!IMPORTANT]
> Si un sintetizador o banco SysEx falla al resolverse en `ABDAudioLab_Cli`, **nunca añadas código específico del modelo dentro de `ABDAudioLab`**: corrige o completa su contrato en `ABDShared/Contracts/<modelo>.json` y `<modelo>_parameter_spec.json` y valídalo con `ABDAudioLab_Cli contract validate`.

---

## 2. Matriz de Decisión: Qué Herramienta Usar Según Qué Quieres Medir

No evalúes nunca un sintetizador únicamente por diferencia de volumen en dB ni por residual temporal (ESR), ya que la fase libre de LFOs, coros, reverbs o muestras PCM con ligero desfase disparan el ESR aunque el timbre sea correcto. Combina siempre el **modo específico** para cada fenómeno físico:

| Qué quieres medir / diagnosticar | Comando / `--mode` recomendado | Métricas clave que devuelve | Cuándo usarlo |
|---|---|---|---|
| **Balance tonal global y similitud espectral A/B** | `compare` (`--align --normalize-gain`) | `esrDb`, `spectral.bands5Db` (`sub`, `low`, `mid`, `high`, `air`), `spectral.spectralCorrelation`, `spectral.spectralCentroidDeltaHz`, `dominantBandIssue`, `stereoBandsDelta`, `refStereoMetrics` vs `stereoMetrics` | Primera pasada A/B entre VST3 candidato y referencia (hardware o VST3). Separa nivel bruto (`rmsStereoDbfs`) de color espectral (`bands5Db`). |
| **Evolución dinámica del timbre y barrido de filtro (TVF/VCF)** | `--mode spectral_envelope` (con `--ref-wav`) | `initialCentroidHz`, `peakCentroidHz`, `peakCentroidTimeMs`, `sustainCentroidHz`, `centroidSpanHz`, `peakRolloff85Hz`, `bandSpanDb`, `refDiff.meanSignedCentroidBiasHz` | Verificar si un filtro abre igual en ataque, cae al mismo ritmo y estabiliza el mismo brillo en sustain. |
| **Afinación, forma de onda, ancho de pulso (PW) y armónicos** | `--mode pitch` *(o `self_osc` para auto-oscilación de filtro)* | `oscillationFreqHz`, `nsdfFreqHz`, `centsFromNominal`, `dutyCyclePercent`, `thdPercent`, `evenToOddDb`, `h2Db..h8Db`, `dcOffset` | Validar osciladores VA (Saw/Square/Pulse), afinación raíz de ondas PCM, simetría par/impar y calibración de auto-oscilación. |
| **Tiempos de envolvente de amplitud (ADSR / TVA)** | `--mode envelope` | `detectedOnsetSec`, `attackMs`, `decayMs`, `sustainDb`, `releaseMs`, `peakAmplitudeDbfs`, `rmsTotalDbfs` | Calibrar LUTs de tiempo de ataque/decaimiento/relajación (10%–90%) y curvas lineales vs exponenciales. |
| **Portamento, Pitch Env y Vibrato (LFO → Pitch)** | `--mode glide_tracking` | `startFreqHz`, `endFreqHz`, `totalShiftCents`, `glideTime10to90Ms`, `curveShape`, `linearHzR2`, `expCentsR2`, `vibratoRateHz`, `vibratoDepthPeakToPeakCents` | Comprobar si el portamento es lineal en Hz o exponencial en cents, medir excursión del Pitch Env y velocidad/profundidad real de vibrato. |
| **Tracking V/Oct (teclado → filtro u oscilador)** | `--mode keytrack` | `keyTrackRatio`, `keyTrackPercent`, `rSquared`, `baseCutoffHz`, `maxAbsErrorSemitones`, `rmsErrorSemitones` | Auditar leyes de Keyfollow (`1/4`, `1/2`, `1:1`, `s1/s2` estirados) en varias notas MIDI simultáneas. |
| **Respuesta en frecuencia exacta de filtro o EQ** | `--mode filter` (`--submode psd` o `kirkeby`) | `cutoffFrequencyHz`, `lowerCutoffHz`, `upperCutoffHz`, `resonancePeakHz`, `resonanceGainDb`, `qFactor`, `rollOffSlopeDbPerOct`, `exportIrWav` | Medir pendiente exacta (`-12`/`-24 dB/oct`), ganancia y Q de resonancia o curvas de EQ paramétrica inyectando ruido blanco o barrido Farina. |
| **Velocidad y profundidad de Chorus / Flanger / Phaser / Tremolo** | `--mode modulation` | `rateHz`, `depthPercent`, `asymmetry`, `stereoMetrics` | Verificar tasas LFO de chorus/ensemble y modulación cíclica de amplitud/fase (mejor tras aislar wet con `stage_diff`). |
| **Cola de Reverb (RT60, densidad modal y balance estéreo)** | `--mode reverb` | `rt60Seconds` (Schroeder T30/T20/T10), `tailToDirectDb`, `lrTailBalanceDb`, `tailStereoCrossCorrelation`, `spectralCrestDb`, `dominantModesHz` | Comparar decaimiento de reverbs digitales/algorítmicas y detectar coloraciones metálicas o desbalance L/R en la cola. |
| **Aislar la señal wet pura de un efecto (Chorus/Reverb/Delay)** | `--mode stage_diff` *(alias `wet_extract`)* | `alignmentLagMs`, `dryFeedthroughGain`, `wetIsolatedRmsDbfs`, `wetToDryDb`, `dryWetPhaseCorrelation`, `exportedWetWav` | Restar `w(t) = y(t) - alpha*x(t-lag)` entre toma con FX y toma dry para analizar únicamente la cola del efecto. |
| **Ecos y multi-tap Delay / BBD / Tape** | `--mode delay` | `firstEchoDelayMs`, `echoToDirectDb`, `tapCount`, `meanDecayPerTapDb`, `dampingCentroidSlopeHzPerTap`, `taps` | Verificar tiempos de tap en ms, feedback por repetición y oscurecimiento progresivo (damping) del bucle. |
| **Saturación, Ring Mod, Distorsión y no-linealidades** | `--mode waveshaper` · `--mode imd` · `--mode wiener_hammerstein` · `--mode linear_check` | `thdPercent`, `evenToOddDb`, `transferCurveInput/Output`, `totalImdPercent` (`d2`/`d3`), `nonLinearCoeffA`, `isLinearBypass` | Caracterizar saturación de entrada de filtro, waveshapers, compresión o confirmar bypass transparente. |
| **Ajuste matemático de curvas de potenciómetros (LUT C++)** | `--mode knob_law` *(alias `sweep_fit`)* | `bestFamily`, `bestR2`, `bestMaxAbsError`, `bestCppExpression`, `piecewiseKnots` | Derivar fórmulas C++ deterministas (polinomial, exponencial, taper A/C/W o tramos) a partir de barridos de un control. |
| **Nivel, balance L/R, fase, crest factor, SNR y clipping** | `--mode gain_snr` | `rmsStereoDbfs`, `peakStereoDbfs`, `lrBalanceDb`, `phaseCancellationDb`, `stereoCorrelation`, `snrDb`, `clippedSamples`, `overallGainDb` | Verificar estructura de ganancia (*makeup gain*), compatibilidad mono y ausencia de clipping/DC. |
| **Certificación, inspección y render offline de plugins VST3** | `vst3 inspect` · `vst3 audit` · `vst3 render` | `parameters[]`, `deterministic`, `resetClean`, `stateRoundtripOk`, `hasNanOrInf`, `peakDbfs`, `rmsDbfs` | Validar determinismo, roundtrip de estado, ausencia de NaN/Inf y renderizar lotes automatizados sin DAW. |
| **Generación de estímulos calibrados** | `stimulus` | `farina_sweep`, `white_noise`, `pink_noise`, `sine`, `amp_ramp`, `smpte_imd`, `ccif_imd`, `dirac` | Generar señales de entrada deterministas en WAV 24-bit o 32-bit float para `filter`, `waveshaper` o `vst3 render --stimulus`. |
| **Captura contra sintetizador hardware real** | `devices list` · `calibrate` · `record` · `capture-campaign` | `latencySamples`, `passesNoiseThreshold`, `detectedF0Hz`, `manifestPath` | Calibrar piso de ruido/latencia de interfaz física y ejecutar campañas multi-toma automatizadas. |

---

## 3. Ejemplos Prácticos de Uso (PowerShell)

Define primero el alias del ejecutable (ajusta `ABDAudioLab_Cli.exe` o `ABDAudioLab_Cli_Dry.exe` según tu entorno):

```powershell
$CLI = ".\ABDAudioLab\build-dry\Release\ABDAudioLab_Cli_Dry.exe"
$CONTRACT = ".\ABDShared\Contracts\roland_d50.json"
```

### 3.1 Validar un contrato hardware y auditar un VST3
```powershell
& $CLI contract validate --contract $CONTRACT --format json
& $CLI vst3 inspect --plugin ".\ABDRD50\build-dry\Release\ABDRD50.vst3" --format json
& $CLI vst3 audit --plugin ".\ABDRD50\build-dry\Release\ABDRD50.vst3" --format json
```

### 3.2 Renderizar un preset de banco `.syx` con máscara simbólica del contrato
```powershell
& $CLI vst3 render `
  --plugin ".\ABDRD50\build-dry\Release\ABDRD50.vst3" `
  --out "out_dry.wav" `
  --sr 48000 --midi-note 60 --velocity 100 --note-off-sec 1.2 --dur-sec 2.0 --warmup-sec 0.5 `
  --contract $CONTRACT `
  --sysex-bank "PND50-00.syx" --sysex-index 0 `
  --sysex-patch "reverbBalance=0,u_chorusBalance=0,l_chorusBalance=0" `
  --format json
```

### 3.3 Comparativa A/B directa VST3 vs VST3 (sin generar WAVs manuales)
```powershell
& $CLI compare `
  --ref-vst3 ".\ABDRD50\build_ref_vst\out\D-50 Emulator.vst3" `
  --cand-vst3 ".\ABDRD50\build-dry\Release\ABDRD50.vst3" `
  --contract $CONTRACT --sysex-bank "PND50-00.syx" --sysex-index 0 `
  --midi-note 60 --velocity 100 --note-off-sec 1.2 --dur-sec 2.0 --warmup-sec 0.5 `
  --align --normalize-gain --export-null-wav "null_residual.wav" --format json
```

### 3.4 Aislar la etapa Wet (Chorus o Reverb) y medirla con su analizador dedicado
```powershell
# 1) Extraer cola wet pura restando la toma dry alineada:
& $CLI --mode stage_diff --wav "p00_reverb_cand.wav" --ref-wav "p00_dry_cand.wav" `
  --export-wet "p00_reverb_wet_only.wav" --format json

# 2) Medir RT60, balance L/R y modos resonantes de la cola extraída:
& $CLI --mode reverb --wav "p00_reverb_wet_only.wav" --trim-start-sec 0.08 --trim-end-sec 2.4 --format json

# 3) Para Chorus/Flanger aislado con stage_diff:
& $CLI --mode modulation --wav "p00_chorus_wet_only.wav" --dur-sec 3.0 --format json
```

### 3.5 Medir evolución dinámica del filtro, envolvente TVA, afinación y portamento
```powershell
# Trayectoria STFT (centroide, rolloff 85% y 5 bandas en el tiempo):
& $CLI --mode spectral_envelope --wav "cand_tvf.wav" --ref-wav "ref_tvf.wav" --hop-ms 20 --format json

# Afinación exacta, duty cycle (PW) y armónicos H2..H8:
& $CLI --mode pitch --wav "cand_va_sq.wav" --midi-note 60 --start-sec 0.15 --dur-sec 0.8 --format json

# Tiempos ADSR 10%–90%:
& $CLI --mode envelope --wav "cand_tva.wav" --note-on-sec 0.0 --note-off-sec 1.2 --format json

# Curva de portamento o vibrato con secuencia MIDI (dos notas ligadas):
& $CLI vst3 render --plugin "ABDRD50.vst3" --out "cand_glide.wav" `
  --midi-seq "0.05:48:100:0.9,0.60:60:100:1.2" --dur-sec 2.2 --contract $CONTRACT --sysex-bank "PND50-00.syx" --sysex-index 29
& $CLI --mode glide_tracking --wav "cand_glide.wav" --hop-ms 10 --format json
```

### 3.6 Ajustar una curva C++ desde un barrido de valores (`knob_law`)
```powershell
& $CLI --mode knob_law `
  --points-json '[{"knob":0,"value":0.004},{"knob":25,"value":0.045},{"knob":50,"value":0.32},{"knob":75,"value":2.8},{"knob":100,"value":80.0}]' `
  --format json
```

---

## 4. Metodología Recomendada de Calibración A/B por Subsistemas

Cuando audites un sintetizador completo contra su hardware o una referencia VST3, **aísla de abajo hacia arriba** usando `--sysex-patch` simbólico para no confundir errores acumulados:

1. **Etapa 1 — Osciladores VA puros (`pitch` + `compare`):** FX off, filtro abierto al máximo, un solo parcial activo. Verifica `centsFromNominal` (`|Δ| < 1 ct`), `dutyCyclePercent`, `evenToOddDb` y perfil `H2..H8`.
2. **Etapa 2 — Motor PCM / Wavetable (`pitch` + `envelope` + `compare`):** aísla un parcial PCM en distintas ondas (ataque corto, bucle, afinación raíz). Comprueba afinación, tasa de reproducción, punto de loop y nivel relativo frente a VA.
3. **Etapa 3 — Filtro y Envolvente de Filtro (`spectral_envelope` + `filter` + `keytrack`):** barre cutoff, resonancia, depth de envolvente y keyfollow. Revisa `peakCentroidHz`, `sustainCentroidHz`, `resonancePeakHz` y `rollOffSlopeDbPerOct`.
4. **Etapa 4 — Envolvente de Amplitud TVA (`envelope`):** mide `attackMs`, `decayMs`, `sustainDb` y `releaseMs` en presets rápidos y pads lentos para validar las LUTs de tiempo y la ley de velocidad.
5. **Etapa 5 — Modulación de Tono (`glide_tracking`):** evalúa `Pitch Env`, `LFO → Pitch` (vibrato) y `Portamento`.
6. **Etapa 6 — Estructura / Ring Mod / EQ (`compare` + `filter` + `waveshaper`):** valida estructuras con modulador en anillo y las bandas/ganancias de EQ.
7. **Etapa 7 — Efectos de Modulación y Espacio (`stage_diff` + `modulation` + `reverb`):** aísla la cola wet de Chorus y Reverb y mide `rateHz`, `depthPercent`, `rt60Seconds`, `wetToDryDb`, `lrTailBalanceDb` y `stereoCorrelation`.
8. **Etapa 8 — Mezcla completa y ganancia global (`compare` + `gain_snr`):** verifica `rmsStereoDbfs` sin normalizar (makeup gain), `bands5Db` en `±1.5 dB` y `spectralCorrelation >= 0.99`.

---

## 5. Notas Operativas y Resolución de Problemas

- **Salida JSON uniforme:** usa siempre `--format json` en scripts automatizados. El bloque principal puede venir en la raíz o bajo `.hw`; en `compare`, usa `stereoMetrics.rmsStereoDbfs - refStereoMetrics.rmsStereoDbfs` para la diferencia real de volumen sin normalizar (incluso si pasas `--normalize-gain` para evaluar el color espectral independientemente del nivel).
- **Warmup obligatorio (`--warmup-sec 0.5`):** da tiempo a que ambos plugins procesen el SysEx DT1 y asienten suavizadores/DC blockers antes de disparar `Note On`.
- **Diferencias de fase vs diferencias espectrales:** un coro o reverb con distinta fase inicial de LFO puede dar `esrDb ≈ 0 dB` aunque `spectralCorrelation > 0.998` y `bands5Db < ±0.5 dB`. Prioriza las métricas espectrales, de envolvente, afinación, RT60 y correlación estéreo sobre el ESR bruto cuando haya modulación no sincronizada.
- **Referencias del Vault:** [`00_MAPA_DOCUMENTACION_OBSIDIAN.md`](../00_MAPA_DOCUMENTACION_OBSIDIAN.md) · [`SUITE_COMPLIANCE_CHECKLIST.md`](../architecture/SUITE_COMPLIANCE_CHECKLIST.md) · [`ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md`](../status/ROADMAP_MODERNIZACION_SUITE_ABDSYNTHS.md)
