/**
 * ABDShared — Components/SynthEngines/Mc303/mc303ParamSpecs.js
 * SSOT parameter specs & Wire <-> Norm <-> Physical Domain bridge for ABDRMC-303 (mc303_synth).
 * Strictly < 190 lines. 0 #hex/rgb literals.
 */

import rolandMc303Spec from '../../../Contracts/roland_mc303_parameter_spec.json' with { type: 'json' };
import { MidiTranslationEngine } from '../../../Contracts/MidiTranslationEngine.ts';

const mc303Translator = new MidiTranslationEngine(rolandMc303Spec);

export const MC303_PARAMETER_SPEC = rolandMc303Spec;
export const MC303_PARAM_LOOKUP = new Map(rolandMc303Spec.parameters.map((p) => [p.id, p]));

const choicesFor = (id, fallback = []) => Object.freeze(MC303_PARAM_LOOKUP.get(id)?.choices ?? fallback);

export const MC303_REVERB_MACROS = choicesFor('fx.reverbMacro');
export const MC303_CHORUS_MACROS = choicesFor('fx.chorusMacro');
export const MC303_DELAY_MACROS = choicesFor('fx.delayMacro');
export const MC303_LFO_WAVEFORMS = choicesFor('lfo.waveform');
export const MC303_MUTE_GROUPS = choicesFor('drum.padMuteGroup');
export const MC303_TRIGGER_MODES = choicesFor('drum.padTrigger');

export const MC303_DRUM_QUICK_NOTES = Object.freeze([
  { note: 35, en: 'Acoustic BD', es: 'Bombo Acúst.' },
  { note: 36, en: 'Kick', es: 'Bombo' },
  { note: 38, en: 'Snare', es: 'Caja' },
  { note: 39, en: 'Handclap', es: 'Palmas' },
  { note: 42, en: 'Closed HH', es: 'HH Cerrado' },
  { note: 44, en: 'Pedal HH', es: 'HH Pedal' },
  { note: 45, en: 'Low Tom', es: 'Tom Grave' },
  { note: 46, en: 'Open HH', es: 'HH Abierto' },
  { note: 47, en: 'Mid Tom', es: 'Tom Medio' },
  { note: 49, en: 'Crash', es: 'Crash' },
  { note: 50, en: 'High Tom', es: 'Tom Agudo' },
  { note: 51, en: 'Ride', es: 'Ride' },
  { note: 56, en: 'Cowbell', es: 'Cencerro' },
]);

export const MC303_DRUM_PAD_DEFAULTS = Object.freeze({
  pitch: 0,
  level: 1,
  pan: 0,
  reverb: 0.315,
  chorus: 0,
  muteGroup: 0,
  wave: 0,
  trigger: 0,
  cutoff: 14000,
  resonance: 0,
  attack: 0,
  decay: 250,
});

export const MC303_FACTORY_PRESETS = Object.freeze([
  Object.freeze({ index: 0, name: 'Init Acid Saw', categoryId: 0, isDrum: false }),
  Object.freeze({ index: 1, name: 'TB-303 Squelch', categoryId: 1, isDrum: false }),
  Object.freeze({ index: 2, name: 'JP-8000 SuperPad', categoryId: 2, isDrum: false }),
  Object.freeze({ index: 3, name: '101 Sub Bass', categoryId: 1, isDrum: false }),
  Object.freeze({ index: 4, name: 'Rave Hoover', categoryId: 3, isDrum: false }),
  Object.freeze({ index: 5, name: 'Classic E.Piano', categoryId: 4, isDrum: false }),
  Object.freeze({ index: 6, name: 'TR-909 Fallback', categoryId: 5, isDrum: true }),
  Object.freeze({ index: 7, name: 'TR-808 Fallback', categoryId: 5, isDrum: true }),
]);

export const mc303WireToDomain = (id, rawWire) => mc303Translator.wireToDomain(id, rawWire);
export const mc303DomainToWire = (id, domainVal) => mc303Translator.domainToWire(id, domainVal);
export const mc303NormToDomain = (id, norm01) => mc303Translator.normalizedToDomain(id, norm01);
export const mc303DomainToNorm = (id, domainVal) => mc303Translator.domainToNormalized(id, domainVal);
