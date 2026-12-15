import { crc16Ibm } from '../../Code/SamplerFormats/EmuEmulator1Hfe.ts';

export const TRACK_BYTES = 3584;
export const BANK_BYTES = 16 * TRACK_BYTES;

export const setU16 = (b: Uint8Array, o: number, v: number): void => {
  b[o] = v & 0xff;
  b[o + 1] = (v >> 8) & 0xff;
};

export function writePitchTable(bank: Uint8Array, ptr: number): void {
  const rel = ptr - 0x2000;
  for (let k = 0; k < 25; k++) {
    const timer = 0x100 + k * 7;
    const vcf = k % 6;
    setU16(bank, rel + k * 2, timer | (vcf << 13) | 0x1c00);
  }
}

export function makeBasicBank(flags0: number, loopLen = 0x10): Uint8Array {
  const bank = new Uint8Array(BANK_BYTES);
  bank[0] = flags0;
  bank[1] = 0xa0;
  setU16(bank, 4, 0x2010);
  setU16(bank, 6, 0x0002);
  setU16(bank, 8, 0x2020);
  setU16(bank, 10, loopLen);
  setU16(bank, 12, 0x2030);
  setU16(bank, 14, 0x0000);
  for (let i = 0x10; i < 0x40; i++) bank[i] = 0x48;
  return bank;
}

function writeRange(
  bank: Uint8Array,
  off: number,
  start: number,
  loopEndAddr: number,
  tailLen: number,
): void {
  setU16(bank, off, start);
  setU16(bank, off + 2, 0x0004);
  setU16(bank, off + 4, start + 0x10);
  setU16(bank, off + 6, 0x0010);
  setU16(bank, off + 8, loopEndAddr);
  setU16(bank, off + 10, tailLen);
}

function writeDescriptor(
  bank: Uint8Array,
  descOff: number,
  ptr: number,
  flags1: number,
  start: number,
  loopEndAddr: number,
  tailLen: number,
): void {
  bank[descOff] = flags1;
  setU16(bank, descOff + 1, ptr);
  writeRange(bank, descOff + 3, start, loopEndAddr, tailLen);
}

function writeHeaderMirror(
  bank: Uint8Array,
  flags1: number,
  start: number,
  loopEndAddr: number,
  tailLen: number,
): void {
  bank[1] = flags1;
  writeRange(bank, 4, start, loopEndAddr, tailLen);
}

export function makeLowerBank(): Uint8Array {
  const bank = new Uint8Array(BANK_BYTES);
  bank[0] = 0x14; // multisample + natural release
  bank[0x10] = 2;
  bank[0x20] = 12;
  // Descriptor 0 is zero: it must be ignored without reindexing descriptor 1.
  setU16(bank, 0x12, 0x2050);
  writeDescriptor(bank, 0x21, 0x2050, 0xa0, 0x2100, 0x2300, 0x0100);
  writeHeaderMirror(bank, 0xa0, 0x2100, 0x2300, 0x0100);
  writePitchTable(bank, 0x2050);
  for (let i = 0x100; i < 0x400; i++) bank[i] = (i & 1) ? 0x55 : 0xd5;
  return bank;
}

export function makeUpperBank(): Uint8Array {
  const bank = new Uint8Array(BANK_BYTES);
  bank[0] = 0x10; // multisample without natural release
  bank[0x10] = 1;
  bank[0x20] = 25;
  writeDescriptor(bank, 0x11, 0x20c0, 0x40, 0x2100, 0xff00, 0x00ff);
  writeHeaderMirror(bank, 0x40, 0x2100, 0xff00, 0x00ff);
  writePitchTable(bank, 0x20c0);
  for (let i = 0x100; i < 0x400; i++) bank[i] = 0x34;
  return bank;
}

export function makeRawDisk(): Uint8Array {
  const disk = new Uint8Array(35 * TRACK_BYTES);
  disk.set(makeLowerBank(), 2 * TRACK_BYTES);
  disk.set(makeUpperBank(), 18 * TRACK_BYTES);
  for (let i = 0; i < TRACK_BYTES; i++) disk[34 * TRACK_BYTES + i] = i & 0xff;
  return disk;
}

function encodeFmTrack(payload: Uint8Array, trackNo: number): Uint8Array {
  const bits: number[] = [];
  const pushByte = (v: number): void => {
    for (let k = 0; k < 8; k++) bits.push((v >> k) & 1);
  };
  for (let i = 0; i < 8; i++) pushByte(0);
  pushByte(0xfa);
  pushByte(0x96);
  const addrCrc = crc16Ibm(new Uint8Array([trackNo]));
  pushByte(trackNo);
  pushByte(addrCrc & 0xff);
  pushByte(addrCrc >> 8);
  for (let i = 0; i < 8; i++) pushByte(0xff);
  for (let i = 0; i < 4; i++) pushByte(0);
  pushByte(0xfa);
  pushByte(0x96);
  for (let i = 0; i < payload.length; i++) pushByte(payload[i]);
  const dataCrc = crc16Ibm(payload);
  pushByte(dataCrc & 0xff);
  pushByte(dataCrc >> 8);
  for (let i = 0; i < 8; i++) pushByte(0);
  const cells: number[] = [];
  for (const b of bits) cells.push(0, 1, 0, b ? 1 : 0);
  const out = new Uint8Array(15625);
  for (let i = 0; i < cells.length && i < out.length * 8; i++) {
    if (cells[i]) out[i >> 3] |= 1 << (i & 7);
  }
  return out;
}

export function makeHfeWithTracks(tracks: Uint8Array[]): Uint8Array {
  const stride = Math.ceil(31250 / 512) * 512;
  const img = new Uint8Array(1024 + tracks.length * stride);
  for (const [i, c] of [...'HXCPICFE'].entries()) img[i] = c.charCodeAt(0);
  img[8] = 0;
  img[9] = tracks.length;
  img[10] = 1;
  img[11] = 3;
  setU16(img, 12, 312);
  img[16] = 0x0b;
  setU16(img, 18, 1);
  for (let t = 0; t < tracks.length; t++) {
    const off = 1024 + t * stride;
    setU16(img, 512 + t * 4, off / 512);
    setU16(img, 512 + t * 4 + 2, 31250);
    const side0 = encodeFmTrack(tracks[t], t);
    for (let pos = 0, s = 0; s < side0.length; pos += 512, s += 256) {
      img.set(side0.subarray(s, Math.min(s + 256, side0.length)), off + pos);
    }
  }
  return img;
}
