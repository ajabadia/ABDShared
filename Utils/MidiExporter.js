/**
 * @file MidiExporter.js
 * @brief Codificador puro Standard MIDI File (SMF Type 1) multitrack en Uint8Array.
 */

function writeVarLen(val) {
  let v = Math.max(0, Math.floor(val));
  const out = [v & 0x7f];
  while ((v >>= 7) > 0) out.unshift((v & 0x7f) | 0x80);
  return out;
}

function pushStr(arr, s) {
  for (let i = 0; i < s.length; ++i) arr.push(s.charCodeAt(i) & 0x7f);
}

function pushU16(arr, v) { arr.push((v >> 8) & 0xff, v & 0xff); }
function pushU32(arr, v) { arr.push((v >>> 24) & 0xff, (v >>> 16) & 0xff, (v >>> 8) & 0xff, v & 0xff); }

function buildChunk(tag, body) {
  const res = [];
  pushStr(res, tag);
  pushU32(res, body.length);
  for (let i = 0; i < body.length; ++i) res.push(body[i]);
  return res;
}

export function encodeMidiFileType1({ ppq = 96, bpm = 120, tracks = [] } = {}) {
  const safePpq = Math.max(24, Math.min(960, Math.round(ppq || 96)));
  const safeBpm = Math.max(20, Math.min(300, Number(bpm || 120)));
  const usPerBeat = Math.round(60_000_000 / safeBpm);

  const tempoBody = [
    0x00, 0xff, 0x51, 0x03, (usPerBeat >> 16) & 0xff, (usPerBeat >> 8) & 0xff, usPerBeat & 0xff,
    0x00, 0xff, 0x58, 0x04, 0x04, 0x02, 0x18, 0x08,
    0x00, 0xff, 0x2f, 0x00,
  ];
  const chunks = [buildChunk('MTrk', tempoBody)];

  for (const tr of tracks || []) {
    const ch = Math.max(0, Math.min(15, Math.round((tr?.channel1to16 || 1) - 1)));
    const trName = String(tr?.name || 'Track');
    const events = [];

    for (const n of tr?.notes || []) {
      const start = Math.max(0, Math.round(n.startTick));
      const dur = Math.max(1, Math.round(n.durationTicks || 24));
      const midi = Math.max(0, Math.min(127, Math.round(n.midiNote)));
      const vel = Math.max(1, Math.min(127, Math.round(n.velocity || 100)));
      events.push({ tick: start, kind: 1, note: midi, vel });
      events.push({ tick: start + dur, kind: 0, note: midi, vel: 0 });
    }
    events.sort((a, b) => (a.tick !== b.tick ? a.tick - b.tick : a.kind - b.kind));

    const nameLen = Math.min(64, trName.length);
    const body = [0x00, 0xff, 0x03, nameLen];
    for (let i = 0; i < nameLen; ++i) body.push(trName.charCodeAt(i) & 0x7f);

    let prevTick = 0;
    for (const ev of events) {
      const delta = Math.max(0, ev.tick - prevTick);
      prevTick = ev.tick;
      body.push(...writeVarLen(delta));
      body.push((ev.kind === 1 ? 0x90 : 0x80) | ch, ev.note, ev.vel);
    }
    body.push(0x00, 0xff, 0x2f, 0x00);
    chunks.push(buildChunk('MTrk', body));
  }

  const hdr = [];
  pushStr(hdr, 'MThd');
  pushU32(hdr, 6);
  pushU16(hdr, 1);
  pushU16(hdr, chunks.length);
  pushU16(hdr, safePpq);

  const totalLen = hdr.length + chunks.reduce((s, c) => s + c.length, 0);
  const out = new Uint8Array(totalLen);
  out.set(hdr, 0);
  let off = hdr.length;
  for (const c of chunks) {
    out.set(c, off);
    off += c.length;
  }
  return out;
}
