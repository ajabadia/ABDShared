// ─────────────────────────────────────────────────────────
// @abdsynths/shared — Nero NRG (NER5 / NERO) track map for Akai CD images
//
// NRG has no header: an IFF chunk chain is described by a footer at the end of
// the file, either "NER5" followed by a 64-bit chunk offset or "NERO" followed
// by a 32-bit one. Every integer is big-endian. Disc-at-once images describe
// tracks in DAOX/DAOI (byte offsets, sector size, mode); track-at-once images
// use ETN2/ETNF (byte offset, length, mode). Layout taken from the public NRG
// format notes and the MIT-licensed nrg-tools reader (nrglib.py).
// ─────────────────────────────────────────────────────────

export type AkaiNrgMode = 'audio' | 'mode1' | 'mode2';

export interface AkaiNrgTrack {
  number: number;
  mode: AkaiNrgMode;
  /** Bytes stored per sector: 2048, 2336, 2352 or 2448. */
  sectorSize: number;
  startByte: number;
  endByte: number;
}

export interface AkaiNrgLayout {
  dao: boolean;
  tracks: AkaiNrgTrack[];
}

const DAO_HEADER_SIZE = 22;
const MAX_CHUNKS = 64;

function ascii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset < 0 || offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    ((bytes[offset] << 24) |
      (bytes[offset + 1] << 16) |
      (bytes[offset + 2] << 8) |
      bytes[offset + 3]) >>>
    0
  );
}

function readU64(bytes: Uint8Array, offset: number): number {
  return readU32(bytes, offset) * 0x100000000 + readU32(bytes, offset + 4);
}

/** 0x07/0x10 audio, 0x02/0x03/0x06/0x11 Mode 2, everything else Mode 1. */
function nrgMode(mode: number): AkaiNrgMode {
  if (mode === 0x07 || mode === 0x10) return 'audio';
  if (mode === 0x02 || mode === 0x03 || mode === 0x06 || mode === 0x11) return 'mode2';
  return 'mode1';
}

/** Track-at-once entries carry only the mode, so the sector size is implied. */
function etnSectorSize(mode: number): number {
  if (mode === 0x00) return 2048;
  if (mode === 0x02 || mode === 0x03) return 2336;
  return 2352;
}

export function looksAkaiNrg(bytes: Uint8Array): boolean {
  return ascii(bytes, bytes.length - 12, 'NER5') || ascii(bytes, bytes.length - 8, 'NERO');
}

function readFirstChunk(bytes: Uint8Array): number | null {
  if (ascii(bytes, bytes.length - 12, 'NER5')) return readU64(bytes, bytes.length - 8);
  if (ascii(bytes, bytes.length - 8, 'NERO')) return readU32(bytes, bytes.length - 4);
  return null;
}

function readDaoTracks(
  bytes: Uint8Array,
  start: number,
  size: number,
  offsetSize: number
): AkaiNrgTrack[] {
  const entrySize = 18 + offsetSize * 3;
  const readOffset = offsetSize === 8 ? readU64 : readU32;
  const count = Math.floor((size - DAO_HEADER_SIZE) / entrySize);
  const first = start + DAO_HEADER_SIZE <= bytes.length ? bytes[start + 20] : 1;
  const tracks: AkaiNrgTrack[] = [];

  for (let i = 0; i < count; i++) {
    const at = start + DAO_HEADER_SIZE + i * entrySize;
    if (at + entrySize > bytes.length) break;
    const sectorSize = (bytes[at + 12] << 8) | bytes[at + 13];
    // index0 (at +18) starts the pregap; index1 is where the track data is.
    const startByte = readOffset(bytes, at + 18 + offsetSize);
    const endByte = readOffset(bytes, at + 18 + offsetSize * 2);
    if (sectorSize < 2048 || endByte <= startByte || startByte >= bytes.length) continue;
    tracks.push({
      number: first + i,
      mode: nrgMode(bytes[at + 14]),
      sectorSize,
      startByte,
      endByte: Math.min(endByte, bytes.length),
    });
  }
  return tracks;
}

function readEtnTracks(
  bytes: Uint8Array,
  start: number,
  size: number,
  offsetSize: number
): AkaiNrgTrack[] {
  const entrySize = offsetSize * 2 + 12;
  const readOffset = offsetSize === 8 ? readU64 : readU32;
  const count = Math.floor(size / entrySize);
  const tracks: AkaiNrgTrack[] = [];

  for (let i = 0; i < count; i++) {
    const at = start + i * entrySize;
    if (at + entrySize > bytes.length) break;
    const startByte = readOffset(bytes, at);
    const length = readOffset(bytes, at + offsetSize);
    const rawMode = readU32(bytes, at + offsetSize * 2);
    if (length <= 0 || startByte >= bytes.length) continue;
    tracks.push({
      number: i + 1,
      mode: nrgMode(rawMode),
      sectorSize: etnSectorSize(rawMode),
      startByte,
      endByte: Math.min(startByte + length, bytes.length),
    });
  }
  return tracks;
}

/**
 * Walks the chunk chain named by the footer and returns every track, or null
 * when the footer, the chain or the track entries cannot be trusted.
 */
export function readAkaiNrgTracks(bytes: Uint8Array): AkaiNrgLayout | null {
  const firstChunk = readFirstChunk(bytes);
  if (firstChunk === null || firstChunk < 0 || firstChunk >= bytes.length) return null;

  const tracks: AkaiNrgTrack[] = [];
  let dao = false;
  let offset = firstChunk;

  for (let chunk = 0; chunk < MAX_CHUNKS && offset >= 0 && offset + 8 <= bytes.length; chunk++) {
    const id = String.fromCharCode(bytes[offset], bytes[offset + 1], bytes[offset + 2], bytes[offset + 3]);
    if (!/^[A-Z0-9!]{4}$/.test(id)) break;
    const size = readU32(bytes, offset + 4);
    const data = offset + 8;
    if (data + size > bytes.length) break;

    if (id === 'DAOX' || id === 'DAOI') {
      dao = true;
      tracks.push(...readDaoTracks(bytes, data, size, id === 'DAOX' ? 8 : 4));
    } else if (id === 'ETN2' || id === 'ETNF') {
      tracks.push(...readEtnTracks(bytes, data, size, id === 'ETN2' ? 8 : 4));
    }
    if (id === 'END!') break;
    offset = data + size;
  }

  return tracks.length > 0 ? { dao, tracks } : null;
}
