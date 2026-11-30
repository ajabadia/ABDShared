/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindBlocks.js
 * Single 11-block SSOT (4+4+3 rows) for AbyssMind across ABDMCX0X and ABDEep.
 * Strictly < 195 lines. Zero emojis.
 */

const LFO_SHAPES = ['Sine', 'Triangle', 'Square', 'Ramp Up', 'Ramp Dn', 'S&H', 'Glide'];
const ENV_TRIGS = ['Key', 'LFO 1', 'LFO 2', 'Loop', 'Seq'];
const PM_SOURCES = ['LFO 1', 'LFO 2', 'ENV 1', 'ENV 2', 'ENV 3', 'LFO 1 Uni', 'LFO 2 Uni'];
const PWM_SOURCES = ['Manual', 'LFO 1', 'LFO 2', 'ENV 1', 'ENV 2', 'ENV 3'];
const PORTA_MODES = [
  'Normal', 'Fingered', 'Fix-Rate', 'Fix-Fing', 'Exp',
  'Exp-Fing', 'Fixed+2', 'Fixed-2', 'Fixed+5', 'Fixed-5',
];

const envBlock = (id, title, kA, kD, kS, kR, kTrig, defs) => ({
  id,
  title,
  titleEs: title,
  basic: [
    { key: kA, role: 'continuous', label: 'Attack', labelEs: 'Ataque', unit: 's', min: 0.001, max: 5, log: true, defaultValue: defs[0] },
    { key: kD, role: 'continuous', label: 'Decay', labelEs: 'Decaim.', unit: 's', min: 0.005, max: 5, log: true, defaultValue: defs[1] },
    { key: kS, role: 'continuous', label: 'Sustain', labelEs: 'Sosten', min: 0, max: 1, defaultValue: defs[2] },
    { key: kR, role: 'continuous', label: 'Release', labelEs: 'Relevo', unit: 's', min: 0.01, max: 8, log: true, defaultValue: defs[3] },
  ],
  expanded: [{ key: kTrig, role: 'discrete', label: 'Trigger', labelEs: 'Disparo', defaultValue: 0, choices: ENV_TRIGS }],
});

export const ABYSSMIND_BLOCK_ROWS = Object.freeze([
  {
    row: 'top',
    sections: [
      {
        id: 'osc1',
        title: 'OSC 1',
        titleEs: 'OSC 1',
        basic: [
          { key: 'pulseWidth', role: 'continuous', label: 'Pulse W', labelEs: 'Ancho Pulso', min: 0.05, max: 0.95, defaultValue: 0.5, when: { osc1Pulse: 1 }, whenMode: 'disable' },
          { key: 'subLevel', role: 'continuous', label: 'Sub', labelEs: 'Sub Osc', min: 0, max: 1, defaultValue: 0 },
          { key: 'noiseLevel', role: 'continuous', label: 'Noise', labelEs: 'Ruido', min: 0, max: 1, defaultValue: 0 },
        ],
        expanded: [
          { key: 'osc1Saw', role: 'toggle', label: 'Saw', labelEs: 'Sierra', defaultValue: 1 },
          { key: 'osc1Pulse', role: 'toggle', label: 'Pulse', labelEs: 'Pulso', defaultValue: 1 },
          { key: 'oscKeyReset', role: 'toggle', label: 'Key Reset', labelEs: 'Reset Fase', defaultValue: 0 },
          { key: 'osc1Range', role: 'choice', label: 'Range', labelEs: 'Octava', defaultValue: 1, choices: ["16'", "8'", "4'"] },
          { key: 'osc1PmMode', role: 'choice', label: 'PM Dest', labelEs: 'Dest. PM', defaultValue: 0, choices: ['OSC 1+2', 'OSC 1 Only'] },
          { key: 'osc1PmSource', role: 'discrete', label: 'PM Src', labelEs: 'Fuente PM', defaultValue: 0, choices: PM_SOURCES },
          { key: 'osc1PwmSource', role: 'discrete', label: 'PWM Src', labelEs: 'Fuente PWM', defaultValue: 0, choices: PWM_SOURCES },
          { key: 'osc1PitchMod', role: 'continuous', label: 'Pitch Mod', labelEs: 'Mod Tono', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'osc2',
        title: 'OSC 2',
        titleEs: 'OSC 2',
        basic: [
          { key: 'osc2Level', role: 'continuous', label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: 0.45 },
          { key: 'osc2Pitch', role: 'continuous', label: 'Tune', labelEs: 'Afinacion', unit: 'st', min: -12, max: 12, bipolar: true, defaultValue: 0 },
        ],
        expanded: [
          { key: 'oscSync', role: 'toggle', label: 'Hard Sync', labelEs: 'Hard Sync', defaultValue: 0 },
          { key: 'osc2Range', role: 'choice', label: 'Range', labelEs: 'Octava', defaultValue: 1, choices: ["16'", "8'", "4'"] },
          { key: 'osc2PmSource', role: 'discrete', label: 'PM Src', labelEs: 'Fuente PM', defaultValue: 0, choices: PM_SOURCES },
          { key: 'osc2TpmSource', role: 'discrete', label: 'TPM Src', labelEs: 'Fuente TPM', defaultValue: 0, choices: PWM_SOURCES },
          { key: 'osc2ToneMod', role: 'continuous', label: 'Tone Mod', labelEs: 'Mod Timbre', min: 0, max: 1, defaultValue: 0 },
          { key: 'osc2PitchMod', role: 'continuous', label: 'Pitch Mod', labelEs: 'Mod Tono', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'vcf',
        title: 'VCF',
        titleEs: 'Filtro VCF',
        basic: [
          { key: 'vcfModel', role: 'choice', label: 'Filter Model', labelEs: 'Modelo VCF', defaultValue: 0, choices: ['DM12', 'Moog', 'K35'] },
          { key: 'cutoffHz', role: 'continuous', label: 'Cutoff', labelEs: 'Corte VCF', unit: 'Hz', min: 20, max: 20000, log: true, defaultValue: 8000, size: 'lg' },
          { key: 'resonance', role: 'continuous', label: 'Reso', labelEs: 'Resonancia', min: 0, max: 1, defaultValue: 0.2, size: 'lg' },
          { key: 'filterEnvOct', role: 'continuous', label: 'Env Mod', labelEs: 'Prof. Env', min: -4, max: 4, bipolar: true, defaultValue: 1.5 },
          { key: 'drive', role: 'continuous', label: 'Drive', labelEs: 'Saturacion', min: 0, max: 1, defaultValue: 0.1 },
        ],
        expanded: [
          { key: 'vcfVoicingMode', role: 'choice', label: 'Voicing', labelEs: 'Voicing', defaultValue: 0, choices: ['DM12', 'Juno-106'], when: { vcfModel: 0 } },
          { key: 'vcfMoogSubMode', role: 'choice', label: 'Moog Mode', labelEs: 'Modo Moog', defaultValue: 0, choices: ['LP', 'BP', 'HP'], when: { vcfModel: 1 } },
          { key: 'vcfKorgSubMode', role: 'choice', label: 'K35 Mode', labelEs: 'Modo K35', defaultValue: 0, choices: ['K35 LP', 'K35 HP'], when: { vcfModel: 2 } },
          { key: 'vcfOversample', role: 'choice', label: 'Oversample', labelEs: 'Sobremuestreo', defaultValue: 0, choices: ['1x', '2x', '4x'] },
          { key: 'vcfLfoSelect', role: 'choice', label: 'VCF LFO', labelEs: 'LFO VCF', defaultValue: 0, choices: ['LFO 1', 'LFO 2'] },
          { key: 'vcfEnvVel', role: 'continuous', label: 'Env Vel', labelEs: 'Vel. Env', min: 0, max: 1, defaultValue: 0 },
          { key: 'vcfPitchBend', role: 'continuous', label: 'VCF Bend', labelEs: 'Bend VCF', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'hpf',
        title: 'HPF / CHAR',
        titleEs: 'HPF / Caracter',
        basic: [
          { key: 'vcfPoleMode', role: 'choice', label: 'Slope', labelEs: 'Pendiente', defaultValue: 1, choices: ['24dB', '12dB'] },
          { key: 'hpfCutoff', role: 'continuous', label: 'HPF Cut', labelEs: 'Corte HPF', unit: 'Hz', min: 20, max: 2400, log: true, defaultValue: 20 },
          { key: 'vcfKeyTrack', role: 'continuous', label: 'Key Track', labelEs: 'Seg. Tecla', min: 0, max: 1, defaultValue: 0.25 },
        ],
        expanded: [
          { key: 'hpfBassBoost', role: 'toggle', label: 'Bass Boost', labelEs: 'Realce Graves', defaultValue: 0 },
        ],
      },
    ],
  },
  {
    row: 'mid',
    sections: [
      {
        id: 'vca',
        title: 'VCA / CHORUS',
        titleEs: 'VCA / Chorus',
        basic: [
          { key: 'level', role: 'continuous', label: 'Level', labelEs: 'Nivel', unit: 'dB', min: -60, max: 0, defaultValue: -6, size: 'lg' },
          { key: 'pan', role: 'continuous', label: 'Pan', labelEs: 'Panorama', min: -1, max: 1, bipolar: true, defaultValue: 0 },
          { key: 'chorusSend', role: 'continuous', label: 'Chorus', labelEs: 'Chorus BBD', min: 0, max: 1, defaultValue: 0.3 },
        ],
        expanded: [
          { key: 'vcaMode', role: 'choice', label: 'VCA Mode', labelEs: 'Modo VCA', defaultValue: 0, choices: ['Transparent', 'Ballsy'] },
          { key: 'vcaEnvDepth', role: 'continuous', label: 'Env Depth', labelEs: 'Prof. Env', min: 0, max: 1, defaultValue: 1 },
          { key: 'vcaVelSens', role: 'continuous', label: 'VCA Vel', labelEs: 'Vel. VCA', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'lfo1',
        title: 'LFO 1',
        titleEs: 'LFO 1',
        basic: [
          { key: 'lfo1Shape', role: 'discrete', label: 'Wave', labelEs: 'Onda', defaultValue: 0, choices: LFO_SHAPES },
          { key: 'lfoRate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', unit: 'Hz', min: 0.05, max: 20, log: true, defaultValue: 2 },
          { key: 'lfoDepth', role: 'continuous', label: 'VCF Dpth', labelEs: 'Prof. VCF', min: 0, max: 1, defaultValue: 0.1 },
        ],
        expanded: [
          { key: 'lfo1Bipolar', role: 'toggle', label: 'Bipolar', labelEs: 'Bipolar', defaultValue: 1 },
          { key: 'lfo1ArpSync', role: 'toggle', label: 'Arp Sync', labelEs: 'Sync Arp', defaultValue: 0 },
          { key: 'lfo1Depth', role: 'continuous', label: 'Mod Dpth', labelEs: 'Prof. Mod', min: 0, max: 1, defaultValue: 1 },
        ],
      },
      {
        id: 'lfo2',
        title: 'LFO 2',
        titleEs: 'LFO 2',
        basic: [
          { key: 'lfo2Shape', role: 'discrete', label: 'Wave', labelEs: 'Onda', defaultValue: 0, choices: LFO_SHAPES },
          { key: 'lfo2Rate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', unit: 'Hz', min: 0.05, max: 20, log: true, defaultValue: 1.2 },
          { key: 'lfo2Depth', role: 'continuous', label: 'Mod Dpth', labelEs: 'Prof. Mod', min: 0, max: 1, defaultValue: 1 },
        ],
        expanded: [
          { key: 'lfo2Bipolar', role: 'toggle', label: 'Bipolar', labelEs: 'Bipolar', defaultValue: 1 },
          { key: 'lfo2ArpSync', role: 'toggle', label: 'Arp Sync', labelEs: 'Sync Arp', defaultValue: 0 },
        ],
      },
      {
        id: 'poly',
        title: 'POLY / GLIDE',
        titleEs: 'Poli / Portamento',
        basic: [
          { key: 'portaTime', role: 'continuous', label: 'Glide', labelEs: 'Portamento', unit: 'ms', min: 0, max: 2000, defaultValue: 0 },
          { key: 'voiceDrift', role: 'continuous', label: 'V-Drift', labelEs: 'Deriva Voz', min: 0, max: 1, defaultValue: 0.08 },
          { key: 'paramDrift', role: 'continuous', label: 'P-Drift', labelEs: 'Deriva Filt', min: 0, max: 1, defaultValue: 0.05 },
        ],
        expanded: [
          { key: 'triggerMode', role: 'discrete', label: 'Trigger', labelEs: 'Disparo', defaultValue: 0, choices: ['Mono', 'Retrig', 'Legato', 'One-shot'] },
          { key: 'portaMode', role: 'discrete', label: 'Glide Mode', labelEs: 'Modo Glide', defaultValue: 0, choices: PORTA_MODES },
          { key: 'portaOscBal', role: 'continuous', label: 'Osc Bal', labelEs: 'Bal. Osc', min: -128, max: 127, bipolar: true, step: 1, defaultValue: 0 },
          { key: 'pitchBendUp', role: 'continuous', label: 'Bend Up', labelEs: 'Bend +', unit: 'st', min: 0, max: 24, step: 1, defaultValue: 2 },
          { key: 'pitchBendDown', role: 'continuous', label: 'Bend Down', labelEs: 'Bend -', unit: 'st', min: 0, max: 24, step: 1, defaultValue: 2 },
          { key: 'driftRate', role: 'continuous', label: 'Drift Rate', labelEs: 'Tasa Deriva', min: 0, max: 1, defaultValue: 0.25 },
        ],
      },
    ],
  },
  {
    row: 'bottom',
    sections: [
      envBlock('env1', 'ENV 1 (VCA)', 'attack', 'decay', 'sustain', 'release', 'env1TriggerMode', [0.01, 0.3, 0.7, 0.35]),
      envBlock('env2', 'ENV 2 (VCF)', 'env2Attack', 'env2Decay', 'env2Sustain', 'env2Release', 'env2TriggerMode', [0.01, 0.35, 0.35, 0.4]),
      envBlock('env3', 'ENV 3 (MOD)', 'env3Attack', 'env3Decay', 'env3Sustain', 'env3Release', 'env3TriggerMode', [0.01, 0.35, 0.5, 0.4]),
    ],
  },
]);
