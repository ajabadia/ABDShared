// @vitest-environment jsdom
/**
 * ABDShared — tests/abyssMindSysexBank.test.js
 * Verifies DeepMind 12 .syx codec round-trip (single & multi-patch banks)
 * and UnitKit preset browser bank store integration (`T4.6`).
 * Strictly < 120 lines. Zero emojis.
 */

import { beforeEach, describe, expect, it, vi } from 'vitest';
import './setup.js';
import {
  clearImportedAbyssMindBanks,
} from '../Components/SynthEngines/AbyssMind/abyssMindSysexBankStore.js';
import {
  createAbyssMindBrowserBridge,
  decodeDeepMindFxFromState,
  decodeDeepMindFxRaw242,
  encodeDeepMindSingleSyx,
  parseDeepMindSyxBuffer,
} from '../Components/SynthEngines/index.js';
import { openUniversalBankManager } from '../Components/BankManager/index.js';

describe('AbyssMind DeepMind 12 SysEx Codec & Bank Store (T4.6)', () => {
  beforeEach(() => {
    clearImportedAbyssMindBanks();
  });

  it('round-trips a single 291-byte DeepMind SysEx patch including Mod Matrix buses', () => {
    const syx = encodeDeepMindSingleSyx(
      'Cosmic Juno',
      {
        cutoffHz: 1280,
        resonance: 0.62,
        oscSync: 1,
        osc1Range: 0,
        hpfBassBoost: 1,
        lfo2Rate: 5.5,
        portaOscBal: -40,
      },
      [{ source: 7, destination: 19, depth: -64 }],
    );

    expect(syx.length).toBe(291);
    expect(syx[0]).toBe(0xf0);
    expect(syx[290]).toBe(0xf7);

    const decoded = parseDeepMindSyxBuffer(syx);
    expect(decoded).toHaveLength(1);
    expect(decoded[0].name).toBe('Cosmic Juno');
    expect(decoded[0].params.cutoffHz).toBeGreaterThan(1150);
    expect(decoded[0].params.cutoffHz).toBeLessThan(1400);
    expect(decoded[0].params.resonance).toBeCloseTo(0.62, 1);
    expect(decoded[0].params.oscSync).toBe(1);
    expect(decoded[0].params.osc1Range).toBe(0);
    expect(decoded[0].params.hpfBassBoost).toBe(1);
    expect(decoded[0].params.lfo2Rate).toBeCloseTo(5.5, 0);
    expect(decoded[0].params.portaOscBal).toBe(-40);
    expect(decoded[0].modSlots[0]).toEqual({ source: 7, destination: 19, depth: -64 });
  });

  it('parses concatenated multi-patch .syx banks and registers/selects via browser bridge', async () => {
    const p1 = encodeDeepMindSingleSyx('Bank Lead', { cutoffHz: 3200, oscSync: 1 });
    const p2 = encodeDeepMindSingleSyx('Warm Strings', { cutoffHz: 900, chorusSend: 0.6 });
    const multi = new Uint8Array(p1.length + p2.length);
    multi.set(p1, 0);
    multi.set(p2, p1.length);

    const parsed = parseDeepMindSyxBuffer(multi);
    expect(parsed.map((p) => p.name)).toEqual(['Bank Lead', 'Warm Strings']);

    const rawBridge = {
      getDescriptor: () => ({ typeId: 'abyssmind_synth', displayName: 'AbyssMind' }),
      listFactoryPresets: () => ['AbyssMind Init'],
      getPresetName: () => 'AbyssMind Init',
      setParam: vi.fn(),
      setPresetName: vi.fn(),
      setModMatrixSlot: vi.fn(),
    };
    const wrapped = createAbyssMindBrowserBridge(rawBridge);
    expect(wrapped.getDescriptor().supportsBankArchives).toBe(true);
    expect(wrapped.getDescriptor().libraryMode).toBe('sysex');

    const src = await wrapped.importBankArchive('MyExternalBank.syx', multi.buffer);
    expect(src?.label).toBe('MyExternalBank');
    expect(src?.count).toBe(2);

    const sources = await wrapped.listBrowserSources();
    expect(sources.map((s) => s.label)).toContain('MyExternalBank');

    const items = await wrapped.listBrowserItems(src.id);
    expect(items).toHaveLength(2);

    await wrapped.selectBrowserItem(items[1]);
    expect(wrapped.getPresetName()).toBe('Warm Strings');
    expect(rawBridge.setParam).toHaveBeenCalledWith('cutoffHz', expect.any(Number));
    expect(rawBridge.setModMatrixSlot).toHaveBeenCalledWith(0, expect.any(Object));
  });

  it('routes raw syxHex to C++ SSOT via setEngineStateJson and launches universal ABDBankManager modal', async () => {
    const p1 = encodeDeepMindSingleSyx('SSOT Synth', { cutoffHz: 2100, oscSync: 1, portaOscBal: -40 });
    const rawBridge = {
      getDescriptor: () => ({ typeId: 'abyssmind_synth', displayName: 'AbyssMind' }),
      listFactoryPresets: () => ['AbyssMind Init'],
      getPresetName: () => 'SSOT Synth',
      setEngineStateJson: vi.fn(),
    };
    const wrapped = createAbyssMindBrowserBridge(rawBridge);
    const src = await wrapped.importBankArchive('SSOTBank.syx', p1.buffer);
    expect(rawBridge.setEngineStateJson).toHaveBeenCalledWith(expect.stringContaining('"dm12SyxHex":"'));
    expect(src?.items?.[0]?.syxHex).toHaveLength(484);

    const bmHost = wrapped.createBankManagerHostBridge();
    expect(bmHost.hostModel).toBe('behringer-deepmind12');
    const prog = bmHost.getRawProgramData();
    expect(prog.size).toBe(242);
    expect(prog.name).toBe('SSOT Synth');
    expect(bmHost.setRawProgramData(prog.dataBase64, 'From BankManager')).toBe(true);
    expect(rawBridge.setEngineStateJson).toHaveBeenLastCalledWith(expect.stringContaining('"presetName":"From BankManager"'));

    // Sin iframeSrc el launcher abre el modal Zero-Iframe; el puente window.__synthBridge
    // solo se instala en la ruta embebida, que se pide explicitamente.
    const launcher = openUniversalBankManager({ hostModel: bmHost.hostModel, hostBridge: bmHost, locale: 'es', iframeSrc: 'abdbank/root.html' });
    expect(window.__synthBridge).toBe(bmHost);
    expect(launcher.iframe.src).toContain('model=behringer-deepmind12');
    launcher.close();
    expect(window.__synthBridge).toBeUndefined();
  });

  it('decodes DeepMind 12 FX slots (raw[165..222] & JSON) for MultiBusFxRack sync', () => {
    const raw = new Uint8Array(242);
    raw[165] = 0; raw[222] = 0; // SERIES routing, Insert mode
    raw[166] = 1; raw[167] = 180; raw[168] = 90; raw[218] = 120; // FX1 = Lexicon 480L Hall (fxId 1)
    raw[179] = 10; raw[180] = 64; raw[181] = 200; raw[219] = 90; // FX2 = CE-1 Chorus (fxId 10)
    raw[192] = 0; raw[205] = 13; raw[206] = 110; raw[221] = 75;  // FX4 = Stereo Delay (fxId 13)

    const decoded = decodeDeepMindFxRaw242(raw);
    expect(decoded.routing).toBe(0);
    expect(decoded.slots[0]).toMatchObject({ fxId: 1, algoId: 'hall', bypass: false });
    expect(decoded.slots[1]).toMatchObject({ fxId: 10, algoId: 'stereo_chorus', bypass: false });
    expect(decoded.slots[2].bypass).toBe(true);
    expect(decoded.slots[3]).toMatchObject({ fxId: 13, algoId: 'stereo_delay', bypass: false });

    const fromJson = decodeDeepMindFxFromState(JSON.stringify({
      typeId: 'abyssmind_synth',
      params: { fx1_type: 1, fx1_mix: 0.5, fx2_type: 13, fx2_mix: 0.4, fx_routing: 3, fx_mode: 0 },
    }));
    expect(fromJson.routing).toBe(3);
    expect(fromJson.slots[0].algoId).toBe('hall');
    expect(fromJson.slots[1].algoId).toBe('stereo_delay');
  });
});
