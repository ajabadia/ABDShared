import { describe, expect, it, vi } from 'vitest';
import { createStandaloneMidiLearn } from '../Components/midiLearn.js';

describe('createStandaloneMidiLearn', () => {
  it('learns CC, applies continuous and discrete values, and annotates DOM controls', () => {
    const applied = [];
    const bridge = { setParam: vi.fn((k, v) => applied.push([k, v])) };
    const parameters = [
      { id: 'level', name: 'Master Level', group: 'Master', min: 0, max: 1.5, default: 0.88, type: 'continuous' },
      { id: 'u_p1_tvfCutoff', name: 'P1 Cutoff', group: 'Filter', min: 0, max: 100, default: 75, type: 'integer', isDiscrete: true },
    ];
    const el = document.createElement('div');
    el.setAttribute('data-param-id', 'u.p1.tvfCutoff');
    document.body.appendChild(el);

    const ml = createStandaloneMidiLearn(bridge, {
      parameters,
      synthName: 'TEST_SYNTH',
      storagePrefix: 'test_synth.midiLearn.',
      bridgeKeyFor: (s) => (s.id.startsWith('u_') ? s.id.replace(/_/g, '.') : s.id),
    });
    ml.start();
    expect(el.getAttribute('data-param-index')).toBe('1');

    ml.store.startLearning(0, 'level');
    expect(ml.handleMidiBytes(new Uint8Array([0xb0, 74, 64]), 'TestCtrl')).toBe(true);
    expect(ml.handleMidiBytes(new Uint8Array([0xb0, 74, 127]), 'TestCtrl')).toBe(true);
    expect(applied.at(-1)[0]).toBe('level');
    expect(applied.at(-1)[1]).toBeCloseTo(1.5, 4);

    ml.store.startLearning(1, 'u_p1_tvfCutoff');
    expect(ml.handleMidiBytes(new Uint8Array([0xb0, 71, 64]), 'TestCtrl')).toBe(true);
    expect(ml.handleMidiBytes(new Uint8Array([0xb0, 71, 127]), 'TestCtrl')).toBe(true);
    expect(applied.at(-1)).toEqual(['u.p1.tvfCutoff', 100]);

    ml.destroy();
    el.remove();
  });
});
