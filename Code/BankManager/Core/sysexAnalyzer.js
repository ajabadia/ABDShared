/**
 * @file sysexAnalyzer.js
 * @brief Analizador agnostico de cabeceras SysEx, fabricante MIDI, modelo de contrato y rango 7-bit.
 */

const STD_MANUFACTURERS = {
  '40': 'Kawai',
  '41': 'Roland',
  '42': 'Korg',
  '43': 'Yamaha',
  '44': 'Casio',
  '47': 'Akai',
  '52': 'Zoom',
  '7E': 'Universal Non-RealTime',
  '7F': 'Universal RealTime',
  '00 20 29': 'Novation',
  '00 20 32': 'Behringer',
  '00 20 33': 'Access',
  '00 20 6B': 'Arturia',
  '00 21 09': 'Native Instruments',
};

function toBytes(input) {
  if (input instanceof Uint8Array) return input;
  if (Array.isArray(input) || ArrayBuffer.isView(input)) return new Uint8Array(input);
  if (input instanceof ArrayBuffer) return new Uint8Array(input);
  return new Uint8Array(0);
}

function hexByte(b) {
  return b.toString(16).padStart(2, '0').toUpperCase();
}

function matchContract(bytes, contracts) {
  for (const c of contracts || []) {
    const mfr = c?.sysexManufacturerId;
    if (!Array.isArray(mfr) || !mfr.length || bytes.length < 2 + mfr.length) continue;
    let ok = true;
    for (let i = 0; i < mfr.length; i += 1) {
      if (bytes[1 + i] !== mfr[i]) { ok = false; break; }
    }
    if (!ok) continue;
    const mid = c.sysexModelId;
    if (mid) {
      if (bytes.length <= mid.offset || !Array.isArray(mid.values) || !mid.values.includes(bytes[mid.offset])) continue;
      if (Array.isArray(mid.multiByte) && mid.multiByte.length) {
        if (bytes.length <= mid.offset + mid.multiByte.length) continue;
        let mOk = true;
        for (let j = 0; j < mid.multiByte.length; j += 1) {
          if (bytes[mid.offset + 1 + j] !== mid.multiByte[j]) { mOk = false; break; }
        }
        if (!mOk) continue;
      }
    }
    return c;
  }
  return null;
}

/**
 * Inspecciona una trama SysEx (o payload crudo) devolviendo metadatos y offsets > 0x7F.
 */
export function analyzeSysexHeader(input, contracts = []) {
  const bytes = toBytes(input);
  const byteLength = bytes.length;
  const isSysex = byteLength >= 3 && bytes[0] === 0xf0 && bytes[byteLength - 1] === 0xf7;
  if (!isSysex) {
    return {
      isSysex: false,
      byteLength,
      manufacturerBytes: [],
      manufacturerHex: '',
      manufacturerName: '',
      deviceId: null,
      commandByte: null,
      matchedModelId: '',
      matchedDisplayName: '',
      invalidOffsets: [],
    };
  }

  const mfrLen = bytes[1] === 0x00 && byteLength >= 5 ? 3 : 1;
  const manufacturerBytes = Array.from(bytes.subarray(1, 1 + mfrLen));
  const manufacturerHex = manufacturerBytes.map(hexByte).join(' ');
  const postIdx = 1 + mfrLen;
  const deviceId = postIdx < byteLength - 1 ? bytes[postIdx] : null;
  const commandByte = postIdx + 1 < byteLength - 1 ? bytes[postIdx + 1] : null;
  const matched = matchContract(bytes, contracts);

  const invalidOffsets = [];
  for (let i = 1; i < byteLength - 1; i += 1) {
    if (bytes[i] > 0x7f) invalidOffsets.push(i);
  }

  return {
    isSysex: true,
    byteLength,
    manufacturerBytes,
    manufacturerHex,
    manufacturerName: matched?.manufacturer || STD_MANUFACTURERS[manufacturerHex] || `Unknown (${manufacturerHex})`,
    deviceId,
    commandByte,
    matchedModelId: matched?.modelId || '',
    matchedDisplayName: matched?.displayName || '',
    invalidOffsets,
  };
}
