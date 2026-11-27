/**
 * ABDShared — Components/SynthEngines/AkaiZ48/akaiZ48ParamSpecs.js
 * Parameter specifications for the Akai Z4/Z8 / MPC4000 hardware-modeled sampler.
 * Capa aseptica: Wire(CDD) <-> Normalizado 0..1 <-> Dominio DSP del motor.
 * El CDD v2.0 es la SSOT: aqui solo se derivan claves y conversiones puras.
 * Strictly < 200 lines. 0 #hex colors.
 */

import { getParameterSpec } from '../../../Contracts/parameterSpecCatalog.js';

const Z48_SPEC = getParameterSpec('akai_z48_synth');
const KG = 'kg0';
const Z = `${KG}.z0`;

const KG_FIELDS = Object.freeze({
  kgLowKey: 'lowKey', kgHighKey: 'highKey', kgTune: 'tuneCents', kgLevel: 'levelDb',
  kgPan: 'pan', kgOutput: 'outputPort', kgMuteGroup: 'muteGroup', kgCrossfade: 'crossfade',
  kgEnvSelect: 'envSelect', kgFilterSelect: 'filterSelect',
});
const ZONE_FIELDS = Object.freeze({
  zoneLowKey: 'lowKey', zoneHighKey: 'highKey', zoneVelLow: 'velLow', zoneVelHigh: 'velHigh',
  sampleId: 'sampleId', sampleStart: 'start', sampleEnd: 'end', playbackMode: 'playbackMode',
  oneShot: 'oneShot', zoneFineTune: 'sampleFineTune', zoneCoarseTune: 'coarse', zoneLevel: 'levelDb',
  zonePan: 'pan', crossfadeIn: 'crossfadeIn', crossfadeOut: 'crossfadeOut',
});
const SECTIONS = Object.freeze({
  Program: 'program', Stretch: 'stretch', Master: 'master', Envelope: 'envelopes',
  Filter: 'filter', LFO: 'lfos', Keygroup: 'keygroup', Zone: 'zone', Loop: 'loop',
  ModMatrix: 'modmatrix', Sample: 'sample',
});

/** CDD id -> clave real de AkaiZ48SoundEngine (global, kgN, kgN.zM o modN). */
export function akaiZ48EngineKey(id, group = 'Program') {
  if (group === 'Keygroup') return `${KG}.${KG_FIELDS[id] || id}`;
  if (group === 'Zone') return `${Z}.${ZONE_FIELDS[id] || id}`;
  if (group === 'Loop' || group === 'Sample') return `${Z}.${id}`;
  if (group === 'ModMatrix') {
    const m = /^modSlot([1-8])(Source|Dest|Amount)$/.exec(id);
    return m ? `mod${m[1]}.${m[2] === 'Amount' ? 'amount' : m[2] === 'Dest' ? 'dest' : 'source'}` : id;
  }
  return id;
}

function conversionFor(id, group, key) {
  if (group === 'ModMatrix' && /Amount$/.test(id)) return 'div99';
  if (key === `${KG}.tuneCents`) return 'tune';
  if (key === `${KG}.levelDb` || key === `${Z}.levelDb`) return 'level';
  if (key === `${KG}.pan` || key === `${Z}.pan`) return 'pan';
  if (key === `${KG}.crossfade` || /crossfade(In|Out)$/.test(id)) return 'gain';
  return 'identity';
}

/** Los 132 parametros del CDD, sin copiar tablas ni puntos del oraculo. */
export const AKAI_Z48_PARAM_SPECS = Object.freeze(
  (Z48_SPEC?.parameters ?? []).map((p) => {
    const isModAmount = p.group === 'ModMatrix' && /Amount$/.test(p.id);
    const intStep = p.type === 'integer' || isModAmount;
    const key = akaiZ48EngineKey(p.id, p.group);
    return Object.freeze({
      id: p.id, key, cddId: p.id, label: p.name, labelEs: p.name,
      group: p.group, section: SECTIONS[p.group] || 'program',
      min: p.min, max: p.max, defaultValue: p.default,
      step: intStep ? 1 : 0.1, intStep,
      log: p.curve === 'Exp' && p.min > 0,
      bipolar: p.min < 0,
      isSwitch: p.unit === 'bool' || p.type === 'boolean',
      unit: p.unit === 'bool' || p.unit === 'enum' ? '' : p.unit,
      curve: p.curve, domainMin: p.domainMin, domainMax: p.domainMax,
      conversion: conversionFor(p.id, p.group, key),
      measured: p.measured, tolerance: p.tolerance,
    });
  })
);

export const AKAI_Z48_PARAM_LOOKUP = new Map(AKAI_Z48_PARAM_SPECS.map((p) => [p.id, p]));

/** Pestañas de primer nivel: dominios coherentes, como LA-50 / CM-32L. */
export const AKAI_Z48_TOP_TABS = Object.freeze([
  { id: 'presets', label: 'Presets', labelEs: 'Presets' },
  { id: 'program', label: 'Program', labelEs: 'Programa' },
  { id: 'voice', label: 'Voice', labelEs: 'Voz' },
  { id: 'keygroup', label: 'Keygroup', labelEs: 'Keygroup' },
  { id: 'sample', label: 'Sample', labelEs: 'Muestra' },
  { id: 'mod', label: 'Mod Matrix', labelEs: 'Matriz' },
]);

/** Seccion CDD -> pestana de primer nivel que la contiene. */
export const AKAI_Z48_SECTION_TAB = Object.freeze({
  program: 'program', stretch: 'program', master: 'program',
  envelopes: 'voice', filter: 'voice', lfos: 'voice',
  keygroup: 'keygroup', zone: 'keygroup', loop: 'sample',
  sample: 'sample', modmatrix: 'mod',
});

/** Subpestañas por dominio; ninguna vista supera 24 controles a la vez. */
export const AKAI_Z48_PAGES = Object.freeze({
  program: [
    { id: 'main', label: 'PROGRAM / MASTER', labelEs: 'PROGRAMA / MAESTRO', sections: ['program', 'master'] },
    { id: 'stretch', label: 'TIME STRETCH', labelEs: 'TIME STRETCH', sections: ['stretch'] },
  ],
  voice: [
    { id: 'envelopes', label: 'ENVELOPES', labelEs: 'ENVOLVENTES', sections: ['envelopes'] },
    { id: 'filter', label: 'FILTERS', labelEs: 'FILTROS', sections: ['filter'] },
    { id: 'lfos', label: 'LFO 1 / 2', labelEs: 'LFO 1 / 2', sections: ['lfos'] },
  ],
  keygroup: [
    { id: 'keygroup', label: 'KEYGROUP', labelEs: 'KEYGROUP', sections: ['keygroup'] },
    { id: 'zone', label: 'ZONE', labelEs: 'ZONA', sections: ['zone'] },
  ],
  sample: [
    { id: 'loop', label: 'LOOPS 1-8', labelEs: 'LOOPS 1-8', sections: ['loop'] },
    { id: 'sample', label: 'SAMPLE', labelEs: 'MUESTRA', sections: ['sample'] },
  ],
  mod: [
    { id: 'modmatrix', label: 'MOD MATRIX', labelEs: 'MATRIZ', sections: ['modmatrix'], matrix: true },
  ],
});

const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, Number.isFinite(v) ? v : lo));
const clamp01 = (v) => clamp(v, 0, 1);
const roundTo = (v, step) => Math.round(v / step) * step;
// Igual que std::lround: -49.5 -> -50, no -49 como Math.round de JS.
const roundSym = (v) => (v < 0 ? -Math.round(-v) : Math.round(v));

export function akaiZ48WireToNorm(p, raw) {
  const v = Number.isFinite(raw) ? clamp(raw, p.min, p.max) : p.defaultValue;
  if (p.log) return clamp01(Math.log(Math.max(p.min, v) / p.min) / Math.log(p.max / p.min));
  return clamp01((v - p.min) / Math.max(1e-6, p.max - p.min));
}

export function akaiZ48NormToWire(p, norm) {
  const n = clamp01(norm);
  const raw = p.log ? p.min * Math.pow(p.max / p.min, n) : p.min + n * (p.max - p.min);
  return p.intStep ? roundSym(raw) : roundTo(raw, 0.1);
}

/** Conversiones propias, identicas a las leyes lineales declaradas en AkaiZ48Curves. */
export function akaiZ48WireToEngine(p, wire) {
  const w = Number.isFinite(wire) ? wire : p.defaultValue;
  switch (p.conversion) {
    case 'tune': return clamp((w - 49.5) / 49.5 * 50, -50, 50);
    case 'level': return w / 99 * 96 - 96;
    case 'pan': return clamp((w - 49.5) / 49.5, -1, 1);
    case 'gain': return clamp01(w / 99);
    case 'div99': return clamp(w / 99, -1, 1);
    default: return w;
  }
}

export function akaiZ48EngineToWire(p, engineValue) {
  const v = Number.isFinite(engineValue) ? engineValue : akaiZ48WireToEngine(p, p.defaultValue);
  let wire;
  switch (p.conversion) {
    case 'tune': wire = (clamp(v, -50, 50) / 50 + 1) * 49.5; break;
    case 'level': wire = (clamp(v, -96, 0) + 96) / 96 * 99; break;
    case 'pan': wire = (clamp(v, -1, 1) + 1) / 2 * 99; break;
    case 'gain': wire = clamp01(v) * 99; break;
    case 'div99': wire = clamp(v, -1, 1) * 99; break;
    default: wire = v;
  }
  return p.intStep ? roundSym(wire) : roundTo(wire, 0.1);
}
