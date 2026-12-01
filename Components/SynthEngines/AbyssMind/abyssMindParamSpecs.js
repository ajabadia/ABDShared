/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindParamSpecs.js
 * Derived manifest & parameter list built from the single abyssMindBlocks.js SSOT.
 * Strictly < 90 lines. Zero emojis.
 */

import { ABYSSMIND_BLOCK_ROWS } from './abyssMindBlocks.js';

export { ABYSSMIND_BLOCK_ROWS };

export const ABYSSMIND_ARCHETYPES = Object.freeze(['any', 'pad', 'bass', 'lead', 'brass', 'keys']);

const flattenBlockSpecs = (sec) => [
  ...(sec.basic || []),
  ...(sec.sharedBasic || []),
  ...(sec.expanded || []),
  ...(sec.sharedExpanded || []),
  ...((sec.instances || []).flatMap((i) => [...(i.basic || []), ...(i.expanded || [])])),
];

export const ABYSSMIND_SYNTH_ROWS = Object.freeze(
  ABYSSMIND_BLOCK_ROWS.map((row) => ({
    row: row.row,
    sections: row.sections.map((b) => ({ ...b, params: flattenBlockSpecs(b) })),
  })),
);

export const ABYSSMIND_MANIFEST = Object.freeze({
  engineTypeId: 'abyssmind_synth',
  panelClass: 'abyssmind-panel',
  defaultPresetName: 'AbyssMind Init',
  defaultCategoryId: 0,
  tabs: [{ id: 'synth', label: 'Synthesis', labelEs: 'Sintesis' }],
  sections: ABYSSMIND_SYNTH_ROWS.flatMap((r) => r.sections),
});

export const ABYSSMIND_PARAM_SPECS = Object.freeze(
  ABYSSMIND_MANIFEST.sections.flatMap((s) => s.params),
);

const rnd = (min, max) => min + Math.random() * (max - min);

export function randomizeAbyssMindPatch(archetype = 'any') {
  const mode = ABYSSMIND_ARCHETYPES.includes(archetype) ? archetype : 'any';
  return {
    pulseWidth: +rnd(0.15, 0.85).toFixed(2),
    osc2Level: +rnd(0.15, 0.9).toFixed(2),
    osc2Pitch: mode === 'bass' ? 0 : Math.round(rnd(-7, 7) * 10) / 10,
    subLevel: mode === 'bass' ? +rnd(0.35, 0.9).toFixed(2) : +rnd(0, 0.5).toFixed(2),
    noiseLevel: +rnd(0, 0.25).toFixed(2),
    vcfModel: Math.floor(rnd(0, 3)),
    cutoffHz: Math.round(mode === 'bass' ? rnd(180, 1400) : mode === 'pad' ? rnd(600, 3800) : rnd(400, 9500)),
    resonance: +rnd(0.05, 0.65).toFixed(2),
    filterEnvOct: +rnd(mode === 'pad' ? 0.3 : 1.0, 3.6).toFixed(2),
    drive: +(mode === 'bass' ? rnd(0.15, 0.65) : rnd(0, 0.35)).toFixed(2),
    hpfCutoff: Math.round(mode === 'bass' ? rnd(20, 60) : rnd(20, 320)),
    vcfKeyTrack: +rnd(0, 0.6).toFixed(2),
    attack: +(mode === 'pad' ? rnd(0.25, 1.8) : rnd(0.002, 0.08)).toFixed(3),
    decay: +rnd(0.15, 1.4).toFixed(3),
    sustain: +(mode === 'bass' ? rnd(0.2, 0.6) : rnd(0.45, 0.95)).toFixed(2),
    release: +(mode === 'pad' ? rnd(0.6, 2.5) : rnd(0.08, 0.65)).toFixed(3),
    lfoRate: +rnd(0.2, 7.5).toFixed(2),
    lfoDepth: +rnd(0.05, 0.45).toFixed(2),
    chorusSend: +(mode === 'pad' ? rnd(0.35, 0.85) : rnd(0, 0.5)).toFixed(2),
    portaTime: mode === 'lead' ? Math.round(rnd(20, 180)) : 0,
    voiceDrift: +rnd(0.04, 0.28).toFixed(2),
    paramDrift: +rnd(0.02, 0.2).toFixed(2),
  };
}
