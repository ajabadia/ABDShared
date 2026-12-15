import { describe, it, expect } from 'vitest';
import {
  bankEndExclusive,
  decodeEmulator1Hfe,
} from '../Code/SamplerFormats/EmuEmulator1Hfe.ts';
import { parseEmulator1Bank } from '../Code/SamplerFormats/EmuEmulator1BankParse.ts';
import {
  listEmulator1DiskPrograms,
  parseEmulator1DiskProgram,
} from '../Code/SamplerFormats/EmuEmulator1Format.ts';
import {
  BANK_BYTES,
  TRACK_BYTES,
  makeBasicBank,
  makeHfeWithTracks,
  makeLowerBank,
  makeRawDisk,
  makeUpperBank,
} from './helpers/emulator1Synthetic.ts';

describe('Emulator I parser — synthetic banks', () => {
  it('uses an exclusive end with the 0x10000 sentinel', () => {
    expect(bankEndExclusive(0x2300, 0x0100)).toBe(0x2401);
    expect(bankEndExclusive(0xff00, 0x00ff)).toBe(0x10000);
    expect(bankEndExclusive(0xffff, 0x0000)).toBe(0x10000);
  });

  it('parses multisample zones, ignores empty descriptors and reads 25-word tables', () => {
    const lower = parseEmulator1Bank(makeLowerBank(), 0);
    expect(lower.zones).toHaveLength(1);
    expect(lower.skippedEmpty).toBe(1);
    const z = lower.zones[0];
    expect(z).toMatchObject({
      zoneIndex: 1,
      half: 0,
      keyCount: 12,
      keyLow: 12,
      keyHigh: 23,
      soundType: 0,
      naturalRelease: true,
      multisample: true,
      vcfOffset: 5,
      start: 0x2100,
      endExclusive: 0x2401,
      hasLoop: true,
    });
    expect(z.pitchTable).toHaveLength(25);
    expect(z.pitchTable[0]).toMatchObject({ timer: 0x100, vcf: 0, a16: 1, gate: 1, resetBit: 1 });
    expect(z.pitchTable[1]).toMatchObject({ timer: 0x107, vcf: 1, a16: 1, gate: 1, resetBit: 1 });
    expect(z.pitchTable[24]).toMatchObject({ timer: 0x1a8, vcf: 0 });

    const upper = parseEmulator1Bank(makeUpperBank(), 1);
    expect(upper.zones).toHaveLength(1);
    expect(upper.naturalRelease).toBe(false);
    expect(upper.zones[0].naturalRelease).toBe(false);
    expect(upper.zones[0].hasLoop).toBe(true);
    expect(upper.zones[0].endExclusive).toBe(0x10000);
    expect(upper.zones[0].pitchTable[2]).toMatchObject({ timer: 0x10e, vcf: 2 });
  });

  it('keeps natural release independent from hasLoop and uses default table for basic banks', () => {
    const withRelease = parseEmulator1Bank(makeBasicBank(0x04), 0);
    expect(withRelease.zones).toHaveLength(1);
    expect(withRelease.naturalRelease).toBe(true);
    expect(withRelease.zones[0]).toMatchObject({
      start: 0x2010,
      endExclusive: 0x2031,
      hasLoop: true,
      naturalRelease: true,
    });
    expect(withRelease.zones[0].pitchTable).toHaveLength(25);

    const withoutRelease = parseEmulator1Bank(makeBasicBank(0x00), 0);
    expect(withoutRelease.naturalRelease).toBe(false);
    expect(withoutRelease.zones[0].hasLoop).toBe(true);

    const shortLoop = parseEmulator1Bank(makeBasicBank(0x04, 0x0001), 0);
    expect(shortLoop.naturalRelease).toBe(true);
    expect(shortLoop.zones[0].hasLoop).toBe(false);
  });

  it('maps flags0 bit 2 to naturalRelease and not to hasLoop', () => {
    const natRel = parseEmulator1Bank(makeLowerBank(), 0);
    const plainBank = makeLowerBank();
    plainBank[0] = 0x10;
    const plain = parseEmulator1Bank(plainBank, 0);
    expect(natRel.zones[0].hasLoop).toBe(true);
    expect(plain.zones[0].hasLoop).toBe(true);
    expect(natRel.zones[0].naturalRelease).toBe(true);
    expect(plain.zones[0].naturalRelease).toBe(false);
  });

  it('builds regions and split programs without using track 34 as a sound zone', () => {
    const disk = makeRawDisk();
    const decoded = decodeEmulator1Hfe(disk);
    expect(decoded.badCrc).toBe(0);
    expect(decoded.paramTrack[0]).toBe(0x00);
    expect(decoded.paramTrack[1]).toBe(0x01);
    expect(BANK_BYTES).toBe(16 * TRACK_BYTES);

    const programs = listEmulator1DiskPrograms(disk, '#1 Test - Upper.hfe');
    expect(programs.map((p) => p.id)).toEqual(['split', 'lower', 'upper']);

    const parsed = parseEmulator1DiskProgram(disk, 'split', 'Test_Lower - Test_Upper.hfe');
    expect(parsed.regions).toHaveLength(2);
    expect(parsed.audioBuffers.size).toBe(2);
    expect(parsed.emulator1?.zones).toHaveLength(2);
    expect(parsed.regions[0]).toMatchObject({
      loopMode: 'loop_sustain',
      loopStart: 0x10,
      loopEnd: 0x200,
    });
    expect((parsed.regions[0] as any).emulator1Zone).toMatchObject({
      flags0: 0x14,
      naturalRelease: true,
      hasLoop: true,
      introFrames: 5,
      tailFrames: 0x101,
    });
    expect((parsed.regions[1] as any).emulator1Zone).toMatchObject({
      flags0: 0x10,
      naturalRelease: false,
      endExclusive: 0x10000,
      endFrame: 0xdf00,
    });
  });

  it('decodes HFE FM tracks and recovers the same synthetic zone table', () => {
    const tracks = Array.from({ length: 35 }, () => new Uint8Array(TRACK_BYTES));
    const lower = makeLowerBank();
    for (let t = 0; t < 16; t++) tracks[2 + t].set(lower.subarray(t * TRACK_BYTES, (t + 1) * TRACK_BYTES));
    const upper = makeUpperBank();
    for (let t = 0; t < 16; t++) tracks[18 + t].set(upper.subarray(t * TRACK_BYTES, (t + 1) * TRACK_BYTES));
    const hfe = makeHfeWithTracks(tracks);
    const decoded = decodeEmulator1Hfe(hfe);
    expect(decoded.badCrc).toBe(0);
    expect(decoded.bankA[0]).toBe(0x14);
    expect(decoded.bankB[0]).toBe(0x10);
    const parsed = parseEmulator1DiskProgram(hfe, 'split', 'Test_Lower - Test_Upper.hfe');
    expect(parsed.regions).toHaveLength(2);
    expect((parsed.regions[0] as any).emulator1Zone.pitchTable).toHaveLength(25);
    expect((parsed.regions[1] as any).emulator1Zone.endExclusive).toBe(0x10000);
  });
});
