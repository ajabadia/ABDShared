import { LFO_SRC } from './roland_d50_contract_defs.mjs';

export function registerPartialParams(addParam) {
  for (const [t, tn, cBase, p1Base, p2Base] of [['u', 'Upper', 128, 0, 64], ['l', 'Lower', 320, 192, 256]]) {
    for (const [p, pn, pb, bit] of [['p1', 'P1', p1Base, 0], ['p2', 'P2', p2Base, 1]]) {
      const pre = `${t}_${p}`, lbl = `${tn} ${pn}`, isUP1 = t === 'u' && p === 'p1';
      addParam({ id: `${pre}_enabled`, name: `${lbl} Active`, group: 'Voice', scope: 'zone', type: 'boolean', min: 0, max: 1, default: 1, unit: 'enum', wireCodec: 'Bitfield', encoding: 'Bit', bitShift: bit, byteOffset: cBase + 46 });
      addParam({ id: `${pre}_coarse`, name: `${lbl} Coarse`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 96, default: 36, unit: 'st', byteOffset: pb + 0 });
      addParam({ id: `${pre}_fine`, name: `${lbl} Fine`, group: 'Oscillators', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 50, wireZeroCenter: 50, domainMin: -50, domainMax: 50, unit: 'cents', byteOffset: pb + 1 });
      addParam({ id: `${pre}_keyfollow`, name: `${lbl} Keyfollow`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 16, default: 11, byteOffset: pb + 2 });
      addParam({ id: `${pre}_wgLfoMode`, name: `${lbl} WG LFO Mode`, group: 'Oscillators', scope: 'zone', type: 'choice', min: 0, max: 3, default: 0, unit: 'enum', choices: ['Off', '+', '-', 'A&L'], byteOffset: pb + 3 });
      addParam({ id: `${pre}_wgPenvMode`, name: `${lbl} WG P-Env Mode`, group: 'Oscillators', scope: 'zone', type: 'choice', min: 0, max: 2, default: 0, unit: 'enum', choices: ['Off', '+', '-'], byteOffset: pb + 4 });
      addParam({ id: `${pre}_wgBendMode`, name: `${lbl} WG Bend Mode`, group: 'Oscillators', scope: 'zone', type: 'choice', min: 0, max: 2, default: 1, unit: 'enum', choices: ['Off', 'KF', 'Norm'], byteOffset: pb + 5 });
      addParam({ id: `${pre}_waveform`, name: `${lbl} Waveform`, group: 'Oscillators', scope: 'zone', type: 'choice', min: 0, max: 1, default: 1, unit: 'enum', choices: ['Square', 'Saw'], byteOffset: pb + 6 });
      addParam({ id: `${pre}_pcmWave`, name: `${lbl} PCM Wave`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 255, default: 0, unit: 'enum', byteOffset: pb + 7 });
      addParam({ id: `${pre}_pulseWidth`, name: `${lbl} Pulse Width`, group: 'Oscillators', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 50, unit: '%', byteOffset: pb + 8 });
      addParam({ id: `${pre}_pwVelocity`, name: `${lbl} PW Velocity`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 14, default: 7, wireZeroCenter: 7, domainMin: -7, domainMax: 7, byteOffset: pb + 9 });
      addParam({ id: `${pre}_pwLfoSelect`, name: `${lbl} PW LFO Select`, group: 'Oscillators', scope: 'zone', type: 'choice', min: 0, max: 5, default: 0, unit: 'enum', choices: LFO_SRC, byteOffset: pb + 10 });
      addParam({ id: `${pre}_pwLfoDepth`, name: `${lbl} PW LFO Depth`, group: 'Oscillators', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: pb + 11 });
      addParam({ id: `${pre}_pwAftertouch`, name: `${lbl} PW Aftertouch`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 14, default: 7, wireZeroCenter: 7, domainMin: -7, domainMax: 7, byteOffset: pb + 12 });
      addParam({ id: `${pre}_tvfCutoff`, name: `${lbl} TVF Cutoff`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 65, cc: isUP1 ? 74 : null, byteOffset: pb + 13, role: isUP1 ? 'FilterCutoff' : undefined });
      addParam({ id: `${pre}_tvfResonance`, name: `${lbl} TVF Resonance`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 30, default: 5, cc: isUP1 ? 71 : null, byteOffset: pb + 14, role: isUP1 ? 'FilterResonance' : undefined });
      addParam({ id: `${pre}_tvfKeyfollow`, name: `${lbl} TVF Keyfollow`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 16, default: 3, byteOffset: pb + 15 });
      addParam({ id: `${pre}_tvfBiasPoint`, name: `${lbl} TVF Bias Point`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 127, default: 27, byteOffset: pb + 16 });
      addParam({ id: `${pre}_tvfBiasLevel`, name: `${lbl} TVF Bias Level`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 14, default: 7, wireZeroCenter: 7, domainMin: -7, domainMax: 7, byteOffset: pb + 17 });
      addParam({ id: `${pre}_tvfEnvDepth`, name: `${lbl} TVF Env Depth`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 40, byteOffset: pb + 18 });
      addParam({ id: `${pre}_tvfEnvVelo`, name: `${lbl} TVF Env Velocity`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 40, byteOffset: pb + 19 });
      addParam({ id: `${pre}_tvfEnvDepthKf`, name: `${lbl} TVF Env Depth KF`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 4, default: 0, byteOffset: pb + 20 });
      addParam({ id: `${pre}_tvfEnv_timeKf`, name: `${lbl} TVF Env Time KF`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 4, default: 0, byteOffset: pb + 21 });
      [0, 50, 50, 50, 40].forEach((def, i) => addParam({ id: `${pre}_tvfEnv_t${i}`, name: `${lbl} TVF Env T${i + 1}`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: def, byteOffset: pb + 22 + i }));
      [100, 80, 70, 65].forEach((def, i) => addParam({ id: `${pre}_tvfEnv_l${i}`, name: `${lbl} TVF Env L${i + 1}`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: def, byteOffset: pb + 27 + i }));
      addParam({ id: `${pre}_tvfEnv_end`, name: `${lbl} TVF Env End`, group: 'Filter', scope: 'zone', type: 'boolean', min: 0, max: 1, default: 0, unit: 'enum', byteOffset: pb + 31 });
      addParam({ id: `${pre}_tvfLfoSelect`, name: `${lbl} TVF LFO Select`, group: 'Filter', scope: 'zone', type: 'choice', min: 0, max: 5, default: 0, unit: 'enum', choices: LFO_SRC, byteOffset: pb + 32 });
      addParam({ id: `${pre}_tvfLfoDepth`, name: `${lbl} TVF LFO Depth`, group: 'Filter', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: pb + 33 });
      addParam({ id: `${pre}_tvfAftertouch`, name: `${lbl} TVF Aftertouch`, group: 'Filter', scope: 'zone', type: 'integer', min: 0, max: 14, default: 7, wireZeroCenter: 7, domainMin: -7, domainMax: 7, byteOffset: pb + 34 });
      addParam({ id: `${pre}_tvaLevel`, name: `${lbl} TVA Level`, group: 'Envelopes', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 90, byteOffset: pb + 35 });
      addParam({ id: `${pre}_tvaVeloRange`, name: `${lbl} TVA Velo Range`, group: 'Envelopes', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 75, wireZeroCenter: 50, domainMin: -50, domainMax: 50, byteOffset: pb + 36 });
      addParam({ id: `${pre}_tvaBiasPoint1`, name: `${lbl} TVA Bias Point 1`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 127, default: 27, byteOffset: pb + 37 });
      addParam({ id: `${pre}_tvaBiasLevel1`, name: `${lbl} TVA Bias Level 1`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 12, default: 12, domainMin: -12, domainMax: 0, byteOffset: pb + 38 });
      [0, 50, 50, 50, 40].forEach((def, i) => addParam({ id: `${pre}_tvaEnv_t${i}`, name: `${lbl} TVA Env T${i + 1}`, group: 'Envelopes', scope: 'zone', type: 'continuous', min: 0, max: 100, default: def, cc: isUP1 && i === 0 ? 73 : (isUP1 && i === 4 ? 72 : null), byteOffset: pb + 39 + i, role: isUP1 && i === 0 ? 'AmpEnvAttack' : (isUP1 && i === 4 ? 'AmpEnvRelease' : undefined) }));
      [100, 80, 70, 65].forEach((def, i) => addParam({ id: `${pre}_tvaEnv_l${i}`, name: `${lbl} TVA Env L${i + 1}`, group: 'Envelopes', scope: 'zone', type: 'continuous', min: 0, max: 100, default: def, byteOffset: pb + 44 + i }));
      addParam({ id: `${pre}_tvaEnv_end`, name: `${lbl} TVA Env End`, group: 'Envelopes', scope: 'zone', type: 'boolean', min: 0, max: 1, default: 0, unit: 'enum', byteOffset: pb + 48 });
      addParam({ id: `${pre}_tvaEnv_velKf`, name: `${lbl} TVA Env Velo KF`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 4, default: 0, byteOffset: pb + 49 });
      addParam({ id: `${pre}_tvaEnv_timeKf`, name: `${lbl} TVA Env Time KF`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 4, default: 0, byteOffset: pb + 50 });
      addParam({ id: `${pre}_tvaLfoSelect`, name: `${lbl} TVA LFO Select`, group: 'Envelopes', scope: 'zone', type: 'choice', min: 0, max: 5, default: 0, unit: 'enum', choices: LFO_SRC, byteOffset: pb + 51 });
      addParam({ id: `${pre}_tvaLfoDepth`, name: `${lbl} TVA LFO Depth`, group: 'Envelopes', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: pb + 52 });
      addParam({ id: `${pre}_tvaAftertouch`, name: `${lbl} TVA Aftertouch`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 14, default: 7, wireZeroCenter: 7, domainMin: -7, domainMax: 7, byteOffset: pb + 53 });
      addParam({ id: `${pre}_tvaBiasPoint2`, name: `${lbl} TVA Bias Point 2`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 127, default: 27, sysex: false });
      addParam({ id: `${pre}_tvaBiasLevel2`, name: `${lbl} TVA Bias Level 2`, group: 'Envelopes', scope: 'zone', type: 'integer', min: 0, max: 12, default: 12, domainMin: -12, domainMax: 0, sysex: false });
      addParam({ id: `${pre}_mt32PenvDepth`, name: `${lbl} MT-32 P-Env Depth`, group: 'Oscillators', scope: 'zone', type: 'integer', min: 0, max: 10, default: 0, sysex: false });
      addParam({ id: `${pre}_mt32LfoRate`, name: `${lbl} MT-32 LFO Rate`, group: 'LFO', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, sysex: false });
      addParam({ id: `${pre}_mt32LfoDepth`, name: `${lbl} MT-32 LFO Depth`, group: 'LFO', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, sysex: false });
      addParam({ id: `${pre}_mt32LfoModSens`, name: `${lbl} MT-32 LFO Mod Sens`, group: 'LFO', scope: 'zone', type: 'continuous', min: 0, max: 100, default: 0, sysex: false });
    }
  }
}
