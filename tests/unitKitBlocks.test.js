// @vitest-environment jsdom
/**
 * ABDShared — tests/unitKitBlocks.test.js
 * Verifies UnitKit declarative blocks: multi-theme controlMap, `when` conditions,
 * and basic/expanded inline + drawer modes. Strictly < 140 lines.
 */

import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  UnitBindingScope,
  mountKitBlock,
  resolveUnitContext,
} from '../Components/UnitKit/index.js';

const SAMPLE_BLOCK = {
  id: 'vcf',
  title: 'VCF',
  titleEs: 'Filtro VCF',
  basic: [
    { key: 'vcfModel', role: 'choice', label: 'Model', defaultValue: 0, choices: ['DM12', 'Moog', 'K35'] },
    { key: 'cutoffHz', role: 'continuous', label: 'Cutoff', unit: 'Hz', min: 20, max: 20000, log: true, defaultValue: 8000 },
    { key: 'hpfBassBoost', role: 'toggle', label: 'Bass Boost', defaultValue: 0 },
  ],
  expanded: [
    { key: 'vcfVoicingMode', role: 'choice', label: 'Voicing', defaultValue: 0, choices: ['DM12', 'Juno'], when: { vcfModel: 0 } },
    { key: 'vcfMoogSubMode', role: 'choice', label: 'Moog Mode', defaultValue: 0, choices: ['LP', 'BP', 'HP'], when: { vcfModel: 1 } },
    { key: 'vcfEnvVel', role: 'continuous', label: 'Env Vel', min: 0, max: 1, defaultValue: 0, when: { vcfModel: [0, 1] }, whenMode: 'disable' },
  ],
};

function createBridge(initial = {}) {
  const state = { vcfModel: 0, cutoffHz: 4000, hpfBassBoost: 0, vcfVoicingMode: 0, vcfMoogSubMode: 0, vcfEnvVel: 0, ...initial };
  return {
    getParam: (k) => state[k] ?? 0,
    setParam: vi.fn((k, v) => { state[k] = v; }),
  };
}

describe('UnitKit Block System (mountKitBlock)', () => {
  let host;

  beforeEach(() => {
    host = document.createElement('div');
    document.body.appendChild(host);
  });

  afterEach(() => {
    host.remove();
  });

  it('renders the exact same block definition with different controls per host theme controlMap', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge();

    const mcxCtx = resolveUnitContext('test_mcx', {
      controlMap: { continuous: 'knob', toggle: 'toggle', choice: 'segmented', discrete: 'select' },
    });
    const deepCtx = resolveUnitContext('test_deep', {
      controlMap: { continuous: 'fader', toggle: 'hw-switch', choice: 'segmented', discrete: 'select' },
    });

    const hostMcx = document.createElement('div');
    const hostDeep = document.createElement('div');
    host.append(hostMcx, hostDeep);

    mountKitBlock(hostMcx, scope, bridge, SAMPLE_BLOCK, { context: mcxCtx });
    mountKitBlock(hostDeep, scope, bridge, SAMPLE_BLOCK, { context: deepCtx });

    const mcxOrder = [...hostMcx.querySelectorAll('.abd-kit-block-basic .abd-kit-cell')].map((c) => c.dataset.paramId);
    const deepOrder = [...hostDeep.querySelectorAll('.abd-kit-block-basic .abd-kit-cell')].map((c) => c.dataset.paramId);
    expect(mcxOrder).toEqual(['vcfModel', 'cutoffHz', 'hpfBassBoost']);
    expect(deepOrder).toEqual(mcxOrder);

    expect(hostMcx.querySelector('[data-param-id="cutoffHz"].abd-kit-cell--fader')).toBeNull();
    expect(hostDeep.querySelector('[data-param-id="cutoffHz"].abd-kit-cell--fader')).not.toBeNull();
    expect(hostDeep.querySelector('[data-param-id="hpfBassBoost"]')).not.toBeNull();

    scope.destroy();
  });

  it('evaluates reactive `when` conditions for hide and disable modes', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge({ vcfModel: 0 });
    const api = mountKitBlock(host, scope, bridge, SAMPLE_BLOCK, {});

    const voicing = api.expandedEl.querySelector('[data-param-id="vcfVoicingMode"]');
    const moogMode = api.expandedEl.querySelector('[data-param-id="vcfMoogSubMode"]');
    const envVel = api.expandedEl.querySelector('[data-param-id="vcfEnvVel"]');

    expect(voicing.hidden).toBe(false);
    expect(moogMode.hidden).toBe(true);
    expect(envVel.classList.contains('is-disabled')).toBe(false);

    api.evaluateConditions({ vcfModel: 1 });
    expect(voicing.hidden).toBe(true);
    expect(moogMode.hidden).toBe(false);
    expect(envVel.classList.contains('is-disabled')).toBe(false);

    api.evaluateConditions({ vcfModel: 2 });
    expect(voicing.hidden).toBe(true);
    expect(moogMode.hidden).toBe(true);
    expect(envVel.classList.contains('is-disabled')).toBe(true);
    scope.destroy();
  });

  it('supports inline basic/expanded toggle and drawer expandMode delegation', () => {
    const scope = new UnitBindingScope();
    const bridge = createBridge();

    const inlineApi = mountKitBlock(host, scope, bridge, SAMPLE_BLOCK, {});
    expect(inlineApi.expandedEl.hidden).toBe(true);
    inlineApi.card.actionsEl.querySelector('[data-block-expand="vcf"]').click();
    expect(inlineApi.expandedEl.hidden).toBe(false);
    expect(inlineApi.isExpanded()).toBe(true);

    const onOpenDrawer = vi.fn();
    const drawerCtx = resolveUnitContext('test_drawer', { expandMode: 'drawer' });
    const drawerApi = mountKitBlock(host, scope, bridge, SAMPLE_BLOCK, { context: drawerCtx, onOpenDrawer });
    drawerApi.card.actionsEl.querySelector('[data-block-expand="vcf"]').click();
    expect(onOpenDrawer).toHaveBeenCalledWith(SAMPLE_BLOCK, drawerApi);
    expect(drawerApi.expandedEl.hidden).toBe(true);
    scope.destroy();
  });
});
