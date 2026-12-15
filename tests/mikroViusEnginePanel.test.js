/**
 * ABDShared — tests/mikroViusEnginePanel.test.js
 * Unit tests for mikrovius_synth metadata, Access Virus SysEx codec/store,
 * romplerStateFlatten integration, and MikroViusEnginePanel.
 * Strictly < 160 lines.
 */

import { describe, it, expect, beforeEach } from 'vitest';
import './setup.js';
import { createMemoryEngineBridge } from '../Contracts/enginePanelBridge.ts';
import {
  EnginePanelHost,
  MikroViusEnginePanel,
  MIKROVIUS_PARAM_SPECS,
  MIKROVIUS_BLOCK_ROWS,
  resolveUnifiedEngineControls,
  getEngineFactoryPresets,
  isRegisteredAlgorithmicEngine,
  parseMikroViusSyxBuffer,
  encodeMikroViusSingleSyx,
  createMikroViusBrowserBridge,
  createMikroViusBankManagerHostBridge,
  registerImportedMikroViusBank,
  clearImportedMikroViusBanks,
  getEngineMetadata,
  flattenRomplerStateJson,
} from '../Components/SynthEngines/index.js';

function makeMikroViusBridge() {
  return createMemoryEngineBridge(
    {
      typeId: 'mikrovius_synth',
      displayName: 'ABDMikroVius VA',
      supportsDrumMode: false,
      supportsBankArchives: true,
      maxRecommendedInstances: 64,
    },
    {
      osc1_shape: 64, osc2_shape: 64, cutoff1: 104, reso1: 28,
      amp_attack: 4, amp_release: 28, shimmer_amount: 0,
    },
    ['Init Saw', 'HyperSaw Lead', 'Trance Pluck', 'Reese Bass'],
  );
}

describe('MikroViusEnginePanel & Virus SysEx Integration', () => {
  beforeEach(() => {
    document.body.innerHTML = '';
    localStorage.clear();
    clearImportedMikroViusBanks();
  });

  it('registers mikrovius_synth metadata and parses/encodes 267B Virus SysEx banks', () => {
    const meta = getEngineMetadata('mikrovius_synth');
    expect(meta.shortBadge).toBe('MVIU');
    expect(meta.defaultImage).toBe('/assets/models/mikrovius.webp');
    expect(MIKROVIUS_PARAM_SPECS.length).toBeGreaterThan(40);

    const p1 = encodeMikroViusSingleSyx('HyperSaw', {
      cutoff1: 99, reso1: 42, arp_mode: 1, arp_pattern: 53,
      analog_boost: 80, punch: 95, vocoder_mode: 1, delay_depth: 60,
    }, 0x10, 0, 0);
    const p2 = encodeMikroViusSingleSyx('ShimPad', { cutoff1: 68, osc2_detune: 58 }, 0x10, 0, 1);
    expect(p1.length).toBe(267);
    expect(p1[0]).toBe(0xf0);
    expect(p1[266]).toBe(0xf7);

    const bank = new Uint8Array(p1.length + p2.length);
    bank.set(p1, 0);
    bank.set(p2, p1.length);

    const parsed = parseMikroViusSyxBuffer(bank);
    expect(parsed.length).toBe(2);
    expect(parsed[0].name).toBe('HyperSaw');
    expect(parsed[0].params.cutoff1).toBe(99);
    expect(parsed[0].params.reso1).toBe(42);
    expect(parsed[0].params.arp_mode).toBe(1);
    expect(parsed[0].params.arp_pattern).toBe(53);
    expect(parsed[0].params.analog_boost).toBe(80);
    expect(parsed[0].params.punch).toBe(95);
    expect(parsed[0].params.vocoder_mode).toBe(1);
    expect(parsed[0].params.delay_depth).toBe(60);
    expect(parsed[1].name).toBe('ShimPad');
    const f1Spec = MIKROVIUS_PARAM_SPECS.find((s) => s.key === 'filter1_mode');
    expect(f1Spec?.max).toBe(7);
    expect(MIKROVIUS_PARAM_SPECS.some((s) => s.key === 'arp_pattern')).toBe(true);
    // synth (top+bottom fusionadas en una fila compacta) + fx
    expect(MIKROVIUS_BLOCK_ROWS.length).toBe(2);

    const unified = resolveUnifiedEngineControls('mikrovius_synth');
    expect(unified.length).toBe(17);
    expect(unified.filter((c) => c.disabled).length).toBe(0);
    expect(unified.find((c) => c.id === 'cutoffHz')?.key).toBe('cutoff1');
    expect(unified.find((c) => c.id === 'resonance')?.key).toBe('reso1');
    expect(unified.find((c) => c.id === 'level')?.key).toBe('patch_volume');
    expect(unified.find((c) => c.id === 'attack')?.key).toBe('amp_attack');
    expect(getEngineFactoryPresets('mikrovius_synth').length).toBe(8);
    expect(isRegisteredAlgorithmicEngine('mikrovius_synth')).toBe(true);
  });

  it('hydrates SysEx banks into BankStore, supports BankManager host bridge, and flattens state JSON', async () => {
    const syx = encodeMikroViusSingleSyx('BankLead', { cutoff1: 84, unison: 4 });
    const entry = registerImportedMikroViusBank('TestVirus.syx', syx.buffer);
    expect(entry).toBeTruthy();
    expect(entry.count).toBe(1);

    let lastJson = '';
    const bridge = {
      ...makeMikroViusBridge(),
      setEngineStateJson: (json) => { lastJson = json; },
    };

    const browser = createMikroViusBrowserBridge(bridge);
    const items = await browser.listBrowserItems(entry.id);
    expect(items.length).toBe(1);
    await browser.selectBrowserItem(items[0]);
    expect(lastJson).toContain('virusSyxHex');

    const flat = flattenRomplerStateJson(lastJson, 'mikrovius_synth');
    expect(flat.cutoff1).toBe(84);
    expect(flat.unison).toBe(4);

    const bmHost = createMikroViusBankManagerHostBridge(bridge);
    expect(bmHost.hostModel).toBe('access-virus-mikrovius');
    const raw = bmHost.getRawProgramData();
    expect(raw.size).toBe(256);
    expect(bmHost.setRawProgramData(raw.dataBase64, 'RestoredVirus')).toBe(true);
    expect(lastJson).toContain('RestoredVirus');
  });

  it('mounts MikroViusEnginePanel via EnginePanelHost, renders 2-row synthesis, shared ModMatrix, RND/Compare and destroys cleanly', () => {
    const mount = document.createElement('div');
    document.body.appendChild(mount);
    const bridge = makeMikroViusBridge();
    const written = [];
    const origSet = bridge.setParam.bind(bridge);
    bridge.setParam = (k, v) => { written.push([k, v]); origSet(k, v); };
    const host = new EnginePanelHost(mount, { locale: 'en' });
    const panel = host.mount(bridge);

    expect(panel).toBeInstanceOf(MikroViusEnginePanel);
    expect(mount.querySelector('.mikrovius-panel')).toBeTruthy();
    expect(mount.querySelectorAll('.abd-engine-tab').length).toBe(4); // Presets/SysEx + Synthesis + ModMatrix + FX
    expect(mount.querySelector('[data-el="engine-lcd"]')?.textContent).toContain('Init Saw');
    expect(mount.querySelectorAll('[data-el^="voice-led-"]').length).toBe(16);

    const modRows = mount.querySelectorAll('.mikrovius-mod-matrix .mod-matrix__row');
    expect(modRows.length).toBe(9);
    const selects = modRows[0].querySelectorAll('select');
    selects[0].value = '6'; selects[0].dispatchEvent(new Event('change'));
    selects[1].value = '17'; selects[1].dispatchEvent(new Event('change'));
    expect(written.some(([k, v]) => k === 'byte_192' && v === 21)).toBe(true);
    expect(written.some(([k, v]) => k === 'byte_193' && v === 24)).toBe(true);

    mount.querySelector('[data-el="rnd-patch-btn"]')?.click();
    expect(written.some(([k]) => k === 'cutoff1')).toBe(true);
    mount.querySelector('[data-el="compare-btn"]')?.click();
    expect(mount.querySelector('[data-el="compare-btn"]')?.getAttribute('aria-pressed')).toBe('true');

    panel.setLocale('es');
    expect(mount.textContent).toContain('Síntesis');

    host.clear();
    expect(mount.innerHTML).toBe('');
  });
});
