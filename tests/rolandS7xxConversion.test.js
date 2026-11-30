import { describe, expect, it } from 'vitest';
import { isRolandDiskImage, listRolandDiskPrograms, parseRolandDiskProgram } from '../Code/SamplerFormats/RolandDiskFormat.ts';

function buildSyntheticRolandS7xxDisk() {
  const totalSize = 0x2b5800 + 0x2400 * 2;
  const buf = new Uint8Array(totalSize);
  const writeAscii = (off, str) => {
    for (let i = 0; i < str.length; i++) buf[off + i] = str.charCodeAt(i);
  };
  const writeU16LE = (off, v) => {
    buf[off] = v & 0xff;
    buf[off + 1] = (v >> 8) & 0xff;
  };

  // ID Area
  writeAscii(4, 'S770 TEST ');
  writeAscii(0x100, 'SYNTH_TEST_DISK');

  // FAT: cluster 2 -> end of chain (0xfff8)
  writeU16LE(0x080800 + 2 * 2, 0xfff8);

  // Patch directory (0x0A8800): Patch 0
  writeAscii(0x0a8800, 'SYNTH PAD 1     ');
  buf[0x0a8800 + 16] = 0x42;

  // Sample directory (0x0E0800): Sample 0
  writeAscii(0x0e0800, 'PAD WAVE 1      ');
  buf[0x0e0800 + 16] = 0x44;
  writeU16LE(0x0e0800 + 26, 2); // fatEntry = 2
  writeU16LE(0x0e0800 + 28, 1); // numClusters = 1

  // Patch params (0x155800)
  writeAscii(0x155800, 'SYNTH PAD 1     ');
  buf.fill(0xff, 0x155800 + 32, 0x155800 + 32 + 88);
  for (let k = 0; k < 88; k++) buf[0x155800 + 32 + k] = 0; // All keys -> Partial 0

  // Partial 0 params (0x1D5800)
  writeAscii(0x1d5800, 'PARTIAL PAD 1   ');
  writeU16LE(0x1d5800 + 16, 0); // Sample 0
  buf[0x1d5800 + 16 + 6] = 1;
  buf[0x1d5800 + 16 + 8] = 127;
  // Verified TVF/TVA offsets
  buf[0x1d5800 + 75] = 1;   // FilterMode = LPF
  buf[0x1d5800 + 76] = 84;  // Cutoff ~ 1995 Hz
  buf[0x1d5800 + 77] = 40;  // Resonance
  buf[0x1d5800 + 100] = 127; // TVA L1
  buf[0x1d5800 + 101] = 110; // TVA L2
  buf[0x1d5800 + 102] = 90;  // TVA L3
  buf[0x1d5800 + 103] = 103; // TVA T1 (~16ms)
  buf[0x1d5800 + 104] = 79;  // TVA T2 (~64ms)
  buf[0x1d5800 + 105] = 55;  // TVA T3
  buf[0x1d5800 + 106] = 67;  // TVA T4

  // Sample 0 params (0x255800)
  writeAscii(0x255800, 'PAD WAVE 1      ');
  buf[0x255800 + 38] = 1; // 44100 Hz
  buf[0x255800 + 39] = 60; // C4

  return buf;
}

describe('RolandDiskFormat S-7xx physical extraction', () => {
  it('identifies synthetic S-770 disk and extracts TVF/TVA physical parameters', () => {
    const disk = buildSyntheticRolandS7xxDisk();
    expect(isRolandDiskImage(disk)).toBe(true);

    const programs = listRolandDiskPrograms(disk);
    expect(programs.length).toBe(1);
    expect(programs[0].name).toBe('SYNTH PAD 1');

    const preset = parseRolandDiskProgram(disk, 'Roland/0');
    expect(preset.regions.length).toBeGreaterThan(0);
    expect(preset.filter?.enabled).toBe(true);
    expect(preset.filter?.type).toBe('lpf');
    expect(preset.filter?.cutoffHz).toBeGreaterThan(1900);
    expect(preset.filter?.cutoffHz).toBeLessThan(2100);
    expect(preset.envelope?.attack).toBeCloseTo(0.016, 3);
    expect(preset.envelope?.decay).toBeCloseTo(0.064, 3);
    expect(preset.envelope?.sustain).toBeCloseTo(90 / 127, 2);
  });
});
