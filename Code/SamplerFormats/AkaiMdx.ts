// ─────────────────────────────────────────────────────────
// @abdsynths/shared — DAEMON Tools MDX container for Akai CD images
//
// MDX stores a merged descriptor plus a chain of self-terminating raw DEFLATE
// blocks. The payload starts at 0x40 (not at the field at 0x38), and each block
// expands to a fixed size that is measured from the first block. A block is
// compressed only when it terminates, emits exactly one block, and consumes
// fewer bytes than it emits; otherwise it is stored literally.
// ─────────────────────────────────────────────────────────

import { inflateRaw } from '../NeuronFormats/ZipArchive.ts';

const MAGIC = 'MEDIA DESCRIPTOR';
const VERSION_OFFSET = 0x10;
const SPLIT_VERSION_MAJOR = 1;
const PAYLOAD_OFFSET = 0x40;
const DESCRIPTOR_OFFSET_FIELD = 0x30;
const DEFAULT_BLOCK_SIZE = 32768;
const MAX_BLOCK_READ = 1 << 18;
const MAX_OUTPUT_BYTES = 512 * 1024 * 1024;

function hasAscii(bytes: Uint8Array, offset: number, text: string): boolean {
  if (offset + text.length > bytes.length) return false;
  for (let i = 0; i < text.length; i++) {
    if (bytes[offset + i] !== text.charCodeAt(i)) return false;
  }
  return true;
}

export function looksAkaiMdx(bytes: Uint8Array): boolean {
  return (
    hasAscii(bytes, 0, MAGIC) &&
    bytes.length > VERSION_OFFSET &&
    bytes[VERSION_OFFSET] !== SPLIT_VERSION_MAJOR
  );
}

function readU32(bytes: Uint8Array, offset: number): number {
  return (
    (bytes[offset] |
      (bytes[offset + 1] << 8) |
      (bytes[offset + 2] << 16) |
      (bytes[offset + 3] << 24)) >>>
    0
  );
}

function readDescriptorOffset(bytes: Uint8Array): number | null {
  const lo = readU32(bytes, DESCRIPTOR_OFFSET_FIELD);
  const hi = readU32(bytes, DESCRIPTOR_OFFSET_FIELD + 4);
  if (hi !== 0 || lo <= PAYLOAD_OFFSET || lo > bytes.length) return null;
  return lo;
}

export function unwrapAkaiMdx(bytes: Uint8Array): Uint8Array | null {
  if (!looksAkaiMdx(bytes)) return null;
  const descriptorOffset = readDescriptorOffset(bytes);
  if (descriptorOffset === null) return null;

  let blockSize = DEFAULT_BLOCK_SIZE;
  try {
    const consumed = { bytes: 0 };
    const first = inflateRaw(bytes.subarray(PAYLOAD_OFFSET, Math.min(PAYLOAD_OFFSET + MAX_BLOCK_READ, descriptorOffset)), undefined, {
      consumed,
      maxOutputSize: MAX_BLOCK_READ,
    });
    if (first.length > 0 && consumed.bytes > 0 && consumed.bytes < first.length) {
      blockSize = first.length;
    }
  } catch {
    // A stored first block leaves nothing to measure; use the default size.
  }

  const blocks: Uint8Array[] = [];
  let offset = PAYLOAD_OFFSET;
  let total = 0;
  while (offset < descriptorOffset) {
    const raw = bytes.subarray(offset, Math.min(offset + MAX_BLOCK_READ, descriptorOffset));
    let block: Uint8Array | null = null;
    try {
      const consumed = { bytes: 0 };
      const out = inflateRaw(raw, blockSize, { consumed, maxOutputSize: blockSize });
      if (out.length === blockSize && consumed.bytes > 0 && consumed.bytes < blockSize) {
        block = out;
        offset += consumed.bytes;
      }
    } catch {
      // Stored block: take the next literal block.
    }
    if (block === null) {
      const length = Math.min(blockSize, descriptorOffset - offset);
      block = raw.subarray(0, length);
      offset += length;
    }
    total += block.length;
    if (total > MAX_OUTPUT_BYTES) return null;
    blocks.push(block);
  }

  const stride = blockSize % 2048 === 0 ? 2048 : blockSize % 2144 === 0 ? 2144 : 2048;
  const sectors = Math.floor(total / stride);
  const out = new Uint8Array(sectors * 2048);
  let write = 0;
  for (const block of blocks) {
    for (let pos = 0; pos + 2048 <= block.length; pos += stride) {
      out.set(block.subarray(pos, pos + 2048), write);
      write += 2048;
      if (write >= out.length) return out;
    }
  }
  return write === out.length ? out : out.subarray(0, write);
}
