/**
 * ABDShared — Components/SynthEngines/Common/trDrumsUnifiedBindings.js
 * Common-denominator bindings and drawer capabilities for the TR drum engines
 * (tr808_synth, tr909_synth, tr_digital_synth). Keys are the real setParamByKey
 * keys of Code/SynthEngines/TrDrums.
 * Strictly < 200 lines. 0 #hex colors.
 */

const CUTOFF = { key: 'cutoffHz', label: 'Cutoff', labelEs: 'Corte', min: 200, max: 20000, defaultValue: 16000, log: true };
const LEVEL = { key: 'level', label: 'Level', labelEs: 'Nivel', min: 0, max: 1.5, defaultValue: 0.85 };
const PAN = { key: 'pan', label: 'Pan', labelEs: 'Panorama', min: -1, max: 1, defaultValue: 0, bipolar: true };

const TR_808_BINDINGS = {
  decay: { key: 'bd.decay', label: 'Kick Decay', labelEs: 'Decaim. Bombo', min: 0.05, max: 3.5, defaultValue: 0.42, log: true },
  cutoffHz: CUTOFF, level: LEVEL, pan: PAN,
};

const TR_909_BINDINGS = {
  attack: { key: 'bd.attack', label: 'Kick Punch', labelEs: 'Punch Bombo', min: 0, max: 2, defaultValue: 0.75 },
  decay: { key: 'bd.decay', label: 'Kick Decay', labelEs: 'Decaim. Bombo', min: 0.05, max: 2.5, defaultValue: 0.34, log: true },
  cutoffHz: { ...CUTOFF, defaultValue: 18000 }, level: LEVEL, pan: PAN,
};

const TR_DIGITAL_BINDINGS = {
  cutoffHz: { ...CUTOFF, defaultValue: 14000 }, level: LEVEL, pan: PAN,
};

export const TR_DRUM_UNIFIED_BINDINGS = Object.freeze({
  tr808_synth: Object.freeze(TR_808_BINDINGS),
  tr909_synth: Object.freeze(TR_909_BINDINGS),
  tr_digital_synth: Object.freeze(TR_DIGITAL_BINDINGS),
});

// Drum one-shots: no resonance, porta, pitch, EQ, drive, sends nor FX inserts.
const TR_CAPS = {
  cutoffOffset: true, resonanceOffset: false, envAttackOffset: false, envDecayOffset: true,
  envReleaseOffset: false, vibratoOffset: false, pitchCoarse: false, pitchFine: false,
  portaMode: false, eq: false, drive: false, sends: false, insertFx: false, pan: true, level: true,
};

export const TR_DRUM_DRAWER_CAPABILITIES = Object.freeze({
  tr808_synth: Object.freeze({ ...TR_CAPS }),
  tr909_synth: Object.freeze({ ...TR_CAPS, envAttackOffset: true }),
  tr_digital_synth: Object.freeze({ ...TR_CAPS, envDecayOffset: false }),
});
