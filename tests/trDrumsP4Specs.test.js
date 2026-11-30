// @vitest-environment jsdom
import { describe, expect, it } from 'vitest';
import './setup.js';
import { getTrDigitalSpecs } from '../Components/SynthEngines/TrDrums/trDrumsParamSpecs.js';
import { SP12_SPECS, DMX_SPECS, RZ1_SPECS, getP4Specs } from '../Components/SynthEngines/TrDrums/trDrumsP4Specs.js';
import {
  TR_DIGITAL_P4_COVERS,
  resolveTrDigitalP4Cover,
} from '../Components/SynthEngines/TrDrums/trDrumsP4Covers.js';

describe('TR Digital P4 (SP-12 / DMX / RZ-1)', () => {
  it('expone 19 parametros por modelo con 16 pads y secciones propias', () => {
    for (const specs of [SP12_SPECS, DMX_SPECS, RZ1_SPECS]) {
      expect(specs).toHaveLength(19);
      expect(specs.filter((s) => s.id.startsWith('pad'))).toHaveLength(16);
      expect(specs.some((s) => s.id === 'cutoffHz')).toBe(true);
      expect(specs.some((s) => s.id === 'level')).toBe(true);
      expect(specs.some((s) => s.id === 'pan')).toBe(true);
    }
  });

  it('getTrDigitalSpecs delega en el modelo P4 correcto', () => {
    expect(getTrDigitalSpecs(4)).toBe(SP12_SPECS);
    expect(getTrDigitalSpecs(5)).toBe(DMX_SPECS);
    expect(getTrDigitalSpecs(6)).toBe(RZ1_SPECS);
    expect(getP4Specs(99)).toBe(SP12_SPECS);
    expect(getTrDigitalSpecs(0)).not.toBe(SP12_SPECS);
  });

  it('resuelve nombres e indices de preset a caratulas vectoriales propias', () => {
    expect(resolveTrDigitalP4Cover('SP-12 Sampled Kit', 0)).toBe(TR_DIGITAL_P4_COVERS[0]);
    expect(resolveTrDigitalP4Cover('DMX Punch Kit', 0)).toBe(TR_DIGITAL_P4_COVERS[1]);
    expect(resolveTrDigitalP4Cover('RZ-1 Digital Kit', 0)).toBe(TR_DIGITAL_P4_COVERS[2]);
    expect(resolveTrDigitalP4Cover('TR-707 Rhythm Kit', 0)).toBe('');
    expect(TR_DIGITAL_P4_COVERS).toHaveLength(3);
    for (const cover of TR_DIGITAL_P4_COVERS) {
      expect(cover.startsWith('data:image/svg+xml')).toBe(true);
      expect(cover).not.toContain('https://');
      expect(cover).not.toContain('%3Cimage');
    }
  });

  it('no declara measurement alguna en las leyendas de los specs', () => {
    for (const specs of [SP12_SPECS, DMX_SPECS, RZ1_SPECS]) {
      for (const spec of specs) expect(spec.unit).not.toBe('measured');
    }
  });
});
