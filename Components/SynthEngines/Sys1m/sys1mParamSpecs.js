/**
 * ABDShared — Components/SynthEngines/Sys1m/sys1mParamSpecs.js
 * Canonical 71-parameter CDD v2.0 specs and translation helpers for sys1m_synth.
 * Strictly < 120 lines.
 */

import rolandSystem1mSpec from '../../../Contracts/roland_system1m_parameter_spec.json' with { type: 'json' };
import { MidiTranslationEngine } from '../../../Contracts/MidiTranslationEngine.ts';

export const SYS1M_PARAMETERS_SPEC = rolandSystem1mSpec;

export const SYS1M_FACTORY_PRESETS = [
  'Init ACB Saw', 'SuperSaw Anthem', 'SH Sub Bass', 'Dual Chorus Pad',
  'Acid 303 Squelch', 'Hard Sync Screamer', 'Cross-Mod Lead', 'Ring Mod Bell',
  'Logic Op Pluck', 'Vowel Formant Choir', 'FM Keys', 'ACB Cowbell',
  'Noise Saw Hoover', 'Crusher Industrial', 'Mono Filter FM', 'Pre-VCF Feedback',
  'Post-VCA Overdrive', 'Audio-Rate VCA Chop', 'Chaos S&H Matrix', 'Unison Reese Bass',
  'Warm Analog Brass', 'Lush Plate Strings', 'Stereo Delay Pluck', 'Sub-2 Oct Dub',
];

export const SYS1M_MANIFEST = Object.freeze({
  typeId: 'sys1m_synth',
  engineTypeId: 'sys1m_synth',
  displayName: 'Roland SYSTEM-1m',
  defaultPresetName: 'Init ACB Saw',
  defaultCategoryId: 0,
  factoryPresets: SYS1M_FACTORY_PRESETS,
});

export const SYS1M_PARAM_SPECS = rolandSystem1mSpec.parameters;
export const SYS1M_PARAM_LOOKUP = new Map(SYS1M_PARAM_SPECS.map((p) => [p.id, p]));

export function sys1mNormToDomain(paramId, norm01) {
  const meta = SYS1M_PARAM_LOOKUP.get(paramId);
  if (!meta) return Number(norm01) || 0;
  return MidiTranslationEngine.evalNormalizedToDomain(meta, Math.max(0, Math.min(1, Number(norm01) || 0)));
}

export function sys1mDomainToNorm(paramId, domainVal) {
  const meta = SYS1M_PARAM_LOOKUP.get(paramId);
  if (!meta) return 0;
  return MidiTranslationEngine.evalDomainToNormalized(meta, Number(domainVal));
}

export function sys1mWireToDomain(paramId, wireVal) {
  const meta = SYS1M_PARAM_LOOKUP.get(paramId);
  if (!meta) return Number(wireVal) || 0;
  return MidiTranslationEngine.wireToDomain(meta, Number(wireVal) || 0);
}

export function sys1mDomainToWire(paramId, domainVal) {
  const meta = SYS1M_PARAM_LOOKUP.get(paramId);
  if (!meta) return 0;
  return MidiTranslationEngine.domainToWire(meta, Number(domainVal));
}
