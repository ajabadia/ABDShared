/**
 * ABDShared — Components/SynthEngines/TrDrums/trDrumsParamSpecs.js
 * Parameter specifications for TR-808, TR-909 and TR-Digital (707/727/505/626 + P4).
 * Strictly < 200 lines.
 */

import { getP4Specs } from './trDrumsP4Specs.js';

const mkSpec = (id, label, labelEs, section, min, max, def, opts = {}) => ({
  id, key: id, label, labelEs, section, min, max, defaultValue: def,
  step: opts.step ?? (opts.intStep ? 1 : 0.01),
  unit: opts.unit || '',
  log: Boolean(opts.log),
  bipolar: Boolean(opts.bipolar),
});

export const TR808_SPECS = Object.freeze([
  // Kick
  mkSpec('bd.level', 'BD Vol', 'Vol Bombo', 'bd', 0, 2, 1.0),
  mkSpec('bd.tune', 'BD Tune', 'Afin. BD', 'bd', -24, 24, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('bd.decay', 'BD Decay', 'Dec. BD', 'bd', 0.05, 3.5, 0.42, { log: true, unit: 's' }),
  mkSpec('bd.tone', 'BD Tone', 'Tono BD', 'bd', 0, 1, 0.5),

  // Snare
  mkSpec('sd.level', 'SD Vol', 'Vol Caja', 'sd', 0, 2, 0.85),
  mkSpec('sd.tune', 'SD Tune', 'Afin. SD', 'sd', -24, 24, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('sd.snappy', 'Snappy', 'Bordonera', 'sd', 0, 1, 0.65),
  mkSpec('sd.tone', 'SD Tone', 'Tono Caja', 'sd', 0, 1, 0.50),
  mkSpec('sd.decay', 'SD Decay', 'Dec. Caja', 'sd', 0.05, 1.5, 0.18, { log: true, unit: 's' }),

  // Toms
  mkSpec('lt.level', 'Low Tom', 'Tom Grave', 'toms', 0, 2, 0.85),
  mkSpec('lt.tune', 'LT Tune', 'Afin. LT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('mt.level', 'Mid Tom', 'Tom Medio', 'toms', 0, 2, 0.85),
  mkSpec('mt.tune', 'MT Tune', 'Afin. MT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('ht.level', 'Hi Tom', 'Tom Agudo', 'toms', 0, 2, 0.85),
  mkSpec('ht.tune', 'HT Tune', 'Afin. HT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),

  // Perc
  mkSpec('rs.level', 'Rimshot', 'Aro / Rim', 'perc', 0, 2, 0.80),
  mkSpec('cp.level', 'Handclap', 'Palmas / Clap', 'perc', 0, 2, 0.85),
  mkSpec('cp.decay', 'CP Decay', 'Dec. Palmas', 'perc', 0.05, 1.0, 0.18, { log: true, unit: 's' }),
  mkSpec('cb.level', 'Cowbell', 'Cencerro', 'perc', 0, 2, 0.80),
  mkSpec('cb.tune', 'CB Tune', 'Afin. Cenc.', 'perc', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),

  // Hats & Cymbals
  mkSpec('ch.level', 'CH Vol', 'Vol CH', 'hats', 0, 2, 0.75),
  mkSpec('oh.level', 'OH Vol', 'Vol OH', 'hats', 0, 2, 0.80),
  mkSpec('oh.decay', 'OH Decay', 'Dec. OH', 'hats', 0.05, 1.5, 0.35, { log: true, unit: 's' }),
  mkSpec('cy.level', 'Cymbal', 'Platillo', 'hats', 0, 2, 0.80),
  mkSpec('cy.decay', 'CY Decay', 'Dec. Plato', 'hats', 0.1, 3.0, 1.2, { log: true, unit: 's' }),

  // Master
  mkSpec('cutoffHz', 'Cutoff', 'Corte Maestro', 'master', 200, 20000, 16000, { log: true, unit: 'Hz' }),
  mkSpec('level', 'Master', 'Nivel Total', 'master', 0, 1.5, 0.85),
  mkSpec('pan', 'Pan', 'Panorama', 'master', -1, 1, 0, { bipolar: true }),
]);

export const TR909_SPECS = Object.freeze([
  // Kick
  mkSpec('bd.level', 'BD Vol', 'Vol Bombo', 'bd', 0, 2, 1.0),
  mkSpec('bd.tune', 'BD Tune', 'Afin. BD', 'bd', -24, 24, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('bd.attack', 'Attack', 'Pegada Punch', 'bd', 0, 2, 0.75),
  mkSpec('bd.decay', 'BD Decay', 'Dec. BD', 'bd', 0.05, 2.5, 0.34, { log: true, unit: 's' }),

  // Snare
  mkSpec('sd.level', 'SD Vol', 'Vol Caja', 'sd', 0, 2, 0.90),
  mkSpec('sd.tune', 'SD Tune', 'Afin. SD', 'sd', -24, 24, 3, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('sd.snappy', 'Snappy', 'Bordonera', 'sd', 0, 1, 0.80),
  mkSpec('sd.tone', 'SD Tone', 'Tono Caja', 'sd', 0, 1, 0.60),

  // Toms
  mkSpec('lt.level', 'Low Tom', 'Tom Grave', 'toms', 0, 2, 0.85),
  mkSpec('lt.tune', 'LT Tune', 'Afin. LT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('mt.level', 'Mid Tom', 'Tom Medio', 'toms', 0, 2, 0.85),
  mkSpec('mt.tune', 'MT Tune', 'Afin. MT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),
  mkSpec('ht.level', 'Hi Tom', 'Tom Agudo', 'toms', 0, 2, 0.85),
  mkSpec('ht.tune', 'HT Tune', 'Afin. HT', 'toms', -12, 12, 0, { step: 1, bipolar: true, unit: 'st' }),

  // Perc
  mkSpec('rs.level', 'Rimshot', 'Aro / Rim', 'perc', 0, 2, 0.80),
  mkSpec('cp.level', 'Handclap', 'Palmas / Clap', 'perc', 0, 2, 0.85),

  // Hats & Cymbals
  mkSpec('ch.level', 'CH Vol', 'Vol CH', 'hats', 0, 2, 0.80),
  mkSpec('ch.decay', 'CH Decay', 'Dec. CH', 'hats', 0.01, 0.5, 0.06, { log: true, unit: 's' }),
  mkSpec('oh.level', 'OH Vol', 'Vol OH', 'hats', 0, 2, 0.85),
  mkSpec('oh.decay', 'OH Decay', 'Dec. OH', 'hats', 0.05, 1.5, 0.32, { log: true, unit: 's' }),
  mkSpec('cc.level', 'Crash', 'Plato Crash', 'hats', 0, 2, 0.80),
  mkSpec('rd.level', 'Ride', 'Plato Ride', 'hats', 0, 2, 0.80),

  // Master
  mkSpec('cutoffHz', 'Cutoff', 'Corte Maestro', 'master', 200, 20000, 18000, { log: true, unit: 'Hz' }),
  mkSpec('level', 'Master', 'Nivel Total', 'master', 0, 1.5, 0.85),
  mkSpec('pan', 'Pan', 'Panorama', 'master', -1, 1, 0, { bipolar: true }),
]);

export function getTrDigitalSpecs(model = 0) {
  if (model >= 4 && model <= 9) return getP4Specs(model);
  if (model === 1) { // TR-727 Latin Percussion
    return Object.freeze([
      mkSpec('pad0.level', 'Bongo H', 'Bongó Alto', 'bongos', 0, 2, 1.0),
      mkSpec('pad1.level', 'Bongo L', 'Bongó Bajo', 'bongos', 0, 2, 1.0),
      mkSpec('pad2.level', 'Conga M', 'Conga Mute', 'congas', 0, 2, 1.0),
      mkSpec('pad3.level', 'Conga H', 'Conga Abierta', 'congas', 0, 2, 1.0),
      mkSpec('pad4.level', 'Conga L', 'Conga Grave', 'congas', 0, 2, 1.0),
      mkSpec('pad5.level', 'Timbale H', 'Paila Alta', 'timbales', 0, 2, 1.0),
      mkSpec('pad6.level', 'Timbale L', 'Paila Baja', 'timbales', 0, 2, 1.0),
      mkSpec('pad7.level', 'Agogo H', 'Agogô Alto', 'bells', 0, 2, 1.0),
      mkSpec('pad8.level', 'Agogo L', 'Agogô Bajo', 'bells', 0, 2, 1.0),
      mkSpec('pad9.level', 'Cabasa', 'Cabasa', 'shakers', 0, 2, 1.0),
      mkSpec('pad10.level', 'Maracas', 'Maracas', 'shakers', 0, 2, 1.0),
      mkSpec('pad11.level', 'Quijada', 'Quijada', 'shakers', 0, 2, 1.0),
      mkSpec('pad12.level', 'Whistle S', 'Silbato Corto', 'whistle', 0, 2, 1.0),
      mkSpec('pad13.level', 'Whistle L', 'Silbato Largo', 'whistle', 0, 2, 1.0),
      mkSpec('pad14.level', 'Star Chime', 'Cortina / Guiro', 'toys', 0, 2, 1.0),
      mkSpec('pad15.level', 'Claves', 'Claves', 'toys', 0, 2, 1.0),
      mkSpec('cutoffHz', 'Cutoff', 'Corte', 'master', 200, 20000, 16000, { log: true, unit: 'Hz' }),
      mkSpec('level', 'Master', 'Nivel Total', 'master', 0, 1.5, 0.85),
      mkSpec('pan', 'Pan', 'Panorama', 'master', -1, 1, 0, { bipolar: true }),
    ]);
  }
  // TR-707 (and 505/626 default)
  return Object.freeze([
    mkSpec('pad0.level', 'BD1 Vol', 'Bombo 1', 'kicks', 0, 2, 1.0),
    mkSpec('pad1.level', 'BD2 Vol', 'Bombo 2', 'kicks', 0, 2, 1.0),
    mkSpec('pad2.level', 'SD1 Vol', 'Caja 1', 'snares', 0, 2, 1.0),
    mkSpec('pad3.level', 'SD2 Vol', 'Caja 2', 'snares', 0, 2, 1.0),
    mkSpec('pad4.level', 'Low Tom', 'Tom Grave', 'toms', 0, 2, 1.0),
    mkSpec('pad5.level', 'Mid Tom', 'Tom Medio', 'toms', 0, 2, 1.0),
    mkSpec('pad6.level', 'Hi Tom', 'Tom Agudo', 'toms', 0, 2, 1.0),
    mkSpec('pad7.level', 'Rimshot', 'Aro Rim', 'perc', 0, 2, 1.0),
    mkSpec('pad8.level', 'Cowbell', 'Cencerro', 'perc', 0, 2, 1.0),
    mkSpec('pad9.level', 'Handclap', 'Palmas', 'perc', 0, 2, 1.0),
    mkSpec('pad10.level', 'Tambourine', 'Pandereta', 'perc', 0, 2, 1.0),
    mkSpec('pad11.level', 'Closed Hat', 'Charles Cerrado', 'cymbals', 0, 2, 1.0),
    mkSpec('pad12.level', 'Open Hat', 'Charles Abierto', 'cymbals', 0, 2, 1.0),
    mkSpec('pad13.level', 'Crash', 'Plato Crash', 'cymbals', 0, 2, 1.0),
    mkSpec('pad14.level', 'Ride', 'Plato Ride', 'cymbals', 0, 2, 1.0),
    mkSpec('cutoffHz', 'Cutoff', 'Corte', 'master', 200, 20000, 16000, { log: true, unit: 'Hz' }),
    mkSpec('level', 'Master', 'Nivel Total', 'master', 0, 1.5, 0.85),
    mkSpec('pan', 'Pan', 'Panorama', 'master', -1, 1, 0, { bipolar: true }),
  ]);
}
