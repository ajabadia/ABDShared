/**
 * @file hexDump.js
 * @brief Utilidades puras de formateo hexadecimal para inspeccion de SysEx.
 */

const ASCII_START = 0x20;
const ASCII_END = 0x7E;

function toHexPair(b) {
  return b.toString(16).padStart(2, '0').toUpperCase();
}

function asBytes(bytes) {
  if (bytes instanceof Uint8Array) return bytes;
  if (Array.isArray(bytes) || ArrayBuffer.isView(bytes)) return new Uint8Array(bytes);
  if (bytes instanceof ArrayBuffer) return new Uint8Array(bytes);
  return new Uint8Array(0);
}

/** Hexadecimal contiguo ('F0002032'). */
export function compactHex(bytes) {
  let out = '';
  for (const b of asBytes(bytes)) out += toHexPair(b);
  return out;
}

/** Hexadecimal separado por espacios ('F0 00 20 32'). */
export function spacedHex(bytes) {
  const out = [];
  for (const b of asBytes(bytes)) out.push(toHexPair(b));
  return out.join(' ');
}

/**
 * Volcado hexadecimal clasico con columna de offset, pares hex y ASCII.
 */
export function hexDump(bytes, { bytesPerLine = 16 } = {}) {
  const data = asBytes(bytes);
  if (data.length === 0) return '';
  const per = Math.max(1, Math.floor(bytesPerLine));
  const half = per / 2;
  const offsetWidth = Math.max(8, data.length.toString(16).length);
  const lines = [];

  for (let start = 0; start < data.length; start += per) {
    const row = [];
    const ascii = [];
    for (let i = 0; i < per; i++) {
      const idx = start + i;
      if (idx < data.length) {
        const b = data[idx];
        row.push(toHexPair(b));
        ascii.push(b >= ASCII_START && b <= ASCII_END ? String.fromCharCode(b) : '.');
      } else {
        row.push('  ');
        ascii.push(' ');
      }
    }
    const hexPart = row.slice(0, half).join(' ');
    const hexPart2 = row.slice(half).join(' ');
    const offset = start.toString(16).padStart(offsetWidth, '0');
    lines.push(`${offset}  ${hexPart}  ${hexPart2}  |${ascii.join('')}|`);
  }
  return lines.join('\n');
}

/** Tamano en bytes normalizado. */
export function byteCount(bytes) {
  return asBytes(bytes).length;
}
