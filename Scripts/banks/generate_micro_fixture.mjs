#!/usr/bin/env node
/**
 * @file generate_micro_fixture.mjs
 * @brief Generador clean-room de micro-fixtures .abdbank (< 50 KB) ZIP_STORED para CI offline.
 */

import fs from 'node:fs';
import path from 'node:path';
import process from 'node:process';
import { isCliMain } from '../lib/cliUtils.mjs';

const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let i = 0; i < 256; i += 1) {
    let c = i;
    for (let k = 0; k < 8; k += 1) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[i] = c >>> 0;
  }
  return t;
})();

function crc32(bytes) {
  let c = 0xffffffff;
  for (let i = 0; i < bytes.length; i += 1) c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

export function buildDeterministicPcmWav(sampleCount = 64, sampleRate = 32000) {
  const dataBytes = sampleCount * 2;
  const buf = new ArrayBuffer(44 + dataBytes);
  const v = new DataView(buf);
  const writeStr = (off, s) => { for (let i = 0; i < s.length; i += 1) v.setUint8(off + i, s.charCodeAt(i)); };
  writeStr(0, 'RIFF');
  v.setUint32(4, 36 + dataBytes, true);
  writeStr(8, 'WAVEfmt ');
  v.setUint32(16, 16, true);
  v.setUint16(20, 1, true);
  v.setUint16(22, 1, true);
  v.setUint32(24, sampleRate, true);
  v.setUint32(28, sampleRate * 2, true);
  v.setUint16(32, 2, true);
  v.setUint16(34, 16, true);
  writeStr(36, 'data');
  v.setUint32(40, dataBytes, true);
  for (let i = 0; i < sampleCount; i += 1) {
    const sample = Math.round(Math.sin((2 * Math.PI * i) / sampleCount) * 16000);
    v.setInt16(44 + i * 2, sample, true);
  }
  return new Uint8Array(buf);
}

export function packZipStored(entries) {
  const enc = new TextEncoder();
  const localParts = [];
  const centralParts = [];
  let offset = 0;
  for (const [name, raw] of entries) {
    const nameBytes = enc.encode(name);
    const data = raw instanceof Uint8Array ? raw : enc.encode(String(raw));
    const crc = crc32(data);
    const lh = new ArrayBuffer(30 + nameBytes.length);
    const lv = new DataView(lh);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, data.length, true);
    lv.setUint32(22, data.length, true);
    lv.setUint16(26, nameBytes.length, true);
    new Uint8Array(lh, 30).set(nameBytes);
    localParts.push(new Uint8Array(lh), data);

    const ch = new ArrayBuffer(46 + nameBytes.length);
    const cv = new DataView(ch);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, data.length, true);
    cv.setUint32(24, data.length, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint32(42, offset, true);
    new Uint8Array(ch, 46).set(nameBytes);
    centralParts.push(new Uint8Array(ch));
    offset += lh.byteLength + data.length;
  }
  const centralSize = centralParts.reduce((s, p) => s + p.length, 0);
  const eocd = new ArrayBuffer(22);
  const ev = new DataView(eocd);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(8, entries.length, true);
  ev.setUint16(10, entries.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  const all = [...localParts, ...centralParts, new Uint8Array(eocd)];
  const out = new Uint8Array(all.reduce((s, p) => s + p.length, 0));
  let pos = 0;
  for (const part of all) { out.set(part, pos); pos += part.length; }
  return out;
}

export function buildMicroFixtureManifest({ bankName = 'CI Micro Fixture', targetHardwareFamily = 'ABDSynths-CI' } = {}) {
  const env = { t1Ms: 5, t2Ms: 40, t3Ms: 120, t4Ms: 180, l0: 0, l1: 1, l2: 0.7, l3: 0.5, l4: 0 };
  return {
    schemaVersion: '1.0.0',
    formatId: 'abd_structured_rompler',
    bankName,
    author: 'ABDSynths CI',
    targetHardwareFamily,
    wavePool: [
      { id: 'w_0000', name: 'CI Sine PCM', sourceKind: 'pcm_zone', stereo: false, assetUriLeft: 'samples/w_0000.wav', playMode: 'forward', rootKey: 60, loopStartFrame: 0, loopEndFrame: 63 },
      { id: 'w_0001', name: 'CI Saw VA', sourceKind: 'va_osc', stereo: false, playMode: 'forward', rootKey: 60 },
    ],
    tones: [
      {
        id: 'tone_001',
        name: 'CI Lead',
        category: 'Lead',
        categoryId: 1,
        structureMode: 'parallel',
        outputCharacter: 'hd_studio',
        partials: [{
          slot: 1, enabled: true, sourceKind: 'pcm_zone', waveId: 'w_0000',
          coarseSemitones: 0, fineCents: 0, levelDb: 0, pan: 0,
          filterModel: 'svf_clean', filterType: 'lpf24', cutoffHz: 6000, resonance: 0.2,
          pitchEnv4T4L: env, filterEnv4T4L: env, ampEnv4T4L: env,
        }],
      },
      {
        id: 'tone_002',
        name: 'CI Bass',
        category: 'Bass',
        categoryId: 2,
        structureMode: 'parallel',
        partials: [{
          slot: 1, enabled: true, sourceKind: 'va_osc', waveId: 'w_0001', vaShape: 'saw',
          coarseSemitones: 0, fineCents: 0, levelDb: -1, pan: 0,
          filterModel: 'ladder_drive', filterType: 'lpf24', cutoffHz: 1800, resonance: 0.35,
          pitchEnv4T4L: env, filterEnv4T4L: env, ampEnv4T4L: env,
        }],
      },
    ],
    drumKits: [
      {
        id: 'kit_001',
        name: 'CI Kit',
        drumMapMode: 'gm_standard',
        slots: [{ midiNote: 36, name: 'CI Kick', waveId: 'w_0000', level: 0.9, pan: 0, decayMs: 250 }],
        defaultSequence: {
          bars: 1, ppq: 96, sourceBpm: 120, mode: 'drum',
          notes: [{ midiNote: 36, startTick: 0, durationTicks: 24, velocity: 110 }],
        },
      },
    ],
  };
}

export function buildMicroFixtureBytes(opts = {}) {
  const manifest = buildMicroFixtureManifest(opts);
  return packZipStored([
    ['manifest.json', JSON.stringify(manifest, null, 2)],
    ['samples/w_0000.wav', buildDeterministicPcmWav(64, 32000)],
  ]);
}

export function generateMicroFixtureFile({ outPath, bankName, targetHardwareFamily } = {}) {
  if (!outPath) throw new Error('Missing --out <path>');
  const bytes = buildMicroFixtureBytes({ bankName, targetHardwareFamily });
  const absOut = path.resolve(outPath);
  fs.mkdirSync(path.dirname(absOut), { recursive: true });
  const tmp = `${absOut}.${process.pid}.tmp`;
  fs.writeFileSync(tmp, bytes);
  fs.renameSync(tmp, absOut);
  return { outPath: absOut, sizeBytes: bytes.length };
}

function parseArgs(argv) {
  const opts = {};
  for (let i = 0; i < argv.length; i += 1) {
    const a = argv[i];
    if (a === '--out') opts.outPath = argv[++i];
    else if (a === '--bank-name') opts.bankName = argv[++i];
    else if (a === '--family') opts.targetHardwareFamily = argv[++i];
    else if (a === '--json') opts.json = true;
  }
  return opts;
}

if (isCliMain(import.meta.url)) {
  const opts = parseArgs(process.argv.slice(2));
  const res = generateMicroFixtureFile(opts);
  console.log(opts.json ? JSON.stringify(res) : `Micro-fixture generado: ${res.outPath} (${res.sizeBytes} bytes)`);
}
