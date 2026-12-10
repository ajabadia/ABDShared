/**
 * @file neuronikContracts.test.js
 * @brief The NEURONiK profile (neuronik.json) repeats every parameter of the
 *        spec (neuronik_parameter_spec.json) as a control. That copy is built
 *        from the spec by ABDNeural/Scripts/gen_neuronik_spec.mjs, so the test
 *        only has to prove the two files agree: a profile that says other
 *        numbers is a contradiction, not a preference.
 */
import { describe, expect, it } from 'vitest';
import profile from './neuronik.json' with { type: 'json' };
import spec from './neuronik_parameter_spec.json' with { type: 'json' };

const controls = profile.functions.flatMap((fn) => fn.controls);
const byName = new Map(controls.map((c) => [c.name, c]));

describe('NEURONiK profile and spec', () => {
  it('has one control per parameter and one parameter per control', () => {
    expect(controls).toHaveLength(spec.parameters.length);
    expect(new Set(controls.map((c) => c.name)).size).toBe(controls.length);
    expect(spec.parameters.map((p) => p.name).sort()).toEqual([...byName.keys()].sort());
  });

  it('agrees on range, default, unit, role and options', () => {
    const wrong = [];
    for (const param of spec.parameters) {
      const control = byName.get(param.name);
      if (!control) continue;
      const pairs = [
        ['minVal', param.min],
        ['maxVal', param.max],
        ['defaultVal', param.default],
        ['unit', param.unit],
        ['semanticRole', param.semanticRole],
      ];
      for (const [field, value] of pairs) {
        if (control[field] !== value) wrong.push(`${param.id}: ${field} ${control[field]} != ${value}`);
      }
      if (JSON.stringify(control.options ?? null) !== JSON.stringify(param.choices ?? null)) {
        wrong.push(`${param.id}: options differ`);
      }
    }
    expect(wrong).toEqual([]);
  });

  it('keeps only the fields that carry information', () => {
    for (const control of controls) {
      expect(control).not.toHaveProperty('index');
      expect(control.controlMethod).toBe('MANUAL');
    }
    for (const param of spec.parameters) {
      expect(param).not.toHaveProperty('scope');
      expect(param).not.toHaveProperty('cc');
    }
  });

  it('covers every function with at least one parameter', () => {
    for (const fn of profile.functions) {
      expect(fn.controls.length).toBeGreaterThan(0);
    }
  });
});
