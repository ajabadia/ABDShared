// @vitest-environment jsdom
/**
 * ABDShared — tests/unitKitBlocks.test.js
 * Verifies UnitKit v2 declarative blocks: multi-theme controlMap, boolean/select roles,
 * 2-state Sliders/Tune icon, sub-instances (`switcher` / `split`), sub-tabs, and `when` rules.
 * Strictly < 185 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  UnitBindingScope,
  mountKitBlock,
  mountKitBlockGroup,
  mountKitBlockSubTabs,
  resolveUnitContext,
} from '../Components/UnitKit/index.js';

const SAMPLE_BLOCK = {
  id: 'vcf',
  title: 'VCF',
  titleEs: 'Filtro VCF',
  basic: [
    { key: 'vcfModel', role: 'choice', label: 'Model', defaultValue: 0, choices: ['DM12', 'Moog', 'K35'] },
    { key: 'cutoffHz', role: 'continuous', label: 'Cutoff', unit: 'Hz', min: 20, max: 20000, log: true, defaultValue: 8000 },
    { key: 'hpfBassBoost', role: 'boolean', label: 'Bass Boost', defaultValue: 0 },
  ],
  expanded: [
    { key: 'vcfVoicingMode', role: 'choice', label: 'Voicing', defaultValue: 0, choices: ['DM12', 'Juno'], when: { vcfModel: 0 } },
    { key: 'vcfMoogSubMode', role: 'choice', label: 'Moog Mode', defaultValue: 0, choices: ['LP', 'BP', 'HP'], when: { vcfModel: 1 } },
    { key: 'vcfEnvVel', role: 'continuous', label: 'Env Vel', min: 0, max: 1, defaultValue: 0, when: { vcfModel: [0, 1] }, whenMode: 'disable' },
  ],
};

const MULTI_INST_BLOCK = {
  id: 'osc',
  title: 'OSCILLATORS',
  instances: [
    {
      id: 'osc1', label: 'OSC 1',
      basic: [{ key: 'pulseWidth', role: 'continuous', label: 'PWM', min: 0.05, max: 0.95, defaultValue: 0.5 }],
      expanded: [{ key: 'osc1Saw', role: 'boolean', label: 'Saw', defaultValue: 1 }],
    },
    {
      id: 'osc2', label: 'OSC 2',
      basic: [{ key: 'osc2Level', role: 'continuous', label: 'Level', min: 0, max: 1, defaultValue: 0.45 }],
      expanded: [{ key: 'oscSync', role: 'boolean', label: 'Sync', defaultValue: 0 }],
    },
  ],
  sharedBasic: [{ key: 'noiseLevel', role: 'continuous', label: 'Noise', min: 0, max: 1, defaultValue: 0 }],
};

function createBridge(initial = {}) {
  const state = { vcfModel: 0, cutoffHz: 4000, hpfBassBoost: 0, vcfVoicingMode: 0, vcfMoogSubMode: 0, vcfEnvVel: 0, ...initial };
  return {
    getParam: (k) => state[k] ?? 0,
    setParam: vi.fn((k, v) => { state[k] = v; }),
  };
}

describe('UnitKit v2 Block System', () => {
  let host;

  beforeEach(() => { host = document.createElement('div'); document.body.appendChild(host); });
  afterEach(() => { host.remove(); });

  it('renders identical ordered specs with different controls per host theme controlMap', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge();

    const mcxCtx = resolveUnitContext('test_mcx', {
      controlMap: { continuous: 'knob', boolean: 'toggle', choice: 'segmented', select: 'select' },
    });
    const deepCtx = resolveUnitContext('test_deep', {
      controlMap: { continuous: 'fader', boolean: 'hw-switch', choice: 'segmented', select: 'select' },
    });

    const hostMcx = document.createElement('div');
    const hostDeep = document.createElement('div');
    host.append(hostMcx, hostDeep);

    mountKitBlock(hostMcx, scope, bridge, SAMPLE_BLOCK, { context: mcxCtx });
    mountKitBlock(hostDeep, scope, bridge, SAMPLE_BLOCK, { context: deepCtx });

    const mcxOrder = [...hostMcx.querySelectorAll('.abd-kit-block-basic .abd-kit-cell')].map((c) => c.dataset.paramId);
    const deepOrder = [...hostDeep.querySelectorAll('.abd-kit-block-basic .abd-kit-cell')].map((c) => c.dataset.paramId);
    expect(mcxOrder).toEqual(['vcfModel', 'cutoffHz', 'hpfBassBoost']);
    expect(deepOrder).toEqual(['cutoffHz', 'vcfModel', 'hpfBassBoost']);
    expect(hostDeep.querySelector('.abd-kit-row-break')).not.toBeNull();

    expect(hostMcx.querySelector('[data-param-id="cutoffHz"].abd-kit-cell--fader')).toBeNull();
    expect(hostDeep.querySelector('[data-param-id="cutoffHz"].abd-kit-cell--fader')).not.toBeNull();
    expect(hostDeep.querySelector('[data-param-id="hpfBassBoost"]')).not.toBeNull();
    scope.destroy();
  });

  it('evaluates reactive `when` conditions for hide and disable modes', () => {
    const scope = new UnitBindingScope();
    const api = mountKitBlock(host, scope, createBridge({ vcfModel: 0 }), SAMPLE_BLOCK, {});

    const voicing = api.expandedEl.querySelector('[data-param-id="vcfVoicingMode"]');
    const moogMode = api.expandedEl.querySelector('[data-param-id="vcfMoogSubMode"]');
    const envVel = api.expandedEl.querySelector('[data-param-id="vcfEnvVel"]');

    expect(voicing.hidden).toBe(false);
    expect(moogMode.hidden).toBe(true);
    expect(envVel.classList.contains('is-disabled')).toBe(false);

    api.evaluateConditions({ vcfModel: 1 });
    expect(voicing.hidden).toBe(true);
    expect(moogMode.hidden).toBe(false);

    api.evaluateConditions({ vcfModel: 2 });
    expect(moogMode.hidden).toBe(true);
    expect(envVel.classList.contains('is-disabled')).toBe(true);
    scope.destroy();
  });

  it('toggles 2-state tune-sliders icon (`closed` -> `open`) and delegates drawer expandMode', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge();

    const inlineApi = mountKitBlock(host, scope, bridge, SAMPLE_BLOCK, {});
    const btn = inlineApi.card.actionsEl.querySelector('[data-block-expand="vcf"]');
    expect(btn.dataset.iconState).toBe('closed');
    expect(btn.querySelectorAll('circle')).toHaveLength(3);
    expect(inlineApi.expandedEl.hidden).toBe(true);

    btn.click();
    expect(btn.dataset.iconState).toBe('open');
    expect(inlineApi.expandedEl.hidden).toBe(false);

    const onOpenDrawer = vi.fn();
    const drawerCtx = resolveUnitContext('test_drawer', { expandMode: 'drawer' });
    const drawerApi = mountKitBlock(host, scope, bridge, MULTI_INST_BLOCK, { context: drawerCtx, onOpenDrawer });
    drawerApi.card.actionsEl.querySelector('[data-block-expand="osc"]').click();
    expect(onOpenDrawer).toHaveBeenCalledWith(MULTI_INST_BLOCK, drawerApi, expect.objectContaining({ id: 'osc1' }));
    scope.destroy();
  });

  it('handles sub-instances in `switcher` mode, `split` group mode, and `mountKitBlockSubTabs`', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge();
    const onInstanceChange = vi.fn();

    const sw = mountKitBlock(host, scope, bridge, MULTI_INST_BLOCK, { onInstanceChange });
    expect(sw.basicEl.querySelector('[data-instance-pane="osc1"]').hidden).toBe(false);
    expect(sw.basicEl.querySelector('[data-instance-pane="osc2"]').hidden).toBe(true);
    sw.card.cardEl.querySelector('[data-instance-id="osc2"]').click();
    expect(sw.basicEl.querySelector('[data-instance-pane="osc1"]').hidden).toBe(true);
    expect(sw.basicEl.querySelector('[data-instance-pane="osc2"]').hidden).toBe(false);
    expect(sw.expandedEl.querySelector('[data-instance-expanded="osc2"]').hidden).toBe(false);
    expect(onInstanceChange).toHaveBeenCalledWith(expect.objectContaining({ id: 'osc2' }), MULTI_INST_BLOCK, sw);

    const splitHost = document.createElement('div');
    host.appendChild(splitHost);
    const splitGrp = mountKitBlockGroup(splitHost, scope, bridge, [MULTI_INST_BLOCK], { instanceLayout: 'split' });
    expect(splitGrp.blocks).toHaveLength(2);
    expect(splitHost.querySelectorAll('[data-block="osc1"], [data-block="osc2"]')).toHaveLength(2);

    const tabHost = document.createElement('div');
    host.appendChild(tabHost);
    const subTabs = mountKitBlockSubTabs(tabHost, scope, bridge, [
      { id: 't1', label: 'Osc/Filt', blocks: [SAMPLE_BLOCK] },
      { id: 't2', label: 'Oscs', blocks: [MULTI_INST_BLOCK] },
    ]);
    expect(tabHost.querySelector('[data-subtab-pane="t2"]').hidden).toBe(true);
    subTabs.selectTab('t2');
    expect(tabHost.querySelector('[data-subtab-pane="t2"]').hidden).toBe(false);
    scope.destroy();
  });
});
