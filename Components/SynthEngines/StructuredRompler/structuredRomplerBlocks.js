/**
 * ABDShared — Components/SynthEngines/StructuredRompler/structuredRomplerBlocks.js
 * Declarative UnitKit v2 block manifests for StructuredRompler, JV-880, U-220 and D-70.
 * Strictly < 100 lines. 0 #hex/rgb literals. Universal acronyms (G-02).
 */

import { JV880_FACTORY_NAMES } from './jv880SysexCodec.js';
import { ROMPLER_PARAM_SPECS } from './romplerParamSpecs.js';

const PARTIAL_IDS = ['p1', 'p2', 'p3', 'p4'];

export const ROMPLER_MANIFESTS = Object.freeze({
  structured_rompler: Object.freeze({
    engineTypeId: 'structured_rompler', displayName: 'Structured Rompler', defaultPresetName: 'Init', defaultCategoryId: 0,
    factoryPresets: ['Init'],
  }),
  jv880_synth: Object.freeze({
    engineTypeId: 'jv880_synth', displayName: 'ABDRJV880 (Roland JV-880 / SR-JV80)', defaultPresetName: JV880_FACTORY_NAMES[0], defaultCategoryId: 0,
    factoryPresets: JV880_FACTORY_NAMES,
  }),
  u220_synth: Object.freeze({
    engineTypeId: 'u220_synth', displayName: 'ABDRU220 (Roland U-220 / U-110 / CM-32P)', defaultPresetName: 'A.PIANO 1', defaultCategoryId: 0,
    factoryPresets: ['A.PIANO 1'],
  }),
  d70_synth: Object.freeze({
    engineTypeId: 'd70_synth', displayName: 'ABDRD70 (Roland D-70 Super LA)', defaultPresetName: 'TVF Piano', defaultCategoryId: 0,
    factoryPresets: ['TVF Piano'],
  }),
});

export function buildStructuredRomplerBlocks() {
  const partials = PARTIAL_IDS.map((id) => ({
    id: 'partial-' + id, title: 'Partial ' + id.toUpperCase(), titleEs: 'Parcial ' + id.toUpperCase(),
    instances: [{
      id, label: id.toUpperCase(), labelEs: id.toUpperCase(),
      basic: [
        { key: id + '.level', ...ROMPLER_PARAM_SPECS.level },
        { key: id + '.pan', ...ROMPLER_PARAM_SPECS.pan },
        { key: id + '.coarse', ...ROMPLER_PARAM_SPECS.coarse },
        { key: id + '.cutoffHz', ...ROMPLER_PARAM_SPECS.cutoffHz },
        { key: id + '.resonance', ...ROMPLER_PARAM_SPECS.resonance },
      ],
    }],
  }));
  const mod = {
    id: 'mod', title: 'Vector & Mod', titleEs: 'Vector y Mod',
    instances: [{
      id: 'lfo', label: 'LFO', labelEs: 'LFO',
      basic: [
        { key: 'lfo1.rate', ...ROMPLER_PARAM_SPECS.lfoRate },
        { key: 'lfo1.depth', ...ROMPLER_PARAM_SPECS.lfoDepth },
        { key: 'porta.timeMs', ...ROMPLER_PARAM_SPECS.portaTimeMs },
      ],
    }],
  };
  return [
    { row: 'top', tab: 'partials', sections: partials.slice(0, 2) },
    { row: 'bottom', tab: 'partials', sections: partials.slice(2) },
    { row: 'top', tab: 'mod', sections: [mod] },
  ];
}
