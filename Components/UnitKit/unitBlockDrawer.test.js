// @vitest-environment jsdom
import { describe, expect, it, afterEach, vi } from 'vitest';
import '../../tests/setup.js';
import { createBlockDrawer } from './unitBlockDrawer.js';

describe('UnitKit — createBlockDrawer', () => {
  afterEach(() => {
    document.body.innerHTML = '';
  });

  it('mounts primary, expanded, and shared sections simultaneously with live sync & when visibility', () => {
    const state = { osc1_shape: 0.25, osc1_wt: 0.6, osc2_detune: 0.1, osc_mix: 0.5, mode_flag: 0 };
    const bridge = {
      getState: () => ({ ...state }),
      setParam: vi.fn((k, v) => { state[k] = v; }),
    };

    const bd = createBlockDrawer({
      id: 'test-block-drawer',
      unitId: 'test_unit',
      bridge,
      getLocale: () => 'es',
    });

    const blockSpec = {
      id: 'osc',
      title: 'Oscillators',
      titleEs: 'Osciladores',
      sharedLabel: 'Shared Mix',
      sharedLabelEs: 'Mezcla Común',
      sharedBasic: [{ key: 'osc_mix', label: 'Mix', kind: 'knob', min: 0, max: 1, default: 0.5 }],
    };
    const instance = {
      id: 'osc1',
      label: 'OSC 1',
      basic: [{ key: 'osc1_shape', label: 'Shape', kind: 'knob', min: 0, max: 1, default: 0.25 }],
      expanded: [
        { key: 'osc1_wt', label: 'Wavetable', kind: 'knob', min: 0, max: 1, default: 0.6 },
        { key: 'osc2_detune', label: 'Hidden Detune', kind: 'knob', min: 0, max: 1, default: 0.1, when: { mode_flag: 1 } },
      ],
    };

    bd.openBlock(blockSpec, null, instance);
    expect(bd.isOpen()).toBe(true);

    const drawerEl = bd.getDrawer().element;
    expect(drawerEl.querySelector('[data-drawer-section="primary"] [data-param-id="osc1_shape"]')).toBeTruthy();
    expect(drawerEl.querySelector('[data-drawer-section="expanded"] [data-param-id="osc1_wt"]')).toBeTruthy();
    expect(drawerEl.querySelector('[data-drawer-section="shared"] [data-param-id="osc_mix"]')).toBeTruthy();

    const detuneCell = drawerEl.querySelector('[data-param-id="osc2_detune"]');
    expect(detuneCell.hidden).toBe(true);

    state.mode_flag = 1;
    bd.refresh();
    expect(detuneCell.hidden).toBe(false);

    bd.setLocale('en');
    expect(drawerEl.querySelector('.drawer__title').textContent).toContain('Oscillators');

    bd.destroy();
  });
});
