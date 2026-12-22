/**
 * ABDShared — Components/SynthEngines/LinearArithmetic/la50Blocks.js
 * Complete 6-block UnitKit v2 layout for Roland D-50 / PG-1000 (Upper / Lower Tone).
 * Strictly < 160 lines. Sliders on top, buttons below; fine params in Drawer.
 */

import {
  LA50_ALL_STRUCTURES, LA50_CHASE_MODE_CHOICES, LA50_CHORUS_MODE_CHOICES, LA50_D50_STRUCTURES,
  LA50_KEY_MODE_CHOICES, LA50_KEY_MODE_RAW_CHOICES, LA50_KF_5_CHOICES, LA50_LFO_SYNC_CHOICES,
  LA50_LFO_WAVE_CHOICES, LA50_OUTPUT_MODE_CHOICES, LA50_PENV_VELO_CHOICES, LA50_PORTA_HOLD_CHOICES,
  LA50_PROFILE_CHOICES, PORTA_GLIDE_GLYPH,
} from './la50Pg1000Specs.js';
import {
  formatD50Bipolar50, formatD50HighEqFreq, formatD50HighEqQ, formatD50LowEqFreq, formatD50MidiNote,
} from './la50Formatters.js';
import { mkPartialTva, mkPartialTvf, mkPartialWg } from './la50PartialBlocks.js';
import { LA50_FACTORY_NAMES } from './la50ParamSpecs.js';
import { CM32_FACTORY_NAMES } from './cm32SysexCodec.js';

export const LA50_MANIFEST = Object.freeze({
  engineTypeId: 'la50_synth', displayName: 'ABDRD50 (Roland D-50)', defaultPresetName: 'Fantasia', defaultCategoryId: 0,
  factoryPresets: LA50_FACTORY_NAMES,
});
export const CM32_MANIFEST = Object.freeze({
  engineTypeId: 'cm32_synth', displayName: 'ABDRMT32 (Roland MT-32 / CM-32L)', defaultPresetName: 'AcouPiano1', defaultCategoryId: 0,
  factoryPresets: CM32_FACTORY_NAMES,
});
export const D110_MANIFEST = Object.freeze({
  engineTypeId: 'd110_synth', displayName: 'ABDRD110 (Roland D-110 / D-10 / D-20)', defaultPresetName: 'AcouPiano1', defaultCategoryId: 0,
  factoryPresets: CM32_FACTORY_NAMES,
});
export const LA50_MANIFESTS = Object.freeze({ la50_synth: LA50_MANIFEST, cm32_synth: CM32_MANIFEST, d110_synth: D110_MANIFEST });

const mkLfoInst = (t, i, lbl) => ({
  id: `lfo${i}`, label: lbl, labelEs: lbl,
  basic: [
    { key: `${t}.lfo${i}.rate`, label: 'Rate', labelEs: 'Rate', min: 0, max: 100, intStep: true, defaultValue: 45 },
    { key: `${t}.lfo${i}.delay`, label: 'Delay', labelEs: 'Delay', min: 0, max: 100, intStep: true, defaultValue: 0 },
    ...(i === 0 ? [
      { key: `${t}.pmodLfoDepth`, label: 'LFO D', labelEs: 'P-Mod LFO', min: 0, max: 100, intStep: true, defaultValue: 0 },
      { key: `${t}.pmodLever`, label: 'Lever', labelEs: 'Palanca', min: 0, max: 100, intStep: true, defaultValue: 15 },
      { key: `${t}.pmodAftertouch`, label: 'After', labelEs: 'After', min: 0, max: 100, intStep: true, defaultValue: 0 },
    ] : []),
    { key: `${t}.lfo${i}.wave`, label: 'WF', labelEs: 'Forma', kind: 'segmented', compact: true, choices: LA50_LFO_WAVE_CHOICES, defaultValue: 0 },
    { key: `${t}.lfo${i}.sync`, label: 'Sync', labelEs: 'Sync', kind: 'segmented', compact: true, choices: LA50_LFO_SYNC_CHOICES, defaultValue: 1 },
  ],
});

export function buildLa50ToneBlockRows(tone = 'u') {
  const t = tone === 'l' ? 'l' : 'u';
  const tag = t === 'l' ? '[LOWER]' : '[UPPER]';
  const wg = {
    id: 'wg', title: `${tag} · LA Wave Generator`, titleEs: `${tag} · Generador LA WG`, graphicType: 'osc',
    sharedExpanded: [
      { key: `${t}.structure`, label: 'LA32 Struct', labelEs: 'Est. LA32', kind: 'segmented', compact: true, choices: LA50_ALL_STRUCTURES, defaultValue: 0, when: { modelProfile: [1, 2, 3, 4, 5, 6, 7, 8] } },
    ],
    instances: [
      mkPartialWg(t, 'p1', 'P1', 1),
      mkPartialWg(t, 'p2', 'P2', 1),
      {
        id: 'mix', label: 'P1+P2', labelEs: 'P1+P2',
        basic: [
          { key: `${t}.balance`, label: 'P1/P2 Bal', labelEs: 'Bal P1/P2', min: 0, max: 100, intStep: true, defaultValue: 50 },
          { key: 'upperBalance', label: 'U/L Bal', labelEs: 'Bal U/L', min: 0, max: 100, intStep: true, defaultValue: 50 },
          { key: `${t}.masterFine`, label: 'Tone Fine', labelEs: 'Afin. Tono', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.keyShift`, label: 'Key Shift', labelEs: 'Transp.', min: -24, max: 24, intStep: true, bipolar: true, defaultValue: 0 },
          { key: `${t}.structure`, label: 'Structure', labelEs: 'Estructura', kind: 'segmented', compact: true, choices: LA50_D50_STRUCTURES, defaultValue: 0, when: { modelProfile: 0 } },
        ],
        expanded: [
          { key: 'splitPoint', label: 'Split Key', labelEs: 'Punto Div', min: 36, max: 96, intStep: true, defaultValue: 60, format: formatD50MidiNote },
          { key: 'keyMode', label: 'Key Mode', labelEs: 'Modo Tecl.', kind: 'segmented', compact: true, choices: LA50_KEY_MODE_CHOICES, defaultValue: 0 },
          { key: 'keyModeRaw', label: 'Solo/Split', labelEs: 'Solo/Split', kind: 'segmented', compact: true, choices: LA50_KEY_MODE_RAW_CHOICES, defaultValue: 0 },
        ],
      },
    ],
  };
  const tvf = { id: 'tvf', title: 'LA-32 Digital TVF', titleEs: 'TVF Digital LA-32', graphicType: 'filter', instances: [mkPartialTvf(t, 'p1', 'P1'), mkPartialTvf(t, 'p2', 'P2')] };
  const lfo = {
    id: 'lfo', title: 'LFO 1-3 & Pitch Env', titleEs: 'LFO 1-3 y Pitch Env', graphicType: 'lfo',
    instances: [
      mkLfoInst(t, 0, 'LFO 1'),
      mkLfoInst(t, 1, 'LFO 2'),
      mkLfoInst(t, 2, 'LFO 3'),
      {
        id: 'penv', label: 'P-ENV', labelEs: 'P-ENV',
        basic: [
          { key: `${t}.pitchEnv.t0`, label: 'T1', labelEs: 'T1', min: 0, max: 50, intStep: true, defaultValue: 0 },
          { key: `${t}.pitchEnv.t1`, label: 'T2', labelEs: 'T2', min: 0, max: 50, intStep: true, defaultValue: 10 },
          { key: `${t}.pitchEnv.l1`, label: 'L1', labelEs: 'L1', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.pitchEnv.l3`, label: 'Sus L', labelEs: 'Sus L', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.pitchEnv.l4`, label: 'End L', labelEs: 'End L', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.pitchEnv.veloMode`, label: 'Velo', labelEs: 'Velo', kind: 'segmented', compact: true, choices: LA50_PENV_VELO_CHOICES, defaultValue: 0 },
        ],
        expanded: [
          { key: `${t}.pitchEnv.t2`, label: 'T3', labelEs: 'T3', min: 0, max: 50, intStep: true, defaultValue: 10 },
          { key: `${t}.pitchEnv.t3`, label: 'T4', labelEs: 'T4', min: 0, max: 50, intStep: true, defaultValue: 10 },
          { key: `${t}.pitchEnv.l0`, label: 'L0', labelEs: 'L0', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.pitchEnv.l2`, label: 'L2', labelEs: 'L2', min: 0, max: 100, intStep: true, bipolar: true, defaultValue: 50, format: formatD50Bipolar50 },
          { key: `${t}.pitchEnv.timeKf`, label: 'TKF', labelEs: 'TKF', kind: 'segmented', compact: true, choices: LA50_KF_5_CHOICES, defaultValue: 0 },
        ],
      },
    ],
  };
  const tva = { id: 'tva', title: 'TVA 5-Stage Envelope', titleEs: 'Envolvente TVA', graphicType: 'env', instances: [mkPartialTva(t, 'p1', 'P1'), mkPartialTva(t, 'p2', 'P2')] };
  const eqParams = [
    { key: `${t}.lowEqFreq`, label: 'Low Freq', labelEs: 'Freq Gr.', min: 0, max: 15, intStep: true, defaultValue: 4, format: formatD50LowEqFreq },
    { key: `${t}.lowEqGain`, label: 'Low Gain', labelEs: 'Gan. Gr.', min: -12, max: 12, intStep: true, bipolar: true, defaultValue: 0 },
    { key: `${t}.highEqFreq`, label: 'High Freq', labelEs: 'Freq Ag.', min: 0, max: 21, intStep: true, defaultValue: 12, format: formatD50HighEqFreq },
    { key: `${t}.highEqQ`, label: 'High Q', labelEs: 'Q Agudos', min: 0, max: 8, intStep: true, defaultValue: 2, format: formatD50HighEqQ },
    { key: `${t}.highEqGain`, label: 'High Gain', labelEs: 'Gan. Ag.', min: -12, max: 12, intStep: true, bipolar: true, defaultValue: 0 },
  ];
  const chorusEq = {
    id: 'chorus_eq', title: 'Tone EQ & Multi-Chorus', titleEs: 'EQ y Multi-Chorus',
    instances: [
      { id: 'chorus', label: 'CHORUS', labelEs: 'CHORUS', basic: [
        { key: `${t}.chorusRate`, label: 'Rate', labelEs: 'Vel.', min: 0, max: 100, intStep: true, defaultValue: 30 },
        { key: `${t}.chorusDepth`, label: 'Depth', labelEs: 'Prof.', min: 0, max: 100, intStep: true, defaultValue: 40 },
        { key: `${t}.chorusBalance`, label: 'Balance', labelEs: 'Mezcla', min: 0, max: 100, intStep: true, defaultValue: 0 },
        { key: `${t}.chorusType`, label: 'Type', labelEs: 'Tipo', kind: 'segmented', compact: true, choices: LA50_CHORUS_MODE_CHOICES, defaultValue: 0 },
      ] },
      { id: 'eq', label: 'EQ', labelEs: 'EQ', basic: eqParams },
    ],
    sharedExpanded: eqParams,
  };
  const master = {
    id: 'master', title: 'Patch Master & Reverb', titleEs: 'Master y Reverb',
    instances: [
      { id: 'main', label: 'MASTER', labelEs: 'MASTER', basic: [
        { key: 'totalVolume', label: 'Volume', labelEs: 'Volumen', min: 0, max: 100, intStep: true, defaultValue: 90 },
        { key: 'reverbBalance', label: 'Reverb Mix', labelEs: 'Mezcla Rev', min: 0, max: 100, intStep: true, defaultValue: 35 },
        { key: 'portaTime', label: 'Porta Time', labelEs: 'Porta Time', min: 0, max: 100, intStep: true, defaultValue: 0 },
        { key: 'bendRange', label: 'Bend Range', labelEs: 'Bend Sem', min: 0, max: 12, intStep: true, defaultValue: 2 },
        { key: 'portaSwitch', label: 'Porta', labelEs: 'Porta', kind: 'toggle', glyph: PORTA_GLIDE_GLYPH, defaultValue: 0 },
        { key: 'chaseSwitch', label: 'Chase', labelEs: 'Chase', kind: 'toggle', defaultValue: 0 },
      ] },
      { id: 'chase', label: 'CHASE/KBD', labelEs: 'CHASE/TEC', basic: [
        { key: 'chaseLevel', label: 'Chase Lvl', labelEs: 'Niv Chase', min: 0, max: 100, intStep: true, defaultValue: 50 },
        { key: 'chaseTime', label: 'Chase Time', labelEs: 'Tmp Chase', min: 0, max: 100, intStep: true, defaultValue: 35 },
        { key: 'afterBend', label: 'After Bend', labelEs: 'After Bend', min: -12, max: 12, intStep: true, bipolar: true, defaultValue: 0 },
        { key: 'chaseMode', label: 'Chase Mode', labelEs: 'Modo Chase', kind: 'segmented', compact: true, choices: LA50_CHASE_MODE_CHOICES, defaultValue: 0 },
        { key: 'portaMode', label: 'Porta Mode', labelEs: 'Modo Porta', kind: 'segmented', compact: true, choices: LA50_PORTA_HOLD_CHOICES, defaultValue: 2 },
      ] },
    ],
    sharedExpanded: [
      { key: 'reverbType', label: 'Reverb Prog', labelEs: 'Prog Rev', min: 0, max: 31, intStep: true, defaultValue: 2 },
      { key: 'splitPoint', label: 'Split Key', labelEs: 'Punto Div', min: 36, max: 96, intStep: true, defaultValue: 60, format: formatD50MidiNote },
      { key: 'outputMode', label: 'Output Mode', labelEs: 'Modo Salida', kind: 'segmented', compact: true, choices: LA50_OUTPUT_MODE_CHOICES, defaultValue: 0 },
      { key: 'holdMode', label: 'Hold Mode', labelEs: 'Modo Hold', kind: 'segmented', compact: true, choices: LA50_PORTA_HOLD_CHOICES, defaultValue: 2 },
      { key: 'keyModeRaw', label: 'Key Mode Full', labelEs: 'Modo Tecl.', kind: 'segmented', compact: true, choices: LA50_KEY_MODE_RAW_CHOICES, defaultValue: 0 },
      { key: 'modelProfile', label: 'LA Profile', labelEs: 'Perfil LA', kind: 'segmented', choices: LA50_PROFILE_CHOICES, defaultValue: 0 },
    ],
  };
  return [{ row: 'top', tab: 'synth', sections: [wg, tvf, lfo] }, { row: 'bottom', tab: 'synth', sections: [tva, chorusEq, master] }];
}
