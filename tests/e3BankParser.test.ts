import { describe, it, expect } from 'vitest';
import {
  e3CutoffHz,
  e3EnvelopeSec,
  listE3Presets,
  parseE3Bank,
  parseE3PresetChain,
} from '../Code/SamplerFormats/E3BankParser.ts';
import { listEmuDiskPrograms, parseEmuDiskProgram } from '../Code/SamplerFormats/EmuDiskFormat.ts';

const setU8 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
};
const setU32 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
  b[o + 1] = (v >>> 8) & 0xff;
  b[o + 2] = (v >>> 16) & 0xff;
  b[o + 3] = (v >>> 24) & 0xff;
};
const setI16 = (b: Uint8Array, o: number, v: number): void => {
  const n = v < 0 ? v + 0x10000 : v;
  b[o] = n & 0xff;
  b[o + 1] = (n >>> 8) & 0xff;
};

/** Banco E3B sintético: un preset, una note zone, dos capas, una muestra mono. */
function makeE3Bank(): Uint8Array {
  const bank = new Uint8Array(0x1000);
  const presetOff = 0x074a;
  const sampleOff = 0x0900;
  const bias = 0x1a6fe;
  const firstRaw = bias + (presetOff - 0x074a);
  const nextRaw = firstRaw + 0x100;

  for (const [i, c] of [...'EMULATOR THREE '].entries()) bank[i] = c.charCodeAt(0);
  setU32(bank, 0x6c + 0 * 4, firstRaw);
  for (let i = 1; i < 100; ++i) setU32(bank, 0x6c + i * 4, nextRaw);
  setU32(bank, 0x6c + 100 * 4, nextRaw);
  setU32(bank, 0x204 + 0 * 4, 0x400000 + (sampleOff - (0x074a + 1 + nextRaw - bias)));

  for (const [i, c] of [...'Arco Sintetico'].entries()) bank[presetOff + i] = c.charCodeAt(0);
  setU8(bank, presetOff + 44, 3); // pitch bend range
  setU8(bank, presetOff + 45, 10);
  setU8(bank, presetOff + 46, 90);
  setU8(bank, presetOff + 47, 91);
  setU8(bank, presetOff + 48, 0); // 0 = sin restricción, se convierte a 127
  setU8(bank, presetOff + 49, 0); // sin link
  setU8(bank, presetOff + 53, 1); // una note zone
  for (let k = 0; k < 88; ++k) setU8(bank, presetOff + 54 + k, 0xff);
  for (let k = 0; k < 4; ++k) setU8(bank, presetOff + 54 + 60 + k, 0);

  const noteZone = presetOff + 142;
  setU8(bank, noteZone + 2, 0); // primary zone 0
  setU8(bank, noteZone + 3, 1); // secondary zone 1
  const zones = noteZone + 4;
  for (let z = 0; z < 2; ++z) {
    const o = zones + z * 48;
    setU8(bank, o, 60); // clave original -> MIDI 81
    setU8(bank, o + 1, 1); // sample slot 1
    setU8(bank, o + 4, 20); // ataque
    setU8(bank, o + 6, 30); // decay
    setU8(bank, o + 7, 100); // sustain
    setU8(bank, o + 8, 40); // release
    setU8(bank, o + 12, 64); // cutoff index
    setU8(bank, o + 13, 12); // Q
    setU8(bank, o + 40, 96); // nivel
    setU8(bank, o + 41, 0xfc); // -4 -> -6,25 cents
    setU8(bank, o + 44, 0x40); // pan central
    setU8(bank, o + 47, 0); // loop habilitado
  }

  for (const [i, c] of [...'Test Sample  '].entries()) bank[sampleOff + i] = c.charCodeAt(0);
  setU32(bank, sampleOff + 20, 92);
  setU32(bank, sampleOff + 24, 0);
  setU32(bank, sampleOff + 28, 98); // 4 frames
  setU32(bank, sampleOff + 32, 0);
  setU32(bank, sampleOff + 36, 96); // frame 2
  setU32(bank, sampleOff + 40, 0);
  setU32(bank, sampleOff + 44, 98); // frame 3
  setU32(bank, sampleOff + 48, 0);
  setU32(bank, sampleOff + 52, 44100);
  setU8(bank, sampleOff + 58, 0x21); // loop forward + canal izquierdo
  for (let i = 0; i < 4; ++i) setI16(bank, sampleOff + 92 + i * 2, (i + 1) * 1000);
  return bank;
}

/** Dos presets enlazados que comparten una muestra; el segundo empieza en 0x0b00. */
function makeE3LinkedBank(): Uint8Array {
  const source = makeE3Bank();
  const bank = new Uint8Array(0x1400);
  bank.set(source.subarray(0, 0x1000), 0);
  const presetOff = 0x074a;
  const second = 0x0b00;
  const sampleOff = 0x1000;
  const bias = 0x1a6fe;
  const raw1 = bias + (second - presetOff);
  setU32(bank, 0x6c + 1 * 4, raw1);
  for (let i = 2; i < 100; ++i) setU32(bank, 0x6c + i * 4, raw1 + 0x100);
  setU32(bank, 0x6c + 100 * 4, raw1 + 0x200);
  const sampleArea = presetOff + 1 + (raw1 + 0x200 - bias);
  setU32(bank, 0x204, 0x400000 + (sampleOff - sampleArea));
  bank.set(source.subarray(0x0900, 0x0a00), sampleOff);
  bank.set(source.subarray(presetOff, presetOff + 0x200), second);
  for (const [i, c] of [...'Segundo Preset'].entries()) bank[second + i] = c.charCodeAt(0);
  setU8(bank, presetOff + 49, 2); // preset 1 enlaza preset 2
  setU8(bank, second + 49, 0);
  return bank;
}

describe('E3BankParser — semántica real de preset/zona EIII', () => {
  it('enumera presets reales y su número de note zones', () => {
    const list = listE3Presets(makeE3Bank(), 'TestBank');
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      id: 'TestBank/E3P_0',
      name: 'Arco Sintetico',
      regionCount: 1,
    });
    expect(listEmuDiskPrograms(makeE3Bank())[0]?.name).toBe('Arco Sintetico');
  });

  it('conserva mapa de teclas, capas y rangos de velocity del preset', () => {
    const parsed = parseE3Bank(makeE3Bank(), 'TestBank', 0);
    expect(parsed.presetName).toBe('Arco Sintetico');
    expect(parsed.sourceFormat).toBe('emu_disk');
    expect(parsed.regions).toHaveLength(2);
    expect(parsed.regions[0]).toMatchObject({
      id: 'e3_p0_primary_k81',
      sampleName: 'Test_Sample_1.wav',
      samplePath: 'Test_Sample_1.wav',
      rootKey: 81,
      lowKey: 81,
      highKey: 84,
      lowVel: 10,
      highVel: 90,
      loopMode: 'loop_continuous',
      loopStart: 2,
      loopEnd: 3,
      sampleEndFrame: 4,
    });
    expect(parsed.regions[1]).toMatchObject({
      id: 'e3_p0_secondary_k81',
      lowVel: 91,
      highVel: 127,
    });
    expect(parsed.isMultiLayer).toBe(true);
    expect(parsed.pitchBendUpSt).toBe(3);
    expect(parsed.pitchBendDownSt).toBe(3);
    expect(parsed.audioBuffers.has('Test_Sample_1.wav')).toBe(true);
  });

  it('propaga el nombre real de la muestra y lo desambigua por slot', () => {
    const bank = makeE3Bank();
    const name = 'Arco/Strings 01';
    for (let i = 0; i < name.length; ++i) bank[0x0900 + i] = name.charCodeAt(i);
    bank[0x0900 + name.length] = 0;
    const parsed = parseE3Bank(bank, 'TestBank', 0);
    expect(parsed.regions[0]?.sampleName).toBe('Arco_Strings_01_1.wav');
    expect(parsed.regions[0]?.samplePath).toBe('Arco_Strings_01_1.wav');
    expect(parsed.audioBuffers.has('Arco_Strings_01_1.wav')).toBe(true);
  });

  it('declara conversiones derivadas, sin fabricar coeficientes medidos', () => {
    const parsed = parseE3Bank(makeE3Bank(), 'TestBank', 0);
    const region = parsed.regions[0];
    expect(region.filterCutoffHz).toBeCloseTo(e3CutoffHz(64), 5);
    expect(region.attackTimeSec).toBeCloseTo(e3EnvelopeSec(20), 5);
    expect(region.detuneCents).toBeCloseTo(-6.25, 5);
    // Ninguna de las magnitudes convertidas se deja a cero por falta de medición.
    expect(region.filterCutoffHz).toBeGreaterThan(0);
    expect(region.attackTimeSec).toBeGreaterThan(0);
    expect(region.releaseTimeSec).toBeGreaterThan(0);
  });

  it('respeta zonas sin muestra como teclas silenciosas', () => {
    const bank = makeE3Bank();
    for (let z = 0; z < 2; ++z) bank[0x074a + 142 + 4 + z * 48 + 1] = 99; // slots inexistentes
    const parsed = parseEmuDiskProgram(bank);
    expect(parsed.regions).toHaveLength(0);
    expect(parsed.audioBuffers.size).toBe(0);
  });

  it('expone la cadena de preset linking sin ciclos ni saltos a slots vacíos', () => {
    const bank = makeE3Bank();
    expect(parseE3PresetChain(bank, 'TestBank', 0)).toEqual([
      { slot: 0, name: 'Arco Sintetico', link: 0, unison: false },
    ]);
    setU8(bank, 0x074a + 49, 1); // link a sí mismo
    expect(parseE3PresetChain(bank, 'TestBank', 0)).toEqual([
      { slot: 0, name: 'Arco Sintetico', link: 1, unison: true },
    ]);
    setU8(bank, 0x074a + 49, 2); // link a un slot vacío
    expect(parseE3PresetChain(bank, 'TestBank', 0)).toHaveLength(1);
    expect(parseE3Bank(bank, 'TestBank', 0).regions).toHaveLength(2);
  });

  it('fusiona enlaces sin alterar el primer preset ni inventar valores sin medir', () => {
    const bank = makeE3LinkedBank();
    expect(parseE3PresetChain(bank, 'TestBank', 0)).toMatchObject([
      { slot: 0, link: 2, unison: false },
      { slot: 1, link: 0, unison: false },
    ]);
    const plain = parseE3Bank(bank, 'TestBank', 0);
    expect(plain.regions).toHaveLength(4);
    expect(plain.linkOverriddenRegions).toBe(0);
    expect(plain.linkInitialController).toEqual({ pitchBendUpSt: 3, pitchBendDownSt: 3 });
    expect(plain.linkInitialController.volumeDb).toBeUndefined();
    expect(plain.linkInitialController.pan50).toBeUndefined();

    const override = {
      keyLow: 60, keyHigh: 72, velLow: 40, velHigh: 100,
      volumeDb: 6, pan50: 10, tuneCents: 25,
    };
    const merged = parseE3Bank(bank, 'TestBank', 0, [override]);
    expect(merged.linkOverriddenRegions).toBe(2);
    expect(merged.regions[0]).toMatchObject({ lowKey: 81, highKey: 84, lowVel: 10, highVel: 90 });
    expect(merged.regions[2]).toMatchObject({ lowKey: 60, highKey: 72, lowVel: 40, highVel: 100 });
    expect(merged.regions[2].volumeDb).toBeCloseTo(plain.regions[2].volumeDb + 6, 5);
    expect(merged.regions[2].pan).toBeCloseTo(plain.regions[2].pan + 10, 5);
    expect(merged.regions[2].detuneCents).toBeCloseTo(plain.regions[2].detuneCents + 25, 5);
    expect(merged.linkChain[1]?.overrides).toEqual(override);
  });

  it('detecta el ciclo de presets enlazados como unísono recursivo', () => {
    const bank = makeE3LinkedBank();
    setU8(bank, 0x0b00 + 49, 1); // preset 2 vuelve a enlazar preset 1
    expect(parseE3PresetChain(bank, 'TestBank', 0).map((e) => [e.slot, e.unison]))
      .toEqual([[0, false], [1, true]]);
    const parsed = parseE3Bank(bank, 'TestBank', 0);
    expect(parsed.linkChain[1]?.unison).toBe(true);
    expect(parsed.regions).toHaveLength(4);
  });
});
