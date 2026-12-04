/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindBlocks.js
 * Single 7-module UnitKit v2 SSOT (3 top + 4 bottom) for AbyssMind across ABDMCX0X & ABDEep.
 * Strictly < 195 lines. Zero emojis.
 */

const LFO_SHAPES = ['Sine', 'Triangle', 'Square', 'Ramp Up', 'Ramp Dn', 'S&H', 'Glide'];
const ENV_TRIGS = ['Key', 'LFO 1', 'LFO 2', 'Loop', 'Sequence'];
const VOICE_MODES = ['Poly', 'Unison 2', 'Unison 3', 'Unison 4', 'Unison 6', 'Unison 12', 'Mono', 'Mono 2', 'Mono 3', 'Mono 4', 'Mono 6', 'Poly 6', 'Poly 8'];
const NOTE_PRIORITIES = ['Lowest', 'Highest', 'Last'];
const PM_SOURCES = ['LFO 1', 'LFO 2', 'ENV 1', 'ENV 2', 'ENV 3', 'LFO 1 Uni', 'LFO 2 Uni'];
const PWM_SOURCES = ['Manual', 'LFO 1', 'LFO 2', 'ENV 1', 'ENV 2', 'ENV 3'];
const PORTA_MODES = ['Normal', 'Fingered', 'Fix-Rate', 'Fix-Fing', 'Exp', 'Exp-Fing', 'Fixed+2', 'Fixed-2', 'Fixed+5', 'Fixed-5'];

const envInst = (id, label, fullTitle, kA, kD, kS, kR, kTrig, defs) => ({
  id, label, fullTitle, graphicType: 'env',
  basic: [
    { key: kA, role: 'continuous', label: 'A', labelEs: 'Ataque', unit: 's', min: 0.001, max: 5, log: true, defaultValue: defs[0] },
    { key: kD, role: 'continuous', label: 'D', labelEs: 'Decaim.', unit: 's', min: 0.005, max: 5, log: true, defaultValue: defs[1] },
    { key: kS, role: 'continuous', label: 'S', labelEs: 'Sosten', min: 0, max: 1, defaultValue: defs[2] },
    { key: kR, role: 'continuous', label: 'R', labelEs: 'Relevo', unit: 's', min: 0.01, max: 8, log: true, defaultValue: defs[3] },
  ],
  expanded: [
    { key: `${id}AttackCurve`, role: 'continuous', label: 'Atk Curv', labelEs: 'Curva A', min: 0, max: 1, defaultValue: 0.5 },
    { key: `${id}DecayCurve`, role: 'continuous', label: 'Dec Curv', labelEs: 'Curva D', min: 0, max: 1, defaultValue: 0.5 },
    { key: `${id}SustainCurve`, role: 'continuous', label: 'Sus Curv', labelEs: 'Curva S', min: 0, max: 1, defaultValue: 0.5 },
    { key: `${id}ReleaseCurve`, role: 'continuous', label: 'Rel Curv', labelEs: 'Curva R', min: 0, max: 1, defaultValue: 0.5 },
    { key: kTrig, role: 'select', label: 'Trigger', labelEs: 'Disparo', defaultValue: 0, choices: ENV_TRIGS },
  ],
});

export const ABYSSMIND_BLOCK_ROWS = Object.freeze([
  {
    row: 'top',
    sections: [
      {
        id: 'lfo', title: 'LFO 1 & 2', titleEs: 'LFO 1 y 2', graphicType: 'lfo',
        instances: [
          {
            id: 'lfo1', label: 'LFO 1', fullTitle: 'LFO 1',
            basic: [
              { key: 'lfoRate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', unit: 'Hz', min: 0.05, max: 20, log: true, defaultValue: 2 },
              { key: 'lfo1Depth', role: 'continuous', label: 'Mod Dpth', labelEs: 'Prof. Mod', min: 0, max: 1, defaultValue: 1 },
            ],
            expanded: [
              { key: 'lfo1Shape', role: 'select', label: 'Wave', labelEs: 'Onda', defaultValue: 0, choices: LFO_SHAPES },
              { key: 'lfo1Delay', role: 'continuous', label: 'Delay', labelEs: 'Retardo', min: 0, max: 1, defaultValue: 0 },
              { key: 'lfo1Bipolar', role: 'boolean', label: 'Bipolar', labelEs: 'Bipolar', defaultValue: 1 },
              { key: 'lfo1ArpSync', role: 'boolean', label: 'Arp Sync', labelEs: 'Sync Arp', defaultValue: 0 },
            ],
          },
          {
            id: 'lfo2', label: 'LFO 2', fullTitle: 'LFO 2',
            basic: [
              { key: 'lfo2Rate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', unit: 'Hz', min: 0.05, max: 20, log: true, defaultValue: 1.2 },
              { key: 'lfo2Depth', role: 'continuous', label: 'Mod Dpth', labelEs: 'Prof. Mod', min: 0, max: 1, defaultValue: 1 },
            ],
            expanded: [
              { key: 'lfo2Shape', role: 'select', label: 'Wave', labelEs: 'Onda', defaultValue: 0, choices: LFO_SHAPES },
              { key: 'lfo2Delay', role: 'continuous', label: 'Delay', labelEs: 'Retardo', min: 0, max: 1, defaultValue: 0 },
              { key: 'lfo2Bipolar', role: 'boolean', label: 'Bipolar', labelEs: 'Bipolar', defaultValue: 1 },
              { key: 'lfo2ArpSync', role: 'boolean', label: 'Arp Sync', labelEs: 'Sync Arp', defaultValue: 0 },
            ],
          },
        ],
      },
      {
        id: 'poly', title: 'POLY / PORTA', titleEs: 'Poli / Glide',
        instances: [
          {
            id: 'poly', label: 'POLY', fullTitle: 'Poly / Drift',
            basic: [
              { key: 'unisonDetune', role: 'continuous', label: 'Detune', labelEs: 'Desafin.', min: 0, max: 1, defaultValue: 0 },
              { key: 'voiceDrift', role: 'continuous', label: 'V-Drift', labelEs: 'Deriva Voz', min: 0, max: 1, defaultValue: 0.08 },
              { key: 'paramDrift', role: 'continuous', label: 'P-Drift', labelEs: 'Deriva Filt', min: 0, max: 1, defaultValue: 0.05 },
            ],
            expanded: [
              { key: 'voiceMode', role: 'select', label: 'Voice Mode', labelEs: 'Modo Voz', defaultValue: 0, choices: VOICE_MODES },
              { key: 'notePriority', role: 'choice', label: 'Priority', labelEs: 'Prioridad', defaultValue: 0, choices: NOTE_PRIORITIES },
              { key: 'triggerMode', role: 'select', label: 'Trigger', labelEs: 'Disparo', defaultValue: 0, choices: ['Mono', 'Retrig', 'Legato', 'One-shot'] },
              { key: 'driftRate', role: 'continuous', label: 'Drift Rate', labelEs: 'Tasa Deriva', min: 0, max: 1, defaultValue: 0.25 },
            ],
          },
          {
            id: 'porta', label: 'PORTA', fullTitle: 'Portamento / Bend',
            basic: [{ key: 'portaTime', role: 'continuous', label: 'Porta Time', labelEs: 'Portamento', unit: 'ms', min: 0, max: 2000, defaultValue: 0 }],
            expanded: [
              { key: 'portaMode', role: 'select', label: 'Glide Mode', labelEs: 'Modo Glide', defaultValue: 0, choices: PORTA_MODES },
              { key: 'portaOscBal', role: 'continuous', label: 'Osc Bal', labelEs: 'Bal. Osc', min: -128, max: 127, bipolar: true, step: 1, defaultValue: 0 },
              { key: 'pitchBendUp', role: 'continuous', label: 'Bend Up', labelEs: 'Bend +', unit: 'st', min: 0, max: 24, step: 1, defaultValue: 2 },
              { key: 'pitchBendDown', role: 'continuous', label: 'Bend Down', labelEs: 'Bend -', unit: 'st', min: 0, max: 24, step: 1, defaultValue: 2 },
            ],
          },
        ],
      },
      {
        id: 'vca', title: 'VCA / CHORUS', titleEs: 'VCA / Chorus',
        basic: [
          { key: 'vcaMode', role: 'choice', label: 'Mode', labelEs: 'Modo VCA', defaultValue: 0, choices: ['Transparent', 'Ballsy'] },
          { key: 'level', role: 'continuous', label: 'Level', labelEs: 'Nivel', unit: 'dB', min: -60, max: 0, defaultValue: -6, size: 'lg' },
          { key: 'chorusSend', role: 'continuous', label: 'Chorus', labelEs: 'Chorus BBD', min: 0, max: 1, defaultValue: 0.3 },
        ],
        expanded: [
          { key: 'vcaEnvDepth', role: 'continuous', label: 'Env Depth', labelEs: 'Prof. Env', min: 0, max: 1, defaultValue: 1 },
          { key: 'vcaVelSens', role: 'continuous', label: 'Vel Sens', labelEs: 'Vel. VCA', min: 0, max: 1, defaultValue: 0 },
          { key: 'pan', role: 'continuous', label: 'Pan Spread', labelEs: 'Panorama', min: -1, max: 1, bipolar: true, defaultValue: 0 },
        ],
      },
    ],
  },
  {
    row: 'bottom',
    sections: [
      {
        id: 'osc', title: 'OSCILLATORS', titleEs: 'Osciladores', graphicType: 'osc',
        instances: [
          {
            id: 'osc1', label: 'OSC 1', fullTitle: 'OSC 1',
            basic: [
              { key: 'osc1PitchMod', role: 'continuous', label: 'Pitch Mod', labelEs: 'Mod Tono', min: 0, max: 1, defaultValue: 0 },
              { key: 'pulseWidth', role: 'continuous', label: 'PWM', labelEs: 'Ancho Pulso', min: 0.05, max: 0.95, defaultValue: 0.5, when: { osc1Pulse: 1 }, whenMode: 'disable' },
              { key: 'subLevel', role: 'continuous', label: 'Sub', labelEs: 'Sub Osc', min: 0, max: 1, defaultValue: 0 },
            ],
            expanded: [
              { key: 'osc1Saw', role: 'boolean', label: 'Saw', labelEs: 'Sierra', defaultValue: 1 },
              { key: 'osc1Pulse', role: 'boolean', label: 'Pulse', labelEs: 'Pulso', defaultValue: 1 },
              { key: 'oscKeyReset', role: 'boolean', label: 'Key Reset', labelEs: 'Reset Fase', defaultValue: 0 },
              { key: 'osc1Range', role: 'choice', label: 'Range', labelEs: 'Octava', defaultValue: 1, choices: ["16'", "8'", "4'"] },
              { key: 'osc1PmMode', role: 'choice', label: 'PM Dest', labelEs: 'Dest. PM', defaultValue: 0, choices: ['OSC 1+2', 'OSC 1 Only'] },
              { key: 'osc1PmSource', role: 'select', label: 'PM Src', labelEs: 'Fuente PM', defaultValue: 0, choices: PM_SOURCES },
              { key: 'osc1PwmSource', role: 'select', label: 'PWM Src', labelEs: 'Fuente PWM', defaultValue: 0, choices: PWM_SOURCES },
            ],
          },
          {
            id: 'osc2', label: 'OSC 2', fullTitle: 'OSC 2',
            basic: [
              { key: 'osc2Pitch', role: 'continuous', label: 'Pitch', labelEs: 'Afinacion', unit: 'st', min: -12, max: 12, bipolar: true, defaultValue: 0 },
              { key: 'osc2Level', role: 'continuous', label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: 0.45 },
            ],
            expanded: [
              { key: 'oscSync', role: 'boolean', label: 'Hard Sync', labelEs: 'Hard Sync', defaultValue: 0 },
              { key: 'osc2Range', role: 'choice', label: 'Range', labelEs: 'Octava', defaultValue: 1, choices: ["16'", "8'", "4'"] },
              { key: 'osc2PmSource', role: 'select', label: 'PM Src', labelEs: 'Fuente PM', defaultValue: 0, choices: PM_SOURCES },
              { key: 'osc2TpmSource', role: 'select', label: 'TPM Src', labelEs: 'Fuente TPM', defaultValue: 0, choices: PWM_SOURCES },
              { key: 'osc2PitchMod', role: 'continuous', label: 'Pitch Mod', labelEs: 'Mod Tono', min: 0, max: 1, defaultValue: 0 },
              { key: 'osc2ToneMod', role: 'continuous', label: 'Tone Mod', labelEs: 'Mod Timbre', min: 0, max: 1, defaultValue: 0 },
            ],
          },
        ],
        sharedBasic: [{ key: 'noiseLevel', role: 'continuous', label: 'Noise', labelEs: 'Ruido', min: 0, max: 1, defaultValue: 0 }],
      },
      {
        id: 'vcf', title: 'VCF', titleEs: 'Filtro VCF', graphicType: 'vcf',
        basic: [
          { key: 'cutoffHz', role: 'continuous', label: 'Freq', labelEs: 'Corte VCF', unit: 'Hz', min: 20, max: 20000, log: true, defaultValue: 8000, size: 'lg' },
          { key: 'resonance', role: 'continuous', label: 'Res', labelEs: 'Resonancia', min: 0, max: 1, defaultValue: 0.2, size: 'lg' },
          { key: 'filterEnvOct', role: 'continuous', label: 'Env', labelEs: 'Prof. Env', min: -4, max: 4, bipolar: true, defaultValue: 1.5 },
          { key: 'lfoDepth', role: 'continuous', label: 'LFO', labelEs: 'Prof. LFO', min: 0, max: 1, defaultValue: 0.1 },
          { key: 'vcfKeyTrack', role: 'continuous', label: 'KYBD', labelEs: 'Seg. Tecla', min: 0, max: 1, defaultValue: 0.25 },
        ],
        expanded: [
          { key: 'vcfModel', role: 'choice', label: 'Model', labelEs: 'Modelo VCF', defaultValue: 0, choices: ['DM12', 'Moog', 'Korg'] },
          { key: 'vcfVoicingMode', role: 'choice', label: 'Voicing', labelEs: 'Voicing', defaultValue: 0, choices: ['DM12', 'Juno-106'], when: { vcfModel: 0 } },
          { key: 'vcfMoogSubMode', role: 'choice', label: 'Moog Mode', labelEs: 'Modo Moog', defaultValue: 0, choices: ['LP', 'BP', 'HP'], when: { vcfModel: 1 } },
          { key: 'vcfKorgSubMode', role: 'choice', label: 'K35 Mode', labelEs: 'Modo K35', defaultValue: 0, choices: ['K35 LP', 'K35 HP'], when: { vcfModel: 2 } },
          { key: 'vcfOversample', role: 'choice', label: 'Oversample', labelEs: 'Sobremuestreo', defaultValue: 0, choices: ['1x', '2x', '4x'] },
          { key: 'vcfPoleMode', role: 'choice', label: 'Slope', labelEs: 'Pendiente', defaultValue: 1, choices: ['2-Pole', '4-Pole'] },
          { key: 'vcfLfoSelect', role: 'choice', label: 'LFO Src', labelEs: 'LFO VCF', defaultValue: 0, choices: ['LFO 1', 'LFO 2'] },
          { key: 'drive', role: 'continuous', label: 'Drive', labelEs: 'Saturacion', min: 0, max: 1, defaultValue: 0.1 },
          { key: 'vcfEnvVel', role: 'continuous', label: 'Env Vel', labelEs: 'Vel. Env', min: 0, max: 1, defaultValue: 0 },
          { key: 'vcfPitchBend', role: 'continuous', label: 'P.Bend', labelEs: 'Bend VCF', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'hpf', title: 'HPF', titleEs: 'Filtro HPF',
        basic: [
          { key: 'hpfBassBoost', role: 'boolean', label: 'Bass Boost', labelEs: 'Realce Graves', defaultValue: 0 },
          { key: 'hpfCutoff', role: 'continuous', label: 'Freq', labelEs: 'Corte HPF', unit: 'Hz', min: 20, max: 2400, log: true, defaultValue: 20 },
        ],
      },
      {
        id: 'env', title: 'ENVELOPES', titleEs: 'Envolventes', graphicType: 'env',
        instances: [
          envInst('env1', 'VCA', 'ENV 1 (VCA)', 'attack', 'decay', 'sustain', 'release', 'env1TriggerMode', [0.01, 0.3, 0.7, 0.35]),
          envInst('env2', 'VCF', 'ENV 2 (VCF)', 'env2Attack', 'env2Decay', 'env2Sustain', 'env2Release', 'env2TriggerMode', [0.01, 0.35, 0.35, 0.4]),
          envInst('env3', 'MOD', 'ENV 3 (MOD)', 'env3Attack', 'env3Decay', 'env3Sustain', 'env3Release', 'env3TriggerMode', [0.01, 0.35, 0.5, 0.4]),
        ],
      },
    ],
  },
]);
