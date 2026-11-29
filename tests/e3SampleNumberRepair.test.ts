import { describe, it, expect } from 'vitest';
import { parseE3Bank } from '../Code/SamplerFormats/E3BankParser.ts';
import { createE3SampleNumberRepair } from '../Code/SamplerFormats/E3SampleNumberRepair.ts';

const setU8 = (b: Uint8Array, o: number, v: number): void => { b[o] = v & 0xff; };
const setU16 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
  b[o + 1] = (v >>> 8) & 0xff;
};
const setU32 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
  b[o + 1] = (v >>> 8) & 0xff;
  b[o + 2] = (v >>> 16) & 0xff;
  b[o + 3] = (v >>> 24) & 0xff;
};
const putName = (b: Uint8Array, o: number, name: string): void => {
  for (let i = 0; i < name.length; ++i) b[o + i] = name.charCodeAt(i);
  b[o + name.length] = 0;
};

/** Banco EIIX sintético: 261 muestras, un preset y el slot 261 con nombre propio. */
function makeE3xBank(storedNumber: number): Uint8Array {
  const presetArea = 0x2b72;
  const sampleArea = 0x4000;
  const bank = new Uint8Array(0x15000);
  putName(bank, 0, 'EMULATOR 3X   ');
  setU32(bank, 0x17ca + 0 * 4, 0);
  setU32(bank, 0x17ca + 1 * 4, 0x100);
  for (let i = 2; i < 256; ++i) setU32(bank, 0x17ca + i * 4, 0x100);
  setU32(bank, 0x17ca + 256 * 4, sampleArea - presetArea - 1);
  for (let slot = 1; slot <= 261; ++slot) {
    setU32(bank, 0x1bd2 + (slot - 1) * 4, 0x400000 + (slot - 1) * 0x100);
  }
  const sampleAt = (slot: number): number => sampleArea + (slot - 1) * 0x100;
  putName(bank, sampleAt(5), 'Piano Db3');
  putName(bank, sampleAt(261), 'French Horns Eb2');
  for (const slot of [5, 261]) {
    const o = sampleAt(slot);
    setU32(bank, o + 20, 92);
    setU32(bank, o + 28, 98);
    setU32(bank, o + 52, 44100);
    setU8(bank, o + 58, 0x21);
  }
  putName(bank, presetArea, 'French Horns');
  setU8(bank, presetArea + 53, 1);
  for (let k = 0; k < 88; ++k) setU8(bank, presetArea + 54 + k, 0xff);
  setU8(bank, presetArea + 54 + 60, 0);
  const noteZone = presetArea + 142;
  setU8(bank, noteZone + 2, 0); // primary = zona 0
  setU8(bank, noteZone + 3, 0xff); // sin secondary
  const zone = noteZone + 4;
  setU8(bank, zone, 30); // MIDI 51 = Eb, coincide con 'Eb2'
  setU16(bank, zone + 1, storedNumber);
  setU8(bank, zone + 40, 96);
  return bank;
}

describe('E3SampleNumberRepair — bits altos truncados en CD-ROM EIIX/ESI', () => {
  it('no toca EIII clásico: el byte alto es otro parámetro', () => {
    const repair = createE3SampleNumberRepair({
      bytes: new Uint8Array(0x1000), variant: 'e3b', sampleTable: 0x204,
      sampleArea: 0x900, sampleCount: 99,
    });
    expect(repair(0x0c05, 30, 'French Horns')).toBe(5);
  });

  it('recupera +256 cuando el nombre y la nota original coinciden', () => {
    const parsed = parseE3Bank(makeE3xBank(5), 'EIIX Test', 0);
    expect(parsed.regions).toHaveLength(1);
    expect(parsed.regions[0]).toMatchObject({
      sampleName: 'French_Horns_Eb2_261.wav',
      samplePath: 'French_Horns_Eb2_261.wav',
      groupId: '261',
      rootKey: 51,
    });
    expect(parsed.audioBuffers.has('French_Horns_Eb2_261.wav')).toBe(true);
  });

  it('conserva un número ya correcto con evidencia de nombre', () => {
    const parsed = parseE3Bank(makeE3xBank(261), 'EIIX Test', 0);
    expect(parsed.regions[0]?.groupId).toBe('261');
  });

  it('no inventa páginas cuando no hay evidencia', () => {
    const repair = createE3SampleNumberRepair({
      bytes: makeE3xBank(5), variant: 'e3x', sampleTable: 0x1bd2,
      sampleArea: 0x4000, sampleCount: 999,
    });
    expect(repair(7, 30, 'Preset Sin Evidencia')).toBe(7);
  });
});
