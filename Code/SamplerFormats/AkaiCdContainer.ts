// ─────────────────────────────────────────────────────────
// @abdsynths/shared — Akai CD container front end (MDX / NRG / BIN+CUE)
//
// Flattens a container into one 2048-byte-per-sector image and hands it to the
// existing AkaiS1000DiskReader. Audio tracks are dropped and every data track
// contributes user data only, so a 2048 ISO, a 2352 raw sector, a 2448 sector
// with subchannel and a 2336 Mode 2 sector all reach the reader as the same
// stream. NRG layouts come from AkaiNrg.ts, CUE sheets from AkaiCue.ts and MDX
// from the existing AkaiMdx.ts decoder.
// ─────────────────────────────────────────────────────────

import { AkaiS1000DiskReader, isAkaiPartitionHeaderAt } from './AkaiDiskFormat.ts';
import { looksAkaiMdx, unwrapAkaiMdx } from './AkaiMdx.ts';
import { looksAkaiNrg, readAkaiNrgTracks } from './AkaiNrg.ts';
import { readAkaiCueTracks } from './AkaiCue.ts';
import type { ArchiveSamplerProgramInfo } from './rawSamplerParsers.ts';

const SECTOR_SIZE = 2048;

export type AkaiCdSource = 'mdx' | 'nrg' | 'cue';

export interface AkaiCdInput {
  data: ArrayBuffer | Uint8Array;
  /** Sheet of the matching .bin; enables .bin + .cue unwrapping. */
  cueSheet?: string;
}

export interface AkaiCdImage {
  data: Uint8Array;
  source: AkaiCdSource;
  /** Geometry of the first data track, e.g. "MODE1/2352" or "MDX/2048". */
  geometry: string;
  /** Number of data tracks that contributed to the flat image. */
  dataTracks: number;
}

interface CdTrack {
  mode: string;
  sectorSize: number;
  startByte: number;
  endByte: number;
}

/** Bytes to skip inside a stored sector to reach its 2048 user-data bytes. */
function userDataOffset(track: CdTrack): number {
  if (track.sectorSize === SECTOR_SIZE) return 0;
  if (track.sectorSize === 2336) return 8;
  return track.mode === 'mode2' ? 24 : 16;
}

function geometryOf(track: CdTrack): string {
  const mode = track.mode === 'mode2' ? 'MODE2' : 'MODE1';
  return `${mode}/${track.sectorSize}`;
}

/**
 * Concatenates the user data of every data track into a 2048-byte-per-sector
 * image. Audio tracks and unusable ranges are skipped rather than guessed.
 */
export function flattenAkaiCdTracks(
  bytes: Uint8Array,
  tracks: readonly CdTrack[]
): { data: Uint8Array; geometry: string; dataTracks: number } | null {
  const parts: Array<{ part: Uint8Array; stride: number }> = [];
  let sectors = 0;
  let first: CdTrack | null = null;

  for (const track of tracks) {
    if (track.mode === 'audio' || track.sectorSize < SECTOR_SIZE) continue;
    const offset = userDataOffset(track);
    const start = track.startByte + offset;
    const stored = Math.min(track.endByte, bytes.length) - start;
    // The last sector still holds 2048 user bytes inside its stored padding.
    const count = stored < SECTOR_SIZE ? 0 : Math.floor((stored - SECTOR_SIZE) / track.sectorSize) + 1;
    if (count <= 0) continue;
    parts.push({ part: bytes.subarray(start, start + count * track.sectorSize), stride: track.sectorSize });
    sectors += count;
    if (first === null) first = track;
  }

  if (first === null || sectors === 0) return null;

  const data = new Uint8Array(sectors * SECTOR_SIZE);
  let write = 0;
  for (const { part, stride } of parts) {
    for (let pos = 0; pos + SECTOR_SIZE <= part.length; pos += stride) {
      data.set(part.subarray(pos, pos + SECTOR_SIZE), write);
      write += SECTOR_SIZE;
    }
  }

  return {
    data: write === data.length ? data : data.subarray(0, write),
    geometry: geometryOf(first),
    dataTracks: parts.length,
  };
}

/**
 * Returns the image starting at the first Akai partition header, scanning in
 * 2048-byte steps. A container can carry a pregap before the partition.
 */
export function trimToAkaiPartition(
  bytes: Uint8Array,
  maxSectors = Number.MAX_SAFE_INTEGER
): Uint8Array | null {
  if (isAkaiPartitionHeaderAt(bytes, 0)) return bytes;
  const limit = Math.min(maxSectors, Math.ceil(bytes.length / SECTOR_SIZE));
  for (let sector = 1; sector < limit; sector++) {
    const offset = sector * SECTOR_SIZE;
    if (isAkaiPartitionHeaderAt(bytes, offset)) return bytes.subarray(offset);
  }
  return null;
}

function flattenContainer(
  bytes: Uint8Array,
  tracks: readonly CdTrack[],
  source: AkaiCdSource
): AkaiCdImage | null {
  const flat = flattenAkaiCdTracks(bytes, tracks);
  if (!flat) return null;
  const data = trimToAkaiPartition(flat.data);
  if (!data) return null;
  return { data, source, geometry: flat.geometry, dataTracks: flat.dataTracks };
}

/** Unwraps MDX, NRG or BIN+CUE into a flat 2048-byte-per-sector Akai image. */
export function unwrapAkaiCdImage(input: AkaiCdInput): AkaiCdImage | null {
  const bytes = input.data instanceof Uint8Array ? input.data : new Uint8Array(input.data);

  if (input.cueSheet) {
    const tracks = readAkaiCueTracks(input.cueSheet, bytes.length);
    const image = tracks ? flattenContainer(bytes, tracks, 'cue') : null;
    if (image) return image;
  }

  if (looksAkaiNrg(bytes)) {
    const layout = readAkaiNrgTracks(bytes);
    const image = layout ? flattenContainer(bytes, layout.tracks, 'nrg') : null;
    if (image) return image;
  }

  if (looksAkaiMdx(bytes)) {
    const flat = unwrapAkaiMdx(bytes);
    const data = flat ? trimToAkaiPartition(flat) : null;
    if (data) return { data, source: 'mdx', geometry: 'MDX/2048', dataTracks: 1 };
  }

  return null;
}

/**
 * Unwraps a container and lists its programs with the existing
 * AkaiS1000DiskReader. Returns null when no Akai partition or program is found.
 */
export function readAkaiCdPrograms(
  input: AkaiCdInput
): { image: AkaiCdImage; programs: ArchiveSamplerProgramInfo[] } | null {
  const image = unwrapAkaiCdImage(input);
  if (!image) return null;
  const programs = new AkaiS1000DiskReader(image.data).listPrograms();
  return programs.length > 0 ? { image, programs } : null;
}
