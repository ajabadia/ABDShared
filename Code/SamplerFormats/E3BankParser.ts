// ─────────────────────────────────────────────────────────
// @abdsynths/shared — E3BankParser.ts
//
// Lector clean-room de bancos E-mu EIII / EIIIX / ESI. Lee las tablas de
// direcciones, el mapa nota→zona y las zonas primary/secondary reales.
// No contiene tablas, curvas ni bytes de ROM: las conversiones de índices a
// Hz / segundos / dB son fórmulas propias ancladas a los rangos públicos y
// quedan declaradas como derived, measured=false.
// ─────────────────────────────────────────────────────────

import { encodeWavPcm16 } from '../NeuronFormats/WavAiffDecoder.ts';
import { classifyPresetCategory } from './PresetIdentity.ts';
import { createE3SampleNumberRepair, type E3SampleNumberRepair } from './E3SampleNumberRepair.ts';
import type {
  ArchiveSamplerProgramInfo,
  ParsedImportRegion,
  ParsedSamplerPreset,
} from './rawSamplerParsers.ts';
import type { LoopMode } from './SamplerTypes.ts';

export const E3_NOTE_BASE = 21;
export const E3_NOTE_COUNT = 88;
const MAX_SAMPLE_FRAMES = 2_000_000;
const MAX_LINKED_PRESETS = 8;

export type E3Variant = 'e3b' | 'e3x' | 'esi';

interface E3Layout {
  variant: E3Variant;
  presetTable: number;
  sampleTable: number;
  presetArea: number;
  sampleArea: number;
  presetCount: number;
  sampleCount: number;
  presetBias: number;
}

interface E3Sample {
  name: string;
  sampleRate: number;
  left: Int16Array;
  right?: Int16Array;
  loopStart: number;
  loopEnd: number;
  loopMode: LoopMode;
  reversed: boolean;
}

interface E3Presets {
  slot: number;
  offset: number;
  name: string;
  primaryVel: [number, number];
  secondaryVel: [number, number];
  link: number;
  noteZoneCount: number;
}

/** Nombre de archivo derivado del nombre real de la muestra, con el slot como
 *  desambiguador: dos slots pueden compartir nombre en el banco. */
function sampleWaveName(sample: E3Sample, slot: number): string {
  const clean = sample.name
    .replace(/\.[^.]+$/, '')
    .replace(/[^a-zA-Z0-9_-]/g, '_')
    .replace(/^_+|_+$/g, '')
    .slice(0, 48);
  return `${clean || `E3S_${slot}`}_${slot}.wav`;
}

const u8 = (b: Uint8Array, o: number): number => (o >= 0 && o < b.length ? b[o] : 0);
const i8 = (b: Uint8Array, o: number): number => {
  const v = u8(b, o);
  return v > 127 ? v - 256 : v;
};
const u16 = (b: Uint8Array, o: number): number => u8(b, o) | (u8(b, o + 1) << 8);
const u32 = (b: Uint8Array, o: number): number =>
  (u8(b, o) | (u8(b, o + 1) << 8) | (u8(b, o + 2) << 16) | (u8(b, o + 3) << 24)) >>> 0;
const clamp = (v: number, lo: number, hi: number): number => Math.min(hi, Math.max(lo, v));

function ascii(b: Uint8Array, o: number, len: number): string {
  let out = '';
  for (let i = 0; i < len; ++i) {
    const c = u8(b, o + i);
    if (c === 0) break;
    if (c >= 32 && c <= 126) out += String.fromCharCode(c);
  }
  return out.trim();
}

/** Fórmula propia: 26 Hz..74040 Hz en 128 pasos logarítmicos. derived, sin medir. */
export function e3CutoffHz(index: number): number {
  const i = clamp(index & 0x7f, 0, 127);
  return 26 * Math.pow(74040 / 26, i / 127);
}

/** Fórmula propia: 0..163,69 s en 128 pasos logarítmicos. derived, sin medir. */
export function e3EnvelopeSec(index: number): number {
  const i = clamp(index, 0, 127);
  return i === 0 ? 0 : 0.001 * Math.pow(163690, i / 127);
}

/** Fórmula propia: atenuación lineal de 0 dB a -60 dB. derived, sin medir. */
export function e3AmpDb(level: number): number {
  return -60 * (1 - clamp(level, 0, 127) / 127);
}

/** Fórmula propia: panorama E-mu 0..127 a la convención -50..+50. */
export function e3Pan50(pan: number): number {
  return clamp(((clamp(pan, 0, 127) - 64) / 64) * 50, -50, 50);
}

/** Fórmula propia: -64..64 → -100..100 cents, según la escala documentada. */
export function e3TuneCents(tune: number): number {
  const signed = tune > 127 ? tune - 256 : tune;
  return (clamp(signed, -64, 64) / 64) * 100;
}

function readLayout(b: Uint8Array): E3Layout | null {
  const id = ascii(b, 0, 15);
  let variant: E3Variant;
  if (id.startsWith('EMULATOR THREE')) variant = 'e3b';
  else if (id.startsWith('EMULATOR 3X')) variant = 'e3x';
  else if (id.startsWith('EMU SI-32')) variant = 'esi';
  else return null;

  const legacy = variant === 'e3b';
  const presetTable = legacy ? 0x006c : 0x17ca;
  const sampleTable = legacy ? 0x0204 : 0x1bd2;
  const presetArea = legacy ? 0x074a : 0x2b72;
  const presetCount = legacy ? 100 : 256;
  const sampleCount = legacy ? 99 : 999;
  const presetBias = legacy ? 0x1a6fe : 0;
  if (presetTable + (presetCount + 1) * 4 > b.length) return null;

  const terminator = u32(b, presetTable + presetCount * 4);
  const sampleArea = presetArea + 1 + terminator - presetBias;
  if (sampleArea < 0 || sampleArea >= b.length) return null;
  return { variant, presetTable, sampleTable, presetArea, sampleArea, presetCount, sampleCount, presetBias };
}

function readPreset(b: Uint8Array, layout: E3Layout, slot: number): E3Presets | null {
  if (slot < 0 || slot >= layout.presetCount) return null;
  const raw = u32(b, layout.presetTable + slot * 4);
  const next = u32(b, layout.presetTable + (slot + 1) * 4);
  // Un slot vacío se detecta comparando con su sucesor. En EIIX/ESI la primera
  // preset puede tener entrada 0 (offset 0 dentro del área): no es un slot vacío.
  if (raw === next) return null;
  const offset = layout.presetArea + raw - layout.presetBias;
  if (offset < 0 || offset + 142 > b.length) return null;
  // Un rango alto de 0 significa "sin restricción" en EIII.
  const readVel = (loOff: number, hiOff: number): [number, number] => {
    const lo = clamp(u8(b, offset + loOff), 0, 127);
    const hi = u8(b, offset + hiOff);
    return [lo, hi === 0 ? 127 : clamp(hi, 0, 127)];
  };
  return {
    slot,
    offset,
    name: ascii(b, offset, 16) || `Preset ${slot + 1}`,
    primaryVel: readVel(45, 46),
    secondaryVel: readVel(47, 48),
    link: u8(b, offset + 49), // byte 50 es otro parámetro, no parte del enlace
    noteZoneCount: u8(b, offset + 53),
  };
}

function readPcm(b: Uint8Array, offset: number, frames: number): Int16Array {
  const count = clamp(frames, 0, MAX_SAMPLE_FRAMES);
  const copy = new Uint8Array(count * 2);
  copy.set(b.subarray(offset, offset + count * 2));
  return new Int16Array(copy.buffer);
}

function readSample(b: Uint8Array, layout: E3Layout, slot: number): E3Sample | null {
  const raw = u32(b, layout.sampleTable + (slot - 1) * 4);
  if (raw === 0 || raw < 0x400000) return null;
  const off = layout.sampleArea + raw - 0x400000;
  if (off < 0 || off + 92 > b.length) return null;

  const opts = u16(b, off + 58);
  const channel = (startOff: number, endOff: number): { start: number; frames: number } | null => {
    const start = u32(b, off + startOff);
    const end = u32(b, off + endOff);
    const frames = Math.floor((end + 2 - start) / 2);
    if (frames <= 0 || start < 92 || off + start + frames * 2 > b.length) return null;
    return { start, frames };
  };
  const leftInfo = (opts & 0x20) !== 0 || (opts & 0x60) === 0 ? channel(20, 28) : null;
  const rightInfo = (opts & 0x40) !== 0 ? channel(24, 32) : null;
  const primary = leftInfo ?? rightInfo;
  if (primary === null) return null;

  const loopStartByte = u32(b, off + ((leftInfo !== null ? 36 : 40)));
  const loopEndByte = u32(b, off + ((leftInfo !== null ? 44 : 48)));
  const loopStart = clamp(Math.floor((loopStartByte - primary.start) / 2), 0, primary.frames - 1);
  const loopEnd = clamp(Math.floor((loopEndByte - primary.start) / 2), loopStart, primary.frames - 1);
  const loopType = opts & 0x03;
  const loopMode: LoopMode = loopType === 0 || loopEnd <= loopStart
    ? 'no_loop'
    : loopType === 2 ? 'ping_pong' : 'loop_continuous';

  return {
    name: ascii(b, off, 16) || `Sample_${slot}`,
    sampleRate: u32(b, off + 52) || 44100,
    left: readPcm(b, off + primary.start, primary.frames),
    right: leftInfo !== null && rightInfo !== null
      ? readPcm(b, off + rightInfo.start, rightInfo.frames)
      : undefined,
    loopStart,
    loopEnd,
    loopMode,
    reversed: (opts & 0x04) !== 0,
  };
}

function floatChannels(sample: E3Sample): Float32Array[] {
  const toFloat = (pcm: Int16Array): Float32Array => {
    const out = new Float32Array(pcm.length);
    for (let i = 0; i < pcm.length; ++i) out[i] = pcm[i] / 32768;
    return out;
  };
  return sample.right ? [toFloat(sample.left), toFloat(sample.right)] : [toFloat(sample.left)];
}

interface E3Zone {
  originalKey: number;
  sampleNumber: number;
  ampAttack: number;
  ampDecay: number;
  ampSustain: number;
  ampRelease: number;
  cutoff: number;
  resonance: number;
  velocityCutoff: number;
  velocityPitch: number;
  velocityLevel: number;
  level: number;
  tune: number;
  keytrack: number;
  pan: number;
  flags: number;
}

function readZone(b: Uint8Array, off: number, variant: E3Variant): E3Zone {
  return {
    originalKey: u8(b, off),
    // El EIII clásico sólo lee el byte bajo; EIIIX/ESI usan 14 bits y
    // descartan los flags de sample de los bits 14/15.
    sampleNumber: variant === 'e3b' ? u8(b, off + 1) : u16(b, off + 1) & 0x3fff,
    ampAttack: u8(b, off + 4),
    ampDecay: u8(b, off + 6),
    ampSustain: u8(b, off + 7),
    ampRelease: u8(b, off + 8),
    cutoff: u8(b, off + 12),
    resonance: u8(b, off + 13),
    velocityLevel: i8(b, off + 28),
    velocityPitch: i8(b, off + 30),
    velocityCutoff: i8(b, off + 32),
    level: u8(b, off + 40),
    tune: i8(b, off + 41),
    keytrack: i8(b, off + 42),
    pan: u8(b, off + 44),
    flags: u8(b, off + 47),
  };
}

function makeRegion(
  preset: E3Presets,
  layer: 'primary' | 'secondary',
  zone: E3Zone,
  sample: E3Sample,
  keyLow: number,
  keyHigh: number,
): ParsedImportRegion {
  const vel = layer === 'primary' ? preset.primaryVel : preset.secondaryVel;
  const loopMode: LoopMode =
    sample.loopMode !== 'no_loop' && (zone.flags & 0x20) === 0 ? sample.loopMode : 'no_loop';
  const wavName = sampleWaveName(sample, zone.sampleNumber);
  return {
    id: `e3_p${preset.slot}_${layer}_k${keyLow}`,
    sampleName: wavName,
    samplePath: wavName,
    groupId: String(zone.sampleNumber),
    rootKey: clamp(E3_NOTE_BASE + zone.originalKey, 0, 127),
    lowKey: keyLow,
    highKey: keyHigh,
    lowVel: vel[0],
    highVel: vel[1],
    detuneCents: e3TuneCents(zone.tune),
    volumeDb: e3AmpDb(zone.level),
    pan: e3Pan50(zone.pan),
    loopMode,
    loopStart: loopMode === 'no_loop' ? 0 : sample.loopStart,
    loopEnd: loopMode === 'no_loop' ? sample.left.length - 1 : sample.loopEnd,
    sampleStartFrame: 0,
    sampleEndFrame: sample.left.length,
    reversed: sample.reversed,
    pitchKeytrack: clamp(Math.round(((zone.keytrack + 127) / 254) * 100), 0, 100),
    velToVolumeDepth: zone.velocityLevel / 127,
    velToPitchCents: e3TuneCents(zone.velocityPitch),
    attackTimeSec: e3EnvelopeSec(zone.ampAttack),
    decayTimeSec: e3EnvelopeSec(zone.ampDecay),
    sustainLevel: clamp(zone.ampSustain / 127, 0, 1),
    releaseTimeSec: e3EnvelopeSec(zone.ampRelease),
    filterCutoffHz: e3CutoffHz(zone.cutoff),
    filterResonance: 0.7 + ((zone.resonance & 0x7f) / 127) * 11.3,
    // Fórmula propia: byte signed → cents de sensibilidad del filtro a velocity.
    filterOverride: { velToFilterCents: (clamp(zone.velocityCutoff, -127, 127) / 127) * 1200 },
  };
}

function collectPreset(
  b: Uint8Array,
  layout: E3Layout,
  preset: E3Presets,
  repair: E3SampleNumberRepair,
  regions: ParsedImportRegion[],
  samples: Map<number, E3Sample>,
  audioBuffers: Map<string, ArrayBuffer>,
): void {
  const noteZoneBase = preset.offset + 142;
  const count = preset.noteZoneCount;
  if (count === 0 || count > E3_NOTE_COUNT || noteZoneBase + count * 4 > b.length) return;
  const keymap = b.subarray(preset.offset + 54, preset.offset + 142);

  const noteZones: { primary: number; secondary: number }[] = [];
  for (let i = 0; i < count; ++i) {
    const o = noteZoneBase + i * 4;
    noteZones.push({ primary: u8(b, o + 2), secondary: u8(b, o + 3) });
  }
  let maxZone = -1;
  for (const nz of noteZones) {
    if (nz.primary !== 0xff) maxZone = Math.max(maxZone, nz.primary);
    if (nz.secondary !== 0xff) maxZone = Math.max(maxZone, nz.secondary);
  }
  if (maxZone < 0) return;
  const zoneBase = noteZoneBase + count * 4;
  if (zoneBase + (maxZone + 1) * 48 > b.length) return;

  // El rango de cada note zone no se almacena: se deriva de las teclas
  // contiguas del mapa que apuntan a esa entrada.
  const groups: { nz: number; low: number; high: number }[] = [];
  for (let k = 0; k < E3_NOTE_COUNT; ++k) {
    const nz = keymap[k];
    if (nz === 0xff || nz >= count) continue;
    const last = groups[groups.length - 1];
    if (last && last.nz === nz && last.high === k - 1) last.high = k;
    else groups.push({ nz, low: k, high: k });
  }

  for (const group of groups) {
    const nz = noteZones[group.nz];
    for (const layer of ['primary', 'secondary'] as const) {
      const zi = nz[layer];
      if (zi === 0xff || zi > maxZone) continue;
      const rawZone = readZone(b, zoneBase + zi * 48, layout.variant);
      // Los CD-ROM EIIX/ESI pueden tener el número de muestra escrito a 8 bits.
      // La reparación es por zona y derivada; conserva números ya válidos.
      const slot = repair(rawZone.sampleNumber, rawZone.originalKey, preset.name);
      const zone = { ...rawZone, sampleNumber: slot };
      if (zone.sampleNumber === 0 || zone.sampleNumber > layout.sampleCount) continue;
      let sample = samples.get(zone.sampleNumber);
      if (sample === undefined) sample = readSample(b, layout, zone.sampleNumber) ?? undefined;
      if (sample === undefined) continue; // referencia a slot vacío: tecla silenciosa
      const wavName = sampleWaveName(sample, zone.sampleNumber);
      if (!audioBuffers.has(wavName)) {
        audioBuffers.set(wavName, encodeWavPcm16(floatChannels(sample), sample.sampleRate));
      }
      regions.push(makeRegion(preset, layer, zone, sample, E3_NOTE_BASE + group.low, E3_NOTE_BASE + group.high));
    }
  }
}

/** Lista los presets reales de un banco EIII/EIIIX/ESI. */
export function listE3Presets(bankData: Uint8Array, bankName: string): ArchiveSamplerProgramInfo[] {
  const layout = readLayout(bankData);
  if (layout === null) return [];
  const list: ArchiveSamplerProgramInfo[] = [];
  for (let slot = 0; slot < layout.presetCount; ++slot) {
    const preset = readPreset(bankData, layout, slot);
    if (preset === null) continue;
    list.push({
      id: `${bankName}/E3P_${slot}`,
      index: list.length,
      name: preset.name,
      format: 'emu_disk',
      regionCount: preset.noteZoneCount,
      detail: `E-mu ${layout.variant.toUpperCase()} Preset`,
    });
  }
  return list;
}

interface E3PresetChain {
  first: E3Presets;
  presets: E3Presets[];
  /** true en el eslabón que cierra un ciclo: unísono recursivo documentado. */
  unison: boolean[];
}

/** Valores por link. `undefined` = sin medir; nunca se deduce del contenedor
 *  un rango o una ganancia cuyo offset no está documentado públicamente. */
export interface E3LinkOverride {
  keyLow?: number;
  keyHigh?: number;
  velLow?: number;
  velHigh?: number;
  volumeDb?: number;
  pan50?: number;
  tuneCents?: number;
  controllers?: Readonly<Record<string, number>>;
}

/** Initial Controller del primer preset, impuesto a los enlazados. */
export interface E3InitialController {
  pitchBendUpSt: number;
  pitchBendDownSt: number;
  volumeDb?: number; // sin medir
  pan50?: number; // sin medir
  controllers?: Readonly<Record<string, number>>; // sin medir
}

/** Recorre la cadena de preset linking con tope y corte de ciclos. */
function resolvePresetChain(
  bankData: Uint8Array,
  layout: E3Layout,
  targetPresetId: number,
): E3PresetChain {
  let first = readPreset(bankData, layout, targetPresetId >= 0 ? targetPresetId : 0);
  if (first === null) {
    for (let slot = 0; slot < layout.presetCount; ++slot) {
      first = readPreset(bankData, layout, slot);
      if (first !== null) break;
    }
  }
  if (first === null) throw new Error('EIII Bank contains no active presets.');

  const presets: E3Presets[] = [];
  const unison: boolean[] = [];
  const visited = new Set<number>();
  let preset: E3Presets | null = first;
  for (let depth = 0; preset !== null && depth < MAX_LINKED_PRESETS; ++depth) {
    if (visited.has(preset.slot)) break;
    visited.add(preset.slot);
    presets.push(preset);
    const nextSlot = preset.link === 0 ? -1 : preset.link - 1;
    unison.push(nextSlot >= 0 && visited.has(nextSlot));
    preset = readPreset(bankData, layout, nextSlot);
  }
  return { first, presets, unison };
}

/** Copia una región enlazada con overrides propios y el Initial Controller del
 *  primer preset. El preset original no se muta: los enlaces sólo se invocan. */
export function mergeE3LinkedRegion(
  region: ParsedImportRegion,
  override: E3LinkOverride | undefined,
  initial: E3InitialController,
): ParsedImportRegion {
  const merged: ParsedImportRegion = { ...region };
  if (override?.keyLow !== undefined) merged.lowKey = clamp(Math.trunc(override.keyLow), 0, 127);
  if (override?.keyHigh !== undefined) merged.highKey = clamp(Math.trunc(override.keyHigh), 0, 127);
  if (override?.velLow !== undefined) merged.lowVel = clamp(Math.trunc(override.velLow), 1, 127);
  if (override?.velHigh !== undefined) merged.highVel = clamp(Math.trunc(override.velHigh), 1, 127);
  if (override?.volumeDb !== undefined)
    merged.volumeDb = clamp(region.volumeDb + override.volumeDb, -96, 10);
  if (override?.pan50 !== undefined)
    merged.pan = clamp(region.pan + override.pan50, -50, 50);
  if (override?.tuneCents !== undefined)
    merged.detuneCents = clamp(region.detuneCents + override.tuneCents, -1200, 1200);
  // Leyes propias: el Initial Controller del primero se impone sobre el link.
  if (initial.volumeDb !== undefined)
    merged.volumeDb = clamp(merged.volumeDb + initial.volumeDb, -96, 10);
  if (initial.pan50 !== undefined)
    merged.pan = clamp(merged.pan + initial.pan50, -50, 50);
  return merged;
}

/** Cadena observable de preset linking, con unísono y overrides por enlace. */
export interface E3PresetChainEntry {
  slot: number;
  name: string;
  link: number;
  unison: boolean;
  overrides?: E3LinkOverride;
}

export function parseE3PresetChain(
  bankData: Uint8Array,
  bankName: string,
  targetPresetId = 0,
  linkOverrides: readonly (E3LinkOverride | undefined)[] = [],
): E3PresetChainEntry[] {
  const layout = readLayout(bankData);
  if (layout === null) throw new Error(`Unsupported E-mu EIII bank "${bankName}"`);
  const chain = resolvePresetChain(bankData, layout, targetPresetId);
  return chain.presets.map((preset, index) => ({
    slot: preset.slot,
    name: preset.name,
    link: preset.link,
    unison: chain.unison[index] ?? false,
    ...(index > 0 && linkOverrides[index - 1] !== undefined
      ? { overrides: linkOverrides[index - 1] }
      : {}),
  }));
}

export interface E3ParsedWithLinks extends ParsedSamplerPreset {
  linkChain: E3PresetChainEntry[];
  linkInitialController: E3InitialController;
  linkOverriddenRegions: number;
}

/** Parsea un preset EIII real, siguiendo su cadena de preset linking.
 *  Los presets enlazados no se alteran: sólo se invocan y se funde una copia
 *  de sus regiones con el Initial Controller del primero y los overrides
 *  declarados. Los valores no documentados quedan `undefined` (sin medir). */
export function parseE3Bank(
  bankData: Uint8Array,
  bankName: string,
  targetPresetId: number,
  linkOverrides: readonly (E3LinkOverride | undefined)[] = [],
): E3ParsedWithLinks {
  const layout = readLayout(bankData);
  if (layout === null) throw new Error(`Unsupported E-mu EIII bank "${bankName}"`);

  const chain = resolvePresetChain(bankData, layout, targetPresetId);
  const bend = i8(bankData, chain.first.offset + 44);
  const bendSt = bend > 0 ? bend : 2;
  const initial: E3InitialController = {
    pitchBendUpSt: bendSt,
    pitchBendDownSt: bendSt,
  };

  const regions: ParsedImportRegion[] = [];
  const audioBuffers = new Map<string, ArrayBuffer>();
  const samples = new Map<number, E3Sample>();
  const repair = createE3SampleNumberRepair({
    bytes: bankData,
    variant: layout.variant,
    sampleTable: layout.sampleTable,
    sampleArea: layout.sampleArea,
    sampleCount: layout.sampleCount,
  });
  let linkOverriddenRegions = 0;
  for (let index = 0; index < chain.presets.length; ++index) {
    const before = regions.length;
    collectPreset(bankData, layout, chain.presets[index], repair, regions, samples, audioBuffers);
    if (index === 0) continue;
    const override = linkOverrides[index - 1];
    for (let i = before; i < regions.length; ++i) {
      regions[i] = mergeE3LinkedRegion(regions[i], override, initial);
      if (override !== undefined) ++linkOverriddenRegions;
    }
  }

  const cls = classifyPresetCategory(
    chain.first.name,
    regions.map((r) => r.sampleName),
  );
  return {
    format: 'emu_disk',
    formatLabel: `E-mu ${layout.variant.toUpperCase()} Bank`,
    presetName: chain.first.name,
    modelName: `${bankName}_${chain.first.name}`.replace(/[^a-zA-Z0-9_-]/g, '_'),
    detectedCategory: cls.category,
    suggestedParameterSet: cls.parameterSet,
    regions,
    audioBuffers,
    polyphony: 16,
    sourceFormat: 'emu_disk',
    isMultiLayer: regions.some((r) => r.id.includes('_secondary_')),
    pitchBendUpSt: bendSt,
    pitchBendDownSt: bendSt,
    linkChain: chain.presets.map((preset, index) => ({
      slot: preset.slot,
      name: preset.name,
      link: preset.link,
      unison: chain.unison[index] ?? false,
      ...(index > 0 && linkOverrides[index - 1] !== undefined
        ? { overrides: linkOverrides[index - 1] }
        : {}),
    })),
    linkInitialController: initial,
    linkOverriddenRegions,
  };
}
