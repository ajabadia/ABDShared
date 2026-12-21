/**
 * ABDShared -- Components/MidiMonitor/midiMonitorDecoder.js
 * Pure MIDI byte & event decoder for MidiMonitorModal.
 * Strictly < 150 lines. Zero DOM dependencies.
 */

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

const CC_NAMES = {
  0: 'Bank MSB', 1: 'Mod Wheel', 2: 'Breath', 4: 'Foot Ctrl', 5: 'Portamento',
  6: 'Data MSB', 7: 'Volume', 10: 'Pan', 11: 'Expression', 32: 'Bank LSB',
  38: 'Data LSB', 64: 'Sustain', 65: 'Portamento Sw', 66: 'Sostenuto',
  67: 'Soft Pedal', 71: 'Resonance', 72: 'Release', 73: 'Attack', 74: 'Cutoff',
  91: 'Reverb', 93: 'Chorus', 98: 'NRPN LSB', 99: 'NRPN MSB',
  100: 'RPN LSB', 101: 'RPN MSB', 120: 'All Sound Off',
  121: 'Reset All Ctrl', 123: 'All Notes Off',
};

const MFR_NAMES = {
  0x01: 'Sequential', 0x18: 'E-mu', 0x41: 'Roland', 0x42: 'Korg',
  0x43: 'Yamaha', 0x44: 'Casio', 0x7e: 'Universal NRT', 0x7f: 'Universal RT',
};

export function midiNoteLabel(note) {
  const n = Math.max(0, Math.min(127, Math.round(Number(note) || 0)));
  return `${NOTE_NAMES[n % 12]}${Math.floor(n / 12) - 1}`;
}

export function formatHexBytes(bytes, maxLen = 12) {
  if (!bytes || !bytes.length) return '';
  const list = [];
  const lim = Math.min(bytes.length, maxLen);
  for (let i = 0; i < lim; i += 1) {
    list.push((bytes[i] & 0xff).toString(16).toUpperCase().padStart(2, '0'));
  }
  return bytes.length > maxLen ? `${list.join(' ')} …` : list.join(' ');
}

function detectSysExMfr(bytes) {
  if (bytes.length < 3) return 'SysEx';
  if (bytes[1] === 0x00 && bytes.length >= 4) {
    if (bytes[2] === 0x20 && bytes[3] === 0x33) return 'Access';
    if (bytes[2] === 0x20 && bytes[3] === 0x32) return 'Behringer';
    return `Ext ${formatHexBytes([bytes[1], bytes[2], bytes[3]], 3)}`;
  }
  return MFR_NAMES[bytes[1]] || `Mfr 0x${bytes[1].toString(16).toUpperCase().padStart(2, '0')}`;
}

export function decodeMidiMessage(rawBytes, meta = {}) {
  const bytes = rawBytes instanceof Uint8Array ? rawBytes : Uint8Array.from(rawBytes || []);
  const dir = meta.dir === 'out' || meta.dir === 'int' ? meta.dir : 'in';
  const source = String(meta.source || '').slice(0, 24);
  const tsMs = Number.isFinite(meta.tsMs) ? meta.tsMs : Date.now();
  const hex = formatHexBytes(bytes);
  if (!bytes.length) {
    return { tsMs, dir, source, ch: null, category: 'sys', type: 'EMPTY', summary: '—', hex: '', bytes };
  }

  const s = bytes[0] & 0xff;
  if (s === 0xf0) {
    const mfr = detectSysExMfr(bytes);
    return { tsMs, dir, source, ch: null, category: 'sysex', type: 'SYSEX', summary: `${mfr} (${bytes.length} B)`, hex, bytes };
  }
  if (s >= 0xf8) {
    const rtNames = { 0xf8: 'Clock', 0xfa: 'Start', 0xfb: 'Continue', 0xfc: 'Stop', 0xfe: 'Active Sensing', 0xff: 'Reset' };
    return { tsMs, dir, source, ch: null, category: 'clock', type: 'RT', summary: rtNames[s] || `0x${s.toString(16)}`, hex, bytes };
  }

  const hi = s & 0xf0;
  const ch = (s & 0x0f) + 1;
  const d1 = bytes.length > 1 ? (bytes[1] & 0x7f) : 0;
  const d2 = bytes.length > 2 ? (bytes[2] & 0x7f) : 0;

  if (hi === 0x90 && d2 > 0) {
    return { tsMs, dir, source, ch, category: 'note', type: 'NOTE ON', summary: `${midiNoteLabel(d1)} (${d1}) vel ${d2}`, hex, bytes };
  }
  if (hi === 0x80 || (hi === 0x90 && d2 === 0)) {
    return { tsMs, dir, source, ch, category: 'note', type: 'NOTE OFF', summary: `${midiNoteLabel(d1)} (${d1})`, hex, bytes };
  }
  if (hi === 0xa0) {
    return { tsMs, dir, source, ch, category: 'expr', type: 'POLY AT', summary: `${midiNoteLabel(d1)} = ${d2}`, hex, bytes };
  }
  if (hi === 0xb0) {
    const name = CC_NAMES[d1] ? ` ${CC_NAMES[d1]}` : '';
    return { tsMs, dir, source, ch, category: 'cc', type: 'CC', summary: `CC ${d1}${name} = ${d2}`, hex, bytes };
  }
  if (hi === 0xc0) {
    return { tsMs, dir, source, ch, category: 'cc', type: 'PC', summary: `Program ${d1 + 1} (${d1})`, hex, bytes };
  }
  if (hi === 0xd0) {
    return { tsMs, dir, source, ch, category: 'expr', type: 'AFTERTOUCH', summary: `Pressure ${d1} (${Math.round((d1 / 127) * 100)}%)`, hex, bytes };
  }
  if (hi === 0xe0) {
    const raw14 = ((d2 << 7) | d1) - 8192;
    const norm = (raw14 / 8192).toFixed(2);
    return { tsMs, dir, source, ch, category: 'expr', type: 'PITCH BEND', summary: `${raw14 >= 0 ? '+' : ''}${raw14} (${norm})`, hex, bytes };
  }
  return { tsMs, dir, source, ch: null, category: 'sys', type: 'SYS', summary: `Status 0x${s.toString(16).toUpperCase()}`, hex, bytes };
}

export function formatTimestamp(tsMs, originMs) {
  const rel = Math.max(0, (tsMs || 0) - (originMs || 0));
  const min = Math.floor(rel / 60000) % 60;
  const sec = Math.floor(rel / 1000) % 60;
  const ms = Math.floor(rel % 1000);
  return `${String(min).padStart(2, '0')}:${String(sec).padStart(2, '0')}.${String(ms).padStart(3, '0')}`;
}

export function formatMidiMonitorText(entries, originMs = 0) {
  return (entries || []).map((e) => {
    const t = formatTimestamp(e.tsMs, originMs);
    const ch = e.ch ? `CH${String(e.ch).padStart(2, '0')}` : '----';
    return `${t}\t${e.dir.toUpperCase()}\t${ch}\t${e.type}\t${e.summary}\t[${e.hex}]`;
  }).join('\n');
}
