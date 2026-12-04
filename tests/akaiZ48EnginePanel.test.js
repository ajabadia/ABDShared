/**
 * ABDShared — tests/akaiZ48EnginePanel.test.js
 * Verifies the dedicated Z4/Z8 panel: registration, 132 CDD controls, indexed
 * engine keys, DSP-domain round trips and unified common-control bindings.
 * Strictly < 200 lines.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  AKAI_Z48_PARAM_LOOKUP,
  AKAI_Z48_PARAM_SPECS,
  AKAI_Z48_PAGES,
  AKAI_Z48_TOP_TABS,
  AkaiZ48EnginePanel,
  akaiZ48EngineKey,
  akaiZ48EngineToWire,
  akaiZ48WireToEngine,
  getEnginePanelFactory,
  resolveUnifiedEngineControls,
} from '../Components/SynthEngines/index.js';

function makeBridge(state = {}) {
  return createMemoryEngineBridge(
    { typeId: 'akai_z48_synth', displayName: 'Akai Z4/Z8', supportsDrumMode: false, supportsBankArchives: true, maxRecommendedInstances: 64 },
    state,
    ['Z48 Init', 'Z48 Keys']
  );
}

describe('Akai Z4/Z8 dedicated engine panel', () => {
  beforeEach(() => { document.body.innerHTML = ''; });

  it('registers a dedicated factory instead of the generic fallback', () => {
    expect(getEnginePanelFactory('akai_z48_synth')).toBeTypeOf('function');
    const hostEl = document.createElement('div');
    document.body.appendChild(hostEl);
    const panel = getEnginePanelFactory('akai_z48_synth')(hostEl, makeBridge(), { locale: 'es' });
    expect(panel).toBeInstanceOf(AkaiZ48EnginePanel);
    panel.destroy();
  });

  it('exposes all 132 CDD parameters with indexed engine keys', () => {
    expect(AKAI_Z48_PARAM_SPECS).toHaveLength(132);
    expect(AKAI_Z48_PARAM_SPECS.every((p) => p.measured === false)).toBe(true);
    expect(AKAI_Z48_PARAM_SPECS.every((p) => p.tolerance === 'sin medir')).toBe(true);
    expect(akaiZ48EngineKey('zoneLowKey', 'Zone')).toBe('kg0.z0.lowKey');
    expect(akaiZ48EngineKey('modSlot3Amount', 'ModMatrix')).toBe('mod3.amount');
    expect(akaiZ48EngineKey('loop8End', 'Loop')).toBe('kg0.z0.loop8End');
    expect(akaiZ48EngineKey('sampleRate', 'Sample')).toBe('kg0.z0.sampleRate');
    expect(AKAI_Z48_PARAM_LOOKUP.get('kgTune')?.key).toBe('kg0.tuneCents');
    expect(AKAI_Z48_PARAM_LOOKUP.get('zoneFineTune')?.key).toBe('kg0.z0.sampleFineTune');
  });

  it('renders 132 controls and reflects indexed bridge state', () => {
    const hostEl = document.createElement('div');
    document.body.appendChild(hostEl);
    const bridge = makeBridge({
      programNumber: 3, masterLevel: 80, 'kg0.lowKey': 36, 'kg0.z0.lowKey': 36,
      'kg0.tuneCents': 0, 'kg0.levelDb': 0, 'kg0.pan': 0, 'kg0.crossfade': 1,
      'kg0.z0.sampleFineTune': 50, 'kg0.z0.levelDb': -96, 'kg0.z0.pan': -1,
      'mod1.amount': 0.5,
    });
    const panel = new AkaiZ48EnginePanel(hostEl, bridge, { locale: 'es' });
    expect(hostEl.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('Z48 Init');
    expect(hostEl.querySelectorAll('.abd-kit-cell')).toHaveLength(132);
    expect(hostEl.querySelector('.abd-skin--ms2000')).toBeTruthy();
    const cell = (id) => hostEl.querySelector(`[data-cdd-id="${id}"]`);
    expect(cell('zoneLowKey')?.dataset.paramId).toBe('kg0.z0.lowKey');
    expect(cell('modSlot1Amount')?.dataset.paramId).toBe('mod1.amount');
    expect(cell('zoneLowKey')?.querySelector('.abd-kit-val')?.textContent).toContain('36');
    expect(cell('kgLevel')?.querySelector('.abd-kit-val')?.textContent).toContain('99');
    expect(cell('zonePan')?.querySelector('.abd-kit-val')?.textContent).toContain('0');
    expect(cell('modSlot1Amount')?.querySelector('.abd-kit-val')?.textContent).toContain('50');
    expect(cell('modSlot1Amount')?.querySelector('input[type="range"]')?.value).toBe('50');
    panel.setParamVisual('mod1.amount', -0.5);
    expect(cell('modSlot1Amount')?.querySelector('.abd-kit-val')?.textContent).toContain('-50');
    panel.destroy();
    expect(hostEl.children).toHaveLength(0);
  });

  it('splits the 132 controls into coherent tabs and subpages', () => {
    const hostEl = document.createElement('div');
    document.body.appendChild(hostEl);
    const panel = new AkaiZ48EnginePanel(hostEl, makeBridge(), { locale: 'es' });
    expect(AKAI_Z48_TOP_TABS.map((t) => t.id)).toEqual(['presets', 'program', 'voice', 'keygroup', 'sample', 'mod']);
    expect(hostEl.querySelectorAll('[role="tab"][data-tab-id]')).toHaveLength(6);
    expect(hostEl.querySelectorAll('[data-page]')).toHaveLength(10);
    expect(hostEl.querySelectorAll('.abd-kit-cell')).toHaveLength(132);
    const activeView = () => hostEl.querySelector('[data-pane-id]:not([hidden])');
    expect(activeView()?.dataset.paneId).toBe('program');
    expect(activeView()?.querySelectorAll('[data-page]:not([hidden])')).toHaveLength(1);
    panel.switchTab('voice');
    panel.switchPage('voice', 'lfos');
    expect(activeView()?.dataset.paneId).toBe('voice');
    const page = activeView()?.querySelector('[data-page]:not([hidden])');
    expect(page?.dataset.page).toBe('lfos');
    expect(page?.querySelectorAll('.abd-kit-cell')).toHaveLength(8);
    expect(page?.querySelectorAll('.abd-knob')).toHaveLength(8);
    panel.switchTab('mod');
    expect(activeView()?.querySelectorAll('[data-modrow]')).toHaveLength(8);
    const modPage = activeView()?.querySelector('[data-page]:not([hidden])');
    expect(modPage?.querySelectorAll('input[type="range"].akaz48-range')).toHaveLength(24);
    expect(modPage?.querySelectorAll('.abd-knob')).toHaveLength(0);
    expect(hostEl.querySelectorAll('.abd-kit-cell')).toHaveLength(132);
    expect(Object.values(AKAI_Z48_PAGES).flat().length).toBe(10);
    panel.destroy();
  });

  it('round-trips CDD wire values through the motor DSP domains', () => {
    const roundTrip = (id, wire) => {
      const p = AKAI_Z48_PARAM_LOOKUP.get(id);
      return akaiZ48EngineToWire(p, akaiZ48WireToEngine(p, wire));
    };
    expect(roundTrip('kgTune', 0)).toBe(0);
    expect(roundTrip('kgTune', 99)).toBe(99);
    expect(roundTrip('kgLevel', 80)).toBe(80);
    expect(roundTrip('kgPan', 50)).toBe(50);
    expect(roundTrip('kgCrossfade', 25)).toBe(25);
    expect(roundTrip('zoneFineTune', 50)).toBe(50);
    expect(roundTrip('zoneLevel', 95)).toBe(95);
    expect(roundTrip('zonePan', 20)).toBe(20);
    expect(roundTrip('crossfadeIn', 40)).toBe(40);
    expect(roundTrip('modSlot1Amount', -30)).toBe(-30);
    expect(roundTrip('sampleRate', 96000)).toBe(96000);
  });

  it('maps common-denominator controls to real Z48 keys', () => {
    const controls = resolveUnifiedEngineControls('akai_z48_synth');
    const byId = Object.fromEntries(controls.map((c) => [c.id, c]));
    expect(byId.cutoffHz.key).toBe('filter1Cutoff');
    expect(byId.fine.key).toBe('kg0.z0.sampleFineTune');
    expect(byId.filterEnvOct.key).toBe('kg0.z0.filterEnvDepth');
    expect(byId.level.key).toBe('masterLevel');
    expect(controls.filter((c) => c.disabled).map((c) => c.id)).toEqual(['pulseWidth', 'portaTime', 'drive']);
  });
});
