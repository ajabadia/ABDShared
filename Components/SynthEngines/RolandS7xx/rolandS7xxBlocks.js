/**
 * ABDShared — Components/SynthEngines/RolandS7xx/rolandS7xxBlocks.js
 * Declarative UnitKit v2 block manifest for Roland S-7xx / S-5xx sampler.
 * Strictly < 100 lines. 0 #hex/rgb literals. Universal acronyms (G-02).
 */

import { ROLAND_S7XX_FACTORY_PRESETS, ROLAND_S7XX_PARAM_SPECS } from './rolandS7xxParamSpecs.js';

export const ROLAND_S7XX_MANIFEST = Object.freeze({
  engineTypeId: 'roland_s7xx_synth',
  displayName: 'Roland S-7xx / S-5xx Sampler',
  defaultPresetName: ROLAND_S7XX_FACTORY_PRESETS[0]?.presetName || 'Init S7xx Patch',
  defaultCategoryId: 0,
  factoryPresets: Object.freeze(ROLAND_S7XX_FACTORY_PRESETS.map((p) => p.presetName)),
});

const S7XX_SECTION_DEFS = [
  { id: 'master', title: 'PATCH & MASTER', titleEs: 'PATCH & MASTER' },
  { id: 'pitch', title: 'PITCH & TUNING', titleEs: 'TONO & AFINACIÓN' },
  { id: 'tvf', title: 'TVF FILTER (ZDF)', titleEs: 'FILTRO TVF (ZDF)' },
  { id: 'tvfEnv', title: 'TVF ENV (T1..T4, L1..L4)', titleEs: 'ENV TVF (T1..T4, L1..L4)' },
  { id: 'tva', title: 'TVA AMPLITUDE', titleEs: 'AMPLITUD TVA' },
  { id: 'tvaEnv', title: 'TVA ENV (T1..T4, L1..L3)', titleEs: 'ENV TVA (T1..T4, L1..L3)' },
  { id: 'lfo', title: 'LFO & MODULATION', titleEs: 'LFO & MODULACIÓN' },
];

export const ROLAND_S7XX_BLOCK_SECTIONS = S7XX_SECTION_DEFS.map((sec) => {
  const all = ROLAND_S7XX_PARAM_SPECS.filter((p) => p.section === sec.id);
  return {
    ...sec,
    basic: all.filter((p) => !p.expanded),
    expanded: all.filter((p) => p.expanded),
  };
});

export function buildRolandS7xxBlocks() {
  return [{ row: 'top', tab: 's7xx', sections: ROLAND_S7XX_BLOCK_SECTIONS }];
}
