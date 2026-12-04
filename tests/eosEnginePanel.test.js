// @vitest-environment jsdom
/**
 * ABDShared — tests/eosEnginePanel.test.js
 * EOS / E5B0 vertical slice: panel registration, metadata and derived parameter contract.
 */
import { describe, expect, it } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  EOS_FACTORY_PRESETS,
  EOS_PARAM_SPECS,
  EOS_TELEMETRY_KEYS,
  EosEnginePanel,
  getEngineMetadata,
  getEnginePanelFactory,
  listRegisteredEnginePanels,
} from '../Components/SynthEngines/index.js';

describe('ABDShared EOS / E5B0 panel wiring', () => {
  it('registers eos_synth with sampler metadata and a dedicated factory', () => {
    expect(listRegisteredEnginePanels()).toContain('eos_synth');
    expect(getEnginePanelFactory('eos_synth')).toBeTypeOf('function');
    const meta = getEngineMetadata('eos_synth');
    expect(meta.displayName).toContain('EOS');
    expect(meta.shortBadge).toBe('EOS');
    expect(meta.category).toBe('sampler');
    expect(meta.defaultImage).toBe('/assets/models/emu-eos.webp');
  });

  it('exposes the 16 real engine keys with no measured EOS constants', () => {
    expect(EOS_PARAM_SPECS).toHaveLength(16);
    expect(EOS_TELEMETRY_KEYS).toHaveLength(3);
    const keys = EOS_PARAM_SPECS.map((s) => s.key);
    expect(keys).toContain('filterCutoffHz');
    expect(keys).toContain('ampA1Rate');
    expect(keys).not.toContain('filterCutoff');
    expect(EOS_PARAM_SPECS.every((s) => Number.isFinite(s.defaultValue))).toBe(true);
  });

  it('mirrors the two C++ factory presets with derived values only', () => {
    expect(EOS_FACTORY_PRESETS).toHaveLength(2);
    expect(EOS_FACTORY_PRESETS[0].presetName).toContain('derived');
    expect(EOS_FACTORY_PRESETS[1].filterCutoffHz).toBe(5200);
    expect(EOS_FACTORY_PRESETS[1].velToCutoff).toBeCloseTo(0.35);
  });

  it('mounts EosEnginePanel on UnitEngineShell with .abd-kit-lcd, 4 sections & ms2000 skin', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'eos_synth', displayName: 'E-mu EOS Sampler' },
      { filterCutoffHz: 3200, ampA1Rate: 0.1 },
      ['Acid Z-Plane'],
    );
    const panel = new EosEnginePanel(host, bridge, { locale: 'en' });

    const lcd = panel.el.querySelector('[data-shell="strip"] .abd-kit-lcd');
    expect(lcd).toBeTruthy();
    expect(lcd.querySelector('.abd-kit-lcd-line')?.textContent).toContain('ACID Z-PLANE');
    expect(panel.el.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('Acid Z-Plane');
    expect(panel.el.querySelector('[data-block="filter"]')).toBeTruthy();
    expect(panel.el.querySelectorAll('.abd-kit-card').length).toBe(4);
    expect(panel.el.querySelectorAll('[data-param-id]').length).toBe(16);
    expect(panel.el.querySelector('.abd-skin--ms2000')).toBeTruthy();

    panel.setParamVisual('filterCutoffHz', 5200);
    expect(panel.el.querySelector('[data-param-id="filterCutoffHz"] .abd-kit-val')?.textContent).toMatch(/5\.2\s*k/i);
    panel.updateLcdStatus('Cutoff', '5.2k');
    expect(panel.el.querySelector('.abd-kit-lcd-line--sub')?.textContent).toBe('CUTOFF: 5.2k');

    panel.destroy();
    expect(host.children.length).toBe(0);
  });
});
