import { describe, expect, it } from 'vitest';
import { getContract } from './index.js';
import { createMidiRouter } from './midiRouter.js';
import { getDefaultMidiCC } from './semanticRoles.ts';

const spec = getContract('neuronik_parameter_spec.json');
const router = createMidiRouter(spec);

/** Las filas del contrato que sí tienen CC por defecto. */
const expectedMappings = spec.parameters
  .map((parameter) => ({ id: parameter.id, cc: getDefaultMidiCC(parameter.semanticRole) }))
  .filter((entry) => entry.cc !== null);

describe('midiRouter over neuronik_parameter_spec.json', () => {
  it('maps every contract parameter that declares a default CC', () => {
    expect(expectedMappings.length).toBe(10);
    expect(router.mappedCount).toBe(expectedMappings.length);

    for (const { id, cc } of expectedMappings) {
      expect(router.ccFor(id)).toBe(cc);
      expect(router.paramForCc(cc)).toBe(id);
    }
  });

  it('reads the same CC as the contract for the known controls', () => {
    expect(router.ccFor('masterLevel')).toBe(7);
    expect(router.ccFor('envAttack')).toBe(73);
    expect(router.ccFor('filterCutoff')).toBe(74);
    expect(router.ccFor('filterRes')).toBe(71);
    expect(router.ccFor('fxReverbMix')).toBe(91);
  });

  it('round trips CC -> parameter -> CC for every mapped entry', () => {
    for (const cc of router.ccNumbers()) {
      const id = router.paramForCc(cc);

      expect(router.ccFor(id)).toBe(cc);

      const routed = router.routeCc(cc, 64);
      expect(routed.id).toBe(id);
      expect(routed.cc).toBe(cc);
      expect(router.ccFor(routed.id)).toBe(routed.cc);
    }
  });

  it('leaves parameters without a default CC out of the router', () => {
    const unmapped = spec.parameters.filter(
      (parameter) => getDefaultMidiCC(parameter.semanticRole) === null
    );

    expect(router.unassigned().length).toBe(unmapped.length);

    const sample = unmapped[0].id;
    expect(router.unassigned()).toContain(sample);
    expect(router.ccFor(sample)).toBeNull();
  });

  it('normalises the CC value and clamps out-of-range input', () => {
    expect(router.routeCc(74, 127).normalized).toBe(1);
    expect(router.routeCc(74, 64).normalized).toBeCloseTo(64 / 127, 6);
    expect(router.routeCc(74, 0).normalized).toBe(0);
    expect(router.routeCc(74, 999).raw).toBe(127);
    expect(router.routeCc(74, -8).raw).toBe(0);
    expect(router.routeCc(74.6).cc).toBe(75);
  });

  it('returns null for a CC the contract does not route', () => {
    expect(router.paramForCc(120)).toBeNull();
    expect(router.routeCc(120, 100)).toBeNull();
  });

  it('declares a CC collision instead of overwriting the first parameter', () => {
    const colliding = createMidiRouter({
      parameters: [
        { id: 'first', semanticRole: 'FilterCutoff' },
        { id: 'second', semanticRole: 'Cutoff' }, // alias de FilterCutoff
      ],
    });

    expect(colliding.mappedCount).toBe(1);
    expect(colliding.paramForCc(74)).toBe('first');
    expect(colliding.collisions()).toEqual([{ cc: 74, kept: 'first', dropped: 'second' }]);
  });
});
