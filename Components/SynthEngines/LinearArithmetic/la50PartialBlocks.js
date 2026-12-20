/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/la50PartialBlocks.js
 * Complete PG-1000 Partial (WG / TVF / TVA) parameter rows for LA-50 / D-50.
 * Strictly < 150 lines. Sliders on top, buttons below; fine params in Drawer.
 */

import {
  LA50_KF_5_CHOICES, LA50_MOD_LFO_SRC_CHOICES, LA50_VA_WAVE_CHOICES,
  LA50_WG_BEND_CHOICES, LA50_WG_LFO_CHOICES, LA50_WG_PENV_CHOICES, PARTIAL_ON_GLYPH,
} from './la50Pg1000Specs.js';
import {
  formatD50BiasLevel12, formatD50BiasPoint, formatD50Bipolar50, formatD50Bipolar7, formatD50Coarse,
} from './la50Formatters.js';

const MT32_WHEN = { modelProfile: [1, 2, 3, 4, 5, 6, 7, 8] };

export const mkPartialWg = (t, p, lbl, defOn) => ({
  id: p, label: lbl, labelEs: lbl,
  basic: [
    { key: `${t}.${p}.coarse`, label: 'Coarse', labelEs: 'Coarse', min: 0, max: 72, intStep: true, defaultValue: 36, format: formatD50Coarse },
    { key: `${t}.${p}.fine`, label: 'Fine', labelEs: 'Fine', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
    { key: `${t}.${p}.pcmWave`, label: 'PCM Wave', labelEs: 'Onda PCM', min: 0, max: 255, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.pulseWidth`, label: 'PW', labelEs: 'PW', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.enabled`, label: 'Active', labelEs: 'Activo', kind: 'toggle', glyph: PARTIAL_ON_GLYPH, defaultValue: defOn },
    { key: `${t}.${p}.waveform`, label: 'Wave', labelEs: 'Onda', kind: 'segmented', compact: true, choices: LA50_VA_WAVE_CHOICES, defaultValue: 1 },
  ],
  expanded: [
    { key: `${t}.${p}.keyfollow`, label: 'Keyfollow', labelEs: 'Keyfollow', min: 0, max: 16, intStep: true, defaultValue: 11 },
    { key: `${t}.${p}.pwVelocity`, label: 'PW Velo', labelEs: 'PW Velo', min: 0, max: 14, intStep: true, bipolar: true, defaultValue: 7, format: formatD50Bipolar7 },
    { key: `${t}.${p}.pwLfoDepth`, label: 'PW LFO', labelEs: 'PW LFO', min: 0, max: 100, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.pwAftertouch`, label: 'PW After', labelEs: 'PW After', min: 0, max: 14, intStep: true, bipolar: true, defaultValue: 7, format: formatD50Bipolar7 },
    { key: `${t}.${p}.mt32PenvDepth`, label: 'MT P-Env', labelEs: 'MT P-Env', min: 0, max: 10, intStep: true, defaultValue: 0, when: MT32_WHEN },
    { key: `${t}.${p}.mt32LfoRate`, label: 'MT LFO Rt', labelEs: 'MT LFO Vel', min: 0, max: 100, intStep: true, defaultValue: 0, when: MT32_WHEN },
    { key: `${t}.${p}.mt32LfoDepth`, label: 'MT LFO Dp', labelEs: 'MT LFO Prf', min: 0, max: 100, intStep: true, defaultValue: 0, when: MT32_WHEN },
    { key: `${t}.${p}.mt32LfoModSens`, label: 'MT Mod Sns', labelEs: 'MT Mod Sns', min: 0, max: 100, intStep: true, defaultValue: 0, when: MT32_WHEN },
    { key: `${t}.${p}.wgPenvMode`, label: 'P-Env Mode', labelEs: 'Modo P-Env', kind: 'segmented', compact: true, choices: LA50_WG_PENV_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.wgLfoMode`, label: 'LFO Mod', labelEs: 'Mod LFO', kind: 'segmented', compact: true, choices: LA50_WG_LFO_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.wgBendMode`, label: 'Bend Mode', labelEs: 'Modo Bend', kind: 'segmented', compact: true, choices: LA50_WG_BEND_CHOICES, defaultValue: 1 },
    { key: `${t}.${p}.pwLfoSelect`, label: 'PW LFO Src', labelEs: 'LFO PW', kind: 'segmented', compact: true, choices: LA50_MOD_LFO_SRC_CHOICES, defaultValue: 0 },
  ],
});

export const mkPartialTvf = (t, p, lbl) => ({
  id: p, label: lbl, labelEs: lbl,
  basic: [
    { key: `${t}.${p}.tvfCutoff`, label: 'CUTOFF', labelEs: 'CUTOFF', min: 0, max: 100, intStep: true, defaultValue: 65 },
    { key: `${t}.${p}.tvfResonance`, label: 'RESO', labelEs: 'RESO', min: 0, max: 30, intStep: true, defaultValue: 5 },
    { key: `${t}.${p}.tvfEnvDepth`, label: 'Env Depth', labelEs: 'Prof. Env', min: 0, max: 100, intStep: true, defaultValue: 40 },
    { key: `${t}.${p}.tvfKeyfollow`, label: 'Keyfollow', labelEs: 'Keyfollow', min: 0, max: 14, intStep: true, defaultValue: 3 },
  ],
  expanded: [
    { key: `${t}.${p}.tvfEnvVelo`, label: 'Env Velo', labelEs: 'Env Velo', min: 0, max: 100, intStep: true, defaultValue: 40 },
    { key: `${t}.${p}.tvfLfoDepth`, label: 'LFO Depth', labelEs: 'LFO Depth', min: 0, max: 100, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.tvfBiasPoint`, label: 'Bias Pt', labelEs: 'Pto Bias', min: 0, max: 127, intStep: true, defaultValue: 27, format: formatD50BiasPoint },
    { key: `${t}.${p}.tvfBiasLevel`, label: 'Bias Lvl', labelEs: 'Nivel Bias', min: 0, max: 14, intStep: true, bipolar: true, defaultValue: 7, format: formatD50Bipolar7 },
    { key: `${t}.${p}.tvfAftertouch`, label: 'Aftertouch', labelEs: 'Aftertouch', min: 0, max: 14, intStep: true, bipolar: true, defaultValue: 7, format: formatD50Bipolar7 },
    { key: `${t}.${p}.tvfEnv.t0`, label: 'T1', labelEs: 'T1', min: 0, max: 100, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.tvfEnv.t1`, label: 'T2', labelEs: 'T2', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvfEnv.t2`, label: 'T3', labelEs: 'T3', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvfEnv.t3`, label: 'T4', labelEs: 'T4', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvfEnv.t4`, label: 'T5', labelEs: 'T5', min: 0, max: 100, intStep: true, defaultValue: 40 },
    { key: `${t}.${p}.tvfEnv.l0`, label: 'L1', labelEs: 'L1', min: 0, max: 100, intStep: true, defaultValue: 100 },
    { key: `${t}.${p}.tvfEnv.l1`, label: 'L2', labelEs: 'L2', min: 0, max: 100, intStep: true, defaultValue: 80 },
    { key: `${t}.${p}.tvfEnv.l2`, label: 'L3', labelEs: 'L3', min: 0, max: 100, intStep: true, defaultValue: 70 },
    { key: `${t}.${p}.tvfEnv.l3`, label: 'Sus L', labelEs: 'Sus L', min: 0, max: 100, intStep: true, defaultValue: 65 },
    { key: `${t}.${p}.tvfEnv.end`, label: 'End 100', labelEs: 'End 100', kind: 'toggle', defaultValue: 0 },
    { key: `${t}.${p}.tvfEnvDepthKf`, label: 'Depth KF', labelEs: 'Depth KF', kind: 'segmented', compact: true, choices: LA50_KF_5_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.tvfEnv.timeKf`, label: 'Time KF', labelEs: 'Time KF', kind: 'segmented', compact: true, choices: LA50_KF_5_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.tvfLfoSelect`, label: 'LFO Src', labelEs: 'LFO Src', kind: 'segmented', compact: true, choices: LA50_MOD_LFO_SRC_CHOICES, defaultValue: 0 },
  ],
});

export const mkPartialTva = (t, p, lbl) => ({
  id: p, label: lbl, labelEs: lbl,
  basic: [
    { key: `${t}.${p}.tvaLevel`, label: 'Level', labelEs: 'Nivel', min: 0, max: 100, intStep: true, defaultValue: 90 },
    { key: `${t}.${p}.tvaEnv.t0`, label: 'Attack', labelEs: 'Attack', min: 0, max: 100, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.tvaEnv.t1`, label: 'Decay', labelEs: 'Decay', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvaEnv.l2`, label: 'Sustain', labelEs: 'Sustain', min: 0, max: 100, intStep: true, defaultValue: 70 },
    { key: `${t}.${p}.tvaEnv.t4`, label: 'Release', labelEs: 'Release', min: 0, max: 100, intStep: true, defaultValue: 40 },
  ],
  expanded: [
    { key: `${t}.${p}.tvaVeloRange`, label: 'Velo Sens', labelEs: 'Velo Sens', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 75, format: formatD50Bipolar50 },
    { key: `${t}.${p}.tvaEnv.t2`, label: 'T3', labelEs: 'T3', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvaEnv.t3`, label: 'T4', labelEs: 'T4', min: 0, max: 100, intStep: true, defaultValue: 50 },
    { key: `${t}.${p}.tvaEnv.l0`, label: 'L1', labelEs: 'L1', min: 0, max: 100, intStep: true, defaultValue: 100 },
    { key: `${t}.${p}.tvaEnv.l1`, label: 'L2', labelEs: 'L2', min: 0, max: 100, intStep: true, defaultValue: 80 },
    { key: `${t}.${p}.tvaEnv.l3`, label: 'Sus L', labelEs: 'Sus L', min: 0, max: 100, intStep: true, defaultValue: 65 },
    { key: `${t}.${p}.tvaBiasPoint1`, label: 'Bias 1 Pt', labelEs: 'Pto Bias 1', min: 0, max: 127, intStep: true, defaultValue: 27, format: formatD50BiasPoint },
    { key: `${t}.${p}.tvaBiasLevel1`, label: 'Bias 1 Lvl', labelEs: 'Niv Bias 1', min: 0, max: 12, intStep: true, defaultValue: 12, format: formatD50BiasLevel12 },
    { key: `${t}.${p}.tvaBiasPoint2`, label: 'Bias 2 Pt', labelEs: 'Pto Bias 2', min: 0, max: 127, intStep: true, defaultValue: 27, format: formatD50BiasPoint, when: MT32_WHEN },
    { key: `${t}.${p}.tvaBiasLevel2`, label: 'Bias 2 Lvl', labelEs: 'Niv Bias 2', min: 0, max: 12, intStep: true, defaultValue: 12, format: formatD50BiasLevel12, when: MT32_WHEN },
    { key: `${t}.${p}.tvaLfoDepth`, label: 'LFO Depth', labelEs: 'LFO Depth', min: 0, max: 100, intStep: true, defaultValue: 0 },
    { key: `${t}.${p}.tvaAftertouch`, label: 'Aftertouch', labelEs: 'Aftertouch', min: 0, max: 14, intStep: true, bipolar: true, defaultValue: 7, format: formatD50Bipolar7 },
    { key: `${t}.${p}.tvaEnv.end`, label: 'End 100', labelEs: 'End 100', kind: 'toggle', defaultValue: 0 },
    { key: `${t}.${p}.tvaEnv.timeKf`, label: 'Time KF', labelEs: 'Time KF', kind: 'segmented', compact: true, choices: LA50_KF_5_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.tvaEnv.velKf`, label: 'Velo KF', labelEs: 'Velo KF', kind: 'segmented', compact: true, choices: LA50_KF_5_CHOICES, defaultValue: 0 },
    { key: `${t}.${p}.tvaLfoSelect`, label: 'LFO Src', labelEs: 'LFO Src', kind: 'segmented', compact: true, choices: LA50_MOD_LFO_SRC_CHOICES, defaultValue: 0 },
  ],
});
