/**
 * ABDShared — Components/SynthEngines/Common/unifiedEngineControlSpecs.js
 * Canonical common-denominator synthesis control map across all engines,
 * mapping each shared control to the active engine's real key/range or marking disabled.
 * Strictly < 200 lines.
 */
import { AKAI_Z48_UNIFIED_BINDINGS } from './akaiZ48UnifiedBindings.js';
import { MIKROVIUS_UNIFIED_BINDINGS } from './mikroViusUnifiedBindings.js';
import { MC303_UNIFIED_BINDINGS } from '../Mc303/mc303UnifiedBindings.js';
import { TR_DRUM_UNIFIED_BINDINGS } from './trDrumsUnifiedBindings.js';
import { EMULATOR1_UNIFIED_BINDINGS } from '../Emulator1/emulator1UnifiedBindings.js';
import { PRO008_UNIFIED_BINDINGS } from '../Pro008/pro008UnifiedBindings.js'; import { SYS1M_UNIFIED_BINDINGS } from '../Sys1m/sys1mUnifiedBindings.js';
export { ENGINE_DRAWER_CAPABILITIES, getEngineDrawerCapabilities } from './unifiedEngineCapabilities.js';
export const UNIFIED_COMMON_SPECS = Object.freeze([
  { id: 'coarse', section: 'osc', semanticRole: 'OscCoarseTune', label: 'Coarse', labelEs: 'Semitonos', min: -48, max: 48, defaultValue: 0, bipolar: true, intStep: true },
  { id: 'fine', section: 'osc', semanticRole: 'OscFineTune', label: 'Fine', labelEs: 'Centésimas', min: -100, max: 100, defaultValue: 0, bipolar: true },
  { id: 'pulseWidth', section: 'osc', semanticRole: 'OscPulseWidth', label: 'Pulse W', labelEs: 'Ancho Pulso', min: 0.05, max: 0.95, defaultValue: 0.5 },
  { id: 'portaTime', section: 'osc', semanticRole: 'PortamentoGlideTime', label: 'Glide', labelEs: 'Portamento', min: 0, max: 5000, defaultValue: 0 },
  { id: 'cutoffHz', section: 'filter', semanticRole: 'FilterCutoff', label: 'Cutoff', labelEs: 'Corte VCF', min: 20, max: 20000, defaultValue: 12000, log: true },
  { id: 'resonance', section: 'filter', semanticRole: 'FilterResonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 1, defaultValue: 0.15 },
  { id: 'filterEnvOct', section: 'filter', semanticRole: 'FilterEnvDepth', label: 'Env Mod', labelEs: 'Prof. Env', min: -8, max: 8, defaultValue: 2, bipolar: true },
  { id: 'drive', section: 'filter', semanticRole: 'FilterDrive', label: 'Drive', labelEs: 'Saturación', min: 0, max: 1, defaultValue: 0 },
  { id: 'attack', section: 'env', semanticRole: 'AmpEnvAttack', label: 'Attack', labelEs: 'Ataque', min: 0.2, max: 5000, defaultValue: 5, log: true },
  { id: 'decay', section: 'env', semanticRole: 'AmpEnvDecay', label: 'Decay', labelEs: 'Decaimiento', min: 1, max: 5000, defaultValue: 180, log: true },
  { id: 'sustain', section: 'env', semanticRole: 'AmpEnvSustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 1, defaultValue: 0.7 },
  { id: 'release', section: 'env', semanticRole: 'AmpEnvRelease', label: 'Release', labelEs: 'Relevo', min: 1, max: 5000, defaultValue: 250, log: true },
  { id: 'lfoRate', section: 'mod', semanticRole: 'Lfo1Rate', label: 'LFO Rate', labelEs: 'Tasa LFO', min: 0.05, max: 40, defaultValue: 2.4, log: true },
  { id: 'lfoDepth', section: 'mod', semanticRole: 'Lfo1Depth', label: 'LFO Depth', labelEs: 'Prof. LFO', min: -1, max: 1, defaultValue: 0, bipolar: true },
  { id: 'chorusSend', section: 'mod', semanticRole: 'PartChorusSend', label: 'Chorus', labelEs: 'Chorus', min: 0, max: 1, defaultValue: 0 },
  { id: 'level', section: 'mod', semanticRole: 'PartVolume', label: 'Level', labelEs: 'Nivel', min: 0, max: 1.5, defaultValue: 0.85 },
  { id: 'pan', section: 'mod', semanticRole: 'PartPan', label: 'Pan', labelEs: 'Panorama', min: -1, max: 1, defaultValue: 0, bipolar: true },
]);

export const UNIFIED_SECTIONS = Object.freeze([
  { id: 'osc', label: 'Osc & Pitch', labelEs: 'Osc & Afinación' },
  { id: 'filter', label: 'Filter', labelEs: 'Filtro VCF' },
  { id: 'env', label: 'Envelope', labelEs: 'Envolvente TVA' },
  { id: 'mod', label: 'Mod & Output', labelEs: 'LFO, FX & Salida' },
]);

const ROMPLER_BINDINGS = {
  coarse: { key: 'p1.coarse' }, fine: { key: 'p1.fine' }, pulseWidth: { key: 'p1.pw' }, portaTime: { key: 'porta.timeMs' },
  cutoffHz: { key: 'p1.cutoffHz' }, resonance: { key: 'p1.resonance', max: 0.98 }, filterEnvOct: { key: 'p1.filterEnvOct' }, drive: { key: 'p1.drive' },
  attack: { key: 'p1.amp.t1Ms', min: 0.1, max: 10000 }, decay: { key: 'p1.amp.t2Ms', min: 1, max: 15000 },
  sustain: { key: 'p1.amp.l2' }, release: { key: 'p1.amp.t4Ms', min: 1, max: 20000 },
  lfoRate: { key: 'lfo1.rate' }, lfoDepth: { key: 'lfo1.depth' }, level: { key: 'p1.level' }, pan: { key: 'p1.pan' },
};

const LA50_BINDINGS = {
  coarse: { key: 'u.p1.coarse', min: 0, max: 72, defaultValue: 24, bipolar: false }, fine: { key: 'u.p1.fine', min: 0, max: 100, defaultValue: 50, intStep: true },
  pulseWidth: { key: 'u.p1.pulseWidth', min: 0, max: 100, defaultValue: 50, intStep: true }, portaTime: { key: 'portaTime', min: 0, max: 100, defaultValue: 0, intStep: true },
  cutoffHz: { key: 'u.p1.tvfCutoff', label: 'TVF Cut', labelEs: 'Corte TVF', min: 0, max: 100, defaultValue: 65, log: false, intStep: true },
  resonance: { key: 'u.p1.tvfResonance', min: 0, max: 30, defaultValue: 6, intStep: true }, filterEnvOct: { key: 'u.p1.tvfEnvDepth', min: 0, max: 100, defaultValue: 40, bipolar: false, intStep: true },
  attack: { key: 'u.p1.tvaEnv.t0', min: 0, max: 100, defaultValue: 0, log: false, intStep: true }, decay: { key: 'u.p1.tvaEnv.t1', min: 0, max: 100, defaultValue: 40, log: false, intStep: true },
  sustain: { key: 'u.p1.tvaEnv.l2', min: 0, max: 100, defaultValue: 80, intStep: true }, release: { key: 'u.p1.tvaEnv.t4', min: 0, max: 100, defaultValue: 35, log: false, intStep: true },
  lfoRate: { key: 'u.lfo0.rate', min: 0, max: 100, defaultValue: 45, log: false, intStep: true }, lfoDepth: { key: 'u.pmodLfoDepth', min: 0, max: 100, defaultValue: 0, bipolar: false, intStep: true },
  chorusSend: { key: 'u.chorusBalance', min: 0, max: 100, defaultValue: 40, intStep: true }, level: { key: 'totalVolume', min: 0, max: 100, defaultValue: 90, intStep: true },
  pan: { key: 'u.balance', min: 0, max: 100, defaultValue: 50, intStep: true },
};

const ROLAND_S7XX_BINDINGS = {
  coarse: { key: 'coarseTune', min: -48, max: 48, defaultValue: 0, intStep: true },
  fine: { key: 'fineTune', min: -50, max: 50, defaultValue: 0, intStep: true },
  cutoffHz: { key: 'cutoff', label: 'Cutoff', labelEs: 'Corte TVF', min: 0, max: 127, defaultValue: 127, log: false, intStep: true },
  resonance: { key: 'resonance', min: 0, max: 127, defaultValue: 0, intStep: true },
  filterEnvOct: { key: 'tvfEnvDepth', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  attack: { key: 'tvaT1', min: 0, max: 127, defaultValue: 127, log: false, intStep: true },
  decay: { key: 'tvaT2', min: 0, max: 127, defaultValue: 80, log: false, intStep: true },
  sustain: { key: 'tvaL3', min: 0, max: 127, defaultValue: 100, intStep: true },
  release: { key: 'tvaT4', min: 0, max: 127, defaultValue: 75, log: false, intStep: true },
  lfoRate: { key: 'lfoRate', min: 0, max: 127, defaultValue: 45, log: false, intStep: true },
  lfoDepth: { key: 'lfoTvfDepth', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
  level: { key: 'patchLevel', min: 0, max: 127, defaultValue: 127, log: false, intStep: true },
  pan: { key: 'patchPan', min: -64, max: 63, defaultValue: 0, bipolar: true, intStep: true },
};

export const ENGINE_BINDINGS = {
  ...TR_DRUM_UNIFIED_BINDINGS,
  structured_rompler: ROMPLER_BINDINGS,
  jv880_synth: { ...ROMPLER_BINDINGS, pulseWidth: null },
  d70_synth: { ...ROMPLER_BINDINGS, pulseWidth: null },
  u220_synth: { ...ROMPLER_BINDINGS, pulseWidth: null },
  la50_synth: LA50_BINDINGS,
  d110_synth: { ...LA50_BINDINGS, pulseWidth: null },
  cm32_synth: { ...LA50_BINDINGS, pulseWidth: null, chorusSend: null },
  roland_s7xx_synth: ROLAND_S7XX_BINDINGS,
  mcs48_synth: {
    fine: { key: 'tuningA4', min: 432, max: 448, defaultValue: 440, bipolar: false }, portaTime: { key: 'glide', min: 0, max: 2000, defaultValue: 0, log: false },
    attack: { key: 'attack', min: 0.2, max: 100, defaultValue: 4, log: false }, release: { key: 'release', min: 5, max: 500, defaultValue: 60, log: false },
    level: { key: 'gain', min: -24, max: 6, defaultValue: -6, log: false },
  },
  tb303_synth: {
    coarse: { key: 'coarse', min: -24, max: 24, defaultValue: 0, intStep: true }, fine: { key: 'fine', min: -100, max: 100, defaultValue: 0, bipolar: true, intStep: true },
    portaTime: { key: 'slide', min: 2, max: 360, defaultValue: 61, log: false }, cutoffHz: { key: 'cutoff', min: 314, max: 2394, defaultValue: 760, log: true },
    resonance: { key: 'resonance', min: 0, max: 1, defaultValue: 0.58 }, filterEnvOct: { key: 'envMod', min: 0, max: 1, defaultValue: 0.65, bipolar: false },
    drive: { key: 'drive', min: 0, max: 1, defaultValue: 0.14 }, decay: { key: 'decay', min: 200, max: 2000, defaultValue: 520, log: true },
    level: { key: 'volume', min: -60, max: 0, defaultValue: -8, log: false },
  },
  abyssmind_synth: {
    pulseWidth: {}, portaTime: {}, cutoffHz: {}, resonance: {}, filterEnvOct: {}, drive: {},
    attack: {}, decay: {}, sustain: {}, release: {}, lfoRate: {}, lfoDepth: {}, chorusSend: {}, level: {}, pan: {},
  },
  juno601_synth: {
    pulseWidth: {}, portaTime: {}, cutoffHz: {}, resonance: {}, filterEnvOct: {},
    attack: {}, decay: {}, sustain: {}, release: {}, lfoRate: {}, lfoDepth: {}, chorusSend: {}, level: {}, pan: {},
  },
  ms2000_synth: {
    coarse: {}, fine: {}, pulseWidth: {}, portaTime: {}, cutoffHz: {}, resonance: {}, filterEnvOct: {}, drive: {},
    attack: {}, decay: {}, sustain: {}, release: {}, lfoRate: {}, lfoDepth: {}, level: {}, pan: {},
  },
  emax_synth: {
    fine: { key: 'voiceTune', label: 'Fine', labelEs: 'Afin. Fina', min: 0, max: 1, defaultValue: 0.50, bipolar: false },
    cutoffHz: { key: 'filterCutoff', label: 'Cutoff', labelEs: 'Corte H-Chip', min: 0, max: 1, defaultValue: 0.76, log: false },
    resonance: { key: 'filterQ', label: 'Resonance', labelEs: 'Resonanc.', min: 0, max: 1, defaultValue: 0.14 },
    filterEnvOct: { key: 'filterEnvAmount', label: 'Env Amt', labelEs: 'Env. Filtro', min: 0, max: 1, defaultValue: 0.75, bipolar: false },
    attack: { key: 'ampAttack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 1, defaultValue: 0.05, log: false },
    decay: { key: 'ampDecay', label: 'Decay', labelEs: 'Decaim.', min: 0, max: 1, defaultValue: 0.50, log: false },
    sustain: { key: 'ampSustain', label: 'Sustain', labelEs: 'Sostenido', min: 0, max: 1, defaultValue: 0.70 },
    release: { key: 'ampRelease', label: 'Release', labelEs: 'Liberac.', min: 0, max: 1, defaultValue: 0.30, log: false },
    lfoRate: { key: 'lfoRate', min: 0, max: 1, defaultValue: 0.25, log: false },
    lfoDepth: { key: 'lfoToFilter', label: 'LFO→Filt', labelEs: 'LFO→Filt', min: 0, max: 1, defaultValue: 0, bipolar: false },
    chorusSend: { key: 'chorus', min: 0, max: 1, defaultValue: 0 },
    level: { key: 'voiceLevel', label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: 1.0 },
    pan: { key: 'pan', min: 0, max: 1, defaultValue: 0.50, bipolar: false },
  },
  eos_synth: { cutoffHz: { key: 'filterCutoffHz', min: 20, max: 18000, defaultValue: 8500, log: true }, resonance: { key: 'filterResonance', min: 0, max: 0.98, defaultValue: 0.18 }, filterEnvOct: { key: 'filterEnvDepth', min: -1200, max: 1200, defaultValue: 0, bipolar: true }, attack: { key: 'ampA1Rate', min: 0, max: 127, defaultValue: 34, intStep: true }, decay: { key: 'ampD1Rate', min: 0, max: 127, defaultValue: 58, intStep: true }, sustain: { key: 'ampSustain', min: 0, max: 1, defaultValue: 0.18 }, release: { key: 'ampR1Rate', min: 0, max: 127, defaultValue: 74, intStep: true }, lfoRate: { key: 'lfo1Rate', min: 0.08, max: 18.14, defaultValue: 2.4, log: true }, lfoDepth: { key: 'lfo1Depth', min: 0, max: 1, defaultValue: 0 }, level: { key: 'voiceLevelDb', min: -96, max: 10, defaultValue: 0 }, pan: { key: 'voicePan', min: -50, max: 50, defaultValue: 0, bipolar: true } },
  minimoog_synth: {
    coarse: { key: 'osc2Coarse', label: 'Osc2 Pitch', labelEs: 'Pitch Osc2', min: -24, max: 24, defaultValue: 0, intStep: true },
    fine: { key: 'osc2Fine', label: 'Osc2 Fine', labelEs: 'Afin. Osc2', min: -1, max: 1, defaultValue: 0, bipolar: true },
    pulseWidth: { key: 'pulseWidth', label: 'Pulse W', labelEs: 'Ancho Pulso', min: 0.05, max: 0.95, defaultValue: 0.5 },
    portaTime: { key: 'glide', label: 'Glide', labelEs: 'Glide', min: 0, max: 1, defaultValue: 0 },
    cutoffHz: { key: 'cutoff', label: 'Cutoff', labelEs: 'Corte VCF', min: 30, max: 20000, defaultValue: 3200, log: true },
    resonance: { key: 'resonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 1, defaultValue: 0.15 },
    filterEnvOct: { key: 'envDepth', label: 'Contour', labelEs: 'Contorno', min: 0, max: 1, defaultValue: 0.65 },
    drive: { key: 'noise', label: 'Noise', labelEs: 'Ruido', min: 0, max: 1, defaultValue: 0 },
    attack: { key: 'ampAttack', label: 'Attack', labelEs: 'Ataque', min: 0.001, max: 2, defaultValue: 0.005, log: true },
    decay: { key: 'ampDecay', label: 'Decay', labelEs: 'Decaimiento', min: 0.001, max: 4, defaultValue: 0.35, log: true },
    sustain: { key: 'ampSustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 1, defaultValue: 0.8 },
    release: { key: 'ampRelease', label: 'Release', labelEs: 'Relevo', min: 0.001, max: 4, defaultValue: 0.25, log: true },
    lfoRate: { key: 'modMix', label: 'Mod Mix', labelEs: 'Mezcla Mod', min: 0, max: 1, defaultValue: 0 },
    lfoDepth: { key: 'keyTrack', label: 'Key Track', labelEs: 'Seg. Teclado', min: 0, max: 1, defaultValue: 0.5 },
    level: { key: 'level', label: 'Level', labelEs: 'Nivel', min: 0, max: 1.5, defaultValue: 0.85 },
    pan: { key: 'pan', label: 'Pan', labelEs: 'Panorama', min: -1, max: 1, defaultValue: 0, bipolar: true },
  },
  akai_s56_synth: {
    coarse: { key: 'pitchCoarse', min: -36, max: 36, defaultValue: 0, intStep: true }, fine: { key: 'pitchFine', min: -50, max: 50, defaultValue: 0, bipolar: true },
    portaTime: { key: 'portamentoTime', min: 0, max: 100, defaultValue: 0 }, cutoffHz: { key: 'filterCutoff', label: 'Cutoff', labelEs: 'Corte TPT', min: 0, max: 100, defaultValue: 99 },
    resonance: { key: 'filterResonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 15, defaultValue: 0 }, filterEnvOct: { key: 'filterEnvAmount', label: 'Env Mod', labelEs: 'Env Mod', min: -50, max: 50, defaultValue: 0, bipolar: true },
    attack: { key: 'ampAttack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 100, defaultValue: 0 }, decay: { key: 'ampDecay', label: 'Decay', labelEs: 'Decaim.', min: 0, max: 100, defaultValue: 50 },
    sustain: { key: 'ampSustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 100, defaultValue: 100 }, release: { key: 'ampRelease', label: 'Release', labelEs: 'Relevo', min: 0, max: 100, defaultValue: 30 },
    lfoRate: { key: 'lfo1Rate', min: 0, max: 100, defaultValue: 30 }, lfoDepth: { key: 'lfo1Depth', min: 0, max: 100, defaultValue: 0 },
    level: { key: 'programLevel', label: 'Level', labelEs: 'Nivel', min: 0, max: 100, defaultValue: 85 }, pan: { key: 'programPan', label: 'Pan', labelEs: 'Panorama', min: -50, max: 50, defaultValue: 0, bipolar: true },
  },
  akai_s950_synth: {
    coarse: { key: 'softTranspose', min: -50, max: 50, defaultValue: 0, bipolar: true, intStep: true }, fine: { key: 'softFine', min: 0, max: 255, defaultValue: 0, bipolar: false },
    cutoffHz: { key: 'softFilter', label: 'Cutoff', labelEs: 'Corte VCF', min: 0, max: 99, defaultValue: 70 }, resonance: { key: 'resonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 99, defaultValue: 0 },
    filterEnvOct: { key: 'vcfAmount', label: 'Env Mod', labelEs: 'Env Mod', min: -50, max: 50, defaultValue: 0, bipolar: true },
    attack: { key: 'vcaAttack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 99, defaultValue: 10 }, decay: { key: 'vcaDecay', label: 'Decay', labelEs: 'Decaim.', min: 0, max: 99, defaultValue: 30 },
    sustain: { key: 'vcaSustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 99, defaultValue: 80 }, release: { key: 'vcaRelease', label: 'Release', labelEs: 'Relevo', min: 0, max: 99, defaultValue: 20 },
    lfoRate: { key: 'lfoRate', min: 0, max: 99, defaultValue: 30 }, lfoDepth: { key: 'lfoDepth', min: 0, max: 99, defaultValue: 0 },
    level: { key: 'level', label: 'Level', labelEs: 'Nivel', min: 0, max: 127, defaultValue: 100 }, pan: { key: 'pan', label: 'Pan', labelEs: 'Panorama', min: 0, max: 127, defaultValue: 64, bipolar: false },
  },
  akai_s3k_synth: {
    coarse: { key: 'programTune', min: -50, max: 50, defaultValue: 0, bipolar: true, intStep: true }, fine: { key: 'programTune', min: 0, max: 99, defaultValue: 50, bipolar: false },
    cutoffHz: { key: 'filter1Cutoff', label: 'Cutoff', labelEs: 'Corte VCF1', min: 0, max: 99, defaultValue: 70 }, resonance: { key: 'filter1Resonance', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 99, defaultValue: 25 },
    filterEnvOct: { key: 'modWheelDepth', label: 'Env Mod', labelEs: 'Env Mod', min: 0, max: 99, defaultValue: 0, bipolar: false },
    attack: { key: 'env1Attack', label: 'Attack', labelEs: 'Ataque', min: 0, max: 99, defaultValue: 5 }, decay: { key: 'env1Decay', label: 'Decay', labelEs: 'Decaim.', min: 0, max: 99, defaultValue: 35 },
    sustain: { key: 'env1Sustain', label: 'Sustain', labelEs: 'Sostén', min: 0, max: 99, defaultValue: 80 }, release: { key: 'env1Release', label: 'Release', labelEs: 'Relevo', min: 0, max: 99, defaultValue: 30 },
    lfoRate: { key: 'lfo1Rate', min: 0, max: 99, defaultValue: 30 }, lfoDepth: { key: 'lfo1Depth', min: 0, max: 99, defaultValue: 0 },
    chorusSend: { key: 'fx2Send', min: 0, max: 100, defaultValue: 0 },
    level: { key: 'masterLevel', label: 'Level', labelEs: 'Nivel', min: 0, max: 127, defaultValue: 100 }, pan: { key: 'masterPan', label: 'Pan', labelEs: 'Panorama', min: 0, max: 127, defaultValue: 64, bipolar: false },
  },
  akai_z48_synth: AKAI_Z48_UNIFIED_BINDINGS,
  mikrovius_synth: MIKROVIUS_UNIFIED_BINDINGS, mc303_synth: MC303_UNIFIED_BINDINGS, emulator1_synth: EMULATOR1_UNIFIED_BINDINGS, pro800_synth: PRO008_UNIFIED_BINDINGS, sys1m_synth: SYS1M_UNIFIED_BINDINGS,
  external_midi: {
    cutoffHz: {}, resonance: {}, attack: {}, decay: {}, release: {}, lfoDepth: {}, chorusSend: {}, level: {}, pan: {},
  },
};

export function resolveUnifiedEngineControls(engineTypeId, stateObj = {}) {
  const known = ENGINE_BINDINGS[engineTypeId];
  const hasState = stateObj && typeof stateObj === 'object';
  return UNIFIED_COMMON_SPECS.map((base) => {
    const ov = known ? known[base.id] : (hasState && Object.prototype.hasOwnProperty.call(stateObj, base.id) ? {} : null);
    const fallbackGeneric = !known && (base.id === 'cutoffHz' || base.id === 'resonance' || base.id === 'level' || base.id === 'pan');
    const enabled = known ? Boolean(ov) : Boolean(ov || fallbackGeneric);
    const merged = ov ? { ...base, ...ov } : { ...base };
    return {
      ...merged,
      key: merged.key || base.id,
      disabled: !enabled,
    };
  });
}


