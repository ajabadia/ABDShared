// ─────────────────────────────────────────────────────────
// @abdsynths/shared — HxC/Gotek HFE rev 0 reader for S900/S950 floppies
//
// HFE stores MFM cell bytes for both sides interleaved in 256-byte chunks.
// Each cell bit is read LSB-first; data bits sit at odd positions between the
// clock cells. Sectors are recovered by finding three A1 sync words (0x4489
// with the missing clock), reading the ID and data address marks, checking
// their CRC-CCITT, then laying them out as
//   LBA = (cylinder * sides + head) * sectorsPerTrack + (sector - 1).
//
// Scope: HFE rev 0 with ISO/IBM MFM encoding, the only kind Gotek/HxC emits
// for S900/S950 media. S950 floppies are 80 cylinders x 2 sides of 5 or 10
// sectors of 1024 bytes (800 KB DD / 1.6 MB HD); the sector count is inferred
// from the highest decoded sector number instead of trusting the header.
// Other revisions/encodings keep the magic but use a different cell layout, so
// they are rejected rather than decoded into noise.
// ─────────────────────────────────────────────────────────

const HFE_MAGIC = 'HXCPICFE';
const HFE_REVISION_MFM = 0; // header byte 8
const HFE_ENCODING_ISOIBM_MFM = 0; // header byte 11
const SECTOR_SIZE = 1024;
const MAX_TRACKS = 84;
const MAX_OUTPUT_BYTES = 2 * 1024 * 1024;

interface HfeSector {
  cyl: number;
  head: number;
  sec: number;
  sizeCode: number;
  data: Uint8Array;
  idCrcOk: boolean;
  dataCrcOk: boolean;
}

export interface HfeImage {
  data: Uint8Array;
  tracks: number;
  sides: number;
  sectorsPerTrack: number;
  badCrc: number;
  missing: number;
}

function readU16(bytes: Uint8Array, offset: number): number {
  return bytes[offset] | (bytes[offset + 1] << 8);
}

export function looksAkaiHfe(bytes: Uint8Array): boolean {
  if (bytes.length < 512) return false;
  for (let i = 0; i < HFE_MAGIC.length; i++) {
    if (bytes[i] !== HFE_MAGIC.charCodeAt(i)) return false;
  }
  return true;
}

function sideCells(img: Uint8Array, track: number, side: number): Uint8Array {
  const lut = readU16(img, 18) * 512;
  if (lut <= 0 || lut + track * 4 + 3 >= img.length) return new Uint8Array(0);
  const trackOffset = readU16(img, lut + track * 4) * 512;
  const trackLength = readU16(img, lut + track * 4 + 2);
  const half = trackLength >> 1;
  if (half <= 0 || trackOffset + trackLength > img.length) return new Uint8Array(0);

  const out = new Uint8Array(half);
  let write = 0;
  let pos = trackOffset;
  while (write < half) {
    const chunk = Math.min(256, half - write);
    const src = pos + (side === 0 ? 0 : 256);
    if (src + chunk > img.length) break;
    out.set(img.subarray(src, src + chunk), write);
    write += chunk;
    pos += 512;
  }
  return out;
}

function unpack(cells: Uint8Array): Uint8Array {
  const bits = new Uint8Array(cells.length * 8);
  for (let i = 0; i < cells.length; i++) {
    for (let bit = 0; bit < 8; bit++) bits[i * 8 + bit] = (cells[i] >> bit) & 1;
  }
  return bits;
}

function readByte(bits: Uint8Array, start: number): number {
  let value = 0;
  for (let i = 0; i < 8; i++) value = (value << 1) | bits[(start + 2 * i + 1) % bits.length];
  return value;
}

function crc16(bytes: ArrayLike<number>, seed = 0xffff): number {
  let crc = seed;
  for (let i = 0; i < bytes.length; i++) {
    crc ^= (bytes[i] & 0xff) << 8;
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 0x8000) !== 0 ? ((crc << 1) ^ 0x1021) : (crc << 1);
      crc &= 0xffff;
    }
  }
  return crc;
}

function decodeTrack(cells: Uint8Array): HfeSector[] {
  const out: HfeSector[] = [];
  if (cells.length === 0) return out;
  const bits = unpack(cells);
  let shift = 0;
  let lastSync = -100;
  let run = 0;
  let pending: Omit<HfeSector, 'data' | 'dataCrcOk'> | null = null;

  for (let pos = 0; pos < bits.length; pos++) {
    shift = ((shift << 1) | bits[pos]) & 0xffff;
    if (shift !== 0x4489) continue;
    run = pos - lastSync === 16 ? run + 1 : 1;
    lastSync = pos;
    if (run < 3) continue;

    let cursor = pos + 1;
    const mark = readByte(bits, cursor);
    cursor += 16;
    if (mark === 0xfe) {
      const id = [readByte(bits, cursor), readByte(bits, cursor + 16), readByte(bits, cursor + 32), readByte(bits, cursor + 48)];
      cursor += 64;
      const stored = (readByte(bits, cursor) << 8) | readByte(bits, cursor + 16);
      const expected = crc16([0xa1, 0xa1, 0xa1, 0xfe, ...id]);
      pending = { cyl: id[0], head: id[1], sec: id[2], sizeCode: id[3], idCrcOk: expected === stored };
    } else if ((mark === 0xfb || mark === 0xf8) && pending !== null) {
      const length = 128 << (pending.sizeCode & 7);
      const data = new Uint8Array(length);
      for (let i = 0; i < length; i++) data[i] = readByte(bits, cursor + i * 16);
      cursor += length * 16;
      const stored = (readByte(bits, cursor) << 8) | readByte(bits, cursor + 16);
      const expected = crc16([0xa1, 0xa1, 0xa1, mark, ...data]);
      out.push({ ...pending, data, dataCrcOk: expected === stored });
      pending = null;
    }
  }
  return out;
}

export function extractHfeImage(bytes: Uint8Array): HfeImage | null {
  if (!looksAkaiHfe(bytes)) return null;
  if (bytes[8] !== HFE_REVISION_MFM || bytes[11] !== HFE_ENCODING_ISOIBM_MFM) return null;
  const tracks = bytes[9];
  const sides = bytes[10];
  if (tracks <= 0 || tracks > MAX_TRACKS || sides <= 0 || sides > 2) return null;

  const decoded: HfeSector[][] = [];
  let highest = 0;
  for (let track = 0; track < tracks; track++) {
    for (let side = 0; side < sides; side++) {
      const sectors = decodeTrack(sideCells(bytes, track, side));
      decoded.push(sectors);
      for (const sector of sectors) {
        if (sector.data.length === SECTOR_SIZE && sector.sec >= 1 && sector.sec <= 10) {
          highest = Math.max(highest, sector.sec);
        }
      }
    }
  }

  const sectorsPerTrack = highest > 5 ? 10 : 5;
  const total = tracks * sides * sectorsPerTrack;
  if (total * SECTOR_SIZE > MAX_OUTPUT_BYTES) return null;
  const data = new Uint8Array(total * SECTOR_SIZE);
  const got = new Uint8Array(total);
  let badCrc = 0;

  for (let track = 0; track < tracks; track++) {
    for (let side = 0; side < sides; side++) {
      for (const sector of decoded[track * sides + side]) {
        if (sector.data.length !== SECTOR_SIZE) continue;
        if (!sector.idCrcOk) continue;
        if (sector.cyl >= tracks || sector.head >= sides) continue;
        if (sector.sec < 1 || sector.sec > sectorsPerTrack) continue;
        const lba = (sector.cyl * sides + sector.head) * sectorsPerTrack + (sector.sec - 1);
        if (lba >= total || got[lba] !== 0) continue;
        if (!sector.dataCrcOk) badCrc++;
        data.set(sector.data, lba * SECTOR_SIZE);
        got[lba] = 1;
      }
    }
  }

  let missing = 0;
  for (let i = 0; i < got.length; i++) if (got[i] === 0) missing++;
  return { data, tracks, sides, sectorsPerTrack, badCrc, missing };
}
