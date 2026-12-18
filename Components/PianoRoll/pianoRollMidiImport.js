/**
 * ABDShared — Components/PianoRoll/pianoRollMidiImport.js
 * Clean-room Standard MIDI File (Type 0/1) parser, encoder, and multi-track/channel picker.
 * Strictly < 185 lines. 0 #hex/rgb literals.
 */

const TARGET_PPQ = 96;
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));

function readVlq(u8, posRef) {
  let val = 0;
  for (let i = 0; i < 4 && posRef.i < u8.length; i++) {
    const b = u8[posRef.i++];
    val = (val << 7) | (b & 0x7f);
    if ((b & 0x80) === 0) break;
  }
  return val;
}

function writeVlq(out, v) {
  let buf = v & 0x7f;
  while ((v >>= 7) > 0) { buf = (buf << 8) | ((v & 0x7f) | 0x80); }
  while (true) {
    out.push(buf & 0xff);
    if ((buf & 0x80) !== 0) buf >>= 8; else break;
  }
}

export function parseMidiFileToTracks(bytes) {
  const u8 = bytes instanceof Uint8Array ? bytes : new Uint8Array(bytes || 0);
  if (u8.length < 14 || u8[0] !== 0x4d || u8[1] !== 0x54 || u8[2] !== 0x68 || u8[3] !== 0x64) {
    return { bpm: 120, tracks: [] };
  }
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  const numTracks = dv.getUint16(10, false);
  const rawPpq = Math.max(1, dv.getUint16(12, false) & 0x7fff);
  const scale = TARGET_PPQ / rawPpq;
  let pos = 8 + dv.getUint32(4, false);
  let bpm = 120;
  const buckets = new Map();

  for (let tr = 0; tr < numTracks && pos + 8 <= u8.length; tr++) {
    if (u8[pos] !== 0x4d || u8[pos + 1] !== 0x54 || u8[pos + 2] !== 0x72 || u8[pos + 3] !== 0x6b) break;
    const len = dv.getUint32(pos + 4, false);
    const end = Math.min(u8.length, pos + 8 + len);
    const p = { i: pos + 8 };
    let tick = 0, running = 0, trName = '';
    const active = new Map();

    while (p.i < end) {
      tick += readVlq(u8, p);
      if (p.i >= end) break;
      let status = u8[p.i];
      if ((status & 0x80) !== 0) { p.i++; if (status < 0xf0) running = status; }
      else status = running;

      if (status === 0xff) {
        const metaType = u8[p.i++] ?? 0;
        const mLen = readVlq(u8, p);
        if (metaType === 0x51 && mLen === 3 && p.i + 2 < end) {
          const us = (u8[p.i] << 16) | (u8[p.i + 1] << 8) | u8[p.i + 2];
          if (us > 0) bpm = clamp(Math.round(60000000 / us), 40, 240);
        } else if (metaType === 0x03 && mLen > 0) {
          trName = new TextDecoder().decode(u8.subarray(p.i, Math.min(end, p.i + mLen))).trim();
        }
        p.i += mLen;
      } else if (status === 0xf0 || status === 0xf7) {
        p.i += readVlq(u8, p);
      } else {
        const type = status & 0xf0, ch = status & 0x0f;
        const d1 = u8[p.i++] ?? 0;
        const d2 = (type === 0xc0 || type === 0xd0) ? 0 : (u8[p.i++] ?? 0);
        const scaledTick = Math.round(tick * scale);
        if (type === 0x90 && d2 > 0) {
          const k = `${ch}:${d1}`;
          const arr = active.get(k) || [];
          arr.push({ startTick: scaledTick, velocity: clamp(d2, 1, 127) });
          active.set(k, arr);
        } else if (type === 0x80 || (type === 0x90 && d2 === 0)) {
          const k = `${ch}:${d1}`;
          const start = active.get(k)?.shift();
          if (start) {
            const bKey = `${tr}:${ch}`;
            if (!buckets.has(bKey)) buckets.set(bKey, { trackIndex: tr, channel: ch, name: trName, notes: [] });
            buckets.get(bKey).notes.push({
              midiNote: d1, startTick: start.startTick,
              durationTicks: Math.max(1, scaledTick - start.startTick), velocity: start.velocity,
            });
          }
        }
      }
    }
    pos = end;
  }

  const tracks = [];
  for (const b of buckets.values()) {
    if (!b.notes.length) continue;
    b.notes.sort((a, c) => a.startTick - c.startTick || a.midiNote - c.midiNote);
    const maxEnd = b.notes.reduce((m, n) => Math.max(m, n.startTick + n.durationTicks), TARGET_PPQ * 4);
    const labelBase = b.name ? `${b.name} · ` : '';
    tracks.push({
      id: `t${b.trackIndex}_c${b.channel}`,
      label: `${labelBase}Tr ${b.trackIndex + 1} · Ch ${b.channel + 1} (${b.notes.length})`,
      trackIndex: b.trackIndex, channel: b.channel,
      bars: clamp(Math.ceil(maxEnd / (TARGET_PPQ * 4)), 1, 32),
      notes: b.notes.slice(0, 4096),
    });
  }
  return { bpm, tracks };
}

export function encodeNotesToMidiBytes(notes, name = 'Sequence', bpm = 120, ppq = TARGET_PPQ) {
  const safePpq = ppq === 480 ? 480 : TARGET_PPQ;
  const us = Math.round(60000000 / clamp(Math.round(Number(bpm) || 120), 40, 240));
  const title = Array.from(new TextEncoder().encode(String(name || 'Sequence').slice(0, 64)));
  const events = [
    { tick: 0, bytes: [0xff, 0x03, title.length, ...title] },
    { tick: 0, bytes: [0xff, 0x51, 0x03, (us >> 16) & 0xff, (us >> 8) & 0xff, us & 0xff] },
  ];
  for (const n of Array.isArray(notes) ? notes : []) {
    const note = clamp(Math.round(Number(n.midiNote) || 0), 0, 127);
    const vel = clamp(Math.round(Number(n.velocity) || 100), 1, 127);
    const st = Math.max(0, Math.round(Number(n.startTick) || 0));
    const dur = Math.max(1, Math.round(Number(n.durationTicks) || 1));
    events.push({ tick: st, bytes: [0x90, note, vel] });
    events.push({ tick: st + dur, bytes: [0x80, note, 0x00] });
  }
  events.sort((a, b) => a.tick - b.tick);
  const trk = [];
  let last = 0;
  for (const ev of events) {
    writeVlq(trk, Math.max(0, ev.tick - last));
    last = ev.tick;
    for (const b of ev.bytes) trk.push(b);
  }
  writeVlq(trk, 0);
  trk.push(0xff, 0x2f, 0x00);
  const out = new Uint8Array(22 + trk.length);
  out.set([0x4d, 0x54, 0x68, 0x64, 0, 0, 0, 6, 0, 0, 0, 1, (safePpq >> 8) & 0xff, safePpq & 0xff], 0);
  const len = trk.length;
  out.set([0x4d, 0x54, 0x72, 0x6b, (len >>> 24) & 0xff, (len >>> 16) & 0xff, (len >>> 8) & 0xff, len & 0xff], 14);
  out.set(trk, 22);
  return out;
}

export function openMidiTrackPicker(hostEl, parsed, locale, onChoose) {
  const tracks = parsed?.tracks || [];
  if (tracks.length === 0) return;
  if (tracks.length === 1 || !hostEl) { onChoose(tracks[0]); return; }
  hostEl.querySelector('.abd-midi-track-picker')?.remove();
  const es = String(locale || '').toLowerCase().startsWith('es');
  const box = document.createElement('div');
  box.className = 'abd-midi-track-picker';
  const title = document.createElement('span');
  title.className = 'abd-midi-picker-title';
  title.textContent = es ? 'Elige pista/canal MIDI:' : 'Select MIDI track/channel:';
  const sel = document.createElement('select');
  sel.className = 'abd-pr-select';
  tracks.forEach((t, idx) => {
    const o = document.createElement('option');
    o.value = String(idx); o.textContent = t.label;
    sel.appendChild(o);
  });
  const mergeOpt = document.createElement('option');
  mergeOpt.value = 'merge';
  mergeOpt.textContent = es ? `Mezclar todas (${tracks.length})` : `Merge all (${tracks.length})`;
  sel.appendChild(mergeOpt);
  const okBtn = document.createElement('button');
  okBtn.type = 'button'; okBtn.className = 'abd-pr-btn is-active';
  okBtn.textContent = es ? 'Cargar' : 'Load';
  okBtn.addEventListener('click', () => {
    box.remove();
    if (sel.value === 'merge') {
      const notes = tracks.flatMap((t) => t.notes).sort((a, b) => a.startTick - b.startTick).slice(0, 4096);
      const bars = tracks.reduce((m, t) => Math.max(m, t.bars), 1);
      onChoose({ id: 'merged', label: mergeOpt.textContent, trackIndex: 0, channel: 0, bars, notes });
    } else {
      onChoose(tracks[Number(sel.value) || 0]);
    }
  });
  const cancelBtn = document.createElement('button');
  cancelBtn.type = 'button'; cancelBtn.className = 'abd-pr-btn';
  cancelBtn.textContent = es ? 'Cancelar' : 'Cancel';
  cancelBtn.addEventListener('click', () => box.remove());
  box.append(title, sel, okBtn, cancelBtn);
  hostEl.appendChild(box);
}
