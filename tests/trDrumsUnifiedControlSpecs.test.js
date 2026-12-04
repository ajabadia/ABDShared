/**
 * ABDShared — tests/trDrumsUnifiedControlSpecs.test.js
 * Contrato del cajón unificado para los motores TR: cada engineTypeId resuelve
 * exactamente los controles y las claves reales de setParamByKey del C++, y los
 * flags de ENGINE_DRAWER_CAPABILITIES coinciden con el motor.
 * Strict line limit: < 200 lines.
 */

import { describe, it, expect } from 'vitest';
import {
  resolveUnifiedEngineControls,
  getEngineDrawerCapabilities,
} from '../Components/SynthEngines/index.js';

// id del control unificado -> clave real del motor (Code/SynthEngines/TrDrums)
const TR_ENGINES = {
  tr808_synth: { cutoffHz: 'cutoffHz', decay: 'bd.decay', level: 'level', pan: 'pan' },
  tr909_synth: { cutoffHz: 'cutoffHz', attack: 'bd.attack', decay: 'bd.decay', level: 'level', pan: 'pan' },
  tr_digital_synth: { cutoffHz: 'cutoffHz', level: 'level', pan: 'pan' },
};

const DRUM_CAPS = {
  cutoffOffset: true, resonanceOffset: false, envAttackOffset: false, envDecayOffset: true,
  envReleaseOffset: false, vibratoOffset: false, pitchCoarse: false, pitchFine: false,
  portaMode: false, eq: false, drive: false, sends: false, insertFx: false, pan: true, level: true,
};

const EXPECTED_CAPS = {
  tr808_synth: DRUM_CAPS,
  tr909_synth: { ...DRUM_CAPS, envAttackOffset: true },
  tr_digital_synth: { ...DRUM_CAPS, envDecayOffset: false },
};

describe('resolveUnifiedEngineControls — motores TR', () => {
  for (const [typeId, expected] of Object.entries(TR_ENGINES)) {
    it(`${typeId} habilita exactamente ${Object.keys(expected).join(', ')}`, () => {
      const specs = resolveUnifiedEngineControls(typeId);
      const enabled = specs.filter((spec) => !spec.disabled);

      expect(enabled.map((spec) => spec.id).sort()).toEqual(Object.keys(expected).sort());
      expect(Object.fromEntries(enabled.map((spec) => [spec.id, spec.key]))).toEqual(expected);

      const disabled = specs.filter((spec) => spec.disabled).map((spec) => spec.id).sort();
      expect(disabled).toEqual(specs.map((spec) => spec.id).filter((id) => !(id in expected)).sort());
    });

    it(`${typeId} devuelve los flags de cajón esperados`, () => {
      expect(getEngineDrawerCapabilities(typeId)).toEqual(EXPECTED_CAPS[typeId]);
      expect(getEngineDrawerCapabilities(typeId, true)).toEqual({
        ...EXPECTED_CAPS[typeId], eq: false, drive: false, sends: false, insertFx: false, pan: false,
      });
    });
  }

  it('un typeId mal escrito no hereda el mapa TR (cae al fallback genérico)', () => {
    for (const typo of ['tr808', 'TR909_synth', 'tr_digital']) {
      const ids = resolveUnifiedEngineControls(typo).filter((spec) => !spec.disabled).map((spec) => spec.id);
      expect(ids.sort()).toEqual(['cutoffHz', 'level', 'pan', 'resonance']);

      const caps = getEngineDrawerCapabilities(typo);
      expect(caps.resonanceOffset).toBe(true);
      expect(caps.insertFx).toBe(true);
    }
  });
});
