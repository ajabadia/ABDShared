// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E-mu Emulator I (1981) Bank/Layout Parser
//
// Clean-room bank header/zone/pitch-table parser. No ROM bytes or copied
// tables: every fallback curve is generated from derived laws (measured=false).
// ─────────────────────────────────────────────────────────

import { bankEndExclusive } from './EmuEmulator1Hfe.ts';

const Z80_BASE = 0x2000;
const BANK_BYTES = 57344;
export const EMULATOR1_F_HFVCO = 11550000;
export const EMULATOR1_NOMINAL_SR = 27778;

export interface Emulator1PitchWord { timer: number; vcf: number; a16: number; gate: number; resetBit: number; }

export interface Emulator1ZoneData {
  zoneIndex: number; half: number; keyCount: number;
  flags0: number; flags1: number; vcfOffset: number;
  soundType: number; naturalRelease: boolean; multisample: boolean;
  start: number; introLen: number; loopStart: number; loopLen: number; loopEndAddr: number; tailLen: number;
  endExclusive: number; hasLoop: boolean; keyLow: number; keyHigh: number;
  pitchTable: Emulator1PitchWord[];
}

export interface Emulator1BankData {
  flags0: number; soundType: number; naturalRelease: boolean; multisample: boolean;
  keysPerZone: number; pitchTablePtr: number; pitchTable: Emulator1PitchWord[];
  zones: Emulator1ZoneData[]; skippedEmpty: number;
}

const u16 = (b: Uint8Array, off: number): number => b[off] | (b[off + 1] << 8);

export function emulator1NominalTimer(): number {
  return Math.round(0x400 - EMULATOR1_F_HFVCO / EMULATOR1_NOMINAL_SR);
}

/** Derived tempered fallback table (own law, measured=false). Not a ROM table. */
export function defaultEmulator1PitchTable(): Emulator1PitchWord[] {
  const tNom = emulator1NominalTimer();
  const out: Emulator1PitchWord[] = [];
  for (let k = 0; k < 25; k++) {
    const period = (0x400 - tNom) * Math.pow(2, (12 - k) / 12);
    const timer = Math.max(0, Math.min(0x3ff, Math.round(0x400 - period)));
    const vcf = Math.max(0, Math.min(7, Math.round(((24 - k) * 5) / 24)));
    out.push({ timer, vcf, a16: 0, gate: 1, resetBit: 0 });
  }
  return out;
}

export function parseEmulator1PitchTable(bank: Uint8Array, ptr: number): Emulator1PitchWord[] | null {
  if (ptr < Z80_BASE || ptr + 50 > Z80_BASE + 0x100) return null;
  const rel = ptr - Z80_BASE;
  const out: Emulator1PitchWord[] = [];
  for (let k = 0; k < 25; k++) {
    const word = u16(bank, rel + k * 2);
    out.push({
      timer: word & 0x03ff,
      vcf: (word >> 13) & 0x07,
      a16: (word >> 12) & 1,
      gate: (word >> 11) & 1,
      resetBit: (word >> 10) & 1,
    });
  }
  return out;
}

function readRange(bank: Uint8Array, off: number) {
  const start = u16(bank, off);
  const introLen = u16(bank, off + 2);
  const loopStart = u16(bank, off + 4);
  const loopLen = u16(bank, off + 6);
  const loopEndAddr = u16(bank, off + 8);
  const tailLen = u16(bank, off + 10);
  const endExclusive = bankEndExclusive(loopEndAddr, tailLen);
  const hasLoop = loopLen + 1 >= 4 && loopEndAddr > loopStart;
  return { start, introLen, loopStart, loopLen, loopEndAddr, tailLen, endExclusive, hasLoop };
}

function validRange(start: number, loopStart: number, loopEndAddr: number, endExclusive: number, multisample: boolean): boolean {
  if (multisample ? start < 0x2100 : start !== 0x2010) return false;
  return start < loopStart && loopStart <= loopEndAddr && loopEndAddr < endExclusive
    && endExclusive <= 0x10000 && endExclusive - start <= BANK_BYTES;
}

export function parseEmulator1Bank(bank: Uint8Array, half = 0): Emulator1BankData {
  const empty: Emulator1BankData = {
    flags0: 0, soundType: 0, naturalRelease: false, multisample: false,
    keysPerZone: 25, pitchTablePtr: 0, pitchTable: defaultEmulator1PitchTable(),
    zones: [], skippedEmpty: 0,
  };
  if (bank.length < BANK_BYTES) return empty;
  const flags0 = bank[0];
  const soundType = flags0 & 0x03;
  const naturalRelease = (flags0 & 0x04) !== 0;
  const multisample = (flags0 & 0x10) !== 0;
  const base = { flags0, soundType, naturalRelease, multisample };

  if (!multisample) {
    const r = readRange(bank, 4);
    if (!validRange(r.start, r.loopStart, r.loopEndAddr, r.endExclusive, false)) return { ...empty, ...base };
    const flags1 = bank[1];
    const table = defaultEmulator1PitchTable();
    const zone: Emulator1ZoneData = {
      zoneIndex: 0, half, keyCount: 25, flags0, flags1, vcfOffset: (flags1 >> 5) & 7,
      ...base, ...r, keyLow: 0, keyHigh: 24, pitchTable: table,
    };
    return { ...base, keysPerZone: 25, pitchTablePtr: 0, pitchTable: table, zones: [zone], skippedEmpty: 0 };
  }

  const declared = bank[0x10];
  if (declared < 1 || declared > 32) return { ...empty, ...base };
  const hdrK = bank[0x20];
  const keysPerZone = hdrK >= 1 && hdrK <= 25 ? hdrK : (declared === 1 ? 25 : Math.max(1, Math.floor(25 / declared)));
  let tablePtr = 0;
  const zones: Emulator1ZoneData[] = [];
  let skippedEmpty = 0;
  for (let z = 0; z < declared; z++) {
    const off = 0x11 + 0x10 * z;
    const flags1 = bank[off];
    const ptr = u16(bank, off + 1);
    const r = readRange(bank, off + 3);
    if ((r.start | r.introLen | r.loopStart | r.loopLen | r.loopEndAddr | r.tailLen) === 0) {
      skippedEmpty += 1;
      continue;
    }
    if (!validRange(r.start, r.loopStart, r.loopEndAddr, r.endExclusive, true)) {
      skippedEmpty += 1;
      continue;
    }
    const table = parseEmulator1PitchTable(bank, ptr);
    if (table !== null && tablePtr === 0) tablePtr = ptr;
    zones.push({
      zoneIndex: z, half, keyCount: keysPerZone, flags0, flags1, vcfOffset: (flags1 >> 5) & 7,
      ...base, ...r,
      keyLow: Math.min(24, z * keysPerZone),
      keyHigh: Math.min(24, (z + 1) * keysPerZone - 1),
      pitchTable: table ?? defaultEmulator1PitchTable(),
    });
  }
  const primaryTable = zones.length > 0 ? zones[0].pitchTable : defaultEmulator1PitchTable();
  return {
    ...base, keysPerZone, pitchTablePtr: tablePtr, pitchTable: primaryTable, zones, skippedEmpty,
  };
}
