// @vitest-environment jsdom
import { beforeEach, describe, expect, it } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  TR_DIGITAL_KIT_COVERS,
  TrDrumsEnginePanel,
  resolveTrDigitalKitModel,
} from '../Components/SynthEngines/TrDrums/TrDrumsEnginePanel.js';

describe('TrDrumsEnginePanel (T1.1 — UnitEngineShell)', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
  });

  it('mounts TR-808 with ms2000 skin, kit cards, numeric readouts & bridge sync', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'tr808_synth', displayName: 'TR-808', supportsDrumMode: true },
      { 'bd.level': 1.0, 'bd.tune': 0, cutoffHz: 16000 },
      ['808 Classic Kit'],
    );
    const panel = new TrDrumsEnginePanel(host, bridge, { locale: 'en' });

    expect(panel.el.querySelector('.abd-kit-pill')?.textContent).toContain('ANALOG 808');
    expect(panel.el.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('808 Classic Kit');
    expect(panel.el.querySelectorAll('.abd-kit-card').length).toBe(6);
    expect(panel.el.querySelector('[data-block]')).toBeTruthy();
    expect(panel.el.querySelector('.abd-skin--ms2000')).toBeTruthy();

    const bdVal = panel.el.querySelector('[data-param-id="bd.level"] .abd-kit-val');
    expect(bdVal?.textContent).toBe('1.00');
    panel.setParamVisual('bd.level', 1.5);
    expect(bdVal?.textContent).toBe('1.50');

    panel.destroy();
    expect(host.children.length).toBe(0);
  });

  it('mounts TR-909 with HYBRID 909 badge and attack control', () => {
    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'tr909_synth', displayName: 'TR-909', supportsDrumMode: true },
      { 'bd.attack': 0.75 },
      ['909 Warehouse'],
    );
    const panel = new TrDrumsEnginePanel(host, bridge);

    expect(panel.el.querySelector('.abd-kit-pill')?.textContent).toContain('HYBRID 909');
    expect(panel.el.querySelector('[data-param-id="bd.attack"]')).toBeTruthy();
    panel.destroy();
  });

  it('switches TR-Digital submodels (707/727/505/626) on preset/state changes', () => {
    expect(resolveTrDigitalKitModel('TR-727 Latin', 0)).toBe(1);
    expect(resolveTrDigitalKitModel('TR-505 Tight', 0)).toBe(2);
    expect(resolveTrDigitalKitModel('TR-626 Tuned', 0)).toBe(3);
    expect(TR_DIGITAL_KIT_COVERS).toHaveLength(4);

    const host = document.createElement('div');
    const bridge = createMemoryEngineBridge(
      { typeId: 'tr_digital_synth', displayName: 'TR-Digital', supportsDrumMode: true },
      { machineModel: 0 },
      ['TR-707 Factory', 'TR-727 Latin', 'TR-626 Tuned'],
    );
    const panel = new TrDrumsEnginePanel(host, bridge);
    expect(panel.el.querySelector('.abd-kit-pill')?.textContent).toContain('DIGITAL 707');

    bridge.setExternalState({ machineModel: 1 }, 'TR-727 Latin');
    expect(panel.el.querySelector('.abd-kit-pill')?.textContent).toContain('LATIN 727');

    bridge.setExternalState({ machineModel: 3 }, 'TR-626 Tuned');
    expect(panel.el.querySelector('.abd-kit-pill')?.textContent).toContain('TUNED 626');
    panel.destroy();
  });
});
