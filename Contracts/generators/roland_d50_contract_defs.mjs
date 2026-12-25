export const PROFILES = ['D-50/550', 'CM-32L', 'MT-32 Old', 'MT-32 1.07', 'CM-32LN', 'RA-50', 'D-110', 'D-10/20', 'GR-50'];
export const KM_FULL = ['Whole', 'Dual', 'Split', 'Separate', 'Whole-S', 'Dual-S', 'Split-US', 'Split-LS', 'Separate-S'];
export const LFO_WAVES = ['Tri', 'Saw', 'Square', 'Random'];
export const LFO_SYNC = ['Off', 'Key', 'All'];
export const LFO_SRC = ['L1+', 'L1-', 'L2+', 'L2-', 'L3+', 'L3-'];
export const OUT_MODES = ['Mode 1', 'Mode 2', 'Mode 3', 'Mode 4'];
export const CHASE_MODES = ['U-L', 'U-L-L', 'U-L-U'];
export const PORTA_MODES = ['Upper', 'Lower', 'U+L'];

export const PERFORMANCE_DECK = {
  macros: [
    { paramId: 'u_p1_tvfCutoff', label: 'CUTOFF' },
    { paramId: 'u_p1_tvfResonance', label: 'RESO' },
    { paramId: 'u_p1_tvaEnv_t0', label: 'ATTACK' },
    { paramId: 'u_p1_tvaEnv_t4', label: 'RELEASE' },
    { paramId: 'upperBalance', label: 'U/L BAL' },
    { paramId: 'u_balance', label: 'P1/P2 BAL' },
    { paramId: 'u_chorusBalance', label: 'CHORUS' },
    { paramId: 'reverbBalance', label: 'REVERB' },
  ],
  xyPad: { x: 'upperBalance', y: 'u_balance', labels: ['PART 1', 'UPPER', 'PART 2', 'LOWER'] },
};

export function registerPatchCommonParams(addParam) {
  addParam({ id: 'modelProfile', name: 'LA32 Hardware Profile', group: 'Master', type: 'choice', min: 0, max: 8, default: 0, unit: 'enum', choices: PROFILES, sysex: false, role: 'VoicePolyMode' });
  addParam({ id: 'keyMode', name: 'Key Mode', group: 'Voice', type: 'choice', min: 0, max: 2, default: 0, unit: 'enum', choices: ['Whole', 'Dual', 'Split'], byteOffset: 402, role: 'VoicePolyMode' });
  addParam({ id: 'keyModeRaw', name: 'Key Mode Extended', group: 'Voice', type: 'choice', min: 0, max: 8, default: 0, unit: 'enum', choices: KM_FULL, byteOffset: 402 });
  addParam({ id: 'splitPoint', name: 'Split Point', group: 'Voice', type: 'integer', min: 36, max: 96, default: 60, specMin: 0, specMax: 60, specDefault: 24, domainMin: 36, domainMax: 96, unit: 'midi_note', byteOffset: 403, role: 'KeyboardSplitPoint' });
  addParam({ id: 'portaMode', name: 'Portamento Mode', group: 'Pitch', type: 'choice', min: 0, max: 2, default: 2, unit: 'enum', choices: PORTA_MODES, byteOffset: 404 });
  addParam({ id: 'holdMode', name: 'Hold Mode', group: 'Voice', type: 'choice', min: 0, max: 2, default: 2, unit: 'enum', choices: PORTA_MODES, byteOffset: 405 });
  addParam({ id: 'bendRange', name: 'Pitch Bend Range', group: 'Pitch', type: 'integer', min: 0, max: 12, default: 2, unit: 'st', byteOffset: 410, role: 'PitchBendRange' });
  addParam({ id: 'afterBend', name: 'Aftertouch Bend', group: 'Pitch', type: 'bipolar', min: -12, max: 12, default: 0, specMin: 0, specMax: 24, specDefault: 12, wireZeroCenter: 12, domainMin: -12, domainMax: 12, unit: 'st', byteOffset: 411 });
  addParam({ id: 'portaTime', name: 'Portamento Time', group: 'Pitch', type: 'continuous', min: 0, max: 100, default: 0, unit: '%', cc: 5, byteOffset: 412, role: 'PortamentoGlideTime' });
  addParam({ id: 'outputMode', name: 'Output Mode', group: 'Effects', type: 'choice', min: 0, max: 3, default: 0, unit: 'enum', choices: OUT_MODES, byteOffset: 413, role: 'OutputRouting' });
  addParam({ id: 'reverbType', name: 'Boss Reverb Type', group: 'Effects', type: 'integer', min: 0, max: 31, default: 2, unit: 'enum', byteOffset: 414, role: 'ReverbType' });
  addParam({ id: 'reverbBalance', name: 'Reverb Balance', group: 'Effects', type: 'continuous', min: 0, max: 100, default: 35, unit: '%', cc: 91, byteOffset: 415, role: 'PartReverbSend' });
  addParam({ id: 'totalVolume', name: 'Patch Volume', group: 'Master', type: 'continuous', min: 0, max: 100, default: 90, unit: '%', cc: 7, byteOffset: 416, role: 'MasterVolume' });
  addParam({ id: 'upperBalance', name: 'Upper / Lower Balance', group: 'PartMixer', type: 'continuous', min: 0, max: 100, default: 50, unit: '%', byteOffset: 417, role: 'VectorJoystickX' });
  addParam({ id: 'chaseSwitch', name: 'Chase Play Switch', group: 'Voice', type: 'boolean', min: 0, max: 1, default: 0, unit: 'enum', sysex: false });
  addParam({ id: 'chaseMode', name: 'Chase Play Mode', group: 'Voice', type: 'choice', min: 0, max: 2, default: 0, unit: 'enum', choices: CHASE_MODES, byteOffset: 418 });
  addParam({ id: 'chaseLevel', name: 'Chase Play Level', group: 'Voice', type: 'continuous', min: 0, max: 100, default: 50, unit: '%', byteOffset: 419 });
  addParam({ id: 'chaseTime', name: 'Chase Play Time', group: 'Voice', type: 'continuous', min: 0, max: 100, default: 35, unit: '%', byteOffset: 420 });
  addParam({ id: 'portaSwitch', name: 'Portamento Switch', group: 'Pitch', type: 'boolean', min: 0, max: 1, default: 0, unit: 'enum', cc: 65, byteOffset: 425 });
}

export function registerToneCommonParams(addParam) {
  for (const [t, tn, cBase, ksOff, mfOff] of [['u', 'Upper', 128, 406, 408], ['l', 'Lower', 320, 407, 409]]) {
    const isU = t === 'u';
    addParam({ id: `${t}_structure`, name: `${tn} Structure`, group: 'Oscillators', scope: 'part', type: 'integer', min: 0, max: 12, default: 0, unit: 'enum', byteOffset: cBase + 10 });
    addParam({ id: `${t}_pitchEnv_veloMode`, name: `${tn} Pitch Env Velo`, group: 'Envelopes', scope: 'part', type: 'choice', min: 0, max: 3, default: 0, unit: 'enum', choices: ['Off', 'V1', 'V2', 'V3'], byteOffset: cBase + 11 });
    addParam({ id: `${t}_pitchEnv_timeKf`, name: `${tn} Pitch Env Time KF`, group: 'Envelopes', scope: 'part', type: 'integer', min: 0, max: 4, default: 0, byteOffset: cBase + 12 });
    [0, 10, 10, 10].forEach((def, i) => addParam({ id: `${t}_pitchEnv_t${i}`, name: `${tn} Pitch Env T${i + 1}`, group: 'Envelopes', scope: 'part', type: 'continuous', min: 0, max: 100, default: def, byteOffset: cBase + 13 + i }));
    [0, 1, 2, 3, 4].forEach((i) => addParam({ id: `${t}_pitchEnv_l${i}`, name: `${tn} Pitch Env L${i}`, group: 'Envelopes', scope: 'part', type: 'continuous', min: 0, max: 100, default: 50, wireZeroCenter: 50, domainMin: -50, domainMax: 50, byteOffset: cBase + 17 + i }));
    addParam({ id: `${t}_pmodLfoDepth`, name: `${tn} Pitch Mod LFO Depth`, group: 'LFO', scope: 'part', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: cBase + 22 });
    addParam({ id: `${t}_pmodLever`, name: `${tn} Pitch Mod Lever`, group: 'LFO', scope: 'part', type: 'continuous', min: 0, max: 100, default: 15, byteOffset: cBase + 23 });
    addParam({ id: `${t}_pmodAftertouch`, name: `${tn} Pitch Mod Aftertouch`, group: 'LFO', scope: 'part', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: cBase + 24 });
    for (let l = 0; l < 3; l++) {
      const lb = cBase + 25 + l * 4;
      addParam({ id: `${t}_lfo${l}_wave`, name: `${tn} LFO${l + 1} Wave`, group: 'LFO', scope: 'part', type: 'choice', min: 0, max: 3, default: 0, unit: 'enum', choices: LFO_WAVES, byteOffset: lb });
      addParam({ id: `${t}_lfo${l}_rate`, name: `${tn} LFO${l + 1} Rate`, group: 'LFO', scope: 'part', type: 'continuous', min: 0, max: 100, default: 50, byteOffset: lb + 1 });
      addParam({ id: `${t}_lfo${l}_delay`, name: `${tn} LFO${l + 1} Delay`, group: 'LFO', scope: 'part', type: 'continuous', min: 0, max: 100, default: 0, byteOffset: lb + 2 });
      addParam({ id: `${t}_lfo${l}_sync`, name: `${tn} LFO${l + 1} Sync`, group: 'LFO', scope: 'part', type: 'choice', min: 0, max: 2, default: 1, unit: 'enum', choices: LFO_SYNC, byteOffset: lb + 3 });
    }
    addParam({ id: `${t}_lowEqFreq`, name: `${tn} Low EQ Freq`, group: 'Effects', scope: 'part', type: 'integer', min: 0, max: 15, default: 4, unit: 'Hz', byteOffset: cBase + 37 });
    addParam({ id: `${t}_lowEqGain`, name: `${tn} Low EQ Gain`, group: 'Effects', scope: 'part', type: 'bipolar', min: -12, max: 12, default: 0, specMin: 0, specMax: 24, specDefault: 12, wireZeroCenter: 12, domainMin: -12, domainMax: 12, unit: 'dB', byteOffset: cBase + 38, role: isU ? 'EqLowGain' : undefined });
    addParam({ id: `${t}_highEqFreq`, name: `${tn} High EQ Freq`, group: 'Effects', scope: 'part', type: 'integer', min: 0, max: 21, default: 12, unit: 'Hz', byteOffset: cBase + 39 });
    addParam({ id: `${t}_highEqQ`, name: `${tn} High EQ Q`, group: 'Effects', scope: 'part', type: 'integer', min: 0, max: 8, default: 2, byteOffset: cBase + 40 });
    addParam({ id: `${t}_highEqGain`, name: `${tn} High EQ Gain`, group: 'Effects', scope: 'part', type: 'bipolar', min: -12, max: 12, default: 0, specMin: 0, specMax: 24, specDefault: 12, wireZeroCenter: 12, domainMin: -12, domainMax: 12, unit: 'dB', byteOffset: cBase + 41, role: isU ? 'EqHighGain' : undefined });
    addParam({ id: `${t}_chorusType`, name: `${tn} Chorus Type`, group: 'Effects', scope: 'part', type: 'integer', min: 0, max: 7, default: 0, unit: 'enum', byteOffset: cBase + 42, role: isU ? 'ChorusMode' : undefined });
    addParam({ id: `${t}_chorusRate`, name: `${tn} Chorus Rate`, group: 'Effects', scope: 'part', type: 'continuous', min: 0, max: 100, default: 30, byteOffset: cBase + 43, role: isU ? 'ChorusRate' : undefined });
    addParam({ id: `${t}_chorusDepth`, name: `${tn} Chorus Depth`, group: 'Effects', scope: 'part', type: 'continuous', min: 0, max: 100, default: 40, byteOffset: cBase + 44, role: isU ? 'ChorusDepth' : undefined });
    addParam({ id: `${t}_chorusBalance`, name: `${tn} Chorus Balance`, group: 'Effects', scope: 'part', type: 'continuous', min: 0, max: 100, default: 0, unit: '%', cc: isU ? 93 : null, byteOffset: cBase + 45, role: isU ? 'ChorusMix' : undefined });
    addParam({ id: `${t}_partialMute`, name: `${tn} Partial Mute Mask`, group: 'Voice', scope: 'part', type: 'integer', min: 0, max: 3, default: 3, unit: 'enum', wireCodec: 'Bitfield', byteOffset: cBase + 46 });
    addParam({ id: `${t}_balance`, name: `${tn} P1/P2 Balance`, group: 'PartMixer', scope: 'part', type: 'continuous', min: 0, max: 100, default: 50, unit: '%', cc: isU ? 8 : null, byteOffset: cBase + 47, role: isU ? 'VectorJoystickY' : 'PartBalance' });
    addParam({ id: `${t}_keyShift`, name: `${tn} Key Shift`, group: 'Pitch', scope: 'part', type: 'bipolar', min: -24, max: 24, default: 0, specMin: 0, specMax: 48, specDefault: 24, wireZeroCenter: 24, domainMin: -24, domainMax: 24, unit: 'st', byteOffset: ksOff });
    addParam({ id: `${t}_masterFine`, name: `${tn} Master Fine`, group: 'Pitch', scope: 'part', type: 'continuous', min: 0, max: 100, default: 50, wireZeroCenter: 50, domainMin: -50, domainMax: 50, unit: 'cents', byteOffset: mfOff });
  }
}
