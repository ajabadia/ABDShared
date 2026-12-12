/**
 * @file contractSysexUnpack.js
 * @brief Desempaquetado SysEx por especificación de modelo (Casio CZ, Roland D-50, Juno-106).
 * Strictly < 200 lines.
 */

import { decodeNibble } from '../Contracts/SysEx/codec.ts';

function findF7(bytes, from) {
  for (let i = from; i < bytes.length; i += 1) {
    if (bytes[i] === 0xF7) return i;
  }
  return bytes.length;
}

function stripSysexWrapper(bytes, headerLen) {
  const f7 = findF7(bytes, headerLen);
  return bytes.subarray(headerLen, f7 > headerLen ? f7 : bytes.length);
}

/**
 * Casio CZ-101/1000/5000/1:
 *   Single dump: F0 44 00 00 <modelId> 0x10 <ch> [nibbles] [checksum] F7
 *   Header = 7 bytes (offset 4=modelId, offset 5=cmd 0x10, offset 6=channel).
 *   Checksum = 1 byte before F7. Nibbles decode 2-in→1-out.
 *   Si ya son 128 bytes crudos (sin F0..F7), se devuelven sin alterar.
 */
function unpackCasioCZ(bytes) {
  if (bytes.length === 128 && bytes[0] !== 0xF0) return bytes;
  const hdrLen = 7;
  if (bytes.length < hdrLen + 3) return bytes;
  const payload = stripSysexWrapper(bytes, hdrLen);
  const data = payload.length > 0 ? payload.subarray(0, payload.length - 1) : payload;
  return decodeNibble(data);
}

/**
 * Roland D-50 / D-550 DT1: F0 41 [device] 14 12 [addr3] [data...] [checksum] F7.
 * Localiza 14 12 tras F0 41 y descarta dirección (3 bytes) + checksum.
 */
function unpackRolandD50(bytes) {
  let hdrLen = null;
  for (let i = 1; i < bytes.length - 1; i += 1) {
    if (bytes[i] === 0x14 && bytes[i + 1] === 0x12) {
      hdrLen = i + 2;
      break;
    }
  }
  if (hdrLen === null) return stripSysexWrapper(bytes, 1);
  const payload = stripSysexWrapper(bytes, hdrLen);
  const data = payload.length > 4 ? payload.subarray(3, payload.length - 1) : payload;
  return data;
}

/**
 * Roland Juno-106 / HS-60:
 *   Single patch: F0 41 30 <ch> [18 bytes] F7       (NO checksum, hdrLen=4)
 *   Bulk dump:    F0 41 30 02 01 [data] [checksum] F7 (hdrLen=5, quita checksum)
 */
function unpackRolandJuno106(bytes) {
  if (
    bytes.length === 23 &&
    bytes[0] === 0xF0 && bytes[1] === 0x41 && bytes[2] === 0x30 &&
    bytes[bytes.length - 1] === 0xF7 &&
    !(bytes[3] === 0x02 && bytes[4] === 0x01)
  ) {
    return bytes.subarray(4, bytes.length - 1);
  }
  if (
    bytes.length >= 9 &&
    bytes[0] === 0xF0 && bytes[1] === 0x41 && bytes[2] === 0x30 &&
    bytes[3] === 0x02 && bytes[4] === 0x01 &&
    bytes[bytes.length - 1] === 0xF7
  ) {
    return bytes.subarray(5, bytes.length - 2);
  }
  return stripSysexWrapper(bytes, 1);
}

export function unpackSysExBySpec(rawBytes, specId) {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : new Uint8Array(rawBytes || []);
  if (!bytes.length || bytes[0] !== 0xF0) return bytes;

  switch (specId) {
    case 'casio_cz101':
      return unpackCasioCZ(bytes);
    case 'roland_d50':
      return unpackRolandD50(bytes);
    case 'roland_juno106':
      return unpackRolandJuno106(bytes);
    default:
      return stripSysexWrapper(bytes, 1);
  }
}
