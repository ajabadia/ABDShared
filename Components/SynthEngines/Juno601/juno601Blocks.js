/**
 * ABDShared — Components/SynthEngines/Juno601/juno601Blocks.js
 * Single UnitKit v2 SSOT for JUNiO-601 (juno601_synth) across ABDMCX0X & ABDJUNiO601.
 * Strictly < 190 lines. 0 #hex/rgb literals. Zero emojis.
 */

export const JUNO601_MANIFEST = Object.freeze({
  engineTypeId: 'juno601_synth',
  displayName: 'JUNiO-601 DCO Synth',
  defaultPresetName: 'INITIAL PATCH',
  defaultCategoryId: 'pad',
});

const SYNC_DIVS = ['1/1', '1/2', '1/4', '1/4T', '1/8', '1/8T', '1/16', '1/16T', '1/32'];

export const JUNO601_BLOCK_ROWS = Object.freeze([
  {
    row: 'top',
    sections: [
      {
        id: 'lfo', title: 'LFO', titleEs: 'LFO', graphicType: 'lfo',
        basic: [
          { key: 'lfoRate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', min: 0, max: 1, defaultValue: 0.5 },
          { key: 'lfoDelay', role: 'continuous', label: 'Delay', labelEs: 'Retardo', min: 0, max: 1, defaultValue: 0 },
        ],
        expanded: [
          { key: 'lfoWaveform', role: 'select', label: 'Wave', labelEs: 'Onda', defaultValue: 1, choices: ['Sine', 'Tri', 'Square', 'Ramp+', 'Ramp-', 'S&H'] },
          { key: 'lfoKeySyncMode', role: 'select', label: 'Trigger', labelEs: 'Disparo', defaultValue: 2, choices: ['Key', 'Auto', 'Free'] },
          { key: 'lfoTempoSync', role: 'boolean', label: 'Sync', labelEs: 'Sync', defaultValue: 0 },
          { key: 'lfoSyncDivision', role: 'select', label: 'Div', labelEs: 'Div', defaultValue: 7, choices: SYNC_DIVS, when: { key: 'lfoTempoSync', eq: 1 } },
        ],
      },
      {
        id: 'dco', title: 'DCO', titleEs: 'DCO', graphicType: 'osc',
        basic: [
          { key: 'dcoRange', role: 'select', label: 'Range', labelEs: 'Rango', defaultValue: 1, choices: ["16'", "8'", "4'"] },
          { key: 'lfoToDCO', role: 'continuous', label: 'LFO', labelEs: 'LFO', min: 0, max: 1, defaultValue: 0 },
          { key: 'pwmAmount', role: 'continuous', label: 'PWM', labelEs: 'PWM', min: 0, max: 1, defaultValue: 0 },
          { key: 'pwmMode', role: 'select', label: 'PWM Src', labelEs: 'Fuente PWM', defaultValue: 0, choices: ['LFO', 'MAN', 'ENV'] },
          { key: 'pulseOn', role: 'boolean', label: 'Pulse', labelEs: 'Pulso', defaultValue: 0 },
          { key: 'sawOn', role: 'boolean', label: 'Saw', labelEs: 'Sierra', defaultValue: 1 },
          { key: 'subOscLevel', role: 'continuous', label: 'Sub', labelEs: 'Sub', min: 0, max: 1, defaultValue: 0 },
          { key: 'noiseLevel', role: 'continuous', label: 'Noise', labelEs: 'Ruido', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'hpf', title: 'HPF', titleEs: 'HPF', graphicType: 'filter',
        basic: [
          { key: 'hpfFreq', role: 'select', label: 'Freq', labelEs: 'Frec', defaultValue: 0, choices: ['0', '1', '2', '3'] },
        ],
        expanded: [
          { key: 'hpfFreqFine', role: 'continuous', label: 'Fine', labelEs: 'Fino', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'vcf', title: 'VCF', titleEs: 'VCF', graphicType: 'filter',
        basic: [
          { key: 'vcfFreq', role: 'continuous', label: 'Freq', labelEs: 'Corte', min: 0, max: 1, defaultValue: 1 },
          { key: 'resonance', role: 'continuous', label: 'Res', labelEs: 'Reson.', min: 0, max: 1, defaultValue: 0 },
          { key: 'vcfPolarity', role: 'select', label: 'Env Pol', labelEs: 'Pol Env', defaultValue: 0, choices: ['+', '-'] },
          { key: 'envAmount', role: 'continuous', label: 'Env', labelEs: 'Env', min: 0, max: 1, defaultValue: 0.5 },
          { key: 'lfoToVCF', role: 'continuous', label: 'LFO', labelEs: 'LFO', min: 0, max: 1, defaultValue: 0 },
          { key: 'kybdTracking', role: 'continuous', label: 'Kybd', labelEs: 'Teclado', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'vca', title: 'VCA', titleEs: 'VCA',
        basic: [
          { key: 'vcaMode', role: 'select', label: 'Mode', labelEs: 'Modo', defaultValue: 0, choices: ['ENV', 'GATE'] },
          { key: 'vcaLevel', role: 'continuous', label: 'Level', labelEs: 'Nivel', min: 0, max: 1, defaultValue: 0.8 },
        ],
      },
      {
        id: 'env', title: 'ENVELOPE', titleEs: 'ENVOLVENTE', graphicType: 'env',
        basic: [
          { key: 'attack', role: 'continuous', label: 'A', labelEs: 'A', min: 0, max: 1, defaultValue: 0.01 },
          { key: 'decay', role: 'continuous', label: 'D', labelEs: 'D', min: 0, max: 1, defaultValue: 0.3 },
          { key: 'sustain', role: 'continuous', label: 'S', labelEs: 'S', min: 0, max: 1, defaultValue: 0.7 },
          { key: 'release', role: 'continuous', label: 'R', labelEs: 'R', min: 0, max: 1, defaultValue: 0.5 },
        ],
      },
      {
        id: 'chorus', title: 'CHORUS', titleEs: 'CHORUS',
        basic: [
          { key: 'chorus1', role: 'boolean', label: 'I', labelEs: 'I', defaultValue: 0 },
          { key: 'chorus2', role: 'boolean', label: 'II', labelEs: 'II', defaultValue: 0 },
        ],
        expanded: [
          { key: 'chorusMix', role: 'continuous', label: 'Mix', labelEs: 'Mezcla', min: 0, max: 1, defaultValue: 1 },
        ],
      },
    ],
  },
  {
    row: 'bottom',
    sections: [
      {
        id: 'performance', title: 'PERFORMANCE', titleEs: 'INTERPRETACIÓN',
        basic: [
          { key: 'masterVolume', role: 'continuous', label: 'Volume', labelEs: 'Volumen', min: 0, max: 1, defaultValue: 1 },
          { key: 'tune', role: 'continuous', label: 'Tune', labelEs: 'Afinac.', min: -1, max: 1, defaultValue: 0 },
          { key: 'polyMode', role: 'select', label: 'Poly', labelEs: 'Polif.', defaultValue: 1, choices: ['Poly 1', 'Poly 2', 'Unison'] },
          { key: 'benderToDCO', role: 'continuous', label: 'Bend DCO', labelEs: 'Bend DCO', min: 0, max: 1, defaultValue: 1 },
          { key: 'benderToVCF', role: 'continuous', label: 'Bend VCF', labelEs: 'Bend VCF', min: 0, max: 1, defaultValue: 0 },
        ],
        expanded: [
          { key: 'benderToLFO', role: 'continuous', label: 'Bend LFO', labelEs: 'Bend LFO', min: 0, max: 1, defaultValue: 0 },
          { key: 'velocitySens', role: 'continuous', label: 'Velocity', labelEs: 'Velocidad', min: 0, max: 1, defaultValue: 0.5 },
          { key: 'aftertouchToVCF', role: 'continuous', label: 'AT->VCF', labelEs: 'AT->VCF', min: 0, max: 1, defaultValue: 0.5 },
          { key: 'unisonDetune', role: 'continuous', label: 'Uni Det', labelEs: 'Desaf. Uni', min: 0, max: 1, defaultValue: 0.5 },
          { key: 'thermalDrift', role: 'continuous', label: 'Drift', labelEs: 'Deriva', min: 0, max: 1, defaultValue: 0 },
        ],
      },
      {
        id: 'portamento', title: 'PORTAMENTO', titleEs: 'PORTAMENTO',
        basic: [
          { key: 'portamentoOn', role: 'boolean', label: 'On', labelEs: 'Activo', defaultValue: 0 },
          { key: 'portamentoTime', role: 'continuous', label: 'Time', labelEs: 'Tiempo', min: 0, max: 1, defaultValue: 0.2 },
          { key: 'portamentoLegato', role: 'boolean', label: 'Legato', labelEs: 'Legato', defaultValue: 0 },
        ],
      },
      {
        id: 'arp', title: 'ARPEGGIATOR', titleEs: 'ARPEGIADOR',
        basic: [
          { key: 'arpEnabled', role: 'boolean', label: 'On', labelEs: 'Activo', defaultValue: 0 },
          { key: 'arpHold', role: 'boolean', label: 'Hold', labelEs: 'Hold', defaultValue: 0 },
          { key: 'arpMode', role: 'select', label: 'Mode', labelEs: 'Modo', defaultValue: 0, choices: ['Up', 'Up/Dn', 'Down'] },
          { key: 'arpRange', role: 'select', label: 'Range', labelEs: 'Rango', defaultValue: 0, choices: ['1 Oct', '2 Oct', '3 Oct'] },
          { key: 'arpRate', role: 'continuous', label: 'Rate', labelEs: 'Tasa', min: 0, max: 1, defaultValue: 0.5 },
        ],
        expanded: [
          { key: 'arpSync', role: 'boolean', label: 'Sync', labelEs: 'Sync', defaultValue: 0 },
          { key: 'arpDivision', role: 'select', label: 'Div', labelEs: 'Div', defaultValue: 6, choices: SYNC_DIVS, when: { key: 'arpSync', eq: 1 } },
        ],
      },
    ],
  },
]);

export const JUNO601_PARAM_SPECS = Object.freeze(
  JUNO601_BLOCK_ROWS.flatMap((row) =>
    row.sections.flatMap((sec) => [...(sec.basic || []), ...(sec.expanded || [])])
  )
);
