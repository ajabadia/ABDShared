/**
 * ABDShared — Components/SynthEngines/AbyssMind/abyssMindExtraSpecs.js
 * Unified AbyssMind / DeepMind extended hardware & standalone parameter specs SSOT.
 * Strictly < 120 lines. 0 #hex/rgb literals. Zero emojis.
 */

import { ABYSSMIND_PARAM_SPECS } from './abyssMindParamSpecs.js';

export const ABYSSMIND_LFO_SYNC_DIVS = Object.freeze([
  '32/1', '16/1', '8/1', '4/1', '2/1', '1/1', '1/2', '1/4', '1/8', '1/16',
  '1/32', '1/64', '1/2T', '1/4T', '1/8T', '1/16T', '1/2D', '1/4D', '1/8D', '1/16D',
]);

export const ABYSSMIND_ARP_DIVISIONS = Object.freeze([
  '1/2', '3/8', '1/3', '1/4', '3/16', '1/6', '1/8', '3/32', '1/12', '1/16', '1/24', '1/32', '1/48',
]);

export const ABYSSMIND_ARP_MODES = Object.freeze([
  'UP', 'DOWN', 'UP-DOWN', 'UP-INV', 'DOWN-INV', 'UP-DN-INV', 'UP-ALT', 'DOWN-ALT', 'RANDOM', 'AS-PLAYED',
]);

export const ABYSSMIND_ARP_PATTERNS = Object.freeze([
  'None',
  ...Array.from({ length: 32 }, (_, i) => `Preset ${i + 1}`),
  ...Array.from({ length: 32 }, (_, i) => `User ${i + 1}`),
]);

const cont = (key, label, labelEs, min = 0, max = 1, defaultValue = 0) => ({
  key, role: 'continuous', label, labelEs, min, max, defaultValue,
});
const bool = (key, label, activeLabel, inactiveLabel, defaultValue = 0) => ({
  key, role: 'boolean', label, activeLabel, inactiveLabel, defaultValue,
});

function lfoExtra(n) {
  const p = `lfo${n}`;
  return [
    cont(`${p}Slew`, 'Slew', 'Slew'),
    cont(`${p}Phase`, 'Phase', 'Fase'),
    bool(`${p}KeySync`, 'Key Sync', 'Key Sync ON', 'Key Sync OFF'),
    bool(`${p}ExtMode`, 'Extended Mode', 'Extended Mode ON', 'Extended Mode OFF'),
    bool(`${p}TempoSync`, 'BPM Sync', 'BPM Sync ON', 'BPM Sync OFF'),
    { key: `${p}SyncDiv`, role: 'select', label: 'Sync Div', labelEs: 'Div. Sync', defaultValue: 7, choices: ABYSSMIND_LFO_SYNC_DIVS },
    { key: `${p}KeySyncMode`, role: 'choice', label: 'KeySync Mode', labelEs: 'Modo KeySync', defaultValue: 0, choices: ['Voice', 'Beat', 'Free'] },
    bool(`${p}Pulse25`, 'Pulse 25%', 'Pulse 25% ON', 'Pulse 25% OFF'),
    bool(`${p}Polarity`, 'Unipolar', 'Unipolar ON', 'Unipolar OFF'),
  ];
}

export const ABYSSMIND_EXTRA_SPECS = Object.freeze([
  ...lfoExtra(1),
  ...lfoExtra(2),
  cont('osc1AftertouchPmod', 'Aft>Pmod', 'Aft>Pmod'),
  cont('osc1ModwheelPmod', 'Whl>Pmod', 'Whl>Pmod'),
  cont('osc2AftertouchPmod', 'Aft>Pmod', 'Aft>Pmod'),
  cont('osc2ModwheelPmod', 'Whl>Pmod', 'Whl>Pmod'),
  cont('vcfEnvDepth', 'Env', 'Prof. Env', 0, 1, 0.375),
  { key: 'vcfEnvPolarity', role: 'choice', label: 'Polarity', labelEs: 'Polaridad', defaultValue: 1, choices: [{ value: 1, label: 'Normal' }, { value: 0, label: 'Inverted' }] },
  cont('vcfAftertouchLfo', 'Aft-LFO', 'Aft-LFO'),
  cont('vcfModwheelLfo', 'MW-LFO', 'MW-LFO'),
  cont('globalTune', 'Tune', 'Afinación', 0, 1, 0.5),
  cont('transpose', 'Transp', 'Transpos.', 0, 1, 0.5),
  bool('arpEnable', 'Arp On', 'Arp On', 'Arp On'),
  bool('arpHold', 'Hold', 'Hold', 'Hold'),
  bool('arpKeySync', 'Key Sync', 'Key Sync', 'Key Sync'),
  { key: 'arpClockDivider', role: 'select', label: 'Clock Div', labelEs: 'Div. Reloj', defaultValue: 6, choices: ABYSSMIND_ARP_DIVISIONS },
  { key: 'arpVelocityGate', role: 'choice', label: 'Vel Gate', labelEs: 'Vel Gate', defaultValue: 0, choices: ['Gate', 'Velocity', 'Seq'] },
  { key: 'arpMode', role: 'select', label: 'Arp Mode', labelEs: 'Modo Arp', defaultValue: 0, choices: ABYSSMIND_ARP_MODES },
  { key: 'arpPattern', role: 'select', label: 'Pattern', labelEs: 'Patrón', defaultValue: 0, choices: ABYSSMIND_ARP_PATTERNS },
  { key: 'arpOctave', role: 'choice', label: 'Octave', labelEs: 'Octava', defaultValue: 0, choices: ['1', '2', '3', '4'] },
  cont('arpSwing', 'Swing', 'Swing', 0, 1, 0.5),
  cont('arpRate', 'Rate', 'Tasa', 0, 1, 0.5),
  cont('arpGateTime', 'Gate', 'Gate', 0, 1, 0.5),
]);

const ABYSSMIND_ALL_SPEC_MAP = new Map([
  ...ABYSSMIND_PARAM_SPECS.map((s) => [s.key, s]),
  ...ABYSSMIND_EXTRA_SPECS.map((s) => [s.key, s]),
]);

export function resolveAbyssMindSpec(key, overrides = {}) {
  return { ...(ABYSSMIND_ALL_SPEC_MAP.get(key) || { key }), ...overrides };
}
