// @vitest-environment node
/**
 * ABD BankManager -- hardwareMidiTransfer.test.js
 * Envío SysEx, peticiones de dump/handshake, timeouts y validación F0..F7.
 * Strictly < 200 lines.
 */

import { describe, expect, it } from 'vitest';
import { splitSysexFrames, planBankFetch, summarizeBankFetch, executeHardwareBankSend, executeHardwareBankFetch } from '../Code/BankManager/Core/hardwareMidiTransfer.js';

function makeSysEx(...bytes) { return new Uint8Array([0xf0, ...bytes, 0xf7]); }

describe('hardwareMidiTransfer', () => {
  describe('splitSysexFrames', () => {
    it('extrae frames F0..F7 válidos', () => {
      const data = new Uint8Array([0x00, 0xf0, 0x41, 0x10, 0xf7, 0x01, 0xf0, 0x42, 0xf7]);
      const frames = splitSysexFrames(data);
      expect(frames.length).toBe(2);
      expect(Array.from(frames[0])).toEqual([0xf0, 0x41, 0x10, 0xf7]);
      expect(Array.from(frames[1])).toEqual([0xf0, 0x42, 0xf7]);
    });

    it('rechaza datos sin F0..F7 sin lanzar', () => {
      const frames = splitSysexFrames(new Uint8Array([0x00, 0x01, 0x02]));
      expect(frames.length).toBe(0);
    });

    it('ignora F0 sin cierre F7', () => {
      const frames = splitSysexFrames(new Uint8Array([0xf0, 0x41, 0x10]));
      expect(frames.length).toBe(0);
    });
  });

  describe('planBankFetch y summarizeBankFetch', () => {
    const contract = { bankCapacity: 128, buildDumpRequest: () => new Uint8Array([0xf0, 0x11, 0xf7]), parseDumpResponse: () => [] };

    it('planBankFetch devuelve modo bulk cuando hay buildDumpRequest', () => {
      const plan = planBankFetch({ contract });
      expect(plan.mode).toBe('bulk');
      expect(plan.count).toBe(128);
    });

    it('planBankFetch devuelve perSlot sin buildDumpRequest', () => {
      const plan = planBankFetch({ contract: { bankCapacity: 64 } });
      expect(plan.mode).toBe('perSlot');
      expect(plan.count).toBe(64);
    });

    it('summarizeBankFetch reporta éxito cuando recibido = esperado', () => {
      const s = summarizeBankFetch({ patches: [{ slot: 0 }], expected: 1 });
      expect(s.level).toBe('success');
      expect(s.message).toBe('Fetch OK: 1/1');
    });

    it('summarizeBankFetch reporta warning cuando recibido < esperado', () => {
      const s = summarizeBankFetch({ patches: [{ slot: 0 }], expected: 128 });
      expect(s.level).toBe('warning');
    });

    it('summarizeBankFetch reporta error cuando no hay patches', () => {
      const s = summarizeBankFetch({ patches: [], expected: 128 });
      expect(s.level).toBe('error');
    });
  });

  describe('executeHardwareBankSend', () => {
    it('envía SysEx por slots y reporta progreso', async () => {
      const sent = [];
      const service = { sendRaw: (portIdx, msg) => { sent.push(msg); return true; }, onMidiInput: null };
      const contract = {
        midi: { defaultChannel: 1 },
        interMessageDelayMs: 0,
        buildPatchSysEx: (rawData, slot) => makeSysEx(0x41, slot, ...rawData),
      };
      const presets = [{ index: 0, name: 'P0', rawData: new Uint8Array([1, 2, 3]) }, { index: 1, name: 'P1', rawData: new Uint8Array([4, 5, 6]) }];

      const res = await executeHardwareBankSend({ service, outPortIdx: 1, contract, presets });
      expect(res.sent).toBe(2);
      expect(res.cancelled).toBe(false);
      expect(sent.length).toBe(2);
      expect(Array.from(sent[0])).toEqual([0xf0, 0x41, 0, 1, 2, 3, 0xf7]);
    });

    it('lanza error si no hay presets con rawData', async () => {
      const service = { sendRaw: () => true, onMidiInput: null };
      const contract = { midi: { defaultChannel: 1 }, buildPatchSysEx: () => new Uint8Array([0xf0, 0xf7]) };
      await expect(executeHardwareBankSend({ service, outPortIdx: 1, contract, presets: [{ index: 0, name: 'Empty', rawData: new Uint8Array(0) }] })).rejects.toThrow();
    });

    it('respete signal de abort', async () => {
      const service = { sendRaw: () => true, onMidiInput: null };
      const contract = { midi: { defaultChannel: 1 }, interMessageDelayMs: 50, buildPatchSysEx: () => makeSysEx(0x41) };
      const controller = new AbortController();
      controller.abort();
      const signal = controller.signal;
      const res = await executeHardwareBankSend({ service, outPortIdx: 1, contract, presets: [{ index: 0, name: 'P', rawData: new Uint8Array([1]) }], signal });
      expect(res.cancelled).toBe(true);
    });
  });

  describe('executeHardwareBankFetch', () => {
    it('fetch perSlot con puerto MIDI simulado', async () => {
      const service = {
        sendRaw: () => true,
        onMidiInput: (cb) => {
          setTimeout(() => cb(1, makeSysEx(0x41, 0, 100)), 10);
        },
      };
      const contract = {
        midi: { defaultChannel: 1 },
        dumpTimeoutMs: 100,
        buildDumpRequest: () => makeSysEx(0x11),
        parsePatchSysEx: (f) => Array.from(f).includes(0x64) ? [] : [{ slot: f[2] ?? 0, value: f[3] ?? 0 }],
      };

      const res = await executeHardwareBankFetch({ service, outPortIdx: 1, inPortIdx: 1, contract, count: 1, delayMs: 0 });
      expect(res.summary.level).toBe('success');
      expect(res.patches.length).toBeGreaterThan(0);
    });

    it('fetch con timeout devuelve error cuando no hay respuesta', async () => {
      const service = { sendRaw: () => true, onMidiInput: null };
      const contract = { midi: { defaultChannel: 1 }, dumpTimeoutMs: 10, buildDumpRequest: () => makeSysEx(0x11), parseDumpResponse: () => [] };

      const res = await executeHardwareBankFetch({ service, outPortIdx: 1, inPortIdx: 1, contract, count: 1, timeoutMs: 10 });
      expect(res.summary.level).toBe('error');
    });

    it('lanza error si falta buildDumpRequest', async () => {
      const service = { sendRaw: () => true, onMidiInput: null };
      await expect(executeHardwareBankFetch({ service, outPortIdx: 1, inPortIdx: 1, contract: {} })).rejects.toThrow();
    });
  });
});
