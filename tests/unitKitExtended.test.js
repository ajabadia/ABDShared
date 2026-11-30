// @vitest-environment jsdom
import { describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  StandaloneSynthShell,
  UnitBindingScope,
  UnitEngineShell,
  createKitCard,
  mountKitFader,
  mountKitSpecCell,
  resolveSpecLabel,
  resolveUnitContext,
} from '../Components/UnitKit/index.js';

function makeBridge(initial = {}) {
  const state = { ...initial };
  const setParam = vi.fn((k, v) => { state[k] = v; });
  return {
    state,
    setParam,
    getDescriptor: () => ({ typeId: 'test_ext_synth', name: 'Test Ext Synth' }),
    getPresetName: () => 'Init',
    getState: () => ({ ...state }),
    subscribe: () => () => {},
  };
}

describe('UnitKit Extended (T0.4)', () => {
  it('mounts vertical faders with sm/md/lg semantic lengths and syncs bridge values', () => {
    const host = document.createElement('div');
    const scope = new UnitBindingScope();
    const bridge = makeBridge({ 'env.decay': 25 });
    const ctx = resolveUnitContext('test_ext_synth');
    expect(ctx.resolveFaderSize('sm')).toBe(88);
    expect(ctx.resolveFaderSize('md')).toBe(120);
    expect(ctx.resolveFaderSize('lg')).toBe(156);

    const mounted = mountKitFader(host, scope, bridge, {
      key: 'env.decay', label: 'Decay', min: 0, max: 100, step: 1, size: 'lg', unit: '%',
    });
    expect(mounted.cell.classList.contains('abd-kit-cell--fader')).toBe(true);
    expect(mounted.control.options.orientation).toBe('vertical');
    expect(mounted.control.options.length).toBe(156);
    expect(mounted.cell.querySelector('.abd-kit-label')?.textContent).toBe('Decay');

    scope.sync({ 'env.decay': 72 }, bridge);
    expect(mounted.valEl.textContent).toBe('72 %');
    mounted.control.setValue(0.4);
    expect(mounted.control.getValue()).toBeCloseTo(0.4, 2);
  });

  it('delegates numberbox via mountKitSpecCell and syncs bidirectionally', () => {
    const host = document.createElement('div');
    const scope = new UnitBindingScope();
    const bridge = makeBridge({ 'arp.bpm': 120 });

    const mounted = mountKitSpecCell(host, scope, bridge, {
      key: 'arp.bpm', kind: 'numberbox', label: 'Tempo', min: 30, max: 300, step: 1, default: 120, unit: 'bpm',
    });
    const spin = mounted.cell.querySelector('[role="spinbutton"]');
    expect(spin).toBeTruthy();

    mounted.control.incButton.click();
    expect(bridge.setParam).toHaveBeenCalledWith('arp.bpm', 121);

    scope.sync({ 'arp.bpm': 142 }, bridge);
    expect(mounted.control.getValue()).toBe(142);
  });

  it('delegates hw-switch and led-button silently during scope sync', () => {
    const host = document.createElement('div');
    const scope = new UnitBindingScope();
    const bridge = makeBridge({ 'osc.sub': 0, 'chorus.on': 0 });

    const sw = mountKitSpecCell(host, scope, bridge, { key: 'osc.sub', kind: 'hw-switch', label: 'Sub', size: 44 });
    const led = mountKitSpecCell(host, scope, bridge, { key: 'chorus.on', kind: 'led-button', label: 'Chorus', color: 'patch-blue' });

    const swRole = sw.cell.querySelector('[role="switch"]');
    swRole.click();
    expect(bridge.setParam).toHaveBeenCalledWith('osc.sub', 1);

    led.control.button.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true }));
    expect(bridge.setParam).toHaveBeenCalledWith('chorus.on', 1);

    bridge.setParam.mockClear();
    scope.sync({ 'osc.sub': 0, 'chorus.on': 0 }, bridge);
    expect(swRole.getAttribute('aria-checked')).toBe('false');
    expect(led.control.getValue()).toBe(false);
    expect(bridge.setParam).not.toHaveBeenCalled();
  });

  it('supports card actions and collapsible toggle on createKitCard', () => {
    const host = document.createElement('div');
    const onRandom = vi.fn();
    const card = createKitCard(host, {
      id: 'mod',
      title: 'Modulation',
      collapsible: true,
      actions: [{ id: 'random', label: 'Random', onClick: onRandom }],
    });

    card.actionsEl.querySelector('[data-action="random"]').click();
    expect(onRandom).toHaveBeenCalledTimes(1);

    const collapseBtn = card.actionsEl.querySelector('.abd-kit-card-collapse');
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('true');
    expect(card.bodyEl.hidden).toBe(false);

    collapseBtn.click();
    expect(collapseBtn.getAttribute('aria-expanded')).toBe('false');
    expect(card.bodyEl.hidden).toBe(true);
    expect(card.isCollapsed()).toBe(true);
  });

  it('omits EngineHeaderBar when showHeaderBar is false and resolves labelKey via i18n', () => {
    const host = document.createElement('div');
    const bridge = makeBridge({ 'vco.tune': 0 });
    const shell = new UnitEngineShell(host, bridge, {
      engineTypeId: 'standalone_unit',
      showHeaderBar: false,
      sections: [{ id: 'vco', title: 'VCO', params: [{ key: 'vco.tune', label: 'Tune' }] }],
    });

    expect(shell.headerBar).toBeNull();
    expect(shell.el.querySelector('[data-shell="header"]')).toBeNull();
    expect(shell.getPane(1).querySelector('[data-param-id="vco.tune"]')).toBeTruthy();

    expect(resolveSpecLabel({ labelKey: 'common.save', label: 'Fallback' }, 'en')).toBe('Save');
    expect(resolveSpecLabel({ labelKey: 'synth.cutoff', label: 'Cutoff' }, 'en', (k) => (k === 'synth.cutoff' ? 'Filter Cutoff' : k))).toBe('Filter Cutoff');
    expect(resolveSpecLabel({ labelKey: 'missing.key', label: 'Env', labelEs: 'Envolvente' }, 'es')).toBe('Envolvente');
    shell.destroy();
  });
});

describe('StandaloneSynthShell (T0.5)', () => {
  it('mounts navbar, stage slots, fitStage, drawer, dark/light theme and viewMode', () => {
    const host = document.createElement('div');
    const themeTarget = document.createElement('div');
    const viewport = { innerWidth: 1000, innerHeight: 600, addEventListener: vi.fn(), removeEventListener: vi.fn() };
    const onViewModeChange = vi.fn();

    const shell = new StandaloneSynthShell(host, {
      unitId: 'junio601',
      themeFamily: 'juno',
      themeTarget,
      hardwareSkin: 'junio',
      navBar: { brand: { title: 'JUNiO-601' }, enableGlobalShortcuts: false },
      fitStage: { width: 800, height: 480, viewport },
      drawer: { id: 'junio-mod', title: 'Modulation' },
      onViewModeChange,
    });

    expect(shell.stageEl.id).toBe('synthStage');
    expect(shell.navBar).toBeTruthy();
    expect(shell.topStripEl.dataset.standaloneSlot).toBe('topStrip');
    expect(shell.bodyEl.dataset.standaloneSlot).toBe('body');
    expect(shell.keyboardEl?.dataset.standaloneSlot).toBe('keyboard');
    expect(themeTarget.getAttribute('data-theme')).toBe('juno-dark');

    expect(shell.toggleTheme()).toBe('juno-light');
    expect(themeTarget.getAttribute('data-theme')).toBe('juno-light');

    const unified = shell.setViewMode('unified');
    expect(unified).toEqual({ viewMode: 'unified', skin: 'ms2000', themeId: 'juno-light' });
    expect(shell.rootEl.dataset.viewMode).toBe('unified');

    const hardware = shell.setViewMode('hardware');
    expect(hardware).toEqual({ viewMode: 'hardware', skin: 'junio', themeId: 'juno-light' });
    expect(onViewModeChange).toHaveBeenCalledTimes(2);

    shell.openDrawer();
    expect(shell.drawer.isOpen()).toBe(true);
    shell.closeDrawer();
    expect(shell.drawer.isOpen()).toBe(false);

    shell.destroy();
    expect(viewport.removeEventListener).toHaveBeenCalledTimes(1);
    expect(host.children.length).toBe(0);
  });

  it('runs cleanups once on non-persisted pagehide and stays idempotent', () => {
    const host = document.createElement('div');
    const cleanup = vi.fn();
    const shell = new StandaloneSynthShell(host, { navBar: false });
    shell.registerCleanup(cleanup);

    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: true }));
    expect(cleanup).not.toHaveBeenCalled();

    window.dispatchEvent(new PageTransitionEvent('pagehide', { persisted: false }));
    expect(cleanup).toHaveBeenCalledTimes(1);

    shell.destroy();
    expect(cleanup).toHaveBeenCalledTimes(1);
  });
});
