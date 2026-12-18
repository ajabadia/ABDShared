// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E-mu Emulator I (1981) Track 34 Sequencer Decoder
//
// Clean-room parser for Track 34 (3584-byte sequencer RAM image, 2 bins of
// [t, e] 2-byte event records + tempo byte) with Standard MIDI Type-0 and
// ABDMCX0X .abdseq v1 encoders. Derived tick/tempo scaling (measured=false).
// ─────────────────────────────────────────────────────────

const SEQ_BASE = 0x0400;
const TRACK_BYTES = 3584;
const TEMPO_DEFAULT_BYTE = 0x62;
const PPQ = 96;
const TICK_TO_PPQ = 2; // derived nominal ~96 PPQ scaling (measured=false)

export interface Emulator1SeqNote {
  midiNote: number;
  startTick: number;
  durationTicks: number;
  velocity: number;
}

export interface Emulator1SeqBin {
  binIndex: 1 | 2;
  byteLength: number;
  endTick: number;
  notes: Emulator1SeqNote[];
}

export interface Emulator1Track34Data {
  valid: boolean;
  tempoByte: number;
  derivedBpm: number;
  bins: Emulator1SeqBin[];
}

const u16 = (b: Uint8Array, off: number): number => b[off] | (b[off + 1] << 8);
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function decodeBin(track: Uint8Array, binIndex: 1 | 2, ptr: number, len: number): Emulator1SeqBin {
  const rel = ptr - SEQ_BASE;
  if (rel < 8 || len < 2 || (len & 1) !== 0 || rel + len > TRACK_BYTES - 1) {
    return { binIndex, byteLength: 0, endTick: 0, notes: [] };
  }
  const notes: Emulator1SeqNote[] = [];
  const active = new Map<number, number[]>();
  let prevByteT = 0;
  let wrapBase = 0;
  let endTick = 0;

  for (let i = 0; i < len; i += 2) {
    const tByte = track[rel + i];
    const eByte = track[rel + i + 1];
    if (i > 0 && tByte < prevByteT) wrapBase += 256;
    prevByteT = tByte;
    const absTick = (wrapBase + tByte) * TICK_TO_PPQ;
    endTick = Math.max(endTick, absTick);

    if (eByte === 0xfe) break;
    if (eByte === 0xff) continue;

    const key = eByte & 0x7f;
    if (key > 48) continue;
    const midiNote = 36 + key;
    if ((eByte & 0x80) !== 0) {
      const stack = active.get(midiNote) ?? [];
      stack.push(absTick);
      active.set(midiNote, stack);
    } else {
      const stack = active.get(midiNote);
      const start = stack?.shift();
      if (start !== undefined) {
        notes.push({ midiNote, startTick: start, durationTicks: Math.max(1, absTick - start), velocity: 100 });
      }
    }
  }
  for (const [midiNote, starts] of active.entries()) {
    for (const start of starts) {
      notes.push({ midiNote, startTick: start, durationTicks: Math.max(1, endTick - start), velocity: 100 });
    }
  }
  notes.sort((a, b) => a.startTick - b.startTick || a.midiNote - b.midiNote);
  return { binIndex, byteLength: len, endTick, notes };
}

export function parseEmulator1Track34(track34: Uint8Array): Emulator1Track34Data {
  if (track34.length < TRACK_BYTES) {
    return { valid: false, tempoByte: TEMPO_DEFAULT_BYTE, derivedBpm: 120, bins: [] };
  }
  const p1 = u16(track34, 0), l1 = u16(track34, 2);
  const p2 = u16(track34, 4), l2 = u16(track34, 6);
  const tempoByte = track34[TRACK_BYTES - 1];
  const derivedBpm = (tempoByte === 0 || tempoByte === TEMPO_DEFAULT_BYTE)
    ? 120
    : clamp(Math.round(120 * (TEMPO_DEFAULT_BYTE / Math.max(0x20, tempoByte))), 40, 240);

  if (p1 < SEQ_BASE + 8 || p2 < SEQ_BASE + 8) {
    return { valid: false, tempoByte, derivedBpm, bins: [] };
  }
  const bins = [decodeBin(track34, 1, p1, l1), decodeBin(track34, 2, p2, l2)];
  return { valid: true, tempoByte, derivedBpm, bins };
}

export function encodeEmulator1BinToAbdSeq(bin: Emulator1SeqBin, name: string, bpm: number): Record<string, unknown> {
  const maxEnd = bin.notes.reduce((m, n) => Math.max(m, n.startTick + n.durationTicks), bin.endTick);
  const bars = clamp(Math.ceil(Math.max(1, maxEnd) / (PPQ * 4)), 1, 32);
  return {
    formatId: 'abdseq',
    version: 1,
    name: String(name || 'Emulator I Seq').trim().slice(0, 64),
    bpm: clamp(Math.round(bpm), 40, 240),
    partKind: 'chromatic',
    bars,
    ppq: PPQ,
    notes: bin.notes.slice(0, 4096),
  };
}

function writeVlq(out: number[], v: number): void {
  let buf = v & 0x7f;
  while ((v >>= 7) > 0) {
    buf <<= 8;
    buf |= (v & 0x7f) | 0x80;
  }
  while (true) {
    out.push(buf & 0xff);
    if ((buf & 0x80) !== 0) buf >>= 8;
    else break;
  }
}

export function encodeEmulator1BinToMidi(bin: Emulator1SeqBin, name: string, bpm: number): Uint8Array {
  const events: Array<{ tick: number; bytes: number[] }> = [];
  const usPerQuarter = Math.round(60000000 / clamp(Math.round(bpm), 40, 240));
  const titleBytes = Array.from(new TextEncoder().encode(String(name || 'Emulator I').slice(0, 64)));
  events.push({ tick: 0, bytes: [0xff, 0x03, titleBytes.length, ...titleBytes] });
  events.push({ tick: 0, bytes: [0xff, 0x51, 0x03, (usPerQuarter >> 16) & 0xff, (usPerQuarter >> 8) & 0xff, usPerQuarter & 0xff] });

  for (const n of bin.notes) {
    events.push({ tick: n.startTick, bytes: [0x90, n.midiNote & 0x7f, n.velocity & 0x7f] });
    events.push({ tick: n.startTick + n.durationTicks, bytes: [0x80, n.midiNote & 0x7f, 0x00] });
  }
  events.sort((a, b) => a.tick - b.tick);

  const track: number[] = [];
  let lastTick = 0;
  for (const ev of events) {
    writeVlq(track, Math.max(0, ev.tick - lastTick));
    lastTick = ev.tick;
    for (const b of ev.bytes) track.push(b);
  }
  writeVlq(track, 0);
  track.push(0xff, 0x2f, 0x00);

  const out = new Uint8Array(14 + 8 + track.length);
  out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (PPQ >> 8) & 0xff, PPQ & 0xff], 0);
  const len = track.length;
  out.set([0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff], 14);
  out.set(track, 22);
  return out;
}
