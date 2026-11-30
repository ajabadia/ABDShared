/**
 * ABDShared — Components/SynthEngines/TrDrums/trDrumsP4Specs.js
 * Especificaciones de los modelos P4: SP-12 / DMX / RZ-1.
 * Ley de 12 bits derivada, measured=false: sin coeficientes de ROM.
 * Strictly < 200 lines.
 */

const padSpec = (i, label, labelEs, section) => ({
  id: `pad${i}.level`, key: `pad${i}.level`, label, labelEs, section,
  min: 0, max: 2, defaultValue: 1.0, step: 0.01, unit: '', log: false, bipolar: false,
});

const masterSpecs = (cutoff) => [
  { id: 'cutoffHz', key: 'cutoffHz', label: 'Cutoff', labelEs: 'Corte', section: 'master',
    min: 200, max: 20000, defaultValue: cutoff, step: 0.01, unit: 'Hz', log: true, bipolar: false },
  { id: 'level', key: 'level', label: 'Master', labelEs: 'Nivel Total', section: 'master',
    min: 0, max: 1.5, defaultValue: 0.85, step: 0.01, unit: '', log: false, bipolar: false },
  { id: 'pan', key: 'pan', label: 'Pan', labelEs: 'Panorama', section: 'master',
    min: -1, max: 1, defaultValue: 0, step: 0.01, unit: '', log: false, bipolar: true },
];

const NAMES = [
  ['BD1', 'Bombo 1'], ['BD2', 'Bombo 2'], ['SD1', 'Caja 1'], ['SD2', 'Caja 2'],
  ['Low Tom', 'Tom Grave'], ['Mid Tom', 'Tom Medio'], ['Hi Tom', 'Tom Agudo'], ['Rim', 'Aro'],
  ['Cowbell', 'Cencerro'], ['Clap', 'Palmas'], ['Shaker', 'Shaker'], ['CH', 'Charles Cerrado'],
  ['OH', 'Charles Abierto'], ['Crash', 'Crash'], ['Ride', 'Ride'], ['Perc', 'Percusión'],
];

const SECTIONS = ['kicks', 'kicks', 'snares', 'snares', 'toms', 'toms', 'toms', 'perc',
  'perc', 'perc', 'shakers', 'cymbals', 'cymbals', 'cymbals', 'cymbals', 'perc'];

function specsFor(cutoff) {
  const pads = NAMES.map((n, i) => padSpec(i, n[0], n[1], SECTIONS[i]));
  return Object.freeze([...pads, ...masterSpecs(cutoff)]);
}

export const SP12_SPECS = specsFor(12500);
export const DMX_SPECS = specsFor(13500);
export const RZ1_SPECS = specsFor(11500);
export const DX_SPECS = specsFor(14000);
export const DR550_SPECS = specsFor(16000);
export const DR660_SPECS = specsFor(17000);
export const P4_SPECS = Object.freeze([SP12_SPECS, DMX_SPECS, RZ1_SPECS, DX_SPECS, DR550_SPECS, DR660_SPECS]);

export function getP4Specs(model) {
  return P4_SPECS[model - 4] || SP12_SPECS;
}
