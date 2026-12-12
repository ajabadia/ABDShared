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

function readVarLen(bytes, pos, end) {
  let val = 0;
  let cur = pos;
  while (cur < end) {
    const b = bytes[cur];
    cur += 1;
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return { val, next: cur };
}

/**
 * Extrae mensajes SysEx completos (F0 ... F7) desde un Standard MIDI File (.mid).
 */
export function extractSysexFromSmf(raw) {
  const bytes = toBytes(raw);
  if (bytes.length < 14 || bytes[0] !== 0x4d || bytes[1] !== 0x54 || bytes[2] !== 0x68 || bytes[3] !== 0x64) return [];
  const hdrLen = ((bytes[4] << 24) | (bytes[5] << 16) | (bytes[6] << 8) | bytes[7]) >>> 0;
  let pos = 8 + hdrLen;
  const frames = [];
  while (pos + 8 <= bytes.length) {
    const isTrk = bytes[pos] === 0x4d && bytes[pos + 1] === 0x54 && bytes[pos + 2] === 0x72 && bytes[pos + 3] === 0x6b;
    const len = ((bytes[pos + 4] << 24) | (bytes[pos + 5] << 16) | (bytes[pos + 6] << 8) | bytes[pos + 7]) >>> 0;
    const end = Math.min(bytes.length, pos + 8 + len);
    pos += 8;
    if (!isTrk) { pos = end; continue; }
    let running = 0;
    while (pos < end) {
      const dt = readVarLen(bytes, pos, end);
      pos = dt.next;
      if (pos >= end) break;
      let status = bytes[pos];
      if (status < 0x80) { status = running; } else { pos += 1; if (status < 0xf0) running = status; }
      if (status === 0xf0 || status === 0xf7) {
        const l = readVarLen(bytes, pos, end);
        pos = l.next;
        const payEnd = Math.min(end, pos + l.val);
        const body = bytes.subarray(pos, payEnd);
        pos = payEnd;
        if (status === 0xf0 && body.length > 0) {
          const msg = new Uint8Array(body.length + (body[body.length - 1] === 0xf7 ? 1 : 2));
          msg[0] = 0xf0; msg.set(body, 1); msg[msg.length - 1] = 0xf7;
          frames.push(msg);
        }
      } else if (status === 0xff) {
        if (pos < end) pos += 1;
        const l = readVarLen(bytes, pos, end);
        pos = Math.min(end, l.next + l.val);
      } else {
        const type = status & 0xf0;
        pos += (type === 0xc0 || type === 0xd0) ? 1 : 2;
      }
    }
    pos = end;
  }
  return frames;
}
