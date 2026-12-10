/**
 * @file neuronikSemanticRoles.test.js
 * @brief Every semanticRole of neuronik_parameter_spec.json must resolve to the
 *        category the taxonomy assigns to it. The table below is the contract:
 *        a role that is not in it fails, so a new parameter cannot slip in with
 *        an invented role.
 */
import { describe, expect, it } from 'vitest';
import { SEMANTIC_ROLE_CATEGORIES, getSemanticRoleCategory, normalizeSemanticRole } from './semanticRoles.ts';
import spec from './neuronik_parameter_spec.json';

const EXPECTED = {
  envelope: [
    'AmpEnvAttack', 'AmpEnvDecay', 'AmpEnvRelease', 'AmpEnvSustain',
    'FilterEnvAttack', 'FilterEnvDecay', 'FilterEnvRelease', 'FilterEnvSustain',
    'FreezeEnvelopes',
  ],
  oscillator: [
    'EngineModel', 'MorphX', 'MorphY', 'MorphZ', 'MorphZ2', 'MorphZ3',
    'Osc1Level', 'OscExciteBow', 'OscExciteColor', 'OscExciteNoise',
    'OscImpulseMix', 'OscInharmonicity', 'OscRoughness',
  ],
  voice: ['UnisonDetune', 'UnisonSpread', 'UnisonSwitch'],
  filter: [
    'FilterCutoff', 'FilterResonance', 'FreezeFilter', 'FreezeResonator',
    'ResonatorParity', 'ResonatorResonance', 'ResonatorRolloff', 'ResonatorShift',
  ],
  effects: [
    'ChorusDepth', 'ChorusRate', 'DelayDivision', 'DelayFeedback', 'DelaySync',
    'DelayTime', 'FxSlotGain', 'FxSlotMix', 'FxSlotParam', 'FxSlotType',
    'ReverbDamping', 'ReverbSize', 'ReverbWidth',
  ],
  lfo: [
    'Lfo1Depth', 'Lfo1Division', 'Lfo1Rate', 'Lfo1Sync', 'Lfo1Waveform',
    'Lfo2Depth', 'Lfo2Division', 'Lfo2Rate', 'Lfo2Sync', 'Lfo2Waveform',
  ],
  mod_matrix: [
    'ModSlot1Amount', 'ModSlot1Destination', 'ModSlot1Source',
    'ModSlot2Amount', 'ModSlot2Destination', 'ModSlot2Source',
    'ModSlot3Amount', 'ModSlot3Destination', 'ModSlot3Source',
    'ModSlot4Amount', 'ModSlot4Destination', 'ModSlot4Source',
  ],
  part_mixer: ['PartChorusSend', 'PartReverbSend', 'PartVolume'],
  performance: ['MidiChannel', 'MidiThru', 'PartTempo', 'RandomStrength', 'VelocityCurve'],
};

const table = new Map();
for (const [category, roles] of Object.entries(EXPECTED)) {
  for (const role of roles) table.set(role, category);
}

describe('NEURONiK semantic roles', () => {
  it('uses only categories of the shared taxonomy', () => {
    for (const category of Object.keys(EXPECTED)) {
      expect(SEMANTIC_ROLE_CATEGORIES).toContain(category);
    }
  });

  it('has a table entry for every role in the spec, and no dead entry', () => {
    const used = [...new Set(spec.parameters.map((p) => p.semanticRole))].sort();
    expect([...table.keys()].sort()).toEqual(used);
  });

  it('puts every parameter in its expected category', () => {
    const wrong = [];
    for (const param of spec.parameters) {
      const expected = table.get(param.semanticRole);
      const actual = getSemanticRoleCategory(param.semanticRole);
      if (actual !== expected) wrong.push(`${param.id}: ${param.semanticRole} -> ${actual}, expected ${expected}`);
    }
    expect(wrong).toEqual([]);
  });

  it('keeps the category through the alias', () => {
    for (const param of spec.parameters) {
      const alias = normalizeSemanticRole(param.semanticRole);
      if (alias === param.semanticRole) continue;
      expect(getSemanticRoleCategory(alias)).toBe(table.get(param.semanticRole));
    }
  });
});
