/**
 * @file midiSmfExport.js
 * @brief Codificador puro de Standard MIDI File (SMF Type 0) con eventos SysEx.
 */

function toBytes(msg) {
  if (msg instanceof Uint8Array) return msg;
  if (Array.isArray(msg) || ArrayBuffer.isView(msg)) return new Uint8Array(msg);
  if (msg instanceof ArrayBuffer) return new Uint8Array(msg);
  return new Uint8Array(0);
}

/**
 * Codifica un entero sin signo en formato Variable-Length Quantity (VLQ) SMF.
 */
export function encodeVarLen(value) {
  let v = Math.max(0, Math.floor(Number(value) || 0));
  const out = [v & 0x7f];
  v >>= 7;
  while (v > 0) {
    out.unshift((v & 0x7f) | 0x80);
    v >>= 7;
  }
  return out;
}

function normalizeSysexPayload(raw) {
  const bytes = toBytes(raw);
  if (!bytes.length) return null;
  if (bytes[0] === 0xf0) return bytes.subarray(1);
  const out = new Uint8Array(bytes.length + 1);
  out.set(bytes, 0);
  out[bytes.length] = 0xf7;
  return out;
}

/**
 * Empaqueta uno o varios mensajes SysEx en un fichero MIDI estandar Type 0.
 */
export function encodeSysexToSmf(messages, { ticksPerQuarter = 480, deltaTicks = 240 } = {}) {
  const list = (Array.isArray(messages) ? messages : [messages])
    .map(normalizeSysexPayload)
    .filter((m) => m && m.length > 0);

  const trackBytes = [];
  for (let i = 0; i < list.length; i += 1) {
    const payload = list[i];
    const delta = encodeVarLen(i === 0 ? 0 : deltaTicks);
    const lenVlq = encodeVarLen(payload.length);
    trackBytes.push(...delta, 0xf0, ...lenVlq, ...payload);
  }
  trackBytes.push(0x00, 0xff, 0x2f, 0x00);

  const header = [
    0x4d, 0x54, 0x68, 0x64,
    0x00, 0x00, 0x00, 0x06,
    0x00, 0x00,
    0x00, 0x01,
    (ticksPerQuarter >> 8) & 0xff, ticksPerQuarter & 0xff,
  ];
  const trkLen = trackBytes.length;
  const trkHeader = [
    0x4d, 0x54, 0x72, 0x6b,
    (trkLen >> 24) & 0xff, (trkLen >> 16) & 0xff, (trkLen >> 8) & 0xff, trkLen & 0xff,
  ];

  const out = new Uint8Array(header.length + trkHeader.length + trackBytes.length);
  out.set(header, 0);
  out.set(trkHeader, header.length);
  out.set(trackBytes, header.length + trkHeader.length);
  return out;
}
