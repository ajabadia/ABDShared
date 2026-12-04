// @vitest-environment jsdom
/**
 * ABDShared — tests/mcs48EnginePanel.test.js
 * Dual verification of Mcs48EnginePanel (ABDMCX0X UnitEngineShell + ABDMCS48SE showHeaderBar: false).
 * Strictly < 200 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  Mcs48EnginePanel,
  createMcs48EnginePanel,
  listRegisteredEnginePanels,
  mountEnginePanel,
} from '../Components/SynthEngines/index.js';

function createMockMcs48Bridge() {
  const state = {
    gain: -6, release: 80, attack: 4, glide: 0, tuningA4: 440,
    dcBlocker: 0.995, velocitySens: 1, dacTolerance: 0,
    velocityCurve: 0, diagnosticTone: 0, freeze: 0,
    pc: 0x12a, acc: 0x5c, psw: 0x08, bank: 1, cycles: 1024,
    activeNote: 60, level: 0.5, lastCommand: 'OUT P1,A', overruns: 0, underruns: 0,
  };
  const listeners = new Set();
  return {
    getDescriptor: () => ({ typeId: 'mcs48_synth', displayName: 'MCS-48 Micro-Synth', supportsDrumMode: false }),
    getState: () => ({ ...state }),
    getParam: (k) => state[k],
    setParam: vi.fn((k, v) => { state[k] = v; }),
    setMatrixRow: vi.fn(),
    resetCpu: vi.fn(),
    listFactoryPresets: () => ['Init', 'Bass 8048'],
    getPresetName: () => 'Init',
    onStateChange: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
  };
}

describe('ABDShared Mcs48EnginePanel (Dual: ABDMCX0X + ABDMCS48SE)', () => {
  let host;
  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('mounts embedded panel in ABDMCX0X with ms2000 skin, header, telemetry LCD & matrix actions', () => {
    expect(listRegisteredEnginePanels()).toContain('mcs48_synth');
    const bridge = createMockMcs48Bridge();
    const panel = mountEnginePanel(host, bridge, { locale: 'es' });
    expect(panel).toBeInstanceOf(Mcs48EnginePanel);
    expect(host.querySelector('.abd-ehb')).toBeTruthy();
    expect(host.querySelector('.abd-skin--ms2000')).toBeTruthy();
    expect(host.querySelector('.abd-kit-lcd')?.textContent).toContain('0x12A');
    expect(host.querySelector('.abd-kit-lcd')?.textContent).toContain('0x5C');
    const engineLcd = host.querySelector('[data-el="engine-lcd"]');
    expect(engineLcd?.textContent).toContain('Init');

    const curveSegs = host.querySelectorAll('[data-param-id="velocityCurve"] .abd-segmented__segment');
    expect(curveSegs).toHaveLength(4);
    curveSegs[2].click();
    expect(bridge.setParam).toHaveBeenCalledWith('velocityCurve', 2);
    expect(engineLcd?.textContent).toContain('LOG');

    host.querySelector('[data-param-id="diagnosticTone"] .abd-toggle')?.click();
    expect(bridge.setParam).toHaveBeenCalledWith('diagnosticTone', 1);

    host.querySelector('[data-act="rnd-seed"]').click();
    expect(bridge.setMatrixRow).toHaveBeenCalled();

    host.querySelector('[data-el="reset-cpu-btn"]')?.click();
    expect(bridge.resetCpu).toHaveBeenCalledTimes(1);
    panel.destroy();
  });

  it('supports standalone ABDMCS48SE with showHeaderBar: false', () => {
    const bridge = createMockMcs48Bridge();
    const panel = createMcs48EnginePanel(host, bridge, { locale: 'en', showHeaderBar: false });
    expect(host.querySelector('.abd-ehb')).toBeNull();
    expect(host.querySelector('.abd-kit-lcd')?.textContent).toContain('BANK 1');
    panel.destroy();
  });
});
