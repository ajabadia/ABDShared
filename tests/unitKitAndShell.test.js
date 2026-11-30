// @vitest-environment jsdom
/**
 * ABDShared — tests/unitKitAndShell.test.js
 * Automated verification for UnitKit, UnitEngineShell, UnitFxShell, overrides,
 * plugin safety guards (NaN blocker + UI error boundary) & <200-line / 0-#hex invariants.
 */

import { describe, it, expect, beforeEach, vi } from 'vitest';
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import {
  getUnitKitDefaults, configureUnitKitDefaults, registerUnitOverride, clearUnitOverrides,
  createManifestEnginePanel, createKitFxFaceplate, createKitSubTabs, createKitLcdStrip,
  createKitStatusPill, mountKitSpecCell, UnitBindingScope, safeSetBridgeParam,
} from '../Components/UnitKit/index.js';

function createMockBridge(initial = {}) {
  const state = { ...initial };
  const listeners = new Set();
  return {
    state,
    getDescriptor: () => ({ typeId: 'test_synth', algoId: 'test_fx', name: 'Test Unit', supportsDrumMode: false }),
    getPresetName: () => 'Warm Pad',
    getState: () => ({ ...state }),
    getParam: (k) => state[k],
    setParam: vi.fn((k, v) => { state[k] = v; }),
    beginGesture: vi.fn(),
    endGesture: vi.fn(),
    getFactoryPresets: () => [],
    subscribe: (fn) => { listeners.add(fn); return () => listeners.delete(fn); },
    emit: (ev) => listeners.forEach((fn) => fn(ev)),
  };
}

describe('UnitKit, UnitEngineShell & UnitFxShell', () => {
  beforeEach(() => {
    clearUnitOverrides();
    configureUnitKitDefaults({ skin: 'ms2000', showKnobValue: true, knobSizes: { xs: 28, sm: 34, md: 38, lg: 48 } });
    document.body.innerHTML = '';
  });

  it('enforces <200 lines across UnitKit modules & 0 hardcoded hex/rgb in unit-kit.css', () => {
    const kitDir = join(process.cwd(), 'Components', 'UnitKit');
    for (const file of readdirSync(kitDir)) {
      const lines = readFileSync(join(kitDir, file), 'utf8').split(/\r?\n/).length;
      expect(lines, `${file} exceeded 200 lines (${lines})`).toBeLessThan(200);
    }
    const cssPath = join(process.cwd(), 'Assets', 'styles', 'components', 'unit-kit.css');
    const cssText = readFileSync(cssPath, 'utf8');
    expect(cssText.split(/\r?\n/).length).toBeLessThan(200);
    expect(cssText).not.toMatch(/#[0-9a-fA-F]{3,8}\b/);
    expect(cssText).not.toMatch(/\brgba?\s*\(/i);
    expect(cssText).toContain('@layer abd.kit.tokens');
  });

  it('mounts declarative synth manifest with ms2000 skin, 4 knob sizes & WAI-ARIA tabs', () => {
    const host = document.createElement('div');
    document.body.appendChild(host);
    const bridge = createMockBridge({ cutoff: 1200, reso: 40, bypass: 1, mode: 2 });
    const mount = createManifestEnginePanel({
      engineTypeId: 'test_synth',
      locale: 'es',
      tabs: [
        {
          id: 'voice',
          label: 'Voice',
          labelEs: 'Voz',
          sections: [{
            id: 'vcf',
            title: 'Filter',
            titleEs: 'Filtro',
            params: [
              { key: 'cutoff', label: 'Cutoff', labelEs: 'Corte', min: 20, max: 20000, log: true, unit: 'Hz', size: 'lg', defaultValue: 1000 },
              { key: 'reso', label: 'Resonance', labelEs: 'Resonancia', min: 0, max: 100, intStep: true, size: 'xs', defaultValue: 0 },
              { key: 'bypass', label: 'Enable', labelEs: 'Activo', kind: 'toggle', defaultValue: 0 },
              { key: 'mode', label: 'Mode', labelEs: 'Modo', kind: 'segmented', choices: ['LPF', 'BPF', 'HPF'], defaultValue: 0 },
            ],
          }],
        },
      ],
      onBuild: (sh) => {
        createKitLcdStrip(sh.stripEl, { lines: ['TEST ENGINE', '32 VOICES'] });
        createKitStatusPill(sh.auxEl, { label: 'VOICES', value: 8, lit: true });
      },
    });

    const shell = mount(host, bridge);
    shell.syncFromBridge();

    const tabs = host.querySelectorAll('[role="tab"]');
    expect(tabs).toHaveLength(2);
    expect(tabs[1].getAttribute('aria-selected')).toBe('true');
    expect(tabs[1].textContent).toContain('Voz');
    expect(host.querySelector('.abd-kit-lcd-line')?.textContent).toBe('TEST ENGINE');
    expect(host.querySelector('[data-param-id="cutoff"] .abd-kit-val')?.textContent).toBe('1.2 kHz');
    expect(host.querySelector('[data-param-id="reso"] .abd-kit-label')?.getAttribute('title')).toBe('Resonancia');

    // Keyboard navigation on tablist switches to Presets and hides stripEl
    tabs[1].focus();
    host.querySelector('[role="tablist"]').dispatchEvent(new KeyboardEvent('keydown', { key: 'ArrowLeft', bubbles: true }));
    expect(tabs[0].getAttribute('aria-selected')).toBe('true');
    expect(shell.stripEl.hidden).toBe(true);

    shell.destroy();
    expect(host.children).toHaveLength(0);
  });

  it('propagates global kit defaults and isolates per-unit overrides', () => {
    const host = document.createElement('div');
    const bridge = createMockBridge({ a: 0.5 });
    const scope = new UnitBindingScope();

    configureUnitKitDefaults({ knobSizes: { md: 40 } });
    expect(getUnitKitDefaults().knobSizes.md).toBe(40);

    const CustomKnob = vi.fn(function MockKnob(el, opts) {
      this.opts = opts;
      el.dataset.customSkin = opts.skin;
      el.dataset.customSize = String(opts.size);
      this.setValue = vi.fn();
      this.destroy = vi.fn();
    });
    registerUnitOverride('special_unit', { skin: 'junio', knobSizes: { md: 52 }, components: { knob: CustomKnob } });

    mountKitSpecCell(host, scope, bridge, { key: 'a', label: 'Drive', min: 0, max: 1 }, { unitId: 'special_unit' });
    expect(CustomKnob).toHaveBeenCalledTimes(1);
    expect(host.querySelector('[data-custom-skin="junio"]')?.dataset.customSize).toBe('52');
    scope.destroy();
  });

  it('mounts UnitFxShell, blocks NaN bridge writes & isolates faulty plugin callbacks', () => {
    const host = document.createElement('div');
    const bridge = createMockBridge({ rate: 2.5, mode: 1 });

    expect(safeSetBridgeParam(bridge, 'rate', Number.NaN)).toBe(false);
    expect(safeSetBridgeParam(bridge, 'rate', Number.POSITIVE_INFINITY)).toBe(false);
    expect(bridge.setParam).not.toHaveBeenCalled();

    const sub = createKitSubTabs(host, { tabs: [{ id: 'a', label: 'A' }, { id: 'b', label: 'B' }] });
    sub.select('b');
    expect(sub.getActiveId()).toBe('b');

    const mountFx = createKitFxFaceplate({
      algoId: 'test_chorus',
      title: 'Chorus',
      subtitle: 'BBD',
      modeKey: 'mode',
      modes: [['I', 0], ['II', 1]],
      params: [{ key: 'rate', label: 'Rate', min: 0.1, max: 10, unit: 'Hz', defaultValue: 1 }],
      mountVisual: () => { throw new Error('Simulated third-party visual crash'); },
    });

    const fx = mountFx(host, bridge);
    expect(host.querySelector('[data-param-id="rate"] .abd-kit-val')?.textContent).toBe('2.50 Hz');
    expect(host.querySelector('.abd-kit-error')?.textContent).toContain('Simulated third-party visual crash');
    fx.destroy();
  });
});
