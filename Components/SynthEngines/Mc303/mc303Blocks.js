/**
 * ABDShared — Components/SynthEngines/Mc303/mc303Blocks.js
 * Declarative 2-phase UnitKit v2 blocks for ABDRMC-303 (Tone + Drum Pad).
 * Strictly < 195 lines. 0 #hex/rgb literals. Universal acronyms (G-02).
 */

import {
  MC303_CHORUS_MACROS, MC303_DELAY_MACROS, MC303_DRUM_PAD_DEFAULTS,
  MC303_FACTORY_PRESETS, MC303_LFO_WAVEFORMS, MC303_MUTE_GROUPS,
  MC303_REVERB_MACROS, MC303_TRIGGER_MODES,
} from './mc303ParamSpecs.js';

export const MC303_MANIFEST = Object.freeze({
  engineTypeId: 'mc303_synth',
  displayName: 'ABDRMC-303',
  defaultPresetName: 'Init Acid Saw',
  defaultCategoryId: 0,
  factoryPresets: MC303_FACTORY_PRESETS,
});

const mkPartialInst = (id, label, defOn, defLevel) => ({
  id, label, labelEs: label,
  basic: [
    { key: `${id}.wave`, label: 'PCM Wave', labelEs: 'Onda PCM', min: 0, max: 140, intStep: true, defaultValue: 0 },
    { key: `${id}.coarse`, label: 'Coarse', labelEs: 'Coarse', min: -48, max: 48, intStep: true, bipolar: true, unit: 'st', defaultValue: 0 },
    { key: `${id}.level`, label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: defLevel },
  ],
  expanded: [
    { key: `${id}.on`, label: 'Partial On', labelEs: 'Parcial On', kind: 'toggle', defaultValue: defOn },
    { key: `${id}.fine`, label: 'Fine', labelEs: 'Fine', min: -100, max: 100, bipolar: true, unit: 'ct', defaultValue: 0 },
    { key: `${id}.pan`, label: 'Pan', labelEs: 'Pan', min: -1, max: 1, bipolar: true, defaultValue: 0 },
    { key: `${id}.velLo`, label: 'Vel Lo', labelEs: 'Vel Lo', min: 1, max: 127, intStep: true, defaultValue: 1 },
    { key: `${id}.velHi`, label: 'Vel Hi', labelEs: 'Vel Hi', min: 1, max: 127, intStep: true, defaultValue: 127 },
    { key: `${id}.pitchEnvDepth`, label: 'Pitch Env', labelEs: 'Env Pitch', min: -12, max: 12, bipolar: true, unit: 'st', defaultValue: 0 },
    { key: `${id}.pitchAttack`, label: 'Pitch Attack', labelEs: 'Attack Pitch', min: 0.5, max: 5000, log: true, unit: 'ms', defaultValue: 5 },
    { key: `${id}.pitchDecay`, label: 'Pitch Decay', labelEs: 'Decay Pitch', min: 1, max: 10000, log: true, unit: 'ms', defaultValue: 100 },
  ],
});

const PARTIALS_BLOCK = {
  id: 'partials', title: 'PCM Partials', titleEs: 'Parciales PCM', graphicType: 'osc',
  instances: [
    mkPartialInst('p1', 'P1', 1, 0.85),
    mkPartialInst('p2', 'P2', 0, 0),
    {
      id: 'mix', label: 'P1+P2', labelEs: 'P1+P2',
      basic: [{ key: 'part.balance', label: 'Balance P1/P2', labelEs: 'Balance P1/P2', min: -1, max: 1, bipolar: true, defaultValue: 0 }],
    },
  ],
};

const TVF_BLOCK = {
  id: 'tvf', title: 'TC6116 TVF', titleEs: 'TC6116 TVF', graphicType: 'filter',
  basic: [
    { key: 'tvf.cutoff', label: 'CUTOFF', labelEs: 'CUTOFF', min: 20, max: 20000, log: true, unit: 'Hz', defaultValue: 12000 },
    { key: 'tvf.resonance', label: 'RESO', labelEs: 'RESO', min: 0, max: 0.98, defaultValue: 0.12 },
    { key: 'tvf.envDepth', label: 'Env Depth', labelEs: 'Prof. Env', min: -1, max: 1, bipolar: true, defaultValue: 0.2 },
  ],
  expanded: [
    { key: 'tvf.p1CutoffOffset', label: 'P1 CUTOFF Off', labelEs: 'P1 CUTOFF Off', min: -48, max: 48, bipolar: true, unit: 'st', defaultValue: 0 },
    { key: 'tvf.p2CutoffOffset', label: 'P2 CUTOFF Off', labelEs: 'P2 CUTOFF Off', min: -48, max: 48, bipolar: true, unit: 'st', defaultValue: 0 },
    { key: 'tvf.keyfollow', label: 'Keyfollow', labelEs: 'Keyfollow', min: -1, max: 2, bipolar: true, defaultValue: 0.5 },
    { key: 'tvf.velSens', label: 'Vel Sens', labelEs: 'Vel Sens', min: -1, max: 1, bipolar: true, defaultValue: 0.25 },
    { key: 'tvf.attack', label: 'TVF Attack', labelEs: 'TVF Attack', min: 0.5, max: 10000, log: true, unit: 'ms', defaultValue: 5 },
    { key: 'tvf.decay', label: 'TVF Decay', labelEs: 'TVF Decay', min: 1, max: 15000, log: true, unit: 'ms', defaultValue: 220 },
    { key: 'tvf.sustain', label: 'TVF Sustain', labelEs: 'TVF Sustain', min: 0, max: 1, defaultValue: 0.5 },
    { key: 'tvf.release', label: 'TVF Release', labelEs: 'TVF Release', min: 1, max: 20000, log: true, unit: 'ms', defaultValue: 250 },
  ],
};

const TVA_BLOCK = {
  id: 'tva', title: 'TVA Envelope', titleEs: 'Envolvente TVA', graphicType: 'env',
  basic: [
    { key: 'tva.attack', label: 'Attack', labelEs: 'Attack', min: 0.5, max: 10000, log: true, unit: 'ms', defaultValue: 2 },
    { key: 'tva.decay', label: 'Decay', labelEs: 'Decay', min: 1, max: 15000, log: true, unit: 'ms', defaultValue: 180 },
    { key: 'tva.sustain', label: 'Sustain', labelEs: 'Sustain', min: 0, max: 1, defaultValue: 0.75 },
    { key: 'tva.release', label: 'Release', labelEs: 'Release', min: 1, max: 20000, log: true, unit: 'ms', defaultValue: 180 },
  ],
  expanded: [
    { key: 'tva.velSens', label: 'Vel Sens', labelEs: 'Vel Sens', min: -1, max: 1, bipolar: true, defaultValue: 0.5 },
    { key: 'tva.panKeyfollow', label: 'Pan Keyfollow', labelEs: 'Pan Keyfollow', min: -1, max: 1, bipolar: true, defaultValue: 0 },
    { key: 'tva.t1', label: 'T1', labelEs: 'T1', min: 0.5, max: 10000, log: true, unit: 'ms', defaultValue: 2 },
    { key: 'tva.t2', label: 'T2', labelEs: 'T2', min: 1, max: 15000, log: true, unit: 'ms', defaultValue: 40 },
    { key: 'tva.t3', label: 'T3', labelEs: 'T3', min: 1, max: 15000, log: true, unit: 'ms', defaultValue: 180 },
    { key: 'tva.t4', label: 'T4', labelEs: 'T4', min: 1, max: 20000, log: true, unit: 'ms', defaultValue: 180 },
    { key: 'tva.l1', label: 'L1', labelEs: 'L1', min: 0, max: 1, defaultValue: 1 },
    { key: 'tva.l2', label: 'L2', labelEs: 'L2', min: 0, max: 1, defaultValue: 0.85 },
    { key: 'tva.l3', label: 'L3', labelEs: 'L3', min: 0, max: 1, defaultValue: 0.75 },
    { key: 'tone.pan', label: 'Tone Pan', labelEs: 'Tone Pan', min: -1, max: 1, bipolar: true, defaultValue: 0 },
    { key: 'tone.level', label: 'Tone Level', labelEs: 'Nivel Tone', min: 0, max: 1.5, defaultValue: 0.787 },
  ],
};

const LFO_VOICE_BLOCK = {
  id: 'lfo_voice', title: 'Vibrato LFO & Voice', titleEs: 'LFO Vibrato y Voz', graphicType: 'lfo',
  instances: [
    {
      id: 'lfo', label: 'LFO', labelEs: 'LFO',
      basic: [
        { key: 'lfo.rate', label: 'Rate', labelEs: 'Rate', min: 0.05, max: 20, log: true, unit: 'Hz', defaultValue: 3.5 },
        { key: 'lfo.depth', label: 'Depth', labelEs: 'Depth', min: 0, max: 1, defaultValue: 0 },
        { key: 'lfo.delay', label: 'Delay', labelEs: 'Delay', min: 0, max: 5000, unit: 'ms', defaultValue: 0 },
      ],
      expanded: [
        { key: 'lfo.waveform', label: 'Waveform', labelEs: 'Forma Onda', kind: 'segmented', choices: MC303_LFO_WAVEFORMS, defaultValue: 0 },
        { key: 'lfo.bpmSync', label: 'BPM Sync', labelEs: 'Sync BPM', kind: 'toggle', defaultValue: 0 },
        { key: 'lfo.toTvf', label: '-> TVF Depth', labelEs: '-> TVF Depth', min: -1, max: 1, bipolar: true, defaultValue: 0 },
        { key: 'lfo.toTva', label: '-> TVA Depth', labelEs: '-> TVA Depth', min: -1, max: 1, bipolar: true, defaultValue: 0 },
      ],
    },
    {
      id: 'voice', label: 'VOICE', labelEs: 'VOICE',
      basic: [
        { key: 'voice.mono', label: 'Mono / Solo', labelEs: 'Mono / Solo', kind: 'toggle', defaultValue: 0 },
        { key: 'voice.portaOn', label: 'Portamento', labelEs: 'Portamento', kind: 'toggle', defaultValue: 0 },
        { key: 'voice.portaTime', label: 'Porta Time', labelEs: 'Tiempo Porta', min: 0, max: 5000, unit: 'ms', defaultValue: 0 },
      ],
      expanded: [
        { key: 'voice.legato', label: 'Legato Only', labelEs: 'Solo Legato', kind: 'toggle', defaultValue: 0 },
        { key: 'voice.bendRange', label: 'Bend Range', labelEs: 'Rango Bend', min: 0, max: 24, intStep: true, unit: 'st', defaultValue: 2 },
        { key: 'voice.octaveShift', label: 'Octave Shift', labelEs: 'Octava', min: -3, max: 3, intStep: true, bipolar: true, defaultValue: 0 },
      ],
    },
  ],
};

const FX_BLOCK = {
  id: 'fx', title: 'System FX Sends', titleEs: 'Envíos FX Sistema',
  basic: [
    { key: 'fx.reverbSend', label: 'Reverb Send', labelEs: 'Envío Reverb', min: 0, max: 1, defaultValue: 0.315 },
    { key: 'fx.chorusSend', label: 'Chorus Send', labelEs: 'Envío Chorus', min: 0, max: 1, defaultValue: 0 },
    { key: 'fx.delaySend', label: 'Delay Send', labelEs: 'Envío Delay', min: 0, max: 1, defaultValue: 0 },
  ],
  expanded: [
    { key: 'fx.reverbMacro', label: 'Reverb Macro', labelEs: 'Macro Reverb', kind: 'segmented', choices: MC303_REVERB_MACROS, defaultValue: 3 },
    { key: 'fx.reverbTime', label: 'Reverb Time', labelEs: 'Tiempo Reverb', min: 0, max: 1, defaultValue: 0.5 },
    { key: 'fx.chorusMacro', label: 'Chorus Macro', labelEs: 'Macro Chorus', kind: 'segmented', choices: MC303_CHORUS_MACROS, defaultValue: 2 },
    { key: 'fx.delayMacro', label: 'Delay Macro', labelEs: 'Macro Delay', kind: 'segmented', choices: MC303_DELAY_MACROS, defaultValue: 0 },
    { key: 'fx.delayTime', label: 'Delay Time', labelEs: 'Tiempo Delay', min: 0.1, max: 1000, log: true, unit: 'ms', defaultValue: 250 },
    { key: 'fx.delayFeedback', label: 'Delay Feedback', labelEs: 'Feedback Delay', min: 0, max: 1, defaultValue: 0.38 },
  ],
};

export const MC303_TONE_BLOCK_ROWS = Object.freeze([
  Object.freeze({ row: 'top', tab: 'tone', sections: [PARTIALS_BLOCK, TVF_BLOCK, LFO_VOICE_BLOCK] }),
  Object.freeze({ row: 'bottom', tab: 'tone', sections: [TVA_BLOCK, FX_BLOCK] }),
]);

export function buildMc303DrumPadBlock(note, title = `Pad #${note}`) {
  const p = `drum.${note}`, d = MC303_DRUM_PAD_DEFAULTS;
  return {
    id: 'mc303-drum-pad', title, titleEs: title,
    basic: [
      { key: `${p}.pitch`, label: 'Pitch', labelEs: 'Pitch', min: -64, max: 63, intStep: true, bipolar: true, unit: 'st', defaultValue: d.pitch },
      { key: `${p}.level`, label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: d.level },
      { key: `${p}.pan`, label: 'Pan', labelEs: 'Pan', min: -1, max: 1, bipolar: true, defaultValue: d.pan },
      { key: `${p}.reverb`, label: 'Reverb', labelEs: 'Reverb', min: 0, max: 1, defaultValue: d.reverb },
      { key: `${p}.chorus`, label: 'Chorus', labelEs: 'Chorus', min: 0, max: 1, defaultValue: d.chorus },
      { key: `${p}.muteGroup`, label: 'Mute Grp', labelEs: 'Mute Grp', kind: 'segmented', choices: MC303_MUTE_GROUPS, defaultValue: d.muteGroup },
    ],
    expanded: [
      { key: `${p}.wave`, label: 'Wave', labelEs: 'Onda PCM', min: 0, max: 297, intStep: true, defaultValue: d.wave },
      { key: `${p}.trigger`, label: 'Trigger', labelEs: 'Trigger', kind: 'segmented', choices: MC303_TRIGGER_MODES, defaultValue: d.trigger },
      { key: `${p}.cutoff`, label: 'CUTOFF', labelEs: 'CUTOFF', min: 20, max: 20000, log: true, unit: 'Hz', defaultValue: d.cutoff },
      { key: `${p}.resonance`, label: 'RESO', labelEs: 'RESO', min: 0, max: 0.98, defaultValue: d.resonance },
      { key: `${p}.attack`, label: 'Attack', labelEs: 'Attack', min: 0, max: 100, unit: 'ms', defaultValue: d.attack },
      { key: `${p}.decay`, label: 'Decay', labelEs: 'Decay', min: 10, max: 4000, log: true, unit: 'ms', defaultValue: d.decay },
    ],
  };
}

const collectBlockSpecs = (b) => [
  ...(b.basic || []), ...(b.sharedBasic || []), ...(b.expanded || []), ...(b.sharedExpanded || []),
  ...((b.instances || []).flatMap((i) => [...(i.basic || []), ...(i.expanded || [])])),
];
export const MC303_ALL_PARAM_SPECS = Object.freeze(
  MC303_TONE_BLOCK_ROWS.flatMap((r) => r.sections.flatMap(collectBlockSpecs)),
);
