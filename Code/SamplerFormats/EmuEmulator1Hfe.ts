// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E-mu Emulator I (1981) HFE FM & Raw Disk Reader
//
// Clean-room decoder for 5.25" Shugart SA400 single-sided HxC HFE rev 0
// images (track_encoding=3 / EMU_FM_ENCODING) and raw 35-track (125440 B) dumps.
// Framing: FM pulse intervals (clock=4, data-1=2) -> LSB-first bits ->
// 0xFA 0x96 sync -> 3584-byte track payload + 2-byte LE CRC-16-IBM (0xA001).
// ─────────────────────────────────────────────────────────

const HFE_MAGIC = 'HXCPICFE';
const TRACK_COUNT = 35;
const TRACK_PAYLOAD_BYTES = 3584;
const BANK_TRACKS = 16;
const BANK_BYTES = BANK_TRACKS * TRACK_PAYLOAD_BYTES; // 57344 (0x2000..0xFFFF)

export interface Emulator1DiskImage {
  tracks: Uint8Array[];
  bankA: Uint8Array;
  bankB: Uint8Array;
  paramTrack: Uint8Array;
  badCrc: number;
}

function u16LE(b: Uint8Array, off: number): number {
  return b[off] | (b[off + 1] << 8);
}

export function crc16Ibm(buf: Uint8Array, end = buf.length): number {
  let crc = 0;
  for (let i = 0; i < end; i++) {
    crc ^= buf[i];
    for (let bit = 0; bit < 8; bit++) {
      crc = (crc & 1) !== 0 ? ((crc >>> 1) ^ 0xa001) : (crc >>> 1);
    }
  }
  return crc & 0xffff;
}
/** Exclusive sample end: tailLen is length-1; 0 wraps to 0x10000. */
export function bankEndExclusive(loopEndAddr: number, tailLen: number): number {
  const end = (loopEndAddr + tailLen + 1) & 0xffff;
  return end === 0 ? 0x10000 : end;
}

function hasValidBankHeader(bank: Uint8Array): boolean {
  if (bank.length < 16) return false;
  const f0 = bank[0];
  const ms = (f0 & 0x10) !== 0;
  const st = u16LE(bank, 4);
  const ls = u16LE(bank, 8);
  const le = u16LE(bank, 12);
  const end = bankEndExclusive(le, u16LE(bank, 14));
  if (ms ? st < 0x2100 : st !== 0x2010) return false;
  if (!(st < ls) || ls > le || end <= le || end > 0x10000 || end - st <= 8) return false;
  if (ms && (bank[0x10] < 1 || bank[0x10] > 32)) return false;
  return true;
}

export function looksEmulator1Hfe(bytes: Uint8Array): boolean {
  if (bytes.length < 1024) return false;
  for (let i = 0; i < HFE_MAGIC.length; i++) {
    if (bytes[i] !== HFE_MAGIC.charCodeAt(i)) return false;
  }
  if (bytes[8] !== 0 || bytes[9] < TRACK_COUNT) return false;
  return bytes[11] === 3 || bytes[16] === 0x0b;
}

export function looksRawEmulator1Disk(bytes: Uint8Array): boolean {
  if (bytes.length !== TRACK_COUNT * TRACK_PAYLOAD_BYTES) return false;
  const bankA = bytes.subarray(2 * TRACK_PAYLOAD_BYTES, 18 * TRACK_PAYLOAD_BYTES);
  const bankB = bytes.subarray(18 * TRACK_PAYLOAD_BYTES, 34 * TRACK_PAYLOAD_BYTES);
  return hasValidBankHeader(bankA) || hasValidBankHeader(bankB);
}

function extractSide0(img: Uint8Array, trackOffset: number, halfLen: number): Uint8Array {
  const out = new Uint8Array(halfLen);
  let write = 0;
  let pos = trackOffset;
  while (write < halfLen) {
    const chunk = Math.min(256, halfLen - write);
    if (pos + chunk > img.length) break;
    out.set(img.subarray(pos, pos + chunk), write);
    write += chunk;
    pos += 512;
  }
  return out;
}

function decodeFmTrackPayload(side0: Uint8Array): { payload: Uint8Array; crcOk: boolean } {
  const ones: number[] = [];
  let base = 0;
  for (let i = 0; i < side0.length; i++) {
    let x = side0[i];
    while (x !== 0) {
      const lsb = x & -x;
      ones.push(base + (31 - Math.clz32(lsb)));
      x ^= lsb;
    }
    base += 8;
  }

  let startIdx = -1;
  for (let k = 0; k < ones.length - 1; k++) {
    if (ones[k + 1] - ones[k] >= 4) {
      startIdx = k;
      break;
    }
  }
  if (startIdx < 0) return { payload: new Uint8Array(TRACK_PAYLOAD_BYTES), crcOk: false };

  const ob = new Uint8Array(ones.length);
  let obLen = 0;
  let idx = startIdx;
  const limit = ones.length - 1;
  while (idx < limit) {
    const d = ones[idx + 1] - ones[idx];
    if (d === 4) {
      ob[obLen++] = 0;
      idx += 1;
    } else if (d === 2) {
      ob[obLen++] = 1;
      idx += 2;
    } else {
      ob[obLen++] = 0;
      idx += 1;
    }
  }

  let firstHit = -1;
  let dataStart = -1;
  let acc = 0;
  for (let i = 0; i < obLen; i++) {
    acc = ((acc >>> 1) | (ob[i] << 15)) & 0xffff;
    if (i >= 15 && acc === 0x96fa) {
      const pos = i + 1;
      if (firstHit < 0) {
        firstHit = pos;
      } else if (pos - firstHit >= 40) {
        dataStart = pos;
        break;
      }
    }
  }
  if (dataStart < 0 || dataStart + (TRACK_PAYLOAD_BYTES + 2) * 8 > obLen) {
    return { payload: new Uint8Array(TRACK_PAYLOAD_BYTES), crcOk: false };
  }

  const raw = new Uint8Array(TRACK_PAYLOAD_BYTES + 2);
  for (let j = 0; j < raw.length; j++) {
    const p = dataStart + j * 8;
    raw[j] =
      ob[p] | (ob[p + 1] << 1) | (ob[p + 2] << 2) | (ob[p + 3] << 3) |
      (ob[p + 4] << 4) | (ob[p + 5] << 5) | (ob[p + 6] << 6) | (ob[p + 7] << 7);
  }
  const payload = raw.subarray(0, TRACK_PAYLOAD_BYTES);
  const gotCrc = raw[TRACK_PAYLOAD_BYTES] | (raw[TRACK_PAYLOAD_BYTES + 1] << 8);
  return { payload: new Uint8Array(payload), crcOk: crc16Ibm(payload) === gotCrc };
}

export function decodeEmulator1Hfe(bytes: Uint8Array): Emulator1DiskImage {
  const tracks: Uint8Array[] = [];
  let badCrc = 0;

  if (looksRawEmulator1Disk(bytes)) {
    for (let t = 0; t < TRACK_COUNT; t++) {
      tracks.push(bytes.subarray(t * TRACK_PAYLOAD_BYTES, (t + 1) * TRACK_PAYLOAD_BYTES));
    }
  } else {
    const lutOff = u16LE(bytes, 18) * 512;
    for (let t = 0; t < TRACK_COUNT; t++) {
      const entry = lutOff + t * 4;
      if (entry + 4 > bytes.length) {
        tracks.push(new Uint8Array(TRACK_PAYLOAD_BYTES));
        badCrc += 1;
        continue;
      }
      const trkOff = u16LE(bytes, entry) * 512;
      const trkLen = u16LE(bytes, entry + 2);
      const half = trkLen >> 1;
      if (half <= 0 || trkOff + trkLen > bytes.length) {
        tracks.push(new Uint8Array(TRACK_PAYLOAD_BYTES));
        badCrc += 1;
        continue;
      }
      const side0 = extractSide0(bytes, trkOff, half);
      const decoded = decodeFmTrackPayload(side0);
      if (!decoded.crcOk) badCrc += 1;
      tracks.push(decoded.payload);
    }
  }

  const bankA = new Uint8Array(BANK_BYTES);
  const bankB = new Uint8Array(BANK_BYTES);
  for (let i = 0; i < BANK_TRACKS; i++) {
    bankA.set(tracks[2 + i], i * TRACK_PAYLOAD_BYTES);
    bankB.set(tracks[18 + i], i * TRACK_PAYLOAD_BYTES);
  }
  return { tracks, bankA, bankB, paramTrack: tracks[34], badCrc };
}
