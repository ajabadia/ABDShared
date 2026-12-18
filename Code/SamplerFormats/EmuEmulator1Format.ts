// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E-mu Emulator I (1981) Bank Importer
// Clean-room behavior-only model: zones, discrete pitch table (timer 10b +
// VCF 3b), structural loop and DAC-76 analytic companding -> PCM16 WAV.
// ─────────────────────────────────────────────────────────

import { encodeWavPcm16 } from '../NeuronFormats/WavAiffDecoder.ts';
import { classifyPresetCategory } from './PresetIdentity.ts';
import { decodeEmulator1Hfe, looksEmulator1Hfe, looksRawEmulator1Disk } from './EmuEmulator1Hfe.ts';
import {
  EMULATOR1_F_HFVCO, EMULATOR1_NOMINAL_SR, parseEmulator1Bank,
  type Emulator1BankData, type Emulator1PitchWord, type Emulator1ZoneData,
} from './EmuEmulator1BankParse.ts';
import { encodeEmulator1BinToAbdSeq, encodeEmulator1BinToMidi, parseEmulator1Track34 } from './EmuEmulator1Seq.ts';
import type { ArchiveSamplerProgramInfo, ParsedImportRegion, ParsedSamplerPreset } from './rawSamplerParsers.ts';

const Z80_BASE = 0x2000;
const BANK_BYTES = 57344;
const NOMINAL_SR = EMULATOR1_NOMINAL_SR;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

export interface Emulator1ZoneMeta {
  flags0: number; half: number; zoneIndex: number; keyCount: number;
  flags1: number; vcfOffset: number; soundType: number; naturalRelease: boolean; multisample: boolean;
  start: number; introLen: number; loopStart: number; loopLen: number; loopEndAddr: number; tailLen: number;
  endExclusive: number; hasLoop: boolean; introFrames: number; loopLength: number; loopEnd: number;
  tailFrames: number; endFrame: number; baseNote: number; pitchTable: Emulator1PitchWord[];
}

export type Emulator1ImportRegion = ParsedImportRegion & { emulator1Zone?: Emulator1ZoneMeta };
export interface Emulator1BankSequence {
  id: string; name: string; bpm: number; ppq: number; bars: number;
  partKind: 'chromatic'; notes: unknown[]; midiBytes: Uint8Array;
}
export type Emulator1Preset = ParsedSamplerPreset & {
  emulator1?: { banks: unknown; zones: Emulator1ZoneMeta[] };
  bankSequences?: Emulator1BankSequence[];
};

export function decodeDac76ToFloat32(src: Uint8Array): Float32Array {
  const out = new Float32Array(src.length);
  for (let i = 0; i < src.length; i++) {
    const b = src[i];
    const sign = (b & 0x80) !== 0 ? -1 : 1;
    const mag = ((2 * (b & 0x0f) + 33) << ((b >> 4) & 0x07)) - 33;
    out[i] = (sign * mag) / 8031;
  }
  return out;
}

function derivePitch(entry: Emulator1PitchWord, midiNote: number): { rootKey: number; detuneCents: number } {
  const timer = clamp(entry.timer, 1, 0x3ff);
  const fSample = EMULATOR1_F_HFVCO / (0x400 - timer);
  const semi = 12 * Math.log2(fSample / NOMINAL_SR);
  const semiInt = Math.round(semi);
  return {
    rootKey: clamp(midiNote - semiInt, 0, 127),
    detuneCents: Math.round((semi - semiInt) * 100),
  };
}

function splitDiskLabels(rawName = 'Emulator I'): { base: string; lower: string; upper: string } {
  const cleaned = rawName.replace(/\.[^.]+$/, '').replace(/^#\d+\s+/, '').trim() || 'Emulator I';
  const parts = cleaned.split(/\s+-\s+|-/).map((s) => s.trim()).filter(Boolean);
  if (parts.length >= 2) return { base: cleaned, lower: parts[0], upper: parts.slice(1).join(' ') };
  return { base: cleaned, lower: cleaned, upper: cleaned };
}

export function isEmulator1DiskImage(bytes: Uint8Array): boolean {
  return looksEmulator1Hfe(bytes) || looksRawEmulator1Disk(bytes);
}

export function listEmulator1DiskPrograms(bytes: Uint8Array, baseName?: string): ArchiveSamplerProgramInfo[] {
  const disk = decodeEmulator1Hfe(bytes);
  const hasA = parseEmulator1Bank(disk.bankA, 0).zones.length > 0;
  const hasB = parseEmulator1Bank(disk.bankB, 1).zones.length > 0;
  const labels = splitDiskLabels(baseName);
  const out: ArchiveSamplerProgramInfo[] = [];
  if (hasA || hasB) out.push({ id: 'split', index: 0, name: `${labels.base} (Split)`, format: 'emu_disk', detail: 'Emulator I Lower/Upper Split' });
  if (hasA) out.push({ id: 'lower', index: out.length, name: `${labels.lower} (Bank A)`, format: 'emu_disk', detail: 'Emulator I Bank A Lower' });
  if (hasB) out.push({ id: 'upper', index: out.length, name: `${labels.upper} (Bank B)`, format: 'emu_disk', detail: 'Emulator I Bank B Upper' });
  return out;
}

function zoneMeta(z: Emulator1ZoneData, baseNote: number): Emulator1ZoneMeta {
  return {
    flags0: z.flags0, half: z.half, zoneIndex: z.zoneIndex, keyCount: z.keyCount,
    flags1: z.flags1, vcfOffset: z.vcfOffset, soundType: z.soundType,
    naturalRelease: z.naturalRelease, multisample: z.multisample,
    start: z.start, introLen: z.introLen, loopStart: z.loopStart, loopLen: z.loopLen,
    loopEndAddr: z.loopEndAddr, tailLen: z.tailLen, endExclusive: z.endExclusive, hasLoop: z.hasLoop,
    introFrames: Math.max(0, z.introLen + 1), loopLength: Math.max(1, z.loopLen + 1),
    loopEnd: Math.max(0, z.loopEndAddr - z.start), tailFrames: Math.max(0, z.tailLen + 1),
    endFrame: Math.max(1, z.endExclusive - z.start), baseNote,
    pitchTable: z.pitchTable.map((p) => ({ ...p })),
  };
}

function buildBankRegions(
  bank: Uint8Array, parsed: Emulator1BankData, prefix: string, baseNote: number,
  rangeMin: number, rangeMax: number, regions: Emulator1ImportRegion[],
  audioBuffers: Map<string, ArrayBuffer>,
): void {
  const zones = parsed.zones;
  for (let i = 0; i < zones.length; i++) {
    const z = zones[i];
    const startRel = clamp(z.start - Z80_BASE, 0, BANK_BYTES);
    const endRel = clamp(z.endExclusive - Z80_BASE, startRel, BANK_BYTES);
    const f32 = decodeDac76ToFloat32(bank.subarray(startRel, endRel));
    const sampleName = `${prefix}_z${i + 1}`;
    audioBuffers.set(sampleName, encodeWavPcm16([f32], NOMINAL_SR));
    const lowKey = i === 0 ? rangeMin : clamp(baseNote + z.keyLow, rangeMin, rangeMax);
    const highKey = i === zones.length - 1 ? rangeMax : clamp(baseNote + z.keyHigh, rangeMin, rangeMax);
    const mid = clamp((z.keyLow + z.keyHigh) >> 1, 0, 24);
    const { rootKey, detuneCents } = derivePitch(z.pitchTable[mid] ?? z.pitchTable[12], baseNote + mid);
    const loopStart = Math.max(0, z.loopStart - z.start);
    const loopEnd = Math.max(loopStart, Math.min(Math.max(0, f32.length - 1), z.loopEndAddr - z.start));
    const loopMode = !z.hasLoop ? 'no_loop' : (z.endExclusive - z.loopEndAddr > 4 ? 'loop_sustain' : 'loop_continuous');
    regions.push({
      id: `${prefix}_reg_${i + 1}`, sampleName, samplePath: `samples/${sampleName}.wav`, rootKey,
      lowKey, highKey, lowVel: 1, highVel: 127, detuneCents, volumeDb: 0, pan: 0, loopMode,
      loopStart, loopEnd, emulator1Zone: zoneMeta(z, baseNote),
    });
  }
}

export function parseEmulator1DiskProgram(bytes: Uint8Array, targetProgramId = 'split', filename = 'Emulator I'): Emulator1Preset {
  const disk = decodeEmulator1Hfe(bytes);
  const lowerBank = parseEmulator1Bank(disk.bankA, 0);
  const upperBank = parseEmulator1Bank(disk.bankB, 1);
  const labels = splitDiskLabels(filename);
  const mode = targetProgramId === 'lower' || targetProgramId === 'upper' ? targetProgramId : 'split';
  const regions: Emulator1ImportRegion[] = [];
  const audioBuffers = new Map<string, ArrayBuffer>();
  if (mode === 'lower') buildBankRegions(disk.bankA, lowerBank, 'e1_a', 48, 0, 127, regions, audioBuffers);
  else if (mode === 'upper') buildBankRegions(disk.bankB, upperBank, 'e1_b', 60, 0, 127, regions, audioBuffers);
  else {
    buildBankRegions(disk.bankA, lowerBank, 'e1_a', 36, 0, 59, regions, audioBuffers);
    buildBankRegions(disk.bankB, upperBank, 'e1_b', 60, 60, 127, regions, audioBuffers);
  }
  const presetName = mode === 'lower' ? labels.lower : mode === 'upper' ? labels.upper : labels.base;
  const cls = classifyPresetCategory(presetName, regions.map((r) => r.sampleName));
  const summary = (b: Emulator1BankData) => ({
    soundType: b.soundType, naturalRelease: b.naturalRelease, keysPerZone: b.keysPerZone, maxZones: 32,
  });
  const zones = regions.map((r) => r.emulator1Zone).filter((z): z is Emulator1ZoneMeta => Boolean(z));
  const t34 = parseEmulator1Track34(disk.paramTrack);
  const bankSequences: Emulator1BankSequence[] = t34.bins
    .filter((b) => b.notes.length > 0)
    .map((b) => {
      const title = `${presetName} (Seq #${b.binIndex})`.slice(0, 64);
      const seq = encodeEmulator1BinToAbdSeq(b, title, t34.derivedBpm);
      return {
        id: `seq_bin${b.binIndex}`, name: String(seq.name), bpm: Number(seq.bpm),
        ppq: Number(seq.ppq), bars: Number(seq.bars), partKind: 'chromatic' as const,
        notes: b.notes, midiBytes: encodeEmulator1BinToMidi(b, title, t34.derivedBpm),
      };
    });
  const preset: Emulator1Preset = {
    format: 'emu_disk', formatLabel: 'E-mu Emulator I Floppy Image (HFE)', presetName, modelName: 'E-mu Emulator I',
    detectedCategory: cls.category, suggestedParameterSet: cls.parameterSet, regions, audioBuffers,
    sampleRate: NOMINAL_SR, polyphony: 8, sourceFormat: 'emu_disk',
    emulator1: { banks: { lower: summary(lowerBank), upper: summary(upperBank) }, zones },
    ...(bankSequences.length > 0 ? { bankSequences } : {}),
  };
  return preset;
}
