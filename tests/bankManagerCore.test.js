// @vitest-environment node
import { describe, expect, it } from 'vitest';
import {
  analyzeSysexHeader,
  applyRenameTemplate,
  byteCount,
  computeBankStats,
  createUndoHistory,
  decodeContractParameters,
  encodeSysexToSmf,
  executeHardwareBankFetch,
  executeHardwareBankSend,
  extractHardwareTargetsForModel,
  extractSysexFromSmf,
  findBankDuplicates,
  findCrossBankDuplicates,
  hasContractParameterSchema,
  hexDump,
  parseNamesCsv,
  patchesToCsv,
  planBankFetch,
  planBankTransfer,
  spacedHex,
  summarizeBankFetch,
} from '../Code/BankManager/Core/index.js';
import behringerDm12Contract from '../Code/BankManager/Contracts/Models/behringer-dm12.ts';
import korgMs2000Contract from '../Code/BankManager/Contracts/Models/korg-ms2000.ts';
import { allModelContracts } from '../Code/BankManager/Contracts/Models/index.ts';
import { createContractSysexDetector } from '../Components/BankManager/contractBankHelper.js';

describe('@abdsynths/shared/bank-manager-core', () => {
  it('createUndoHistory records, undoes, redoes and clears steps cleanly', async () => {
    const history = createUndoHistory();
    let value = 'Init';
    await history.record({
      label: 'Rename',
      undo: async () => { value = 'Init'; },
      redo: async () => { value = 'Bass 1'; },
    });
    value = 'Bass 1';
    expect(history.canUndo()).toBe(true);
    expect(history.canRedo()).toBe(false);

    const u = await history.undo();
    expect(u).toEqual({ success: true, label: 'Rename' });
    expect(value).toBe('Init');
    expect(history.canRedo()).toBe(true);

    const r = await history.redo();
    expect(r).toEqual({ success: true, label: 'Rename' });
    expect(value).toBe('Bass 1');

    history.clear();
    expect(history.canUndo()).toBe(false);
    expect(history.canRedo()).toBe(false);
  });

  it('patchBulk formats templates and round-trips CSV names', () => {
    const contract = { displayName: 'Korg MS2000', getProgramAddress: (i) => `A.${String(i + 1).padStart(2, '0')}` };
    expect(applyRenameTemplate('LEAD {address}', { index: 0, contract })).toBe('LEAD A.01');
    const csv = patchesToCsv([
      { bankId: 'user/live', bankName: 'Live', index: 0, name: 'Stab Saw', contract },
      { bankId: 'user/live', bankName: 'Live', index: 1, name: 'Warm, Pad', contract },
    ]);
    const parsed = parseNamesCsv(csv);
    expect(parsed.errors).toEqual([]);
    expect(parsed.rows).toHaveLength(2);
    expect(parsed.rows[1].name).toBe('Warm, Pad');
  });

  it('hexDump, spacedHex and byteCount format SysEx payloads accurately', () => {
    const bytes = new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x41, 0xf7]);
    expect(byteCount(bytes)).toBe(6);
    expect(spacedHex(bytes)).toBe('F0 42 30 58 41 F7');
    const dump = hexDump(bytes);
    expect(dump.startsWith('00000000  F0 42 30 58 41 F7')).toBe(true);
    expect(dump).toContain('|.B0XA.');
  });

  it('computeBankStats & findBankDuplicates inspect bank presets accurately', async () => {
    const sameBytes = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x01, 0xf7]);
    const otherBytes = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x02, 0xf7]);
    const presets = [
      { index: 0, name: 'Sub Bass', category: 'Bass', isFavorite: true, rawData: sameBytes },
      { index: 1, name: 'Init', category: '', isFavorite: false, rawData: otherBytes },
      { index: 2, name: 'Sub Bass Copy', category: 'Bass', isFavorite: false, rawData: sameBytes },
    ];
    const stats = computeBankStats(presets, { bankCapacity: 128 });
    expect(stats.total).toBe(3);
    expect(stats.favorites).toBe(1);
    expect(stats.categories).toEqual({ Bass: 2 });
    expect(stats.genericNames).toEqual(['Init']);
    expect(stats.totalDataBytes).toBe(18);

    const dups = await findBankDuplicates(presets);
    expect(dups).toHaveLength(1);
    expect(dups[0].indices).toEqual([0, 2]);
  });

  it('analyzeSysexHeader identifies manufacturer, contract model and invalid > 0x7F bytes', () => {
    const dm12 = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x20, 0x00, 0x02, 0x7f, 0xf7]);
    const resDm = analyzeSysexHeader(dm12, [behringerDm12Contract, korgMs2000Contract]);
    expect(resDm).toMatchObject({
      isSysex: true,
      manufacturerHex: '00 20 32',
      manufacturerName: 'Behringer',
      matchedModelId: 'behringer-deepmind12',
      deviceId: 0x20,
      commandByte: 0x00,
      invalidOffsets: [],
    });

    const ms = new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x40, 0x85, 0xf7]);
    const resMs = analyzeSysexHeader(ms, [behringerDm12Contract, korgMs2000Contract]);
    expect(resMs).toMatchObject({
      isSysex: true,
      manufacturerHex: '42',
      manufacturerName: 'Korg',
      matchedModelId: 'korg-ms2000',
      invalidOffsets: [5],
    });
  });

  it('encodeSysexToSmf wraps single or multiple SysEx messages into valid SMF Type 0', () => {
    const m1 = new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x40, 0xf7]);
    const m2 = new Uint8Array([0xf0, 0x00, 0x20, 0x32, 0x20, 0xf7]);
    const smf = encodeSysexToSmf([m1, m2]);
    const txt = new TextDecoder('latin1').decode(smf.slice(0, 4));
    expect(txt).toBe('MThd');
    expect(new TextDecoder('latin1').decode(smf.slice(14, 18))).toBe('MTrk');
    expect(smf.slice(-4)).toEqual(new Uint8Array([0x00, 0xff, 0x2f, 0x00]));
  });

  it('findCrossBankDuplicates finds duplicates across distinct banks', async () => {
    const same = new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x05, 0xf7]);
    const uniq = new Uint8Array([0xf0, 0x42, 0x30, 0x58, 0x09, 0xf7]);
    const res = await findCrossBankDuplicates([
      { bank: { relPath: 'b1', name: 'Bank A' }, presets: [{ index: 0, name: 'Lead', rawData: same }, { index: 1, name: 'Uniq', rawData: uniq }] },
      { bank: { relPath: 'b2', name: 'Bank B' }, presets: [{ index: 4, name: 'Lead Clone', rawData: same }] },
    ]);
    expect(res).toHaveLength(1);
    expect(res[0].isCrossBank).toBe(true);
    expect(res[0].occurrences).toHaveLength(2);
  });

  it('planBankTransfer plans copy, move and merge into empty slots cleanly', () => {
    const src = [{ index: 0, name: 'Bass 1' }, { index: 1, name: 'Init' }, { index: 2, name: 'Pad 1' }];
    const tgt = [{ index: 0, name: 'Keep Me' }, { index: 1, name: 'Init 002' }, { index: 2, name: 'Init 003' }];

    const cp = planBankTransfer({ sourcePresets: src, targetPresets: tgt, selectedIndices: [0, 2], mode: 'copy', targetOffset: 1, capacity: 4 });
    expect(cp.targetUpdates.map((u) => [u.slotIdx, u.nextPreset.name])).toEqual([[1, 'Bass 1'], [2, 'Pad 1']]);
    expect(cp.sourceClears).toHaveLength(0);

    const mv = planBankTransfer({ sourcePresets: src, targetPresets: tgt, selectedIndices: [0], mode: 'move', targetOffset: 0, capacity: 4 });
    expect(mv.sourceClears.map((c) => c.slotIdx)).toEqual([0]);

    const mg = planBankTransfer({ sourcePresets: src, targetPresets: tgt, mode: 'merge', targetOffset: 0, capacity: 4 });
    expect(mg.skipped).toBe(1);
    expect(mg.targetUpdates.map((u) => [u.slotIdx, u.nextPreset.name])).toEqual([[1, 'Bass 1'], [2, 'Pad 1']]);
  });

  it('extractSysexFromSmf decodes .mid SysEx frames and detects Access Virus B/C dumps', () => {
    const virusMsg = new Uint8Array([0xf0, 0x00, 0x20, 0x33, 0x01, 0x00, 0x10, 0x00, 0x00, 0x40, 0xf7]);
    const smf = encodeSysexToSmf([virusMsg]);
    const frames = extractSysexFromSmf(smf);
    expect(frames).toHaveLength(1);
    expect(frames[0]).toEqual(virusMsg);

    const detector = createContractSysexDetector(allModelContracts);
    expect(detector(smf)).toEqual({ modelId: 'access-virus-b', confidence: 'high' });
  });

  it('decodeContractParameters translates DeepMind 12, Access Virus B, Pro-800 and DX7 VMEM bytes', () => {
    expect(hasContractParameterSchema('behringer-deepmind12')).toBe(true);
    expect(hasContractParameterSchema('access-virus-b')).toBe(true);
    expect(hasContractParameterSchema('behringer-pro800')).toBe(true);
    expect(hasContractParameterSchema('yamaha-dx7')).toBe(true);
    expect(hasContractParameterSchema('unknown-model')).toBe(false);

    const dmBytes = new Uint8Array(242);
    dmBytes[0] = 128;
    const dmRows = decodeContractParameters('behringer-deepmind12', dmBytes);
    const lfo1 = dmRows.find((r) => r.id === 'lfo1_rate');
    expect(lfo1).toBeTruthy();
    expect(lfo1.displayValue).toContain('Hz');
    expect(lfo1.wireHint).toBe('CC 16');

    const virusFrame = new Uint8Array(267);
    virusFrame.set([0xf0, 0x00, 0x20, 0x33, 0x01, 0x10, 0x10, 0x00, 0x00]);
    virusFrame[9 + 40] = 110;
    virusFrame[266] = 0xf7;
    const virusRows = decodeContractParameters('access-virus-b', virusFrame);
    const cutoff = virusRows.find((r) => r.id === 'cutoff1');
    expect(cutoff).toMatchObject({ value: 110, displayValue: '110', wireHint: 'CC 40' });

    const proBytes = new Uint8Array(175);
    proBytes[4] = 111;
    proBytes[64] = 3; // LFO Shape = Sin
    proBytes.set(Array.from('PRO LEAD', (c) => c.charCodeAt(0)), 150);
    const proRows = decodeContractParameters('behringer-pro800', proBytes);
    expect(proRows.find((r) => r.id === 'lfo-shape')?.displayValue).toBe('Sin');
    expect(proRows.find((r) => r.id === 'patch-name')?.value).toBe('PRO LEAD');

    const dxVmem = new Uint8Array(128);
    dxVmem[(6 - 1) * 17 + 14] = 99; // OP1 Output Level
    dxVmem[110] = 15; // Algorithm 16
    dxVmem.set(Array.from('E.PIANO 1 ', (c) => c.charCodeAt(0)), 118);
    const dxRows = decodeContractParameters('yamaha-dx7', dxVmem);
    expect(dxRows.find((r) => r.id === 'algorithm')?.displayValue).toBe('16 / 32');
    expect(dxRows.find((r) => r.id === 'op1_level')?.value).toBe(99);
    expect(dxRows.find((r) => r.id === 'voice_name')?.value).toBe('E.PIANO 1');
  });

  it('executeHardwareBankSend & executeHardwareBankFetch stream SysEx dumps with contract targeting', async () => {
    expect(planBankFetch({ contract: behringerDm12Contract })).toEqual({ mode: 'bulk', count: 1024 });
    expect(extractHardwareTargetsForModel(behringerDm12Contract, allModelContracts).map((c) => c.modelId)).toContain('behringer-deepmind12d');

    const sent = [];
    let inputCb = null;
    const raw1 = new Uint8Array(242); raw1[0] = 12;
    const raw2 = new Uint8Array(242); raw2[0] = 34;
    const mockService = {
      onMidiInput: (cb) => { inputCb = cb; return () => { inputCb = null; }; },
      sendRaw: (_portIdx, bytes) => {
        sent.push(bytes);
        // Reply automatically when a dump request arrives
        if (bytes[6] === 0x01 || bytes[5] === 0x01 || bytes[6] === 0x02) {
          queueMicrotask(() => {
            inputCb?.(1, behringerDm12Contract.buildPatchSysEx(raw1, 0, 1));
            inputCb?.(1, behringerDm12Contract.buildPatchSysEx(raw2, 1, 1));
          });
        }
        return true;
      },
    };

    const sendRes = await executeHardwareBankSend({
      service: mockService, outPortIdx: 1, contract: behringerDm12Contract, slotOffset: 128, delayMs: 0,
      presets: [{ index: 0, name: 'S1', rawData: raw1 }, { index: 1, name: 'S2', rawData: raw2 }],
    });
    expect(sendRes).toEqual({ sent: 2, total: 2, cancelled: false });
    expect(behringerDm12Contract.parsePatchSysEx(sent[0])?.slot).toBe(128);
    expect(behringerDm12Contract.parsePatchSysEx(sent[1])?.slot).toBe(129);

    const fetchRes = await executeHardwareBankFetch({
      service: mockService, outPortIdx: 1, inPortIdx: 1, contract: behringerDm12Contract,
      count: 2, timeoutMs: 200,
    });
    expect(fetchRes.patches).toHaveLength(2);
    expect(fetchRes.sysexBytes.length).toBeGreaterThan(500);
    expect(fetchRes.summary.level).toBe('success');
  });
});
