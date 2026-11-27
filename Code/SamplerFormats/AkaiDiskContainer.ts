// ─────────────────────────────────────────────────────────
// @abdsynths/shared — Akai CD image container normalizer
//
// Akai discs are a run of 8192-byte filesystem blocks over 2048-byte logical
// sectors. The same sectors can be wrapped as a plain ISO, a Nero image with a
// 150-sector pregap, or a raw dump with 2352/2448/2336/2368 bytes per sector.
// Instead of parsing every wrapper header, scan sector-aligned positions for a
// validated Akai partition header and flatten from there. The header carries a
// signature and an echoed size, so this is not a blind pattern search.
// ─────────────────────────────────────────────────────────

import { trimToAkaiPartition, unwrapAkaiCdImage } from './AkaiCdContainer.ts';
import { isAkaiPartitionHeaderAt } from './AkaiDiskFormat.ts';
import { extractHfeImage, looksAkaiHfe } from './AkaiHfe.ts';
import { looksAkaiMdx, unwrapAkaiMdx } from './AkaiMdx.ts';
import { looksAkaiNrg } from './AkaiNrg.ts';

const SECTOR_SIZE = 2048;
/** Enough for a Nero pregap plus a wrapper header without scanning a whole CD. */
const MAX_SCAN_SECTORS = 4096;

const RAW_LAYOUTS: ReadonlyArray<{ stride: number; dataOffset: number; label: string }> = [
  { stride: 2352, dataOffset: 16, label: 'MODE1/2352' },
  { stride: 2352, dataOffset: 24, label: 'MODE2/2352' },
  { stride: 2448, dataOffset: 16, label: 'MODE1/2448' },
  { stride: 2448, dataOffset: 24, label: 'MODE2/2448' },
  { stride: 2336, dataOffset: 8, label: 'MODE2/2336' },
  { stride: 2368, dataOffset: 16, label: 'MODE1/2368' },
];

export type AkaiDiskContainerKind = 'flat' | 'hfe' | 'mdx' | 'nrg' | 'cue' | 'rawcd';

export interface AkaiDiskContainerOptions {
  /** CUE sheet of the matching .bin, for .bin + .cue pairs. */
  cueSheet?: string;
}

export interface UnwrappedAkaiDisk {
  data: Uint8Array;
  container: AkaiDiskContainerKind;
  geometry?: string;
}

function findAt(bytes: Uint8Array, stride: number, dataOffset: number): number | null {
  const sectors = Math.min(MAX_SCAN_SECTORS, Math.floor((bytes.length - dataOffset) / stride));
  for (let sector = 0; sector < sectors; sector++) {
    const start = sector * stride;
    if (isAkaiPartitionHeaderAt(bytes, start + dataOffset)) return start;
  }
  return null;
}

function flatten(bytes: Uint8Array, start: number, stride: number, dataOffset: number): Uint8Array | null {
  const sectors = Math.floor((bytes.length - start) / stride);
  if (sectors <= 0) return null;
  const out = new Uint8Array(sectors * SECTOR_SIZE);
  for (let i = 0; i < sectors; i++) {
    const from = start + i * stride + dataOffset;
    if (from + SECTOR_SIZE > bytes.length) break;
    out.set(bytes.subarray(from, from + SECTOR_SIZE), i * SECTOR_SIZE);
  }
  return out;
}

function findFlat(bytes: Uint8Array): Uint8Array | null {
  return trimToAkaiPartition(bytes, MAX_SCAN_SECTORS);
}

export function unwrapAkaiDiskImage(
  buffer: ArrayBuffer | Uint8Array,
  options?: AkaiDiskContainerOptions
): UnwrappedAkaiDisk | null {
  const bytes = buffer instanceof Uint8Array ? buffer : new Uint8Array(buffer);

  if (looksAkaiHfe(bytes)) {
    const hfe = extractHfeImage(bytes);
    return hfe === null ? null : { data: hfe.data, container: 'hfe' };
  }

  if (looksAkaiMdx(bytes)) {
    const flat = unwrapAkaiMdx(bytes);
    if (flat === null) return null;
    const found = isAkaiPartitionHeaderAt(flat, 0) ? flat : findFlat(flat);
    return found === null ? null : { data: found, container: 'mdx' };
  }

  if (options?.cueSheet || looksAkaiNrg(bytes)) {
    const cd = unwrapAkaiCdImage({ data: bytes, cueSheet: options?.cueSheet });
    if (cd !== null) return { data: cd.data, container: cd.source, geometry: cd.geometry };
  }

  const flat = findFlat(bytes);
  if (flat !== null) return { data: flat, container: 'flat' };

  for (const layout of RAW_LAYOUTS) {
    const start = findAt(bytes, layout.stride, layout.dataOffset);
    if (start === null) continue;
    const data = flatten(bytes, start, layout.stride, layout.dataOffset);
    if (data !== null) return { data, container: 'rawcd', geometry: layout.label };
  }

  return null;
}
